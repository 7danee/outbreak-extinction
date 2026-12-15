// Item registry. Extend freely — this is the single source of truth for
// every item that can exist in an inventory, loot table, shop or market.
import type { ItemDef } from './types';

export const ITEMS: Record<string, ItemDef> = {
  // ---- Weapons ----
  weapon_pistol: {
    id: 'weapon_pistol',
    label: 'Pistol',
    category: 'weapon',
    rarity: 'uncommon',
    weight: 1100,
    stackable: false,
    maxStack: 1,
    hasDurability: true,
    description: 'Standard sidearm. Reliable in close quarters.',
  },
  weapon_smg: {
    id: 'weapon_smg',
    label: 'SMG',
    category: 'weapon',
    rarity: 'rare',
    weight: 2500,
    stackable: false,
    maxStack: 1,
    hasDurability: true,
    description: 'High rate of fire, moderate range.',
  },
  weapon_carbine: {
    id: 'weapon_carbine',
    label: 'Carbine Rifle',
    category: 'weapon',
    rarity: 'epic',
    weight: 3600,
    stackable: false,
    maxStack: 1,
    hasDurability: true,
    description: 'Versatile assault rifle. Darkzone favourite.',
  },

  // ---- Ammo ----
  ammo_pistol: {
    id: 'ammo_pistol',
    label: 'Pistol Ammo',
    category: 'ammo',
    weight: 12,
    stackable: true,
    maxStack: 250,
  },
  ammo_rifle: {
    id: 'ammo_rifle',
    label: 'Rifle Ammo',
    category: 'ammo',
    weight: 16,
    stackable: true,
    maxStack: 250,
  },

  // ---- Equipment ----
  armor_plate: {
    id: 'armor_plate',
    label: 'Armor Plate',
    category: 'equipment',
    rarity: 'rare',
    weight: 2500,
    stackable: true,
    maxStack: 5,
    description: 'Restores body armor when used.',
  },
  medkit: {
    id: 'medkit',
    label: 'Medkit',
    category: 'equipment',
    rarity: 'uncommon',
    weight: 900,
    stackable: true,
    maxStack: 5,
    description: 'Fully restores health.',
  },
  bandage: {
    id: 'bandage',
    label: 'Bandage',
    category: 'equipment',
    weight: 200,
    stackable: true,
    maxStack: 20,
    description: 'Restores a small amount of health.',
  },

  // ---- Misc / loot ----
  scrap_metal: {
    id: 'scrap_metal',
    label: 'Scrap Metal',
    category: 'misc',
    weight: 700,
    stackable: true,
    maxStack: 100,
    description: 'Crafting material. Sells for a little.',
  },
  electronics: {
    id: 'electronics',
    label: 'Electronics',
    category: 'misc',
    rarity: 'uncommon',
    weight: 400,
    stackable: true,
    maxStack: 100,
    description: 'Valuable salvage. Sought after on the market.',
  },
  water_bottle: {
    id: 'water_bottle',
    label: 'Water Bottle',
    category: 'misc',
    weight: 500,
    stackable: true,
    maxStack: 20,
    description: 'Restores thirst.',
  },
  canned_food: {
    id: 'canned_food',
    label: 'Canned Food',
    category: 'misc',
    weight: 400,
    stackable: true,
    maxStack: 20,
    description: 'Restores hunger.',
  },

  // ---- Vehicles (use to spawn; exit to store back) ----
  veh_kuruma: {
    id: 'veh_kuruma',
    label: 'Kuruma',
    category: 'vehicle',
    rarity: 'rare',
    weight: 1500,
    stackable: false,
    maxStack: 1,
    description: 'Use to deploy the car. Exit and it packs itself back into your bag.',
  },
  veh_bifta: {
    id: 'veh_bifta',
    label: 'Bifta Buggy',
    category: 'vehicle',
    rarity: 'uncommon',
    weight: 1200,
    stackable: false,
    maxStack: 1,
    description: 'Light off-road buggy. Use to deploy, exit to store.',
  },
  veh_sultan: {
    id: 'veh_sultan',
    label: 'Sultan',
    category: 'vehicle',
    rarity: 'uncommon',
    weight: 1500,
    stackable: false,
    maxStack: 1,
    description: 'Nimble sports sedan. Use to deploy, exit to store.',
  },
};

/**
 * Replace the whole item registry in place (client/NUI use this to apply the
 * item catalogue pushed from the server, which is the source of truth).
 */
export function replaceItems(next: ItemDef[]): void {
  for (const key of Object.keys(ITEMS)) delete ITEMS[key];
  for (const item of next) ITEMS[item.id] = item;
}

export function getItem(itemId: string): ItemDef | undefined {
  return ITEMS[itemId];
}

/** Resolve an item def or throw — use where the id is trusted. */
export function requireItem(itemId: string): ItemDef {
  const def = ITEMS[itemId];
  if (!def) throw new Error(`Unknown item id: ${itemId}`);
  return def;
}
