// Player state manager — the bridge between live sessions and the database.
// Loads/creates a player on demand, caches state in memory, and persists it.
import type { RowDataPacket } from 'mysql2';
import type { PlayerIdentity, ProfileStats } from '../shared/types';
import { ProgressionConfig } from '../shared/config';
import { xpForLevel } from '../shared/progression';
import { execute, isEnabled, query } from './db';
import {
  Inventory,
  createStarterInventory,
  createStash,
  inventoryFromSlots,
  stashFromSlots,
} from './inventory';

export interface PlayerState {
  src: number;
  identifier: string;
  identity: PlayerIdentity;
  profile: ProfileStats;
  inventory: Inventory;
  /** Persistent locker — items here are never lost on death. */
  stash: Inventory;
  /** Currently-equipped weapons, restored on (re)deploy. Cleared on death. */
  equippedWeapons: { weapon: string; ammo: number }[];
  /** Character appearance as a JSON string (null until the player customises). */
  appearance: string | null;
  /** Friend list (persisted). */
  friends: { id: string; name: string }[];
  /** Discord numeric id (resolved on connect). */
  discordId: string | null;
  dirty: boolean;
}

const players = new Map<number, PlayerState>();
const loading = new Map<number, Promise<PlayerState>>();

// ---------------------------------------------------------------------------
// Identity resolution
// ---------------------------------------------------------------------------
function resolveIdentifier(src: number): string {
  const license = GetPlayerIdentifierByType(String(src), 'license');
  if (license && license.length > 0) return license;
  // Fallback (e.g. server without license provider) — stable per session only.
  return `src:${src}`;
}

function defaultIdentity(name: string, nameLocked = false): PlayerIdentity {
  return {
    name,
    nameLocked,
    level: 1,
    xp: 0,
    xpMax: 1000,
    prestige: 0,
    extinctionPoints: 0,
    gcoins: ProgressionConfig.starterGcoins,
    cash: 5000,
    crew: null,
    avatarUrl: null,
  };
}

