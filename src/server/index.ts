// Server entrypoint — wires net events to the authoritative systems.
import { ProgressionConfig } from '../shared/config';
import { getRecipe } from '../shared/crafting';
import { Net } from '../shared/events';
import { getStoreEntry } from '../shared/store';
import { getVehicle } from '../shared/vehicles';
import type { ZoneType } from '../shared/types';
import './admin';
import { clearKillState, creditKillIfValid } from './combat';
import { clientContent, getItem, getWeaponItem, getZones, loadContent } from './content';
import { closeDatabase, initDatabase } from './db';
import { fetchDiscordAvatar, resolveDiscordId } from './discord';
import {
  awardExtinctionPoints,
  awardGcoins,
  awardXp,
  recordDeath,
  recordPlayerKill,
  recordZombieKill,
} from './progression';
import {
  findLootPoint,
  getLootTable,
  isOnCooldown,
  isWithinReach,
  markLooted,
  rollLootTable,
} from './loot';
import { getLeaderboard } from './menu';
import {
  addFriend,
  createCrew,
  joinCrew,
  kickMember,
  leaveCrew,
  removeFriend,
  renameCrew,
  requestCrew,
  requestFriends,
} from './social';
import { buyOffer, cancelOffer, createOffer, loadMarket, snapshot as marketSnapshot } from './market';
import {
  lootEvent,
  snapshot as lootEventSnapshot,
  startLootEvents,
} from './lootevents';
import {
  allLoadedSources,
  ensurePlayer,
  flushDirty,
  getPlayer,
  markDirty,
  savePlayer,
  unloadPlayer,
} from './players';

const AUTOSAVE_INTERVAL_MS = 120_000;

/** The `source` global is set by the runtime for the duration of a net handler. */
function currentSource(): number {
  return (globalThis as { source?: number }).source ?? 0;
}

async function pushInventory(src: number): Promise<void> {
  const player = await ensurePlayer(src);
  emitNet(Net.inventorySync, src, player.inventory.toState());
}

async function pushStash(src: number): Promise<void> {
  const player = await ensurePlayer(src);
  emitNet(Net.stashSync, src, player.stash.toState());
}

// --- Vehicles: item -> spawned car, exit -> stored back ---------------------
// src -> the item id that is currently "out" as a vehicle (transient).
const activeVehicles = new Map<number, string>();

type PlayerLike = { inventory: { removeByUid: (u: string, q: number) => number } };

function handleVehicleUse(src: number, player: PlayerLike, itemId: string, uid: string): void {
  const def = getVehicle(itemId);
  if (!def) return;
  if (activeVehicles.has(src)) {
    notify(src, 'error', 'You already have a vehicle out.');
    return;
  }
  if (player.inventory.removeByUid(uid, 1) <= 0) return;
  activeVehicles.set(src, itemId);
  markDirty(src);
  void pushInventory(src);
  emitNet(Net.vehicleSpawn, src, { itemId, model: def.model });
  notify(src, 'success', `${def.label} deployed.`);
}

/** Clear the active-vehicle record without returning the item (death/disconnect loss). */
function despawnPlayerVehicle(src: number): void {
  activeVehicles.delete(src);
}

function notify(src: number, type: 'info' | 'success' | 'error', message: string): void {
  emitNet(Net.notify, src, { type, message });
}

function serverCoords(src: number): { x: number; y: number; z: number } {
  const ped = GetPlayerPed(String(src));
  const [x, y, z] = GetEntityCoords(ped);
  return { x, y, z };
}

// --- Lifecycle --------------------------------------------------------------
on('onResourceStart', (resourceName: string) => {
  if (resourceName !== GetCurrentResourceName()) return;
  void (async () => {
    await initDatabase();
    await loadContent();
    await loadMarket();
    startLootEvents();
    // Pre-load any players already connected (e.g. on a live resource restart).
    for (const key of getPlayers()) {
      void ensurePlayer(Number(key));
      ensureDiscord(Number(key));
    }
  })();
});

on('onResourceStop', (resourceName: string) => {
  if (resourceName !== GetCurrentResourceName()) return;
  // Best-effort synchronous flush; awaited saves may not complete on stop.
  for (const src of allLoadedSources()) void savePlayer(src);
  void closeDatabase();
});

