// Gameplay configuration for the core loop. Everything tunable lives here.
import type { LootTableDef, ZoneDef } from './types';

export const InventoryConfig = {
  maxSlots: 24,
  /** Base carry weight in grams (30 kg). */
  maxWeight: 30_000,
  /** Starting kit granted on first spawn (itemId -> quantity). */
  startingKit: {
    weapon_pistol: 1,
    ammo_pistol: 60,
    bandage: 3,
    water_bottle: 1,
    canned_food: 1,
  } as Record<string, number>,
} as const;

export const StashConfig = {
  /** A big safe locker in the lobby. Items here are NEVER lost on death. */
  maxSlots: 100,
  /** Effectively unlimited weight (5000 kg) — it's a storage locker. */
  maxWeight: 5_000_000,
} as const;

export const ZoneConfig = {
  /** How often (ms) the client re-evaluates which zone it is in. */
  pollInterval: 750,
  /** Meters of hysteresis so borders don't flicker. */
  exitPadding: 8,
} as const;

export const LootConfig = {
  /** Meters within which a player can interact with a loot point. */
  interactDistance: 2.0,
} as const;

export const MarketConfig = {
  /** Cut taken from the seller's proceeds (0.05 = 5%). */
  taxRate: 0.05,
  /** Max active offers a single player may have. */
  maxOffersPerPlayer: 12,
  minPrice: 1,
  maxPrice: 10_000_000,
} as const;

export const ZombieConfig = {
  /** Max zombies alive around a single player at once. */
  maxAlive: 12,
  /** How often (ms) the manager ticks (spawn checks + cleanup + kill detect). */
  tickMs: 500,
  /** Attempt a spawn every N ticks. */
  spawnEveryTicks: 3,
  /** Ring around the player where zombies appear (meters). */
  spawnMinDist: 25,
  spawnMaxDist: 70,
  /** Remove zombies further than this from the player (meters). */
  despawnDist: 130,
  health: 180,
  /** Ambient ped models used as zombies (base-game, always available). */
  models: [
    'a_m_y_methhead_01',
    'a_m_m_tramp_01',
    'a_m_m_hillbilly_01',
    'g_m_y_lost_01',
    'a_m_m_farmer_01',
  ],
  /** Shambling walk clipset. */
  walkClipset: 'move_m@drunk@verydrunk',
} as const;

/**
 * Maps weapon *items* to their real GTA weapon + which ammo item feeds them.
 * Equipping pulls ammo from the matching inventory item, plus a base magazine.
 */
export const WeaponItems: Record<
  string,
  { weapon: string; ammoItem: string | null; baseAmmo: number; maxAmmo: number }
> = {
  weapon_pistol: { weapon: 'WEAPON_PISTOL', ammoItem: 'ammo_pistol', baseAmmo: 12, maxAmmo: 250 },
  weapon_smg: { weapon: 'WEAPON_SMG', ammoItem: 'ammo_rifle', baseAmmo: 30, maxAmmo: 250 },
  weapon_carbine: { weapon: 'WEAPON_CARBINERIFLE', ammoItem: 'ammo_rifle', baseAmmo: 30, maxAmmo: 250 },
};

export const ProgressionConfig = {
  maxLevel: 100,
  /** XP to go from level 1 -> 2. */
  baseXp: 1000,
  /** Extra XP required per level above 1 (linear curve). */
  xpPerLevelStep: 500,

  // XP rewards
  xpPerLoot: 25,
  xpPerZombieKill: 15,
  xpPerPlayerKill: 100,
  xpPerPlayerKillDarkzone: 160,

  // Extinction Points (leaderboard score) rewards
  epPerLoot: 5,
  epPerZombieKill: 5,
  epPerPlayerKill: 50,
  epPerPlayerKillDarkzone: 80,

  /** Cash granted per level gained. */
  cashPerLevelUp: 750,

  // G-Coins (Outstore currency) — earned by playing, spent in the Outstore.
  /** G-Coins a brand-new player starts with. */
  starterGcoins: 500,
  gcoinsPerLevelUp: 150,
  gcoinsPerLoot: 2,
  gcoinsPerZombieKill: 2,
  gcoinsPerPlayerKill: 15,
  gcoinsPerPlayerKillDarkzone: 25,
} as const;

