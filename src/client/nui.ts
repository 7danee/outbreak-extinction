// NUI bridge — send messages to the React UI and receive callbacks from it.
import type { Appearance } from '../shared/appearance';
import { NuiCb, NuiMsg } from '../shared/events';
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
  Screen,
  ZoneStatus,
} from '../shared/types';

let inventoryOpen = false;

function post(action: string, payload: unknown): void {
  SendNuiMessage(JSON.stringify({ action, payload }));
}

// --- Outbound messages ------------------------------------------------------
export function sendScreen(screen: Screen): void {
  post(NuiMsg.setScreen, screen);
}
export function sendInventory(state: InventoryState): void {
  post(NuiMsg.setInventory, state);
}
export function sendStash(state: InventoryState): void {
  post(NuiMsg.setStash, state);
}
export function sendZone(zone: ZoneStatus): void {
  post(NuiMsg.setZone, zone);
}
export function sendIdentity(identity: PlayerIdentity): void {
  post(NuiMsg.setIdentity, identity);
}
export function sendMarket(offers: MarketOffer[]): void {
  post(NuiMsg.setMarket, offers);
}
export function sendLeaderboard(entries: LeaderboardEntry[]): void {
  post(NuiMsg.setLeaderboard, entries);
}
export function sendProfile(profile: ProfileStats): void {
  post(NuiMsg.setProfile, profile);
}
export function sendLootEvents(events: LootEventState[]): void {
  post(NuiMsg.setLootEvents, events);
}
export function sendItems(items: ItemDef[]): void {
  post(NuiMsg.setItems, items);
}
export function sendAppearance(appearance: string | null): void {
  post(NuiMsg.setAppearance, appearance);
}
export function sendCrew(data: { crew: CrewInfo | null; crews: CrewSummary[] }): void {
  post(NuiMsg.setCrew, data);
}
export function sendFriends(list: FriendInfo[]): void {
  post(NuiMsg.setFriends, list);
}
export function sendNotify(type: 'info' | 'success' | 'error', message: string): void {
  post(NuiMsg.notify, { type, message });
}
/** Show/hide the in-world interaction prompt ("Press E to …"). */
export function sendPrompt(prompt: { key: string; label: string } | null): void {
  post(NuiMsg.setPrompt, prompt);
}

// --- Focus ------------------------------------------------------------------
export function setFocus(focus: boolean): void {
  SetNuiFocus(focus, focus);
}

export function isInventoryOpen(): boolean {
  return inventoryOpen;
}
export function setInventoryOpen(open: boolean): void {
  inventoryOpen = open;
  setFocus(open);
  post(NuiMsg.setInventoryOpen, open);
}
export function toggleInventory(): void {
  setInventoryOpen(!inventoryOpen);
}

// --- Inbound callbacks (NUI -> client) --------------------------------------
export interface NuiHandlers {
  onReady: () => void;
  onClose: () => void;
  onPlay: () => void;
  onDeploy: (zoneId: string) => void;
  onUseItem: (uid: string) => void;
  onMoveItem: (from: number, to: number) => void;
  onDropItem: (uid: string, quantity: number) => void;
  onBuyOffer: (id: string) => void;
  onCreateOffer: (uid: string, price: number, quantity: number) => void;
  onCancelOffer: (id: string) => void;
  onEditorEnter: () => void;
  onEditorExit: () => void;
  onEditorUpdate: (a: Appearance) => void;
  onEditorSave: (a: Appearance) => void;
  onEditorCam: (mode: string) => void;
  onEditorRotate: (deg: number) => void;
  onCreateCrew: (tag: string, name: string) => void;
  onJoinCrew: (tag: string) => void;
  onLeaveCrew: () => void;
  onRenameCrew: (name: string) => void;
  onKickMember: (memberName: string) => void;
  onAddFriend: (name: string) => void;
  onRemoveFriend: (id: string) => void;
  onSetName: (name: string) => void;
  onBuyRename: (name: string) => void;
  onStoreBuy: (entryId: string) => void;
  onStashDeposit: (uid: string, quantity: number) => void;
  onStashWithdraw: (uid: string, quantity: number) => void;
  onStashMove: (from: number, to: number) => void;
  onCraft: (recipeId: string) => void;
}

