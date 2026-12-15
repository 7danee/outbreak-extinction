// Player-driven marketplace. Offers escrow the listed item out of the seller's
// inventory; buying transfers cash (minus tax) to the seller — online or not —
// and the item to the buyer. Everything is persisted and broadcast live.
import type { RowDataPacket } from 'mysql2';
import { MarketConfig } from '../shared/config';
import { Net } from '../shared/events';
import { getItem } from './content';
import type { MarketOffer } from '../shared/types';
import { execute, isEnabled, query } from './db';
import { creditCashByIdentifier, ensurePlayer, markDirty } from './players';

interface StoredOffer {
  id: string;
  sellerId: string;
  sellerName: string;
  itemId: string;
  quantity: number;
  price: number;
  durability?: number;
}

const offers = new Map<string, StoredOffer>();

let idCounter = 0;
function nextOfferId(): string {
  idCounter += 1;
  return `of_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function notify(src: number, type: 'info' | 'success' | 'error', message: string): void {
  emitNet(Net.notify, src, { type, message });
}
function pushInventory(src: number, state: unknown): void {
  emitNet(Net.inventorySync, src, state);
}
function pushIdentity(src: number, identity: unknown): void {
  emitNet(Net.identitySync, src, identity);
}
function money(n: number): string {
  return `$${n.toLocaleString('en-US')}`;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export function snapshot(): MarketOffer[] {
  return [...offers.values()].map((o) => ({
    id: o.id,
    itemId: o.itemId,
    quantity: o.quantity,
    price: o.price,
    seller: o.sellerName,
    sellerId: o.sellerId,
    durability: o.durability,
  }));
}

export function broadcastMarket(): void {
  emitNet(Net.marketSync, -1, snapshot());
}

interface OfferRow extends RowDataPacket {
  id: string;
  seller_id: string;
  seller_name: string;
  item_id: string;
  quantity: number;
  price: number;
  durability: number | null;
}

export async function loadMarket(): Promise<void> {
  offers.clear();
  if (!isEnabled()) return;
  const rows = await query<OfferRow>('SELECT * FROM market_offers');
  for (const r of rows) {
    offers.set(r.id, {
      id: r.id,
      sellerId: r.seller_id,
      sellerName: r.seller_name,
      itemId: r.item_id,
      quantity: r.quantity,
      price: Number(r.price),
      durability: r.durability ?? undefined,
    });
  }
}

export async function createOffer(
  src: number,
  uid: string,
  price: number,
  quantity: number,
): Promise<void> {
  const p = await ensurePlayer(src);

  const priceInt = Math.floor(Number(price));
  if (!Number.isFinite(priceInt) || priceInt < MarketConfig.minPrice || priceInt > MarketConfig.maxPrice) {
    notify(src, 'error', 'Invalid price.');
    return;
  }

  const mine = [...offers.values()].filter((o) => o.sellerId === p.identifier).length;
  if (mine >= MarketConfig.maxOffersPerPlayer) {
    notify(src, 'error', `You can have at most ${MarketConfig.maxOffersPerPlayer} active offers.`);
    return;
  }

  const found = p.inventory.findByUid(uid);
  if (!found) {
    notify(src, 'error', 'Item not found in your inventory.');
    return;
  }
  const def = getItem(found.stack.itemId);
  if (!def) return;

  const requested = def.stackable
    ? Math.min(Math.max(1, Math.floor(Number(quantity) || 1)), found.stack.quantity)
    : 1;
  const durability = found.stack.durability;

  // Escrow: pull the item out of the inventory now.
  const removed = p.inventory.removeByUid(uid, requested);
  if (removed <= 0) {
    notify(src, 'error', 'Could not list that item.');
    return;
  }

  const offer: StoredOffer = {
    id: nextOfferId(),
    sellerId: p.identifier,
    sellerName: p.identity.name,
    itemId: found.stack.itemId,
    quantity: removed,
    price: priceInt,
    durability,
  };
  offers.set(offer.id, offer);
  await execute(
    `INSERT INTO market_offers (id, seller_id, seller_name, item_id, quantity, price, durability)
     VALUES (?,?,?,?,?,?,?)`,
    [offer.id, offer.sellerId, offer.sellerName, offer.itemId, offer.quantity, offer.price, offer.durability ?? null],
  );

  markDirty(src);
  pushInventory(src, p.inventory.toState());
  notify(src, 'success', `Listed ${removed}x ${def.label} at ${money(offer.price)} each.`);
  broadcastMarket();
}

export async function buyOffer(src: number, offerId: string): Promise<void> {
  const offer = offers.get(offerId);
  if (!offer) {
    notify(src, 'error', 'That offer is no longer available.');
    return;
  }

  const buyer = await ensurePlayer(src);
  if (offer.sellerId === buyer.identifier) {
    notify(src, 'error', 'You cannot buy your own offer. Cancel it instead.');
    return;
  }

  const total = offer.price * offer.quantity;
  if (buyer.identity.cash < total) {
    notify(src, 'error', 'Not enough cash.');
    return;
  }
  if (!buyer.inventory.canAdd(offer.itemId, offer.quantity)) {
    notify(src, 'error', 'Not enough inventory space.');
    return;
  }

  // Remove the offer first to prevent a double-buy race.
  offers.delete(offer.id);
  await execute('DELETE FROM market_offers WHERE id = ?', [offer.id]);

  buyer.identity.cash -= total;
  buyer.inventory.add(offer.itemId, offer.quantity, offer.durability);
  markDirty(src);
  pushInventory(src, buyer.inventory.toState());
  pushIdentity(src, buyer.identity);

  const def = getItem(offer.itemId);
  notify(src, 'success', `Bought ${offer.quantity}x ${def?.label ?? offer.itemId} for ${money(total)}.`);

  // Credit the seller (minus tax), online or offline.
  const proceeds = Math.floor(total * (1 - MarketConfig.taxRate));
  const sellerState = await creditCashByIdentifier(offer.sellerId, proceeds);
  if (sellerState) {
    pushIdentity(sellerState.src, sellerState.identity);
    notify(
      sellerState.src,
      'success',
      `Sold ${offer.quantity}x ${def?.label ?? offer.itemId} for ${money(proceeds)}.`,
    );
  }

  broadcastMarket();
}

export async function cancelOffer(src: number, offerId: string): Promise<void> {
  const offer = offers.get(offerId);
  if (!offer) return;

  const p = await ensurePlayer(src);
  if (offer.sellerId !== p.identifier) {
    notify(src, 'error', 'That is not your offer.');
    return;
  }
  if (!p.inventory.canAdd(offer.itemId, offer.quantity)) {
    notify(src, 'error', 'Make inventory space to reclaim the item.');
    return;
  }

  offers.delete(offer.id);
  await execute('DELETE FROM market_offers WHERE id = ?', [offer.id]);

  p.inventory.add(offer.itemId, offer.quantity, offer.durability);
  markDirty(src);
  pushInventory(src, p.inventory.toState());

  const def = getItem(offer.itemId);
  notify(src, 'info', `Offer cancelled — ${offer.quantity}x ${def?.label ?? offer.itemId} returned.`);
  broadcastMarket();
}