function defaultProfile(): ProfileStats {
  return {
    kills: 0,
    deaths: 0,
    killsRedzone: 0,
    killsDarkzone: 0,
    zombieKills: 0,
    playtimeMinutes: 0,
    badges: [],
  };
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------
interface PlayerRow extends RowDataPacket {
  identifier: string;
  name: string;
  name_locked: number;
  level: number;
  xp: number;
  prestige: number;
  extinction_points: number;
  cash: number;
  gcoins: number;
  crew: string | null;
  kills: number;
  deaths: number;
  kills_redzone: number;
  kills_darkzone: number;
  zombie_kills: number;
  playtime_minutes: number;
  badges: unknown;
  appearance: string | null;
  friends: unknown;
  discord_id: string | null;
  discord_avatar: string | null;
  equipped_weapons: unknown;
}

interface InventoryRow extends RowDataPacket {
  slots: unknown;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T; // mysql2 returns JSON columns already parsed
}

// ---------------------------------------------------------------------------
// Load / create
// ---------------------------------------------------------------------------
async function loadFromDb(src: number, identifier: string, name: string): Promise<PlayerState> {
  const rows = await query<PlayerRow>('SELECT * FROM players WHERE identifier = ?', [identifier]);

  if (rows.length === 0) {
    // First time we've seen this player — name is chosen at first connect, so
    // start with an empty, unlocked name and let the login screen set it.
    const state: PlayerState = {
      src,
      identifier,
      identity: defaultIdentity('', false),
      profile: defaultProfile(),
      inventory: createStarterInventory(),
      stash: createStash(),
      equippedWeapons: [],
      appearance: null,
      friends: [],
      discordId: null,
      dirty: false,
    };
    await insertNewPlayer(state);
    return state;
  }

  const r = rows[0];
  const identity: PlayerIdentity = {
    name: r.name,
    nameLocked: r.name_locked === 1,
    level: r.level,
    xp: r.xp,
    xpMax: xpForLevel(r.level),
    prestige: r.prestige,
    extinctionPoints: r.extinction_points,
    gcoins: r.gcoins,
    cash: Number(r.cash),
    crew: r.crew,
    avatarUrl: r.discord_avatar ?? null,
  };
  const profile: ProfileStats = {
    kills: r.kills,
    deaths: r.deaths,
    killsRedzone: r.kills_redzone,
    killsDarkzone: r.kills_darkzone,
    zombieKills: r.zombie_kills,
    playtimeMinutes: r.playtime_minutes,
    badges: parseJson<string[]>(r.badges, []),
  };

  const invRows = await query<InventoryRow>(
    'SELECT slots FROM inventories WHERE identifier = ?',
    [identifier],
  );
  const inventory =
    invRows.length > 0
      ? inventoryFromSlots(parseJson<unknown[]>(invRows[0].slots, []))
      : createStarterInventory();

  const stashRows = await query<InventoryRow>('SELECT slots FROM stashes WHERE identifier = ?', [
    identifier,
  ]);
  const stash =
    stashRows.length > 0 ? stashFromSlots(parseJson<unknown[]>(stashRows[0].slots, [])) : createStash();

  return {
    src,
    identifier,
    identity,
    profile,
    inventory,
    stash,
    equippedWeapons: parseJson<{ weapon: string; ammo: number }[]>(r.equipped_weapons, []),
    appearance: typeof r.appearance === 'string' ? r.appearance : null,
    friends: parseJson<{ id: string; name: string }[]>(r.friends, []),
    discordId: r.discord_id ?? null,
    dirty: false,
  };
}

async function insertNewPlayer(state: PlayerState): Promise<void> {
  const i = state.identity;
  const p = state.profile;
  await execute(
    `INSERT INTO players
       (identifier, name, name_locked, level, xp, prestige, extinction_points, cash, gcoins, crew,
        kills, deaths, kills_redzone, kills_darkzone, zombie_kills, playtime_minutes, badges, appearance, friends,
        discord_id, discord_avatar)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      state.identifier, i.name, i.nameLocked ? 1 : 0, i.level, i.xp, i.prestige, i.extinctionPoints, i.cash, i.gcoins, i.crew,
      p.kills, p.deaths, p.killsRedzone, p.killsDarkzone, p.zombieKills, p.playtimeMinutes,
      JSON.stringify(p.badges), state.appearance, JSON.stringify(state.friends),
      state.discordId, i.avatarUrl,
    ],
  );
  await execute('UPDATE players SET equipped_weapons = ? WHERE identifier = ?', [
    JSON.stringify(state.equippedWeapons),
    state.identifier,
  ]);
  await execute('INSERT INTO inventories (identifier, slots) VALUES (?, ?)', [
    state.identifier,
    JSON.stringify(state.inventory.slots),
  ]);
  await execute('INSERT INTO stashes (identifier, slots) VALUES (?, ?)', [
    state.identifier,
    JSON.stringify(state.stash.slots),
  ]);
}

/** Return the cached player, loading (or creating) it on first access. */
export function ensurePlayer(src: number): Promise<PlayerState> {
  const cached = players.get(src);
  if (cached) return Promise.resolve(cached);

  const inFlight = loading.get(src);
  if (inFlight) return inFlight;

  const identifier = resolveIdentifier(src);
  const name = GetPlayerName(String(src)) || `Operator ${src}`;

  const promise = (async () => {
    let state: PlayerState;
    if (isEnabled()) {
      state = await loadFromDb(src, identifier, name);
    } else {
      state = {
        src,
        identifier,
        identity: defaultIdentity('', false),
        profile: defaultProfile(),
        inventory: createStarterInventory(),
        stash: createStash(),
        equippedWeapons: [],
        appearance: null,
        friends: [],
        discordId: null,
        dirty: false,
      };
    }
    players.set(src, state);
    loading.delete(src);
    return state;
  })();

  loading.set(src, promise);
  return promise;
}

export function getPlayer(src: number): PlayerState | undefined {
  return players.get(src);
}

export function getLoadedByIdentifier(identifier: string): PlayerState | undefined {
  for (const s of players.values()) if (s.identifier === identifier) return s;
  return undefined;
}

/**
 * Add cash to a player by identifier — works whether they are online or not.
 * Returns the live state if the player is online (so the caller can push/notify).
 */
export async function creditCashByIdentifier(
  identifier: string,
  amount: number,
): Promise<PlayerState | undefined> {
  if (amount === 0) return undefined;
  const loaded = getLoadedByIdentifier(identifier);
  if (loaded) {
    loaded.identity.cash += amount;
    loaded.dirty = true;
    return loaded;
  }
  if (isEnabled()) {
    await execute('UPDATE players SET cash = cash + ? WHERE identifier = ?', [amount, identifier]);
  }
  return undefined;
}

export function markDirty(src: number): void {
  const state = players.get(src);
  if (state) state.dirty = true;
}

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------
export async function savePlayer(src: number): Promise<void> {
  const state = players.get(src);
  if (!state || !isEnabled()) return;

  const i = state.identity;
  const p = state.profile;
  await execute(
    `UPDATE players SET
       name = ?, name_locked = ?, level = ?, xp = ?, prestige = ?, extinction_points = ?, cash = ?, gcoins = ?, crew = ?,
       kills = ?, deaths = ?, kills_redzone = ?, kills_darkzone = ?, zombie_kills = ?,
       playtime_minutes = ?, badges = ?, appearance = ?, friends = ?, discord_id = ?, discord_avatar = ?,
       equipped_weapons = ?
     WHERE identifier = ?`,
    [
      i.name, i.nameLocked ? 1 : 0, i.level, i.xp, i.prestige, i.extinctionPoints, i.cash, i.gcoins, i.crew,
      p.kills, p.deaths, p.killsRedzone, p.killsDarkzone, p.zombieKills, p.playtimeMinutes,
      JSON.stringify(p.badges), state.appearance, JSON.stringify(state.friends),
      state.discordId, i.avatarUrl, JSON.stringify(state.equippedWeapons), state.identifier,
    ],
  );
  await execute('UPDATE inventories SET slots = ? WHERE identifier = ?', [
    JSON.stringify(state.inventory.slots),
    state.identifier,
  ]);
  await execute('UPDATE stashes SET slots = ? WHERE identifier = ?', [
    JSON.stringify(state.stash.slots),
    state.identifier,
  ]);
  state.dirty = false;
}

/** Persist and forget a player (on disconnect). */
export async function unloadPlayer(src: number): Promise<void> {
  await savePlayer(src);
  players.delete(src);
  loading.delete(src);
}

/** Flush every dirty player. Called by the autosave loop. */
export async function flushDirty(): Promise<void> {
  const dirtySrcs = [...players.values()].filter((s) => s.dirty).map((s) => s.src);
  for (const src of dirtySrcs) {
    await savePlayer(src);
  }
}

export function allLoadedSources(): number[] {
  return [...players.keys()];
}