/** Resolve the player's Discord id + avatar and live-update their identity. */
const discordDone = new Set<number>();
function ensureDiscord(src: number): void {
  if (discordDone.has(src)) return;
  discordDone.add(src);
  void (async () => {
    const p = await ensurePlayer(src);
    const did = resolveDiscordId(src);
    if (did && did !== p.discordId) {
      p.discordId = did;
      markDirty(src);
    }
    if (!p.discordId) return;
    fetchDiscordAvatar(p.discordId, (url) => {
      if (url && url !== p.identity.avatarUrl) {
        p.identity.avatarUrl = url;
        markDirty(src);
        emitNet(Net.identitySync, src, p.identity);
      }
    });
  })();
}

// `playerJoining` is a SERVER event → on(), not onNet().
on('playerJoining', () => {
  const src = currentSource();
  if (src) {
    void pushInventory(src);
    ensureDiscord(src);
  }
});

on('playerDropped', () => {
  const src = currentSource();
  if (src) {
    clearKillState(src);
    discordDone.delete(src);
    // Return an out-of-inventory vehicle item so a disconnect never eats it.
    const vehItem = activeVehicles.get(src);
    if (vehItem) {
      activeVehicles.delete(src);
      const p = getPlayer(src);
      if (p) {
        if (p.inventory.canAdd(vehItem, 1)) p.inventory.add(vehItem, 1);
        else p.stash.add(vehItem, 1);
      }
    }
    void unloadPlayer(src);
  }
});

// Autosave loop.
setInterval(() => void flushDirty(), AUTOSAVE_INTERVAL_MS);

// --- Inventory sync request -------------------------------------------------
onNet(Net.inventorySync, () => {
  const src = currentSource();
  if (src) void pushInventory(src);
});

// --- Use item ---------------------------------------------------------------
onNet(Net.useItem, (uid: unknown) => {
  const src = currentSource();
  if (!src || typeof uid !== 'string') return;
  void (async () => {
    const player = await ensurePlayer(src);
    const inv = player.inventory;
    const found = inv.findByUid(uid);
    if (!found) return;

    const def = getItem(found.stack.itemId);
    if (!def) return;

    if (def.category === 'vehicle') {
      handleVehicleUse(src, player, found.stack.itemId, found.stack.uid);
      return;
    }

    if (def.category === 'equipment' || def.category === 'misc') {
      inv.removeByUid(uid, 1);
      markDirty(src);
      notify(src, 'success', `Used ${def.label}`);
      void pushInventory(src);
    } else if (def.category === 'weapon') {
      const map = getWeaponItem(def.id);
      if (!map) return;

      // Load ammo from the matching inventory item (if any), plus a base mag.
      let ammo = map.baseAmmo;
      if (map.ammoItem) {
        const ammoStack = inv.slots.find((s) => s?.itemId === map.ammoItem) ?? null;
        if (ammoStack) {
          const take = Math.min(ammoStack.quantity, map.maxAmmo - map.baseAmmo);
          if (take > 0) {
            inv.removeByUid(ammoStack.uid, take);
            ammo += take;
            markDirty(src);
            void pushInventory(src);
          }
        }
      }

      emitNet(Net.equipWeapon, src, { weapon: map.weapon, ammo });
      // Remember the equipped weapon so it's restored on the next deploy.
      player.equippedWeapons = [
        ...player.equippedWeapons.filter((w) => w.weapon !== map.weapon),
        { weapon: map.weapon, ammo },
      ];
      markDirty(src);
      notify(src, 'success', `Equipped ${def.label}`);
    }
  })();
});

// --- Move item between slots ------------------------------------------------
onNet(Net.moveItem, (from: unknown, to: unknown) => {
  const src = currentSource();
  if (!src || typeof from !== 'number' || typeof to !== 'number') return;
  void (async () => {
    const inv = (await ensurePlayer(src)).inventory;
    if (inv.move(from, to)) {
      markDirty(src);
      void pushInventory(src);
    }
  })();
});

// --- Drop item --------------------------------------------------------------
onNet(Net.dropItem, (uid: unknown, quantity: unknown) => {
  const src = currentSource();
  if (!src || typeof uid !== 'string') return;
  const qty = typeof quantity === 'number' && quantity > 0 ? quantity : 1;
  void (async () => {
    const inv = (await ensurePlayer(src)).inventory;
    const removed = inv.removeByUid(uid, qty);
    if (removed > 0) {
      markDirty(src);
      notify(src, 'info', `Dropped ${removed}x item`);
      void pushInventory(src);
    }
  })();
});

