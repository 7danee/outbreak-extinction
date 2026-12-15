// Server-authoritative inventory. All mutations happen here; the client only
// ever renders what the server pushes. State is in-memory for now — swap the
// load/save stubs for MySQL persistence later (see fivem-mysql-async).
import { InventoryConfig, StashConfig } from '../shared/config';
import { requireItem } from './content';
import type { InventoryState, ItemStack } from '../shared/types';

let uidCounter = 0;
function nextUid(): string {
  uidCounter += 1;
  // Monotonic + random suffix → unique even across resource restarts within a session.
  return `it_${Date.now().toString(36)}_${uidCounter.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export interface InventoryOptions {
  maxSlots: number;
  maxWeight: number;
}

export class Inventory {
  readonly slots: (ItemStack | null)[];
  readonly maxSlots: number;
  readonly maxWeight: number;

  constructor(slots?: (ItemStack | null)[], opts?: InventoryOptions) {
    this.maxSlots = opts?.maxSlots ?? InventoryConfig.maxSlots;
    this.maxWeight = opts?.maxWeight ?? InventoryConfig.maxWeight;
    this.slots = slots ?? new Array(this.maxSlots).fill(null);
  }

  /** Current total carried weight in grams. */
  weight(): number {
    let total = 0;
    for (const stack of this.slots) {
      if (!stack) continue;
      total += requireItem(stack.itemId).weight * stack.quantity;
    }
    return total;
  }

  /** Weight a hypothetical quantity of an item would add. */
  private weightOf(itemId: string, quantity: number): number {
    return requireItem(itemId).weight * quantity;
  }

  private firstEmptySlot(): number {
    return this.slots.findIndex((s) => s === null);
  }

  /**
   * Add `quantity` of an item. Fills existing stacks first, then empty slots.
   * Returns the amount that did NOT fit (0 = everything fit). Rejects on weight.
   */
  add(itemId: string, quantity: number, durability?: number): number {
    const def = requireItem(itemId);
    if (quantity <= 0) return 0;

    // Weight gate — never exceed carry capacity.
    if (this.weight() + this.weightOf(itemId, quantity) > this.maxWeight) {
      return quantity;
    }

    let remaining = quantity;

    if (def.stackable) {
      for (const stack of this.slots) {
        if (remaining <= 0) break;
        if (stack && stack.itemId === itemId && stack.quantity < def.maxStack) {
          const space = def.maxStack - stack.quantity;
          const put = Math.min(space, remaining);
          stack.quantity += put;
          remaining -= put;
        }
      }
    }

    while (remaining > 0) {
      const slot = this.firstEmptySlot();
      if (slot === -1) break; // no room
      const put = def.stackable ? Math.min(def.maxStack, remaining) : 1;
      this.slots[slot] = {
        uid: nextUid(),
        itemId,
        quantity: put,
        durability: def.hasDurability ? (durability ?? 100) : undefined,
      };
      remaining -= put;
    }

    return remaining;
  }

  /** Would `quantity` of an item fit (weight + slot space) without adding it? */
  canAdd(itemId: string, quantity: number): boolean {
    const def = requireItem(itemId);
    if (this.weight() + def.weight * quantity > this.maxWeight) return false;

    let remaining = quantity;
    if (def.stackable) {
      for (const stack of this.slots) {
        if (remaining <= 0) break;
        if (stack && stack.itemId === itemId && stack.quantity < def.maxStack) {
          remaining -= def.maxStack - stack.quantity;
        }
      }
    }
    if (remaining <= 0) return true;

    const emptySlots = this.slots.filter((s) => s === null).length;
    const perSlot = def.stackable ? def.maxStack : 1;
    return emptySlots * perSlot >= remaining;
  }

  findByUid(uid: string): { slot: number; stack: ItemStack } | null {
    const slot = this.slots.findIndex((s) => s?.uid === uid);
    if (slot === -1) return null;
    return { slot, stack: this.slots[slot]! };
  }

  /** Remove up to `quantity` from a specific stack. Returns amount removed. */
  removeByUid(uid: string, quantity: number): number {
    const found = this.findByUid(uid);
    if (!found) return 0;
    const removed = Math.min(found.stack.quantity, quantity);
    found.stack.quantity -= removed;
    if (found.stack.quantity <= 0) this.slots[found.slot] = null;
    return removed;
  }

  /** Move/merge a stack from one slot to another. Returns true on success. */
  move(from: number, to: number): boolean {
    if (from === to) return false;
    if (from < 0 || to < 0 || from >= this.maxSlots || to >= this.maxSlots) return false;
    const src = this.slots[from];
    if (!src) return false;
    const dst = this.slots[to];

    if (!dst) {
      this.slots[to] = src;
      this.slots[from] = null;
      return true;
    }

    // Merge stackable of same type.
    const def = requireItem(src.itemId);
    if (def.stackable && dst.itemId === src.itemId && dst.quantity < def.maxStack) {
      const space = def.maxStack - dst.quantity;
      const move = Math.min(space, src.quantity);
      dst.quantity += move;
      src.quantity -= move;
      if (src.quantity <= 0) this.slots[from] = null;
      return true;
    }

    // Otherwise swap.
    this.slots[from] = dst;
    this.slots[to] = src;
    return true;
  }

  /** Total quantity of an item across all slots. */
  count(itemId: string): number {
    let total = 0;
    for (const s of this.slots) if (s?.itemId === itemId) total += s.quantity;
    return total;
  }

  /** Remove up to `quantity` of an item across slots. Returns amount removed. */
  removeItemId(itemId: string, quantity: number): number {
    let remaining = quantity;
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      const s = this.slots[i];
      if (!s || s.itemId !== itemId) continue;
      const take = Math.min(s.quantity, remaining);
      s.quantity -= take;
      remaining -= take;
      if (s.quantity <= 0) this.slots[i] = null;
    }
    return quantity - remaining;
  }

  /** Empty every slot (used when the player dies and drops their loadout). */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) this.slots[i] = null;
  }

  toState(): InventoryState {
    return {
      slots: this.slots,
      maxSlots: this.maxSlots,
      weight: this.weight(),
      maxWeight: this.maxWeight,
    };
  }
}

// ---------------------------------------------------------------------------
// Factories / (de)serialization for persistence
// ---------------------------------------------------------------------------

/** A brand-new inventory pre-filled with the configured starting kit. */
export function createStarterInventory(): Inventory {
  const inv = new Inventory();
  for (const [itemId, qty] of Object.entries(InventoryConfig.startingKit)) {
    inv.add(itemId, qty);
  }
  return inv;
}

const STASH_OPTS: InventoryOptions = {
  maxSlots: StashConfig.maxSlots,
  maxWeight: StashConfig.maxWeight,
};

/** A brand-new, empty stash/locker. */
export function createStash(): Inventory {
  return new Inventory(undefined, STASH_OPTS);
}

/** Rebuild the persistent stash from stored slots. */
export function stashFromSlots(slots: unknown): Inventory {
  return inventoryFromSlots(slots, STASH_OPTS);
}

/** Rebuild an inventory from persisted slots, dropping any now-unknown items. */
export function inventoryFromSlots(slots: unknown, opts?: InventoryOptions): Inventory {
  const maxSlots = opts?.maxSlots ?? InventoryConfig.maxSlots;
  const out: (ItemStack | null)[] = new Array(maxSlots).fill(null);

  if (Array.isArray(slots)) {
    for (let i = 0; i < Math.min(slots.length, maxSlots); i++) {
      const s = slots[i] as Partial<ItemStack> | null;
      if (
        s &&
        typeof s.uid === 'string' &&
        typeof s.itemId === 'string' &&
        typeof s.quantity === 'number' &&
        requireItemSafe(s.itemId)
      ) {
        out[i] = {
          uid: s.uid,
          itemId: s.itemId,
          quantity: s.quantity,
          durability: typeof s.durability === 'number' ? s.durability : undefined,
        };
      }
    }
  }

  return new Inventory(out, opts);
}

function requireItemSafe(itemId: string): boolean {
  try {
    requireItem(itemId);
    return true;
  } catch {
    return false;
  }
}
