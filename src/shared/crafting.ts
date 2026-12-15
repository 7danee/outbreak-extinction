// Crafting recipes — static, shared by client, server and NUI. The server is
// authoritative (it verifies + consumes materials); the NUI renders the list.
export interface RecipeInput {
  itemId: string;
  quantity: number;
}

export interface CraftRecipe {
  id: string;
  /** Item produced. */
  outputId: string;
  outputQuantity: number;
  /** Materials consumed (from bag + locker combined). */
  inputs: RecipeInput[];
  /** Short flavour line shown in the UI. */
  blurb?: string;
}

export const RECIPES: CraftRecipe[] = [
  {
    id: 'craft_bandage',
    outputId: 'bandage',
    outputQuantity: 3,
    inputs: [{ itemId: 'scrap_metal', quantity: 1 }],
    blurb: 'Tear scrap cloth into field dressings.',
  },
  {
    id: 'craft_medkit',
    outputId: 'medkit',
    outputQuantity: 1,
    inputs: [
      { itemId: 'bandage', quantity: 3 },
      { itemId: 'electronics', quantity: 1 },
    ],
    blurb: 'A proper medkit from bandages and a monitor.',
  },
  {
    id: 'craft_armor',
    outputId: 'armor_plate',
    outputQuantity: 1,
    inputs: [
      { itemId: 'scrap_metal', quantity: 4 },
      { itemId: 'electronics', quantity: 2 },
    ],
    blurb: 'Hammer scrap into a hardened plate.',
  },
  {
    id: 'craft_ammo_pistol',
    outputId: 'ammo_pistol',
    outputQuantity: 40,
    inputs: [{ itemId: 'scrap_metal', quantity: 1 }],
    blurb: 'Reload pistol rounds from raw scrap.',
  },
  {
    id: 'craft_ammo_rifle',
    outputId: 'ammo_rifle',
    outputQuantity: 30,
    inputs: [{ itemId: 'scrap_metal', quantity: 2 }],
    blurb: 'Machine rifle rounds from scrap.',
  },
  {
    id: 'craft_smg',
    outputId: 'weapon_smg',
    outputQuantity: 1,
    inputs: [
      { itemId: 'scrap_metal', quantity: 6 },
      { itemId: 'electronics', quantity: 4 },
    ],
    blurb: 'Assemble a submachine gun in the field.',
  },
];

export function getRecipe(id: string): CraftRecipe | undefined {
  return RECIPES.find((r) => r.id === id);
}
