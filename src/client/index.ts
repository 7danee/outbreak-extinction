// Client entrypoint — bootstraps NUI, net handlers, keybinds and world logic.
import {
  decodeAppearance,
  defaultAppearance,
  encodeAppearance,
  normalizeAppearance,
} from '../shared/appearance';
import { replaceZones } from '../shared/config';
import { Net } from '../shared/events';
import {
  applyToPlayer,
  enterEditor,
  exitEditor,
  isEditorActive,
  setEditorCam,
  setEditorHeading,
  updateEditor,
} from './appearance';
import type {
  CrewInfo,
  CrewSummary,
  FriendInfo,
  InventoryState,
  ItemDef,
  LeaderboardEntry,
  LootEventState,
  MarketOffer,
  PlayerIdentity,
  ProfileStats,
  ZoneDef,
} from '../shared/types';
import {
  registerNuiCallbacks,
  sendAppearance,
  sendCrew,
  sendFriends,
  sendIdentity,
  sendInventory,
  sendItems,
  sendLeaderboard,
  sendMarket,
  sendNotify,
  sendProfile,
  sendScreen,
  sendStash,
  setFocus,
  toggleInventory,
} from './nui';
import { handleLootEventSync, requestLootEvents } from './lootevents';
import { spawnVehicle, storeVehicle } from './vehicle';
import { deploySpawn, dismissLoadingScreen, enterLobby, prepareInitialSpawn } from './spawn';
import { rebuildLootPoints, setDeployed, setOnDeath, startWorld } from './world';
import { clearZombies } from './zombies';

let deployed = false;
let deploying = false;
let lobbyShown = false;
let currentAppearance = defaultAppearance();

/** Ask the server for everything the hub needs. */
function requestAllData(): void {
  emitNet(Net.contentSync);
  emitNet(Net.inventorySync);
  emitNet(Net.stashSync);
  emitNet(Net.identitySync);
  emitNet(Net.marketSync);
  emitNet(Net.leaderboardSync);
  emitNet(Net.profileSync);
  emitNet(Net.appearanceSync);
  emitNet(Net.crewSync);
  emitNet(Net.friendsSync);
  requestLootEvents();
}

/** Put the NUI into the pre-spawn lobby (login → menu) and populate it. */
function showLobby(): void {
  lobbyShown = true;
  sendScreen('landing');
  setFocus(true);
  requestAllData();
  // Hand off from the branded loadscreen to the (identical-looking) login.
  setTimeout(dismissLoadingScreen, 250);
}

/** Despawn the character and return to the hub main menu (death or F1). */
function returnToMenu(): void {
  if (!deployed && !deploying) return;
  deployed = false;
  deploying = false;
  setDeployed(false);
  clearZombies();
  storeVehicle(); // pack the car away (server returns the item if still alive)
  DoScreenFadeOut(400);
  setTimeout(() => {
    enterLobby();
    sendScreen('menu');
    setFocus(true);
  }, 600);
}

// --- NUI callbacks (UI -> client -> server) --------------------------------
registerNuiCallbacks({
  // Fired once the React app has mounted — the reliable moment to push state.
  onReady: () => {
    if (deployed) {
      sendScreen('ingame');
      setFocus(false);
    } else {
      showLobby();
    }
    requestAllData();
  },
  onClose: () => {
    /* focus released in nui.ts */
  },
  onPlay: () => {
    sendScreen('menu');
    setFocus(true);
  },
  onDeploy: (zoneId) => {
    if (deploying || deployed) return;
    deploying = true;
    exitEditor();
    sendScreen('ingame');
    setFocus(false);
    void (async () => {
      await deploySpawn(zoneId, () => applyToPlayer(currentAppearance));
      deployed = true;
      deploying = false;
      setDeployed(true);
      emitNet(Net.deploy, zoneId);
    })();
  },
  onUseItem: (uid) => emitNet(Net.useItem, uid),
  onMoveItem: (from, to) => emitNet(Net.moveItem, from, to),
  onDropItem: (uid, quantity) => emitNet(Net.dropItem, uid, quantity),
  onBuyOffer: (id) => emitNet(Net.buyOffer, id),
  onCreateOffer: (uid, price, quantity) => emitNet(Net.createOffer, { uid, price, quantity }),
  onCancelOffer: (id) => emitNet(Net.cancelOffer, id),

  // --- Character editor ---
  onEditorEnter: () => {
    // Re-pull the saved look so the editor always opens on the stored character.
    emitNet(Net.appearanceSync);
    void enterEditor(currentAppearance);
  },
  onEditorExit: () => {
    exitEditor();
    if (!deploying && !deployed) enterLobby();
  },
  onEditorUpdate: (a) => {
    currentAppearance = normalizeAppearance(a);
    void updateEditor(currentAppearance);
  },
  onEditorSave: (a) => {
    currentAppearance = normalizeAppearance(a);
    emitNet(Net.saveAppearance, encodeAppearance(currentAppearance));
  },
  onEditorCam: (mode) => setEditorCam(mode === 'body' ? 'body' : 'face'),
  onEditorRotate: (deg) => setEditorHeading(deg),

  // --- Social ---
  onCreateCrew: (tag, name) => emitNet(Net.createCrew, { tag, name }),
  onJoinCrew: (tag) => emitNet(Net.joinCrew, tag),
  onLeaveCrew: () => emitNet(Net.leaveCrew),
  onRenameCrew: (name) => emitNet(Net.crewRename, name),
  onKickMember: (memberName) => emitNet(Net.crewKick, memberName),
  onAddFriend: (name) => emitNet(Net.addFriend, name),
  onRemoveFriend: (id) => emitNet(Net.removeFriend, id),

  // --- Name + Stash ---
  onSetName: (name) => emitNet(Net.setName, name),
  onBuyRename: (name) => emitNet(Net.buyRename, name),
  onStoreBuy: (entryId) => emitNet(Net.storeBuy, entryId),
  onStashDeposit: (uid, quantity) => emitNet(Net.stashDeposit, uid, quantity),
  onStashWithdraw: (uid, quantity) => emitNet(Net.stashWithdraw, uid, quantity),
  onStashMove: (from, to) => emitNet(Net.stashMove, from, to),
  onCraft: (recipeId) => emitNet(Net.craft, recipeId),
});