// --- Loot a loot point ------------------------------------------------------
onNet(Net.lootPoint, (lootPointId: unknown) => {
  const src = currentSource();
  if (!src || typeof lootPointId !== 'string') return;
  const coords = serverCoords(src);

  void (async () => {
    const point = findLootPoint(lootPointId);
    if (!point) return;

    if (!isWithinReach(point, coords)) {
      notify(src, 'error', 'You are too far from the loot.');
      return;
    }

    const cd = isOnCooldown(point);
    if (cd > 0) {
      notify(src, 'error', `Already looted — respawns in ${cd}s.`);
      emitNet(Net.lootResult, src, { ok: false, cooldown: cd });
      return;
    }

    const table = getLootTable(point.lootTable);
    if (!table) return;

    const rolled = rollLootTable(table);
    const inv = (await ensurePlayer(src)).inventory;
    const granted: { itemId: string; quantity: number }[] = [];

    for (const r of rolled) {
      const notFit = inv.add(r.itemId, r.quantity);
      const got = r.quantity - notFit;
      if (got > 0) granted.push({ itemId: r.itemId, quantity: got });
    }

    markLooted(point);
    markDirty(src);
    void pushInventory(src);

    if (granted.length === 0) {
      notify(src, 'error', 'Your inventory is full!');
    } else {
      const summary = granted
        .map((g) => `${g.quantity}x ${getItem(g.itemId)?.label ?? g.itemId}`)
        .join(', ');
      notify(src, 'success', `Looted: ${summary}`);
      // Reward progression for a successful loot.
      void awardXp(src, ProgressionConfig.xpPerLoot, 'loot');
      void awardExtinctionPoints(src, ProgressionConfig.epPerLoot);
      void awardGcoins(src, ProgressionConfig.gcoinsPerLoot);
    }
    emitNet(Net.lootResult, src, { ok: granted.length > 0, granted });
  })();
});

// --- Hub data providers -----------------------------------------------------
onNet(Net.identitySync, () => {
  const src = currentSource();
  if (!src) return;
  ensureDiscord(src); // guaranteed path — the client always requests identity
  void (async () => emitNet(Net.identitySync, src, (await ensurePlayer(src)).identity))();
});

onNet(Net.profileSync, () => {
  const src = currentSource();
  if (!src) return;
  void (async () => emitNet(Net.profileSync, src, (await ensurePlayer(src)).profile))();
});

onNet(Net.marketSync, () => {
  const src = currentSource();
  if (src) emitNet(Net.marketSync, src, marketSnapshot());
});

// --- Marketplace actions ----------------------------------------------------
onNet(Net.createOffer, (data: unknown) => {
  const src = currentSource();
  if (!src || typeof data !== 'object' || data === null) return;
  const d = data as { uid?: unknown; price?: unknown; quantity?: unknown };
  if (typeof d.uid !== 'string' || typeof d.price !== 'number') return;
  const qty = typeof d.quantity === 'number' ? d.quantity : 1;
  void createOffer(src, d.uid, d.price, qty);
});

onNet(Net.buyOffer, (offerId: unknown) => {
  const src = currentSource();
  if (src && typeof offerId === 'string') void buyOffer(src, offerId);
});

onNet(Net.cancelOffer, (offerId: unknown) => {
  const src = currentSource();
  if (src && typeof offerId === 'string') void cancelOffer(src, offerId);
});

// --- Loot events (airdrop / cargo ship) -------------------------------------
onNet(Net.lootEventSync, () => {
  const src = currentSource();
  if (src) emitNet(Net.lootEventSync, src, lootEventSnapshot());
});

onNet(Net.lootEventLoot, (eventId: unknown) => {
  const src = currentSource();
  if (src && typeof eventId === 'string') lootEvent(src, eventId);
});

// --- Content sync (zones + item catalogue from the DB) ----------------------
onNet(Net.contentSync, () => {
  const src = currentSource();
  if (src) emitNet(Net.contentSync, src, clientContent());
});

// --- Permanent name (chosen at first connect) -------------------------------
function sanitizeName(raw: string): string | null {
  // Uppercase only; letters, digits, and _ - allowed. 3–20 chars.
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : null;
}

