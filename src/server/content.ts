// Editable game content, loaded from the database (the source of truth).
//
// On first start (empty DB) the game_* tables are auto-seeded from the code
// defaults in shared/, so the server always has content. After that, edit the
// DB rows to change coords / loot / items without touching any code — a restart
// re-reads them. Without a database configured, the code defaults are used.
import type { RowDataPacket } from 'mysql2';
import {
  LOOT_EVENTS as DEFAULT_LOOT_EVENTS,
  LOOT_TABLES as DEFAULT_LOOT_TABLES,
  WeaponItems as DEFAULT_WEAPON_ITEMS,
  ZONES as DEFAULT_ZONES,
  type LootEventDef,
} from '../shared/config';
import { ITEMS as DEFAULT_ITEMS } from '../shared/items';
import type { ItemDef, LootTableDef, ZoneDef } from '../shared/types';
import { execute, isEnabled, query } from './db';

interface WeaponItem {
  weapon: string;
  ammoItem: string | null;
  baseAmmo: number;
  maxAmmo: number;
}

let items: Record<string, ItemDef> = {};
let weaponItems: Record<string, WeaponItem> = {};
let zones: ZoneDef[] = [];
let lootTables: Record<string, LootTableDef> = {};
let lootEvents: LootEventDef[] = [];

// ---------------------------------------------------------------------------
// Getters (server code reads content through these)
// ---------------------------------------------------------------------------
export function getItems(): ItemDef[] {
  return Object.values(items);
}
export function getItem(id: string): ItemDef | undefined {
  return items[id];
}
export function requireItem(id: string): ItemDef {
  const def = items[id];
  if (!def) throw new Error(`Unknown item id: ${id}`);
  return def;
}
export function getWeaponItem(id: string): WeaponItem | undefined {
  return weaponItems[id];
}
export function getZones(): ZoneDef[] {
  return zones;
}
export function getLootTable(id: string): LootTableDef | undefined {
  return lootTables[id];
}
export function getLootEvents(): LootEventDef[] {
  return lootEvents;
}

/** The subset of content that clients need (zones for detection, item catalogue). */
export function clientContent(): { zones: ZoneDef[]; items: ItemDef[] } {
  return { zones, items: Object.values(items) };
}

// ---------------------------------------------------------------------------
// Load from defaults (no DB / fallback)
// ---------------------------------------------------------------------------
function loadDefaults(): void {
  items = { ...DEFAULT_ITEMS };
  weaponItems = { ...DEFAULT_WEAPON_ITEMS };
  zones = DEFAULT_ZONES.map((z) => ({ ...z }));
  lootTables = { ...DEFAULT_LOOT_TABLES };
  lootEvents = DEFAULT_LOOT_EVENTS.map((e) => ({ ...e }));
}