// --- Server -> client push --------------------------------------------------
onNet(Net.inventorySync, (state: InventoryState) => sendInventory(state));
onNet(Net.stashSync, (state: InventoryState) => sendStash(state));
onNet(Net.identitySync, (identity: PlayerIdentity) => sendIdentity(identity));
onNet(Net.marketSync, (offers: MarketOffer[]) => sendMarket(offers));
onNet(Net.leaderboardSync, (entries: LeaderboardEntry[]) => sendLeaderboard(entries));
onNet(Net.profileSync, (profile: ProfileStats) => sendProfile(profile));
onNet(Net.notify, (d: { type: 'info' | 'success' | 'error'; message: string }) =>
  sendNotify(d.type, d.message),
);
onNet(Net.lootResult, () => {
  /* inventory sync already follows a loot */
});

onNet(Net.lootEventSync, (events: LootEventState[]) => handleLootEventSync(events));

// Editable game content pushed from the server (DB-driven zones + items).
onNet(Net.contentSync, (data: { zones: ZoneDef[]; items: ItemDef[] }) => {
  if (Array.isArray(data?.zones)) {
    replaceZones(data.zones);
    rebuildLootPoints();
  }
  if (Array.isArray(data?.items)) sendItems(data.items);
});

// Saved character appearance from the server → seed the editor + keep for deploy.
onNet(Net.appearanceSync, (raw: string | null) => {
  currentAppearance = decodeAppearance(raw);
  sendAppearance(raw ?? null);
  // If the editor is already open, re-apply the freshly-loaded saved look.
  if (isEditorActive()) void updateEditor(currentAppearance);
});

onNet(Net.crewSync, (data: { crew: CrewInfo | null; crews: CrewSummary[] }) => sendCrew(data));
onNet(Net.friendsSync, (list: FriendInfo[]) => sendFriends(list));

// Equip a real weapon on the ped (from the inventory "use" action).
onNet(Net.equipWeapon, (data: { weapon: string; ammo: number }) => {
  const ped = PlayerPedId();
  const hash = GetHashKey(data.weapon);
  GiveWeaponToPed(ped, hash, data.ammo, false, true);
  SetCurrentPedWeapon(ped, hash, true);
});

// Spawn a vehicle from a used vehicle item.
onNet(Net.vehicleSpawn, (data: { itemId: string; model: string }) => {
  spawnVehicle(data.model);
});

// --- Keybind: Caps Lock toggles the inventory (mouse appears while open) -----
// Caps is a toggle key — a hold (+/-) binding fires down+up instantly and just
// flickers, so we toggle open/closed on each press instead.
RegisterCommand(
  'obext_inv',
  () => {
    if (deployed) toggleInventory();
  },
  false,
);
RegisterKeyMapping('obext_inv', 'Outbreak: Toggle inventory', 'keyboard', 'CAPITAL');

// When the deployed player dies, hand control back to the hub for a re-deploy.
setOnDeath(() => returnToMenu());

// F1 — despawn back to the main menu at will.
RegisterCommand('obext_despawn', () => returnToMenu(), false);
RegisterKeyMapping('obext_despawn', 'Outbreak: Despawn to menu', 'keyboard', 'F1');

// Debug/fallback: force the lobby open (in case something got stuck).
RegisterCommand(
  'obext_menu',
  () => {
    if (!deployed) showLobby();
  },
  false,
);
RegisterKeyMapping('obext_menu', 'Outbreak: Open lobby menu', 'keyboard', 'F2');

// --- Bootstrap --------------------------------------------------------------
// Fade to black immediately so the default spawn is never seen; the lobby
// camera + fade-in take over once we enter the lobby.
DoScreenFadeOut(0);
startWorld();
// Last-resort: never leave a player stuck on the loadscreen.
setTimeout(dismissLoadingScreen, 25000);
void (async () => {
  // Spawn prep (loading screen off + a valid ped). Never let a failure here
  // block the lobby from opening.
  try {
    await prepareInitialSpawn();
  } catch (e) {
    console.log(`[outbreak-extinction] spawn prep issue: ${String(e)}`);
  }
  enterLobby();
  // If the NUI already announced itself, it opened the lobby via onReady.
  // Otherwise (or if it never does), open it here as a fallback.
  setTimeout(() => {
    if (!lobbyShown && !deployed) showLobby();
  }, 1500);
})();

console.log('[outbreak-extinction] client core loaded.');
