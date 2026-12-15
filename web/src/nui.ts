// NUI <-> client bridge for the React app.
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
} from '@shared/types';

declare global {
  interface Window {
    GetParentResourceName?: () => string;
  }
}

/** True when running inside the FiveM CEF browser (not a dev browser). */
export const IN_GAME = typeof window.GetParentResourceName === 'function';

const RESOURCE = IN_GAME ? window.GetParentResourceName!() : 'outbreak-extinction';

/** Call a registered NUI callback on the client. No-op (logs) in dev. */
export async function fetchNui<T = unknown>(callback: string, data?: unknown): Promise<T | null> {
  if (!IN_GAME) {
    // eslint-disable-next-line no-console
    console.info('[nui:dev] fetchNui', callback, data);
    return null;
  }
  try {
    const res = await fetch(`https://${RESOURCE}/${callback}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(data ?? {}),
    });
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// ---- Inbound messages from the client -------------------------------------
export type NuiEvent =
  | { action: 'setScreen'; payload: Screen }
  | { action: 'setInventory'; payload: InventoryState }
  | { action: 'setStash'; payload: InventoryState }
  | { action: 'setZone'; payload: ZoneStatus }
  | { action: 'setInventoryOpen'; payload: boolean }
  | { action: 'setIdentity'; payload: PlayerIdentity }
  | { action: 'setMarket'; payload: MarketOffer[] }
  | { action: 'setLeaderboard'; payload: LeaderboardEntry[] }
  | { action: 'setProfile'; payload: ProfileStats }
  | { action: 'setLootEvents'; payload: LootEventState[] }
  | { action: 'setItems'; payload: ItemDef[] }
  | { action: 'setAppearance'; payload: string | null }
  | { action: 'setCrew'; payload: { crew: CrewInfo | null; crews: CrewSummary[] } }
  | { action: 'setFriends'; payload: FriendInfo[] }
  | { action: 'setPrompt'; payload: { key: string; label: string } | null }
  | { action: 'notify'; payload: { type: 'info' | 'success' | 'error'; message: string } };

type Handler = (evt: NuiEvent) => void;

const handlers = new Set<Handler>();

export function onNuiMessage(handler: Handler): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

window.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as NuiEvent | undefined;
  if (!data || typeof data.action !== 'string') return;
  for (const h of handlers) h(data);
});