// ---------------------------------------------------------------------------
// Seed the DB from code defaults (only when the content tables are empty)
// ---------------------------------------------------------------------------
async function seedFromDefaults(): Promise<void> {
  for (const it of Object.values(DEFAULT_ITEMS)) {
    await execute(
      `INSERT INTO game_items (id, label, category, weight, stackable, max_stack, has_durability, description)
       VALUES (?,?,?,?,?,?,?,?)`,
      [it.id, it.label, it.category, it.weight, it.stackable ? 1 : 0, it.maxStack, it.hasDurability ? 1 : 0, it.description ?? null],
    );
  }
  for (const [itemId, w] of Object.entries(DEFAULT_WEAPON_ITEMS)) {
    await execute(
      `INSERT INTO game_weapon_items (item_id, weapon, ammo_item, base_ammo, max_ammo) VALUES (?,?,?,?,?)`,
      [itemId, w.weapon, w.ammoItem, w.baseAmmo, w.maxAmmo],
    );
  }
  for (const z of DEFAULT_ZONES) {
    await execute(
      `INSERT INTO game_zones (id, label, type, center_x, center_y, center_z, radius) VALUES (?,?,?,?,?,?,?)`,
      [z.id, z.label, z.type, z.center.x, z.center.y, z.center.z, z.radius],
    );
    for (const s of z.spawns ?? []) {
      await execute(
        `INSERT INTO game_zone_spawns (zone_id, x, y, z, heading) VALUES (?,?,?,?,?)`,
        [z.id, s.x, s.y, s.z, s.heading],
      );
    }
    for (const p of z.lootPoints ?? []) {
      await execute(
        `INSERT INTO game_loot_points (id, zone_id, x, y, z, loot_table, respawn) VALUES (?,?,?,?,?,?,?)`,
        [p.id, z.id, p.coords.x, p.coords.y, p.coords.z, p.lootTable, p.respawn],
      );
    }
  }
  for (const t of Object.values(DEFAULT_LOOT_TABLES)) {
    await execute(`INSERT INTO game_loot_tables (id, rolls) VALUES (?,?)`, [t.id, t.rolls]);
    for (const e of t.entries) {
      await execute(
        `INSERT INTO game_loot_table_entries (table_id, item_id, min_qty, max_qty, chance) VALUES (?,?,?,?,?)`,
        [t.id, e.itemId, e.min, e.max, e.chance],
      );
    }
  }
  for (const ev of DEFAULT_LOOT_EVENTS) {
    await execute(
      `INSERT INTO game_loot_events
        (id, label, first_delay_ms, interval_ms, duration_ms, loot_table, total_loots, per_player_cooldown_ms, blip_sprite, blip_color)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [ev.id, ev.label, ev.firstDelayMs, ev.intervalMs, ev.durationMs, ev.lootTable, ev.totalLoots, ev.perPlayerCooldownMs, ev.blipSprite, ev.blipColor],
    );
    for (const loc of ev.locations) {
      await execute(
        `INSERT INTO game_loot_event_locations (event_id, x, y, z) VALUES (?,?,?,?)`,
        [ev.id, loc.x, loc.y, loc.z],
      );
    }
  }
  console.log('^2[outbreak-extinction]^7 seeded content tables from defaults.');
}

// ---------------------------------------------------------------------------
// Load from DB
// ---------------------------------------------------------------------------
interface ItemRow extends RowDataPacket {
  id: string; label: string; category: string; weight: number;
  stackable: number; max_stack: number; has_durability: number; description: string | null;
}
interface WeaponRow extends RowDataPacket {
  item_id: string; weapon: string; ammo_item: string | null; base_ammo: number; max_ammo: number;
}
interface ZoneRow extends RowDataPacket {
  id: string; label: string; type: string;
  center_x: number; center_y: number; center_z: number; radius: number;
}
interface SpawnRow extends RowDataPacket {
  zone_id: string; x: number; y: number; z: number; heading: number;
}
interface LootPointRow extends RowDataPacket {
  id: string; zone_id: string; x: number; y: number; z: number; loot_table: string; respawn: number;
}
interface LootTableRow extends RowDataPacket {
  id: string; rolls: number;
}
interface LootEntryRow extends RowDataPacket {
  table_id: string; item_id: string; min_qty: number; max_qty: number; chance: number;
}
interface EventRow extends RowDataPacket {
  id: string; label: string; first_delay_ms: number; interval_ms: number; duration_ms: number;
  loot_table: string; total_loots: number; per_player_cooldown_ms: number; blip_sprite: number; blip_color: number;
}
interface EventLocRow extends RowDataPacket {
  event_id: string; x: number; y: number; z: number;
}

async function loadFromDb(): Promise<void> {
  const itemRows = await query<ItemRow>('SELECT * FROM game_items');
  items = {};
  for (const r of itemRows) {
    items[r.id] = {
      id: r.id,
      label: r.label,
      category: r.category as ItemDef['category'],
      weight: r.weight,
      stackable: !!r.stackable,
      maxStack: r.max_stack,
      hasDurability: !!r.has_durability,
      description: r.description ?? undefined,
    };
  }

  // Additive merge: code-defined items that aren't in the DB yet (e.g. new
  // vehicles) stay available without forcing a re-seed. The DB stays the source
  // of truth for anything it DOES define.
  for (const [id, def] of Object.entries(DEFAULT_ITEMS)) {
    if (!items[id]) items[id] = { ...def };
  }

  const weaponRows = await query<WeaponRow>('SELECT * FROM game_weapon_items');
  weaponItems = {};
  for (const r of weaponRows) {
    weaponItems[r.item_id] = {
      weapon: r.weapon,
      ammoItem: r.ammo_item,
      baseAmmo: r.base_ammo,
      maxAmmo: r.max_ammo,
    };
  }
  for (const [id, w] of Object.entries(DEFAULT_WEAPON_ITEMS)) {
    if (!weaponItems[id]) weaponItems[id] = { ...w };
  }

  const zoneRows = await query<ZoneRow>('SELECT * FROM game_zones');
  const spawnRows = await query<SpawnRow>('SELECT * FROM game_zone_spawns');
  const lootPointRows = await query<LootPointRow>('SELECT * FROM game_loot_points');
  zones = zoneRows.map((z) => ({
    id: z.id,
    label: z.label,
    type: z.type as ZoneDef['type'],
    center: { x: z.center_x, y: z.center_y, z: z.center_z },
    radius: z.radius,
    spawns: spawnRows
      .filter((s) => s.zone_id === z.id)
      .map((s) => ({ x: s.x, y: s.y, z: s.z, heading: s.heading })),
    lootPoints: lootPointRows
      .filter((p) => p.zone_id === z.id)
      .map((p) => ({
        id: p.id,
        coords: { x: p.x, y: p.y, z: p.z },
        lootTable: p.loot_table,
        respawn: p.respawn,
      })),
  }));

  const tableRows = await query<LootTableRow>('SELECT * FROM game_loot_tables');
  const entryRows = await query<LootEntryRow>('SELECT * FROM game_loot_table_entries');
  lootTables = {};
  for (const t of tableRows) {
    lootTables[t.id] = {
      id: t.id,
      rolls: t.rolls,
      entries: entryRows
        .filter((e) => e.table_id === t.id)
        .map((e) => ({ itemId: e.item_id, min: e.min_qty, max: e.max_qty, chance: e.chance })),
    };
  }

  const eventRows = await query<EventRow>('SELECT * FROM game_loot_events');
  const locRows = await query<EventLocRow>('SELECT * FROM game_loot_event_locations');
  lootEvents = eventRows.map((e) => ({
    id: e.id,
    label: e.label,
    firstDelayMs: e.first_delay_ms,
    intervalMs: e.interval_ms,
    durationMs: e.duration_ms,
    lootTable: e.loot_table,
    totalLoots: e.total_loots,
    perPlayerCooldownMs: e.per_player_cooldown_ms,
    blipSprite: e.blip_sprite,
    blipColor: e.blip_color,
    locations: locRows.filter((l) => l.event_id === e.id).map((l) => ({ x: l.x, y: l.y, z: l.z })),
  }));
}

interface CountRow extends RowDataPacket {
  n: number;
}

/** Load all content. Call once at resource start, after initDatabase(). */
export async function loadContent(): Promise<void> {
  if (!isEnabled()) {
    loadDefaults();
    console.log('^3[outbreak-extinction]^7 content loaded from code defaults (no DB).');
    return;
  }

  const countRows = await query<CountRow>('SELECT COUNT(*) AS n FROM game_items');
  const count = countRows[0]?.n ?? 0;
  if (count === 0) {
    await seedFromDefaults();
  }
  await loadFromDb();
  console.log(
    `^2[outbreak-extinction]^7 content loaded from DB: ${zones.length} zones, ${Object.keys(items).length} items, ${lootEvents.length} events.`,
  );
}