onNet(Net.setName, (raw: unknown) => {
  const src = currentSource();
  if (!src || typeof raw !== 'string') return;
  void (async () => {
    const p = await ensurePlayer(src);
    if (p.identity.nameLocked) return; // permanent — cannot be changed
    const name = sanitizeName(raw);
    if (!name) {
      notify(src, 'error', 'Name must be 3–20 letters/numbers.');
      return;
    }
    p.identity.name = name;
    p.identity.nameLocked = true;
    markDirty(src);
    await savePlayer(src);
    emitNet(Net.identitySync, src, p.identity);
    notify(src, 'success', `Welcome, ${name}.`);
  })();
});

// Buy a name change with G-Coins (after the name is already locked).
const RENAME_COST = 750;
onNet(Net.buyRename, (raw: unknown) => {
  const src = currentSource();
  if (!src || typeof raw !== 'string') return;
  void (async () => {
    const p = await ensurePlayer(src);
    const name = sanitizeName(raw);
    if (!name) {
      notify(src, 'error', 'Name must be 3–20 letters/numbers.');
      return;
    }
    if (name === p.identity.name) {
      notify(src, 'error', 'That is already your name.');
      return;
    }
    if (p.identity.gcoins < RENAME_COST) {
      notify(src, 'error', `Need ${RENAME_COST} G-Coins to rename.`);
      return;
    }
    p.identity.gcoins -= RENAME_COST;
    p.identity.name = name;
    p.identity.nameLocked = true;
    markDirty(src);
    await savePlayer(src);
    emitNet(Net.identitySync, src, p.identity);
    notify(src, 'success', `Name changed to ${name}.`);
  })();
});

// --- Outstore purchase (real items for G-Coins) -----------------------------
onNet(Net.storeBuy, (raw: unknown) => {
  const src = currentSource();
  if (!src || typeof raw !== 'string') return;
  void (async () => {
    const entry = getStoreEntry(raw);
    if (!entry) return;
    const p = await ensurePlayer(src);
    if (p.identity.gcoins < entry.price) {
      notify(src, 'error', 'Not enough G-Coins.');
      return;
    }
    const toBag = p.inventory.canAdd(entry.itemId, entry.quantity);
    const toLocker = !toBag && p.stash.canAdd(entry.itemId, entry.quantity);
    if (!toBag && !toLocker) {
      notify(src, 'error', 'No room — free up your bag or locker.');
      return;
    }
    p.identity.gcoins -= entry.price;
    if (toBag) p.inventory.add(entry.itemId, entry.quantity);
    else p.stash.add(entry.itemId, entry.quantity);
    markDirty(src);
    emitNet(Net.identitySync, src, p.identity);
    void pushInventory(src);
    void pushStash(src);
    const def = getItem(entry.itemId);
    notify(
      src,
      'success',
      `Purchased ${entry.quantity}× ${def?.label ?? entry.itemId}${toLocker ? ' (to locker)' : ''}.`,
    );
  })();
});

// --- Stash / locker (safe, persistent storage) ------------------------------
onNet(Net.stashSync, () => {
  const src = currentSource();
  if (src) void pushStash(src);
});

// Move a stack from the bag into the locker.
onNet(Net.stashDeposit, (uid: unknown, quantity: unknown) => {
  const src = currentSource();
  if (!src || typeof uid !== 'string') return;
  void (async () => {
    const p = await ensurePlayer(src);
    const found = p.inventory.findByUid(uid);
    if (!found) return;
    const qty = typeof quantity === 'number' && quantity > 0 ? Math.min(quantity, found.stack.quantity) : found.stack.quantity;
    if (!p.stash.canAdd(found.stack.itemId, qty)) {
      notify(src, 'error', 'Locker is full.');
      return;
    }
    const durability = found.stack.durability;
    const removed = p.inventory.removeByUid(uid, qty);
    if (removed <= 0) return;
    p.stash.add(found.stack.itemId, removed, durability);
    markDirty(src);
    void pushInventory(src);
    void pushStash(src);
  })();
});

