// Timed, contested loot events (airdrop / cargo ship). Server-authoritative:
// schedules spawns, expires them, and validates each contested loot pull.
import { type LootEventDef } from '../shared/config';
import { Net } from '../shared/events';
import type { LootEventState } from '../shared/types';
import { getItem, getLootEvents } from './content';
import { getLootTable, rollLootTable } from './loot';
import { ensurePlayer, markDirty } from './players';
import { awardExtinctionPoints, awardXp } from './progression';

interface ActiveEvent {
  def: LootEventDef;
  x: number;
  y: number;
  z: number;
  endsAt: number;
  remaining: number;
  lastLootByIdentifier: Map<string, number>;
}

const active = new Map<string, ActiveEvent>();
const nextAt = new Map<string, number>();

function serverCoords(src: number): { x: number; y: number; z: number } {
  const ped = GetPlayerPed(String(src));
  const [x, y, z] = GetEntityCoords(ped);
  return { x, y, z };
}

function notify(src: number, type: 'info' | 'success' | 'error', message: string): void {
  emitNet(Net.notify, src, { type, message });
}

export function snapshot(): LootEventState[] {
  return getLootEvents().map((def) => {
    const ev = active.get(def.id);
    return {
      id: def.id,
      label: def.label,
      active: !!ev,
      x: ev?.x ?? 0,
      y: ev?.y ?? 0,
      z: ev?.z ?? 0,
      endsAt: ev?.endsAt ?? 0,
      nextAt: nextAt.get(def.id) ?? 0,
      remaining: ev?.remaining ?? 0,
      blipSprite: def.blipSprite,
      blipColor: def.blipColor,
    };
  });
}

export function broadcastLootEvents(): void {
  emitNet(Net.lootEventSync, -1, snapshot());
}

function spawn(def: LootEventDef): void {
  const loc = def.locations[Math.floor(Math.random() * def.locations.length)];
  active.set(def.id, {
    def,
    x: loc.x,
    y: loc.y,
    z: loc.z,
    endsAt: Date.now() + def.durationMs,
    remaining: def.totalLoots,
    lastLootByIdentifier: new Map(),
  });
  emitNet(Net.notify, -1, { type: 'info', message: `${def.label} incoming — check your map!` });
}

function endEvent(id: string): void {
  const ev = active.get(id);
  if (!ev) return;
  active.delete(id);
  nextAt.set(id, Date.now() + ev.def.intervalMs);
}

function tick(): void {
  const now = Date.now();
  let changed = false;

  for (const def of getLootEvents()) {
    const ev = active.get(def.id);
    if (!ev) {
      if ((nextAt.get(def.id) ?? Infinity) <= now) {
        spawn(def);
        changed = true;
      }
    } else if (now >= ev.endsAt) {
      endEvent(def.id);
      changed = true;
    }
  }

  if (changed) broadcastLootEvents();
}

export function lootEvent(src: number, eventId: string): void {
  const ev = active.get(eventId);
  if (!ev) {
    notify(src, 'error', 'That drop is no longer active.');
    return;
  }

  void (async () => {
    const p = await ensurePlayer(src);
    const c = serverCoords(src);
    const dx = ev.x - c.x;
    const dy = ev.y - c.y;
    const dz = ev.z - c.z;
    if (Math.sqrt(dx * dx + dy * dy + dz * dz) > 6.0) {
      notify(src, 'error', 'You are too far from the drop.');
      return;
    }

    const now = Date.now();
    const last = ev.lastLootByIdentifier.get(p.identifier) ?? 0;
    if (now - last < ev.def.perPlayerCooldownMs) {
      notify(src, 'error', 'Slow down — the crate is still locked for you.');
      return;
    }
    if (ev.remaining <= 0) {
      notify(src, 'error', 'This drop has been picked clean.');
      return;
    }

    const table = getLootTable(ev.def.lootTable);
    if (!table) return;

    const rolled = rollLootTable(table);
    const granted: { itemId: string; quantity: number }[] = [];
    for (const r of rolled) {
      const notFit = p.inventory.add(r.itemId, r.quantity);
      const got = r.quantity - notFit;
      if (got > 0) granted.push({ itemId: r.itemId, quantity: got });
    }

    ev.remaining -= 1;
    ev.lastLootByIdentifier.set(p.identifier, now);
    markDirty(src);
    emitNet(Net.inventorySync, src, p.inventory.toState());

    if (granted.length === 0) {
      notify(src, 'error', 'Your inventory is full!');
    } else {
      const summary = granted
        .map((g) => `${g.quantity}x ${getItem(g.itemId)?.label ?? g.itemId}`)
        .join(', ');
      notify(src, 'success', `${ev.def.label}: ${summary}`);
      void awardXp(src, 40, 'airdrop');
      void awardExtinctionPoints(src, 10);
    }

    if (ev.remaining <= 0) endEvent(eventId);
    broadcastLootEvents();
  })();
}

export function startLootEvents(): void {
  for (const def of getLootEvents()) {
    nextAt.set(def.id, Date.now() + def.firstDelayMs);
  }
  setInterval(tick, 1000);
}
