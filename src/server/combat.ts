// Server-side kill arbiter. Kill *reports* come from the victim's client, but
// the server decides whether to credit them — using data only it can trust:
// live player positions, connection state and timing.
import type { ZoneType } from '../shared/types';

/** Max plausible distance (m) between killer and victim at time of death. */
const MAX_KILL_DISTANCE = 300;
/** Minimum time between two credited kills for one killer (anti-farm). */
const MIN_KILL_INTERVAL_MS = 350;

const lastKillAt = new Map<number, number>();

export type KillVerdict = 'ok' | 'no-killer' | 'safe-zone' | 'not-connected' | 'too-far' | 'rate-limited';

function isConnected(serverId: number): boolean {
  const name = GetPlayerName(String(serverId));
  return name !== null && name !== '';
}

function coords(src: number): { x: number; y: number; z: number } {
  const [x, y, z] = GetEntityCoords(GetPlayerPed(String(src)));
  return { x, y, z };
}

function distance(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Decide whether `killer` should be credited for killing `victim`.
 * Returns 'ok' when the kill is credited (side effect: records the timestamp).
 */
export function creditKillIfValid(victim: number, killer: number, zone: ZoneType): KillVerdict {
  if (killer <= 0 || killer === victim) return 'no-killer';
  if (zone === 'safe') return 'safe-zone';
  if (!isConnected(killer)) return 'not-connected';

  if (distance(coords(killer), coords(victim)) > MAX_KILL_DISTANCE) return 'too-far';

  const now = Date.now();
  if (now - (lastKillAt.get(killer) ?? 0) < MIN_KILL_INTERVAL_MS) return 'rate-limited';
  lastKillAt.set(killer, now);
  return 'ok';
}

export function clearKillState(src: number): void {
  lastKillAt.delete(src);
}
