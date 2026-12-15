// Shared type definitions used by client, server and (mirrored) by the NUI.

export type ItemCategory = 'weapon' | 'ammo' | 'equipment' | 'vehicle' | 'misc';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

/** Static definition of an item type (from the registry). */
export interface ItemDef {
  id: string;
  label: string;
  category: ItemCategory;
  /** Visual/quality tier. Defaults to 'common' when unset. */
  rarity?: ItemRarity;
  /** Weight per single unit, in grams. */
  weight: number;
  /** Whether multiple units share one inventory slot. */
  stackable: boolean;
  /** Max units per stack (only relevant if stackable). */
  maxStack: number;
  /** If set, the item has durability (0-100). Consumed on use/damage. */
  hasDurability?: boolean;
  /** Optional description shown in the UI. */
  description?: string;
}

/** A concrete stack of an item living in an inventory slot. */
export interface ItemStack {
  /** Unique instance id (server-generated). */
  uid: string;
  itemId: string;
  quantity: number;
  /** 0-100, only present when the ItemDef has durability. */
  durability?: number;
}

/** A player's inventory as sent to the NUI. */
export interface InventoryState {
  slots: (ItemStack | null)[];
  maxSlots: number;
  /** Current total weight in grams. */
  weight: number;
  /** Max carry weight in grams. */
  maxWeight: number;
}

export type ZoneType = 'safe' | 'redzone' | 'darkzone';

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface ZoneDef {
  id: string;
  label: string;
  type: ZoneType;
  /** Circular zone: world center + radius (meters). */
  center: { x: number; y: number; z: number };
  radius: number;
  /** Candidate spawn points; one is picked at random on deploy. */
  spawns?: SpawnPoint[];
  /** Loot points inside the zone (world coords). */
  lootPoints?: LootPointDef[];
}

export interface LootPointDef {
  id: string;
  coords: { x: number; y: number; z: number };
  /** Which loot table to roll when looted. */
  lootTable: string;
  /** Seconds before this point can be looted again. */
  respawn: number;
}

/** A weighted entry in a loot table. */
export interface LootRoll {
  itemId: string;
  min: number;
  max: number;
  /** Relative weight for the roll (higher = more common). */
  chance: number;
}

export interface LootTableDef {
  id: string;
  /** How many distinct rolls to perform per loot action. */
  rolls: number;
  entries: LootRoll[];
}

/** Info the client needs to render the current zone HUD. */
export interface ZoneStatus {
  zoneId: string | null;
  label: string;
  type: ZoneType;
  pvp: boolean;
}

// ---------------------------------------------------------------------------
// Menu / hub data (pre-spawn UI)
// ---------------------------------------------------------------------------

/** The connected player's account summary, shown in the hub. */
export interface PlayerIdentity {
  name: string;
  /** True once the player has locked in their permanent name. */
  nameLocked: boolean;
  level: number;
  xp: number;
  xpMax: number;
  prestige: number;
  extinctionPoints: number;
  gcoins: number;
  cash: number;
  crew: string | null;
  /** Discord avatar URL (resolved on connect), or null. */
  avatarUrl: string | null;
}

/** A marketplace sell offer. */
export interface MarketOffer {
  id: string;
  itemId: string;
  quantity: number;
  /** Unit price in cash. */
  price: number;
  seller: string;
  /** Seller identifier (server-only auth; may be omitted client-side). */
  sellerId?: string;
  durability?: number;
}

/** One row of a leaderboard. */
export interface LeaderboardEntry {
  rank: number;
  name: string;
  crew: string | null;
  extinctionPoints: number;
  kills: number;
  deaths: number;
}

/** Detailed player statistics for the profile panel. */
export interface ProfileStats {
  kills: number;
  deaths: number;
  killsRedzone: number;
  killsDarkzone: number;
  zombieKills: number;
  playtimeMinutes: number;
  badges: string[];
}

/** Deploy-screen summary for a spawnable zone. */
export interface ZoneSummary {
  id: string;
  label: string;
  type: ZoneType;
  playersOnline: number;
  lootTier: 'low' | 'medium' | 'high';
  description: string;
}

/** Live state of a timed loot event, shared with clients for HUD + blips. */
export interface LootEventState {
  id: string;
  label: string;
  active: boolean;
  x: number;
  y: number;
  z: number;
  /** Epoch ms when the active event ends (only meaningful if active). */
  endsAt: number;
  /** Epoch ms when the next spawn is due (only meaningful if inactive). */
  nextAt: number;
  /** Remaining loot pulls (only meaningful if active). */
  remaining: number;
  blipSprite: number;
  blipColor: number;
}

// ---------------------------------------------------------------------------
// Social (crews + friends)
// ---------------------------------------------------------------------------
export interface CrewMember {
  name: string;
  level: number;
  online: boolean;
}
export interface CrewInfo {
  tag: string;
  name: string;
  isOwner: boolean;
  members: CrewMember[];
  memberCount: number;
}
export interface CrewSummary {
  tag: string;
  name: string;
  memberCount: number;
}
export interface FriendInfo {
  id: string;
  name: string;
  level: number;
  online: boolean;
}

/** Which top-level screen the NUI is showing. */
export type Screen = 'landing' | 'menu' | 'ingame';