// Move a stack from the locker into the bag.
onNet(Net.stashWithdraw, (uid: unknown, quantity: unknown) => {
  const src = currentSource();
  if (!src || typeof uid !== 'string') return;
  void (async () => {
    const p = await ensurePlayer(src);
    const found = p.stash.findByUid(uid);
    if (!found) return;
    const qty = typeof quantity === 'number' && quantity > 0 ? Math.min(quantity, found.stack.quantity) : found.stack.quantity;
    if (!p.inventory.canAdd(found.stack.itemId, qty)) {
      notify(src, 'error', 'Bag is full or too heavy.');
      return;
    }
    const durability = found.stack.durability;
    const removed = p.stash.removeByUid(uid, qty);
    if (removed <= 0) return;
    p.inventory.add(found.stack.itemId, removed, durability);
    markDirty(src);
    void pushInventory(src);
    void pushStash(src);
  })();
});

// Rearrange a stack within the locker.
onNet(Net.stashMove, (from: unknown, to: unknown) => {
  const src = currentSource();
  if (!src || typeof from !== 'number' || typeof to !== 'number') return;
  void (async () => {
    const p = await ensurePlayer(src);
    if (p.stash.move(from, to)) {
      markDirty(src);
      void pushStash(src);
    }
  })();
});

// --- Crafting ---------------------------------------------------------------
onNet(Net.craft, (recipeId: unknown) => {
  const src = currentSource();
  if (!src || typeof recipeId !== 'string') return;
  void (async () => {
    const recipe = getRecipe(recipeId);
    if (!recipe) return;
    const p = await ensurePlayer(src);

    // Materials are drawn from the bag AND the locker combined.
    for (const inp of recipe.inputs) {
      const have = p.inventory.count(inp.itemId) + p.stash.count(inp.itemId);
      if (have < inp.quantity) {
        notify(src, 'error', 'Not enough materials to craft that.');
        return;
      }
    }

    const outDef = getItem(recipe.outputId);
    if (!outDef) return;
    const toBag = p.inventory.canAdd(recipe.outputId, recipe.outputQuantity);
    const toLocker = !toBag && p.stash.canAdd(recipe.outputId, recipe.outputQuantity);
    if (!toBag && !toLocker) {
      notify(src, 'error', 'No room for the crafted item.');
      return;
    }

    // Consume from the bag first, then the locker.
    for (const inp of recipe.inputs) {
      const fromBag = p.inventory.removeItemId(inp.itemId, inp.quantity);
      if (fromBag < inp.quantity) p.stash.removeItemId(inp.itemId, inp.quantity - fromBag);
    }

    if (toBag) p.inventory.add(recipe.outputId, recipe.outputQuantity);
    else p.stash.add(recipe.outputId, recipe.outputQuantity);

    markDirty(src);
    void pushInventory(src);
    void pushStash(src);
    notify(src, 'success', `Crafted ${recipe.outputQuantity}× ${outDef.label}`);
  })();
});

// --- Vehicle stored (player exited the spawned car) -------------------------
onNet(Net.vehicleStore, () => {
  const src = currentSource();
  if (!src) return;
  const itemId = activeVehicles.get(src);
  if (!itemId) return;
  activeVehicles.delete(src);
  void (async () => {
    const p = await ensurePlayer(src);
    const def = getVehicle(itemId);
    // Return the item to the bag (fallback: locker) so it's never lost.
    if (p.inventory.canAdd(itemId, 1)) p.inventory.add(itemId, 1);
    else p.stash.add(itemId, 1);
    markDirty(src);
    void pushInventory(src);
    void pushStash(src);
    notify(src, 'info', `${def?.label ?? 'Vehicle'} stored.`);
  })();
});

// --- Character appearance ---------------------------------------------------
onNet(Net.appearanceSync, () => {
  const src = currentSource();
  if (!src) return;
  void (async () => emitNet(Net.appearanceSync, src, (await ensurePlayer(src)).appearance))();
});

onNet(Net.saveAppearance, (data: unknown) => {
  const src = currentSource();
  if (!src || typeof data !== 'string') return;
  void (async () => {
    const p = await ensurePlayer(src);
    p.appearance = data.slice(0, 8000);
    markDirty(src);
    await savePlayer(src);
    notify(src, 'success', 'Character saved.');
  })();
});

