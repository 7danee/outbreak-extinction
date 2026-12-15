// Bundled MySQL layer (mysql2). Fully standalone — no external resource.
//
// Configure in server.cfg with ONE convar, e.g.:
//   set obext_mysql "mysql://user:password@127.0.0.1:3306/outbreak"
//
// If the convar is missing or the connection fails, the resource keeps running
// in memory-only mode (no persistence) so the server never hard-crashes.
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';

let pool: Pool | null = null;
let enabled = false;

export function isEnabled(): boolean {
  return enabled;
}

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS players (
     identifier         VARCHAR(64) NOT NULL PRIMARY KEY,
     name               VARCHAR(64) NOT NULL,
     level              INT NOT NULL DEFAULT 1,
     xp                 INT NOT NULL DEFAULT 0,
     prestige           INT NOT NULL DEFAULT 0,
     extinction_points  INT NOT NULL DEFAULT 0,
     cash               BIGINT NOT NULL DEFAULT 5000,
     gcoins             INT NOT NULL DEFAULT 0,
     crew               VARCHAR(32) NULL,
     kills              INT NOT NULL DEFAULT 0,
     deaths             INT NOT NULL DEFAULT 0,
     kills_redzone      INT NOT NULL DEFAULT 0,
     kills_darkzone     INT NOT NULL DEFAULT 0,
     zombie_kills       INT NOT NULL DEFAULT 0,
     playtime_minutes   INT NOT NULL DEFAULT 0,
     badges             JSON NOT NULL,
     appearance         TEXT NULL,
     friends            JSON NULL,
     discord_id         VARCHAR(32) NULL,
     discord_avatar     VARCHAR(255) NULL,
     created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
   )`,
  `CREATE TABLE IF NOT EXISTS inventories (
     identifier  VARCHAR(64) NOT NULL PRIMARY KEY,
     slots       JSON NOT NULL,
     updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
   )`,
  `CREATE TABLE IF NOT EXISTS stashes (
     identifier  VARCHAR(64) NOT NULL PRIMARY KEY,
     slots       JSON NOT NULL,
     updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
   )`,
  `CREATE TABLE IF NOT EXISTS crews (
     tag        VARCHAR(16) NOT NULL PRIMARY KEY,
     name       VARCHAR(48) NOT NULL,
     owner_id   VARCHAR(64) NOT NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
   )`,
  `CREATE TABLE IF NOT EXISTS market_offers (
     id           VARCHAR(64) NOT NULL PRIMARY KEY,
     seller_id    VARCHAR(64) NOT NULL,
     seller_name  VARCHAR(64) NOT NULL,
     item_id      VARCHAR(64) NOT NULL,
     quantity     INT NOT NULL,
     price        BIGINT NOT NULL,
     durability   INT NULL,
     created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX idx_seller (seller_id)
   )`,

  // ---- Content tables (editable game data — coords, loot, items) ----
  `CREATE TABLE IF NOT EXISTS game_items (
     id             VARCHAR(64) NOT NULL PRIMARY KEY,
     label          VARCHAR(64) NOT NULL,
     category       VARCHAR(16) NOT NULL,
     weight         INT NOT NULL,
     stackable      TINYINT(1) NOT NULL DEFAULT 0,
     max_stack      INT NOT NULL DEFAULT 1,
     has_durability TINYINT(1) NOT NULL DEFAULT 0,
     description    TEXT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS game_weapon_items (
     item_id    VARCHAR(64) NOT NULL PRIMARY KEY,
     weapon     VARCHAR(48) NOT NULL,
     ammo_item  VARCHAR(64) NULL,
     base_ammo  INT NOT NULL DEFAULT 0,
     max_ammo   INT NOT NULL DEFAULT 250
   )`,
  `CREATE TABLE IF NOT EXISTS game_zones (
     id       VARCHAR(64) NOT NULL PRIMARY KEY,
     label    VARCHAR(96) NOT NULL,
     type     VARCHAR(16) NOT NULL,
     center_x DOUBLE NOT NULL,
     center_y DOUBLE NOT NULL,
     center_z DOUBLE NOT NULL,
     radius   DOUBLE NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS game_zone_spawns (
     id      INT AUTO_INCREMENT PRIMARY KEY,
     zone_id VARCHAR(64) NOT NULL,
     x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL, heading DOUBLE NOT NULL,
     INDEX idx_zone (zone_id)
   )`,
  `CREATE TABLE IF NOT EXISTS game_loot_points (
     id         VARCHAR(64) NOT NULL PRIMARY KEY,
     zone_id    VARCHAR(64) NOT NULL,
     x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL,
     loot_table VARCHAR(64) NOT NULL,
     respawn    INT NOT NULL,
     INDEX idx_zone (zone_id)
   )`,
  `CREATE TABLE IF NOT EXISTS game_loot_tables (
     id    VARCHAR(64) NOT NULL PRIMARY KEY,
     rolls INT NOT NULL DEFAULT 1
   )`,
  `CREATE TABLE IF NOT EXISTS game_loot_table_entries (
     id       INT AUTO_INCREMENT PRIMARY KEY,
     table_id VARCHAR(64) NOT NULL,
     item_id  VARCHAR(64) NOT NULL,
     min_qty  INT NOT NULL,
     max_qty  INT NOT NULL,
     chance   INT NOT NULL,
     INDEX idx_table (table_id)
   )`,
  `CREATE TABLE IF NOT EXISTS game_loot_events (
     id                     VARCHAR(64) NOT NULL PRIMARY KEY,
     label                  VARCHAR(64) NOT NULL,
     first_delay_ms         INT NOT NULL,
     interval_ms            INT NOT NULL,
     duration_ms            INT NOT NULL,
     loot_table             VARCHAR(64) NOT NULL,
     total_loots            INT NOT NULL,
     per_player_cooldown_ms INT NOT NULL,
     blip_sprite            INT NOT NULL,
     blip_color             INT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS game_loot_event_locations (
     id       INT AUTO_INCREMENT PRIMARY KEY,
     event_id VARCHAR(64) NOT NULL,
     x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL,
     INDEX idx_event (event_id)
   )`,
];

/** Connect + migrate. Safe to call once at resource start. */
/** Idempotent ALTERs for schemas created before a column was added. */
const MIGRATIONS: string[] = [
  'ALTER TABLE players ADD COLUMN appearance TEXT NULL',
  'ALTER TABLE players ADD COLUMN friends JSON NULL',
  'ALTER TABLE players ADD COLUMN discord_id VARCHAR(32) NULL',
  'ALTER TABLE players ADD COLUMN discord_avatar VARCHAR(255) NULL',
  'ALTER TABLE players ADD COLUMN name_locked TINYINT(1) NOT NULL DEFAULT 0',
  'ALTER TABLE players ADD COLUMN equipped_weapons JSON NULL',
];

/** Create the target database if it doesn't exist yet (zero-setup first run). */
async function ensureDatabaseExists(uri: string): Promise<void> {
  const url = new URL(uri);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database) return;

  const admin = await mysql.createConnection({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  });
  try {
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${database.replace(/`/g, '')}\``);
  } finally {
    await admin.end();
  }
}

