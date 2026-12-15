// Sample data so the whole hub renders in a plain browser (`npm run dev:web`).
import type {
  InventoryState,
  LeaderboardEntry,
  MarketOffer,
  PlayerIdentity,
  ProfileStats,
  ZoneSummary,
} from '@shared/types';

export const MOCK_IDENTITY: PlayerIdentity = {
  name: 'V0LTAGE',
  nameLocked: true,
  level: 42,
  xp: 7300,
  xpMax: 10000,
  prestige: 2,
  extinctionPoints: 18420,
  gcoins: 1250,
  cash: 84500,
  crew: 'REVENANTS',
  avatarUrl: null,
};

export const MOCK_INVENTORY: InventoryState = {
  maxSlots: 24,
  maxWeight: 30_000,
  weight: 11_400,
  slots: [
    { uid: 'm1', itemId: 'weapon_carbine', quantity: 1, durability: 72 },
    { uid: 'm2', itemId: 'ammo_rifle', quantity: 120 },
    { uid: 'm3', itemId: 'armor_plate', quantity: 2 },
    { uid: 'm4', itemId: 'medkit', quantity: 1 },
    { uid: 'm5', itemId: 'bandage', quantity: 6 },
    { uid: 'm6', itemId: 'electronics', quantity: 3 },
    { uid: 'm7', itemId: 'scrap_metal', quantity: 14 },
    { uid: 'm8', itemId: 'weapon_pistol', quantity: 1, durability: 40 },
    { uid: 'm9', itemId: 'water_bottle', quantity: 2 },
    ...new Array(15).fill(null),
  ],
};

export const MOCK_STASH: InventoryState = {
  maxSlots: 100,
  maxWeight: 5_000_000,
  weight: 0,
  slots: [
    { uid: 's1', itemId: 'weapon_smg', quantity: 1, durability: 90 },
    { uid: 's2', itemId: 'medkit', quantity: 4 },
    { uid: 's3', itemId: 'ammo_rifle', quantity: 300 },
    { uid: 's4', itemId: 'electronics', quantity: 22 },
    { uid: 's5', itemId: 'canned_food', quantity: 9 },
    ...new Array(95).fill(null),
  ],
};

export const MOCK_MARKET: MarketOffer[] = [
  { id: 'o1', itemId: 'weapon_carbine', quantity: 1, price: 42000, seller: 'GHOST_09', durability: 88 },
  { id: 'o2', itemId: 'ammo_rifle', quantity: 240, price: 3600, seller: 'MULE' },
  { id: 'o3', itemId: 'medkit', quantity: 3, price: 5400, seller: 'DOC_HALO' },
  { id: 'o4', itemId: 'electronics', quantity: 12, price: 9800, seller: 'SCRAPPER' },
  { id: 'o5', itemId: 'armor_plate', quantity: 5, price: 7200, seller: 'V0LTAGE' },
  { id: 'o6', itemId: 'weapon_smg', quantity: 1, price: 21500, seller: 'NyxRP', durability: 61 },
  { id: 'o7', itemId: 'weapon_pistol', quantity: 1, price: 6400, seller: 'BluntForce', durability: 95 },
  { id: 'o8', itemId: 'scrap_metal', quantity: 60, price: 2400, seller: 'MULE' },
];

export const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, name: 'ZeroChill', crew: 'APEX', extinctionPoints: 51240, kills: 4120, deaths: 890 },
  { rank: 2, name: 'V0LTAGE', crew: 'REVENANTS', extinctionPoints: 18420, kills: 1980, deaths: 640 },
  { rank: 3, name: 'GHOST_09', crew: 'APEX', extinctionPoints: 17110, kills: 1875, deaths: 705 },
  { rank: 4, name: 'DOC_HALO', crew: null, extinctionPoints: 14900, kills: 1420, deaths: 812 },
  { rank: 5, name: 'NyxRP', crew: 'REVENANTS', extinctionPoints: 13780, kills: 1355, deaths: 690 },
  { rank: 6, name: 'BluntForce', crew: 'RONIN', extinctionPoints: 12640, kills: 1290, deaths: 940 },
  { rank: 7, name: 'SCRAPPER', crew: null, extinctionPoints: 11200, kills: 1105, deaths: 1010 },
  { rank: 8, name: 'MULE', crew: 'RONIN', extinctionPoints: 9840, kills: 870, deaths: 760 },
];

export const MOCK_PROFILE: ProfileStats = {
  kills: 1980,
  deaths: 640,
  killsRedzone: 1240,
  killsDarkzone: 740,
  zombieKills: 8620,
  playtimeMinutes: 18720,
  badges: ['First Blood', 'Darkzone Veteran', 'Airdrop Hunter', 'Crew Founder'],
};

export const MOCK_ZONES: ZoneSummary[] = [
  {
    id: 'safe_legion',
    label: 'Legion Square',
    type: 'safe',
    playersOnline: 34,
    lootTier: 'low',
    description: 'Neutral ground. Trade, restock and manage your loadout in safety.',
  },
  {
    id: 'red_sandy',
    label: 'Sandy Shores',
    type: 'redzone',
    playersOnline: 61,
    lootTier: 'medium',
    description: 'Open PvP. Balanced loot and steady fights across the desert.',
  },
  {
    id: 'dark_zancudo',
    label: 'Fort Zancudo',
    type: 'darkzone',
    playersOnline: 48,
    lootTier: 'high',
    description: 'Maximum risk. The best loot in Los Santos — and the deadliest players.',
  },
];
