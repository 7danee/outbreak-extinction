// One-off seeder: create the DB, run the schema, and insert all content
// (items, zones, loot, events) from the code defaults. Idempotent — safe to
// re-run; it truncates the game_* content tables first.
//
//   OBEXT_MYSQL="mysql://root@localhost:3306/outbreak" node tools/seed.cjs
import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';
import { ITEMS } from '../src/shared/items';
import {
  LOOT_EVENTS,
  LOOT_TABLES,
  WeaponItems,
  ZONES,
} from '../src/shared/config';

const uri = process.env.OBEXT_MYSQL || 'mysql://root@localhost:3306/outbreak';
const url = new URL(uri);
const database = decodeURIComponent(url.pathname.replace(/^\//, '')) || 'outbreak';

async function main() {
  const conn = await mysql.createConnection({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    multipleStatements: true,
  });

  console.log(`Connecting… creating database \`${database}\``);
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4`);
  await conn.query(`USE \`${database}\``);

  console.log('Running schema (sql/database.sql)…');
  const schema = readFileSync('sql/database.sql', 'utf8');
  await conn.query(schema);

  console.log('Clearing content tables…');
  const contentTables = [
    'game_loot_event_locations',
    'game_loot_events',
    'game_loot_table_entries',
    'game_loot_tables',
    'game_loot_points',
    'game_zone_spawns',
    'game_zones',
    'game_weapon_items',
    'game_items',
  ];
  for (const t of contentTables) await conn.query(`TRUNCATE TABLE \`${t}\``);

  const q = (sql: string, params: unknown[]) => conn.query(sql, params);

  console.log('Seeding items…');
  for (const it of Object.values(ITEMS)) {
    await q(
      `INSERT INTO game_items (id, label, category, weight, stackable, max_stack, has_durability, description)
       VALUES (?,?,?,?,?,?,?,?)`,
      [it.id, it.label, it.category, it.weight, it.stackable ? 1 : 0, it.maxStack, it.hasDurability ? 1 : 0, it.description ?? null],
    );
  }

  console.log('Seeding weapon items…');
  for (const [itemId, w] of Object.entries(WeaponItems)) {
    await q(
      `INSERT INTO game_weapon_items (item_id, weapon, ammo_item, base_ammo, max_ammo) VALUES (?,?,?,?,?)`,
      [itemId, w.weapon, w.ammoItem, w.baseAmmo, w.maxAmmo],
    );
  }

  console.log('Seeding zones, spawns & loot points…');
  for (const z of ZONES) {
    await q(
      `INSERT INTO game_zones (id, label, type, center_x, center_y, center_z, radius) VALUES (?,?,?,?,?,?,?)`,
      [z.id, z.label, z.type, z.center.x, z.center.y, z.center.z, z.radius],
    );
    for (const s of z.spawns ?? []) {
      await q(`INSERT INTO game_zone_spawns (zone_id, x, y, z, heading) VALUES (?,?,?,?,?)`, [z.id, s.x, s.y, s.z, s.heading]);
    }
    for (const p of z.lootPoints ?? []) {
      await q(
        `INSERT INTO game_loot_points (id, zone_id, x, y, z, loot_table, respawn) VALUES (?,?,?,?,?,?,?)`,
        [p.id, z.id, p.coords.x, p.coords.y, p.coords.z, p.lootTable, p.respawn],
      );
    }
  }

  console.log('Seeding loot tables…');
  for (const t of Object.values(LOOT_TABLES)) {
    await q(`INSERT INTO game_loot_tables (id, rolls) VALUES (?,?)`, [t.id, t.rolls]);
    for (const e of t.entries) {
      await q(
        `INSERT INTO game_loot_table_entries (table_id, item_id, min_qty, max_qty, chance) VALUES (?,?,?,?,?)`,
        [t.id, e.itemId, e.min, e.max, e.chance],
      );
    }
  }

  console.log('Seeding loot events…');
  for (const ev of LOOT_EVENTS) {
    await q(
      `INSERT INTO game_loot_events
        (id, label, first_delay_ms, interval_ms, duration_ms, loot_table, total_loots, per_player_cooldown_ms, blip_sprite, blip_color)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [ev.id, ev.label, ev.firstDelayMs, ev.intervalMs, ev.durationMs, ev.lootTable, ev.totalLoots, ev.perPlayerCooldownMs, ev.blipSprite, ev.blipColor],
    );
    for (const loc of ev.locations) {
      await q(`INSERT INTO game_loot_event_locations (event_id, x, y, z) VALUES (?,?,?,?)`, [ev.id, loc.x, loc.y, loc.z]);
    }
  }

  const [rows] = await conn.query(
    `SELECT
       (SELECT COUNT(*) FROM game_items) AS items,
       (SELECT COUNT(*) FROM game_zones) AS zones,
       (SELECT COUNT(*) FROM game_zone_spawns) AS spawns,
       (SELECT COUNT(*) FROM game_loot_points) AS loot_points,
       (SELECT COUNT(*) FROM game_loot_tables) AS loot_tables,
       (SELECT COUNT(*) FROM game_loot_table_entries) AS loot_entries,
       (SELECT COUNT(*) FROM game_loot_events) AS events,
       (SELECT COUNT(*) FROM game_loot_event_locations) AS event_locations`,
  );
  console.log('Seed complete:', (rows as unknown[])[0]);

  await conn.end();
}

main().catch((err) => {
  console.error('SEED FAILED:', err);
  process.exit(1);
});