export async function initDatabase(): Promise<void> {
  const uri = (GetConvar('obext_mysql', '') || '').trim();
  if (!uri) {
    console.log(
      '^3[outbreak-extinction]^7 no `obext_mysql` convar set — running WITHOUT persistence (memory only).',
    );
    return;
  }

  try {
    await ensureDatabaseExists(uri);
    pool = mysql.createPool(uri);
    // Probe the connection early so we fail fast with a clear message.
    const conn = await pool.getConnection();
    conn.release();

    for (const stmt of SCHEMA) {
      await pool.query(stmt);
    }

    // Idempotent migrations for DBs created before a column existed.
    for (const stmt of MIGRATIONS) {
      try {
        await pool.query(stmt);
      } catch {
        /* column already exists — ignore */
      }
    }

    enabled = true;
    console.log('^2[outbreak-extinction]^7 MySQL connected — persistence enabled.');
  } catch (err) {
    enabled = false;
    pool = null;
    console.log(
      `^1[outbreak-extinction]^7 MySQL init failed — falling back to memory only. ${String(err)}`,
    );
  }
}

/** Run a query, returning typed rows. Returns [] when persistence is disabled. */
export async function query<T extends RowDataPacket>(
  sql: string,
  params?: unknown[],
): Promise<T[]> {
  if (!pool) return [];
  const [rows] = await pool.query<T[]>(sql, params);
  return rows;
}

/** Run a write statement (INSERT/UPDATE/DELETE). No-op when disabled. */
export async function execute(sql: string, params?: unknown[]): Promise<void> {
  if (!pool) return;
  await pool.query(sql, params);
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    enabled = false;
  }
}
