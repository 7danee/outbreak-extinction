-- ============================================================
-- Outbreak Extinction — database schema
--
-- The server auto-creates these tables on first start (see src/server/db.ts)
-- and auto-seeds the game_* content tables from the code defaults, so running
-- this file manually is OPTIONAL. It is provided for reference and for setting
-- the database up ahead of time.
--
-- After the first start the game_* tables hold all editable content
-- (coords, spawns, loot, items, events) — edit the ROWS to change the game
-- without touching any code, then restart the resource.
-- ============================================================

-- CREATE DATABASE IF NOT EXISTS outbreak CHARACTER SET utf8mb4;
-- USE outbreak;

-- ---- Player data ----
CREATE TABLE IF NOT EXISTS players (
  identifier         VARCHAR(64) NOT NULL PRIMARY KEY,
  name               VARCHAR(64) NOT NULL,
  name_locked        TINYINT(1) NOT NULL DEFAULT 0,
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
  equipped_weapons   JSON NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventories (
  identifier  VARCHAR(64) NOT NULL PRIMARY KEY,
  slots       JSON NOT NULL,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Persistent locker (never lost on death)
CREATE TABLE IF NOT EXISTS stashes (
  identifier  VARCHAR(64) NOT NULL PRIMARY KEY,
  slots       JSON NOT NULL,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS market_offers (
  id           VARCHAR(64) NOT NULL PRIMARY KEY,
  seller_id    VARCHAR(64) NOT NULL,
  seller_name  VARCHAR(64) NOT NULL,
  item_id      VARCHAR(64) NOT NULL,
  quantity     INT NOT NULL,
  price        BIGINT NOT NULL,
  durability   INT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_seller (seller_id)
);

CREATE TABLE IF NOT EXISTS crews (
  tag        VARCHAR(16) NOT NULL PRIMARY KEY,
  name       VARCHAR(48) NOT NULL,
  owner_id   VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- Editable game content ----
CREATE TABLE IF NOT EXISTS game_items (
  id             VARCHAR(64) NOT NULL PRIMARY KEY,
  label          VARCHAR(64) NOT NULL,
  category       VARCHAR(16) NOT NULL,           -- weapon|ammo|equipment|vehicle|misc
  weight         INT NOT NULL,                   -- grams per unit
  stackable      TINYINT(1) NOT NULL DEFAULT 0,
  max_stack      INT NOT NULL DEFAULT 1,
  has_durability TINYINT(1) NOT NULL DEFAULT 0,
  description    TEXT NULL
);

CREATE TABLE IF NOT EXISTS game_weapon_items (
  item_id    VARCHAR(64) NOT NULL PRIMARY KEY,   -- references game_items.id
  weapon     VARCHAR(48) NOT NULL,               -- GTA weapon name, e.g. WEAPON_PISTOL
  ammo_item  VARCHAR(64) NULL,                   -- which ammo item feeds it
  base_ammo  INT NOT NULL DEFAULT 0,
  max_ammo   INT NOT NULL DEFAULT 250
);

CREATE TABLE IF NOT EXISTS game_zones (
  id       VARCHAR(64) NOT NULL PRIMARY KEY,
  label    VARCHAR(96) NOT NULL,
  type     VARCHAR(16) NOT NULL,                 -- safe|redzone|darkzone
  center_x DOUBLE NOT NULL,
  center_y DOUBLE NOT NULL,
  center_z DOUBLE NOT NULL,
  radius   DOUBLE NOT NULL
);

CREATE TABLE IF NOT EXISTS game_zone_spawns (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  zone_id VARCHAR(64) NOT NULL,
  x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL, heading DOUBLE NOT NULL,
  INDEX idx_zone (zone_id)
);

CREATE TABLE IF NOT EXISTS game_loot_points (
  id         VARCHAR(64) NOT NULL PRIMARY KEY,
  zone_id    VARCHAR(64) NOT NULL,
  x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL,
  loot_table VARCHAR(64) NOT NULL,
  respawn    INT NOT NULL,                       -- seconds
  INDEX idx_zone (zone_id)
);

CREATE TABLE IF NOT EXISTS game_loot_tables (
  id    VARCHAR(64) NOT NULL PRIMARY KEY,
  rolls INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS game_loot_table_entries (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  table_id VARCHAR(64) NOT NULL,
  item_id  VARCHAR(64) NOT NULL,
  min_qty  INT NOT NULL,
  max_qty  INT NOT NULL,
  chance   INT NOT NULL,                         -- relative weight
  INDEX idx_table (table_id)
);

CREATE TABLE IF NOT EXISTS game_loot_events (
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
);

CREATE TABLE IF NOT EXISTS game_loot_event_locations (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(64) NOT NULL,
  x DOUBLE NOT NULL, y DOUBLE NOT NULL, z DOUBLE NOT NULL,
  INDEX idx_event (event_id)
);