export function registerNuiCallbacks(h: NuiHandlers): void {
  const cb = (name: string, fn: (data: Record<string, unknown>) => void) => {
    RegisterNuiCallbackType(name);
    on(`__cfx_nui:${name}`, (data: Record<string, unknown>, done: (r: unknown) => void) => {
      fn(data ?? {});
      done({ ok: true });
    });
  };

  cb(NuiCb.ready, () => h.onReady());
  cb(NuiCb.close, () => {
    setInventoryOpen(false);
    h.onClose();
  });
  cb(NuiCb.play, () => h.onPlay());
  cb(NuiCb.deploy, (d) => {
    if (typeof d.zoneId === 'string') h.onDeploy(d.zoneId);
  });
  cb(NuiCb.useItem, (d) => {
    if (typeof d.uid === 'string') h.onUseItem(d.uid);
  });
  cb(NuiCb.moveItem, (d) => {
    if (typeof d.from === 'number' && typeof d.to === 'number') h.onMoveItem(d.from, d.to);
  });
  cb(NuiCb.dropItem, (d) => {
    if (typeof d.uid === 'string') {
      h.onDropItem(d.uid, typeof d.quantity === 'number' ? d.quantity : 1);
    }
  });
  cb(NuiCb.buyOffer, (d) => {
    if (typeof d.id === 'string') h.onBuyOffer(d.id);
  });
  cb(NuiCb.createOffer, (d) => {
    if (typeof d.uid === 'string' && typeof d.price === 'number') {
      h.onCreateOffer(d.uid, d.price, typeof d.quantity === 'number' ? d.quantity : 1);
    }
  });
  cb(NuiCb.cancelOffer, (d) => {
    if (typeof d.id === 'string') h.onCancelOffer(d.id);
  });
  cb(NuiCb.editorEnter, () => h.onEditorEnter());
  cb(NuiCb.editorExit, () => h.onEditorExit());
  cb(NuiCb.editorUpdate, (d) => h.onEditorUpdate(d as unknown as Appearance));
  cb(NuiCb.editorSave, (d) => h.onEditorSave(d as unknown as Appearance));
  cb(NuiCb.editorCam, (d) => {
    if (typeof d.mode === 'string') h.onEditorCam(d.mode);
  });
  cb(NuiCb.editorRotate, (d) => {
    if (typeof d.deg === 'number') h.onEditorRotate(d.deg);
  });
  cb(NuiCb.createCrew, (d) => {
    if (typeof d.tag === 'string' && typeof d.name === 'string') h.onCreateCrew(d.tag, d.name);
  });
  cb(NuiCb.joinCrew, (d) => {
    if (typeof d.tag === 'string') h.onJoinCrew(d.tag);
  });
  cb(NuiCb.leaveCrew, () => h.onLeaveCrew());
  cb(NuiCb.crewRename, (d) => {
    if (typeof d.name === 'string') h.onRenameCrew(d.name);
  });
  cb(NuiCb.crewKick, (d) => {
    if (typeof d.name === 'string') h.onKickMember(d.name);
  });
  cb(NuiCb.addFriend, (d) => {
    if (typeof d.name === 'string') h.onAddFriend(d.name);
  });
  cb(NuiCb.removeFriend, (d) => {
    if (typeof d.id === 'string') h.onRemoveFriend(d.id);
  });
  cb(NuiCb.setName, (d) => {
    if (typeof d.name === 'string') h.onSetName(d.name);
  });
  cb(NuiCb.buyRename, (d) => {
    if (typeof d.name === 'string') h.onBuyRename(d.name);
  });
  cb(NuiCb.storeBuy, (d) => {
    if (typeof d.id === 'string') h.onStoreBuy(d.id);
  });
  cb(NuiCb.stashDeposit, (d) => {
    if (typeof d.uid === 'string') {
      h.onStashDeposit(d.uid, typeof d.quantity === 'number' ? d.quantity : 0);
    }
  });
  cb(NuiCb.stashWithdraw, (d) => {
    if (typeof d.uid === 'string') {
      h.onStashWithdraw(d.uid, typeof d.quantity === 'number' ? d.quantity : 0);
    }
  });
  cb(NuiCb.stashMove, (d) => {
    if (typeof d.from === 'number' && typeof d.to === 'number') h.onStashMove(d.from, d.to);
  });
  cb(NuiCb.craft, (d) => {
    if (typeof d.recipeId === 'string') h.onCraft(d.recipeId);
  });
}