// ---------------------------------------------------------------------------
// Zones — circular areas placed on the Los Santos map.
// ---------------------------------------------------------------------------
export const ZONES: ZoneDef[] = [
  {
    id: 'safe_legion',
    label: 'Legion Square — Safe Zone',
    type: 'safe',
    center: { x: 195.0, y: -934.0, z: 30.7 },
    radius: 90,
    spawns: [
      { x: 215.0, y: -910.0, z: 30.7, heading: 250.0 },
      { x: 170.0, y: -955.0, z: 30.1, heading: 70.0 },
      { x: 230.0, y: -970.0, z: 30.4, heading: 160.0 },
    ],
    // Safe zones hold shop/market/locker later; no loot here.
  },
  {
    id: 'red_sandy',
    label: 'Sandy Shores — Redzone',
    type: 'redzone',
    center: { x: 1960.0, y: 3740.0, z: 32.3 },
    radius: 320,
    spawns: [
      { x: 1985.0, y: 3785.0, z: 32.2, heading: 210.0 },
      { x: 1915.0, y: 3700.0, z: 32.6, heading: 30.0 },
      { x: 2020.0, y: 3810.0, z: 32.2, heading: 300.0 },
    ],
    lootPoints: [
      { id: 'red_sandy_1', coords: { x: 1974.0, y: 3760.0, z: 32.3 }, lootTable: 'redzone_common', respawn: 90 },
      { id: 'red_sandy_2', coords: { x: 1930.0, y: 3710.0, z: 32.8 }, lootTable: 'redzone_common', respawn: 90 },
      { id: 'red_sandy_3', coords: { x: 2000.0, y: 3800.0, z: 32.2 }, lootTable: 'redzone_common', respawn: 90 },
    ],
  },
  {
    id: 'dark_zancudo',
    label: 'Fort Zancudo — Darkzone',
    type: 'darkzone',
    center: { x: -2000.0, y: 3200.0, z: 32.8 },
    radius: 360,
    spawns: [
      { x: -1975.0, y: 3175.0, z: 32.8, heading: 135.0 },
      { x: -2035.0, y: 3230.0, z: 32.8, heading: 315.0 },
      { x: -1950.0, y: 3260.0, z: 33.2, heading: 200.0 },
    ],
    lootPoints: [
      { id: 'dark_zancudo_1', coords: { x: -2000.0, y: 3200.0, z: 32.8 }, lootTable: 'darkzone_high', respawn: 150 },
      { id: 'dark_zancudo_2', coords: { x: -1960.0, y: 3230.0, z: 33.0 }, lootTable: 'darkzone_high', respawn: 150 },
    ],
  },
];

/** Replace the zone list in place (client applies zones pushed by the server). */
export function replaceZones(next: ZoneDef[]): void {
  ZONES.length = 0;
  ZONES.push(...next);
}

// ---------------------------------------------------------------------------
// Loot tables — each roll picks one weighted entry.
// ---------------------------------------------------------------------------
export const LOOT_TABLES: Record<string, LootTableDef> = {
  redzone_common: {
    id: 'redzone_common',
    rolls: 2,
    entries: [
      { itemId: 'ammo_pistol', min: 12, max: 30, chance: 30 },
      { itemId: 'bandage', min: 1, max: 3, chance: 25 },
      { itemId: 'scrap_metal', min: 1, max: 5, chance: 20 },
      { itemId: 'water_bottle', min: 1, max: 2, chance: 12 },
      { itemId: 'canned_food', min: 1, max: 2, chance: 8 },
      { itemId: 'weapon_pistol', min: 1, max: 1, chance: 5 },
    ],
  },
  darkzone_high: {
    id: 'darkzone_high',
    rolls: 3,
    entries: [
      { itemId: 'ammo_rifle', min: 15, max: 45, chance: 25 },
      { itemId: 'electronics', min: 1, max: 3, chance: 20 },
      { itemId: 'armor_plate', min: 1, max: 2, chance: 18 },
      { itemId: 'medkit', min: 1, max: 1, chance: 15 },
      { itemId: 'weapon_smg', min: 1, max: 1, chance: 12 },
      { itemId: 'weapon_carbine', min: 1, max: 1, chance: 10 },
    ],
  },
  airdrop_high: {
    id: 'airdrop_high',
    rolls: 3,
    entries: [
      { itemId: 'weapon_carbine', min: 1, max: 1, chance: 18 },
      { itemId: 'weapon_smg', min: 1, max: 1, chance: 16 },
      { itemId: 'armor_plate', min: 2, max: 4, chance: 18 },
      { itemId: 'medkit', min: 1, max: 2, chance: 16 },
      { itemId: 'ammo_rifle', min: 30, max: 90, chance: 16 },
      { itemId: 'electronics', min: 2, max: 5, chance: 16 },
    ],
  },
};

/**
 * Timed loot events — contested PvP hotspots. Each type spawns on a schedule,
 * stays active for a while, and can be looted a limited number of times before
 * it is depleted. Times are milliseconds.
 */
export interface LootEventDef {
  id: string;
  label: string;
  firstDelayMs: number;
  intervalMs: number;
  durationMs: number;
  lootTable: string;
  /** Total loot pulls available before the crate is depleted. */
  totalLoots: number;
  /** Per-player cooldown between pulls at the same event. */
  perPlayerCooldownMs: number;
  /** Candidate spawn locations (one picked at random per spawn). */
  locations: { x: number; y: number; z: number }[];
  blipSprite: number;
  blipColor: number;
}

export const LOOT_EVENTS: LootEventDef[] = [
  {
    id: 'airdrop',
    label: 'Airdrop',
    firstDelayMs: 120_000,
    intervalMs: 600_000,
    durationMs: 180_000,
    lootTable: 'airdrop_high',
    totalLoots: 6,
    perPlayerCooldownMs: 8_000,
    locations: [
      { x: 1966.0, y: 3742.0, z: 32.4 }, // Sandy (redzone)
      { x: -1997.0, y: 3204.0, z: 32.8 }, // Zancudo (darkzone)
      { x: 2350.0, y: 3130.0, z: 48.2 }, // desert
      { x: -1100.0, y: 2680.0, z: 18.9 }, // north road
    ],
    blipSprite: 306,
    blipColor: 5,
  },
  {
    id: 'cargoship',
    label: 'Cargo Ship',
    firstDelayMs: 300_000,
    intervalMs: 1_200_000,
    durationMs: 300_000,
    lootTable: 'airdrop_high',
    totalLoots: 10,
    perPlayerCooldownMs: 8_000,
    locations: [
      { x: 1208.0, y: -2989.0, z: 6.0 }, // docks
    ],
    blipSprite: 455,
    blipColor: 3,
  },
];
