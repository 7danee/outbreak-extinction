// Loot rolling + server-side validation of loot attempts.
import { LootConfig } from '../shared/config';
import type { LootPointDef, LootTableDef } from '../shared/types';
import { getLootTable as contentLootTable, getZones } from './content';

export interface RolledItem {
  itemId: string;
  quantity: number;
}

/** Roll a loot table into a list of concrete item grants. */
export function rollLootTable(table: LootTableDef): RolledItem[] {
  const totalWeight = table.entries.reduce((sum, e) => sum + e.chance, 0);
  const out: RolledItem[] = [];

  for (let i = 0; i < table.rolls; i++) {
    let roll = Math.random() * totalWeight;
    for (const entry of table.entries) {
      roll -= entry.chance;
      if (roll <= 0) {
        const span = entry.max - entry.min;
        const quantity = entry.min + Math.floor(Math.random() * (span + 1));
        out.push({ itemId: entry.itemId, quantity });
        break;
      }
    }
  }
  return out;
}

/** Find a loot point definition by id (across all zones). */
export function findLootPoint(lootPointId: string): LootPointDef | undefined {
  for (const zone of getZones()) {
    const point = zone.lootPoints?.find((p) => p.id === lootPointId);
    if (point) return point;
  }
  return undefined;
}

export function getLootTable(id: string): LootTableDef | undefined {
  return contentLootTable(id);
}

/** Track last-looted timestamps per (source? global) — global respawn per point. */
const lastLooted = new Map<string, number>();

export function isOnCooldown(point: LootPointDef): number {
  const last = lastLooted.get(point.id);
  if (last === undefined) return 0;
  const elapsed = (Date.now() - last) / 1000;
  const remaining = point.respawn - elapsed;
  return remaining > 0 ? Math.ceil(remaining) : 0;
}

export function markLooted(point: LootPointDef): void {
  lastLooted.set(point.id, Date.now());
}

/** Server-side distance check to defeat spoofed loot requests. */
export function isWithinReach(
  point: LootPointDef,
  coords: { x: number; y: number; z: number },
): boolean {
  const dx = point.coords.x - coords.x;
  const dy = point.coords.y - coords.y;
  const dz = point.coords.z - coords.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  // Allow a little slack over the client interact distance for latency.
  return dist <= LootConfig.interactDistance + 2.5;
}
