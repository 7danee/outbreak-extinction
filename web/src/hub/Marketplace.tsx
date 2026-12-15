import { useMemo, useState } from 'react';
import { ITEMS } from '@shared/items';
import type { InventoryState, ItemStack, MarketOffer, PlayerIdentity } from '@shared/types';
import { Icon, itemIcon } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

type Filter = 'all' | 'weapon' | 'ammo' | 'equipment' | 'misc';
type View = 'browse' | 'mine';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'weapon', label: 'Weapons' },
  { key: 'ammo', label: 'Ammo' },
  { key: 'equipment', label: 'Equipment' },
  { key: 'misc', label: 'Misc' },
];

function money(n: number): string {
  return `$${n.toLocaleString('en-US')}`;
}

export function Marketplace({
  offers,
  inventory,
  identity,
  onBuyOffer,
  onCreateOffer,
  onCancelOffer,
}: {
  offers: MarketOffer[];
  inventory: InventoryState | null;
  identity: PlayerIdentity | null;
  onBuyOffer: (id: string) => void;
  onCreateOffer: (uid: string, price: number, quantity: number) => void;
  onCancelOffer: (id: string) => void;
}) {
  const [view, setView] = useState<View>('browse');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const myName = identity?.name ?? null;

  const rows = useMemo(() => {
    return offers.filter((o) => {
      const def = ITEMS[o.itemId];
      if (!def) return false;
      if (view === 'mine' && o.seller !== myName) return false;
      if (filter !== 'all' && def.category !== filter) return false;
      if (query && !def.label.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [offers, view, myName, filter, query]);

  const active = offers.find((o) => o.id === selected) ?? null;
  const activeDef = active ? ITEMS[active.itemId] : undefined;
  const activeIsMine = !!active && active.seller === myName;
  const myOfferCount = offers.filter((o) => o.seller === myName).length;

  return (
    <div className="panel">
      <PanelHeader
        icon="marketplace"
        title="Marketplace"
        subtitle="Buy and sell loot with other operators"
        right={
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            <span>SELL ITEM</span>
          </button>
        }
      />

      <div className="market-toolbar">
        <div className="segmented">
          <button
            className={`seg ${view === 'browse' ? 'is-active' : ''}`}
            onClick={() => setView('browse')}
          >
            All Offers
          </button>
          <button
            className={`seg ${view === 'mine' ? 'is-active' : ''}`}
            onClick={() => setView('mine')}
          >
            My Offers{myOfferCount > 0 ? ` (${myOfferCount})` : ''}
          </button>
        </div>
        <div className="search">
          <Icon name="search" className="search__icon" />
          <input
            className="search__input"
            placeholder="Search items"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="filters">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`filter ${filter === f.key ? 'is-active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="market">
        <div className="market__list framed">
          <div className="market__row market__row--head">
            <span>Item</span>
            <span>Seller</span>
            <span className="market__col-qty">Qty</span>
            <span className="market__col-price">Unit price</span>
          </div>
          <div className="market__scroll">
            {rows.map((o) => {
              const def = ITEMS[o.itemId]!;
              return (
                <button
                  key={o.id}
                  className={`market__row ${selected === o.id ? 'is-selected' : ''}`}
                  onClick={() => setSelected(o.id)}
                >
                  <span className="market__item">
                    <Icon name={itemIcon(def.id, def.category)} className={`market__item-icon cat-fg--${def.category}`} />
                    {def.label}
                    {typeof o.durability === 'number' && (
                      <span className="market__dura tnum">{o.durability}%</span>
                    )}
                  </span>
                  <span className="market__seller">
                    {o.seller === myName ? 'You' : o.seller}
                  </span>
                  <span className="market__col-qty tnum">{o.quantity}</span>
                  <span className="market__col-price tnum">{money(o.price)}</span>
                </button>
              );
            })}
            {rows.length === 0 && (
              <div className="empty-note">
                {view === 'mine' ? 'You have no active offers.' : 'No offers match your filter.'}
              </div>
            )}
          </div>
        </div>

        <aside className="market__detail framed">
          {active && activeDef ? (
            <>
              <span className={`chip cat-bg--${activeDef.category}`}>{activeDef.category}</span>
              <h3 className="detail__title">{activeDef.label}</h3>
              {activeDef.description && <p className="detail__desc">{activeDef.description}</p>}
              <ul className="detail__stats">
                <li>
                  <span>Seller</span>
                  <b>{activeIsMine ? 'You' : active.seller}</b>
                </li>
                <li>
                  <span>Quantity</span>
                  <b className="tnum">{active.quantity}</b>
                </li>
                <li>
                  <span>Unit price</span>
                  <b className="tnum">{money(active.price)}</b>
                </li>
                <li>
                  <span>Total</span>
                  <b className="tnum accent">{money(active.price * active.quantity)}</b>
                </li>
              </ul>
              {activeIsMine ? (
                <button
                  className="btn-ghost btn-ghost--danger"
                  onClick={() => {
                    onCancelOffer(active.id);
                    setSelected(null);
                  }}
                >
                  CANCEL OFFER
                </button>
              ) : (
                <button
                  className="btn-primary"
                  onClick={() => {
                    onBuyOffer(active.id);
                    setSelected(null);
                  }}
                >
                  <Icon name="cash" />
                  <span>BUY NOW</span>
                </button>
              )}
            </>
          ) : (
            <div className="inv__detail-empty">
              <Icon name="marketplace" className="inv__detail-empty-icon" />
              <span>Select an offer</span>
            </div>
          )}
        </aside>
      </div>

      {creating && (
        <CreateOfferModal
          inventory={inventory}
          onClose={() => setCreating(false)}
          onSubmit={(uid, price, quantity) => {
            onCreateOffer(uid, price, quantity);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function CreateOfferModal({
  inventory,
  onClose,
  onSubmit,
}: {
  inventory: InventoryState | null;
  onClose: () => void;
  onSubmit: (uid: string, price: number, quantity: number) => void;
}) {
  const items = (inventory?.slots.filter(Boolean) as ItemStack[] | undefined) ?? [];
  const [uid, setUid] = useState<string | null>(items[0]?.uid ?? null);
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');

  const selected = items.find((s) => s.uid === uid) ?? null;
  const def = selected ? ITEMS[selected.itemId] : undefined;
  const maxQty = selected && def?.stackable ? selected.quantity : 1;

  const priceNum = Math.floor(Number(price));
  const qtyNum = Math.min(Math.max(1, Math.floor(Number(quantity) || 1)), maxQty);
  const valid = !!selected && Number.isFinite(priceNum) && priceNum >= 1;

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal framed">
        <div className="overlay__head">
          <div className="overlay__head-title">
            <Icon name="plus" />
            <span>SELL AN ITEM</span>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="empty-note">Your inventory is empty.</div>
        ) : (
          <div className="create">
            <div className="create__items">
              {items.map((s) => {
                const d = ITEMS[s.itemId];
                if (!d) return null;
                return (
                  <button
                    key={s.uid}
                    className={`create__item ${uid === s.uid ? 'is-selected' : ''} cat--${d.category}`}
                    onClick={() => {
                      setUid(s.uid);
                      setQuantity('1');
                    }}
                  >
                    <Icon name={itemIcon(d.id, d.category)} className={`create__item-icon cat-fg--${d.category}`} />
                    <span className="create__item-label">{d.label}</span>
                    {s.quantity > 1 && <span className="create__item-qty tnum">{s.quantity}</span>}
                  </button>
                );
              })}
            </div>

            <div className="create__form">
              <label className="field">
                <span className="field__label">Unit price ($)</span>
                <input
                  className="field__input tnum"
                  type="number"
                  min={1}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                />
              </label>
              <label className="field">
                <span className="field__label">Quantity (max {maxQty})</span>
                <input
                  className="field__input tnum"
                  type="number"
                  min={1}
                  max={maxQty}
                  value={quantity}
                  disabled={maxQty === 1}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </label>

              <div className="create__summary">
                <span>Total listing</span>
                <b className="tnum accent">
                  {valid ? `$${(priceNum * qtyNum).toLocaleString('en-US')}` : '—'}
                </b>
              </div>

              <button
                className="btn-primary"
                disabled={!valid}
                onClick={() => selected && onSubmit(selected.uid, priceNum, qtyNum)}
              >
                <Icon name="marketplace" />
                <span>LIST OFFER</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