// --- Crews ------------------------------------------------------------------
onNet(Net.crewSync, () => {
  const src = currentSource();
  if (src) void requestCrew(src);
});
onNet(Net.createCrew, (data: unknown) => {
  const src = currentSource();
  if (!src || typeof data !== 'object' || data === null) return;
  const d = data as { tag?: unknown; name?: unknown };
  if (typeof d.tag === 'string' && typeof d.name === 'string') void createCrew(src, d.tag, d.name);
});
onNet(Net.joinCrew, (tag: unknown) => {
  const src = currentSource();
  if (src && typeof tag === 'string') void joinCrew(src, tag);
});
onNet(Net.leaveCrew, () => {
  const src = currentSource();
  if (src) void leaveCrew(src);
});
onNet(Net.crewRename, (name: unknown) => {
  const src = currentSource();
  if (src && typeof name === 'string') void renameCrew(src, name);
});
onNet(Net.crewKick, (memberName: unknown) => {
  const src = currentSource();
  if (src && typeof memberName === 'string') void kickMember(src, memberName);
});

// --- Friends ----------------------------------------------------------------
onNet(Net.friendsSync, () => {
  const src = currentSource();
  if (src) void requestFriends(src);
});
onNet(Net.addFriend, (name: unknown) => {
  const src = currentSource();
  if (src && typeof name === 'string') void addFriend(src, name);
});
onNet(Net.removeFriend, (id: unknown) => {
  const src = currentSource();
  if (src && typeof id === 'string') void removeFriend(src, id);
});

onNet(Net.leaderboardSync, () => {
  const src = currentSource();
  if (!src) return;
  void (async () => emitNet(Net.leaderboardSync, src, await getLeaderboard()))();
});

// --- Deploy (player chose a zone to spawn into) -----------------------------
onNet(Net.deploy, (zoneId: unknown) => {
  const src = currentSource();
  if (!src || typeof zoneId !== 'string') return;
  // Persist a checkpoint the moment the player commits to a run.
  void (async () => {
    const p = await ensurePlayer(src);
    await savePlayer(src);
    // Restore any previously-equipped weapons that are still in the bag.
    for (const w of p.equippedWeapons) {
      emitNet(Net.equipWeapon, src, w);
    }
    notify(src, 'success', 'Deployed. Good luck out there.');
  })();
});

// --- Player died (server-arbitrated kill attribution) -----------------------
function zoneTypeOf(zoneId: unknown): ZoneType {
  if (typeof zoneId !== 'string') return 'redzone';
  return getZones().find((z) => z.id === zoneId)?.type ?? 'redzone';
}

onNet(Net.playerDied, (zoneId: unknown, killerServerId: unknown, _weapon: unknown) => {
  const victim = currentSource();
  if (!victim) return;

  void recordDeath(victim);

  // Death drops your loadout — everything you were carrying is lost. The locker
  // (stash) is safe. This is what makes the locker meaningful.
  void (async () => {
    const p = await ensurePlayer(victim);
    p.inventory.clear();
    p.equippedWeapons = []; // gear is lost on death
    despawnPlayerVehicle(victim); // any active car is gone too (item was lost)
    markDirty(victim);
    void pushInventory(victim);
  })();

  const killer = typeof killerServerId === 'number' ? killerServerId : 0;
  const zone = zoneTypeOf(zoneId);
  const verdict = creditKillIfValid(victim, killer, zone);

  if (verdict === 'ok') {
    void recordPlayerKill(killer, zone);
    notify(killer, 'success', `Eliminated ${GetPlayerName(String(victim))}`);
    notify(victim, 'error', `Killed by ${GetPlayerName(String(killer))}`);
  } else {
    notify(victim, 'error', 'You died.');
    // Surface the blatant cases for server operators.
    if (verdict === 'too-far' || verdict === 'rate-limited') {
      console.log(
        `^3[outbreak-extinction]^7 rejected kill credit (${verdict}): killer ${killer} -> victim ${victim}`,
      );
    }
  }
});

// --- Zombie killed ----------------------------------------------------------
onNet(Net.zombieKilled, () => {
  const src = currentSource();
  if (src) void recordZombieKill(src);
});

// --- Zone change (validation hook) ------------------------------------------
onNet(Net.zoneChanged, (_zoneId: unknown) => {
  // Server currently trusts the client for HUD purposes. PvP damage rules are
  // enforced client-side for the MVP; a server-side damage arbiter can hook here.
});

console.log('^2[outbreak-extinction]^7 server core loaded.');
