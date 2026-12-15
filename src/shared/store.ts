// Outstore catalogue — sells real inventory items for G-Coins. The server is
// authoritative on price + grant; the NUI renders from this list.
export interface StoreEntry {
  id: string;
  itemId: string;
  quantity: number;
  price: number; // G-Coins
  section: 'vehicles' | 'gear' | 'ammo';
  tag?: string;
}

export const STORE: StoreEntry[] = [
  // Vehicles — the way to obtain vehicle items.
  { id: 'buy_kuruma', itemId: 'veh_kuruma', quantity: 1, price: 1800, section: 'vehicles', tag: 'HOT' },
  { id: 'buy_bifta', itemId: 'veh_bifta', quantity: 1, price: 1100, section: 'vehicles' },
  { id: 'buy_sultan', itemId: 'veh_sultan', quantity: 1, price: 1500, section: 'vehicles' },
  // Gear
  { id: 'buy_medkit', itemId: 'medkit', quantity: 3, price: 450, section: 'gear' },
  { id: 'buy_armor', itemId: 'armor_plate', quantity: 2, price: 600, section: 'gear' },
  { id: 'buy_pistol', itemId: 'weapon_pistol', quantity: 1, price: 900, section: 'gear' },
  { id: 'buy_smg', itemId: 'weapon_smg', quantity: 1, price: 2500, section: 'gear' },
  // Ammo
  { id: 'buy_ammo_pistol', itemId: 'ammo_pistol', quantity: 120, price: 200, section: 'ammo' },
  { id: 'buy_ammo_rifle', itemId: 'ammo_rifle', quantity: 120, price: 300, section: 'ammo' },
];

export function getStoreEntry(id: string): StoreEntry | undefined {
  return STORE.find((e) => e.id === id);
}
