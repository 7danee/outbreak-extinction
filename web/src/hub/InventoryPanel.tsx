import { useEffect, useState } from 'react';
import { ITEMS } from '@shared/items';
import type { InventoryState, ItemStack } from '@shared/types';
import { Icon, itemIcon, itemRarity } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

interface InvHandlers {
  onUseItem: (uid: string) => void;
  onMoveItem: (from: number, to: number) => void;
  onDropItem: (uid: string, quantity: number) => void;
}
interface StashHandlers {
  onStashDeposit: (uid: string, quantity: number) => void;
  onStashWithdraw: (uid: string, quantity: number) => void;
  onStashMove: (from: number, to: number) => void;
}

type Side = 'bag' | 'locker';
interface Sel {
  side: Side;
  stack: ItemStack;
}
interface Drag {
  side: Side;
  index: number;
  uid: string;
}

function kg(grams: number): string {
  return (grams / 1000).toFixed(1);
}

// --- Hub tab: loadout (bag) + persistent locker ----------------------------
export function InventoryPanel({
  inventory,
  stash,
  onUseItem,
  onMoveItem,
  onDropItem,
  onStashDeposit,
  onStashWithdraw,
  onStashMove,
}: {
  inventory: InventoryState | null;
  stash: InventoryState | null;
} & InvHandlers &
  StashHandlers) {
  const [sel, setSel] = useState<Sel | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  // Keep the selected item valid (and fresh) as the server pushes new state.
  useEffect(() => {
    if (!sel) return;
    const src = sel.side === 'bag' ? inventory : stash;
    const still = src?.slots.find((s) => s?.uid === sel.stack.uid) ?? null;
    if (!still) setSel(null);
    else if (still !== sel.stack) setSel({ side: sel.side, stack: still });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inventory, stash]);

  const dropOn = (side: Side, index: number) => {
    if (!drag) return;
    if (drag.side === side) {
      // Rearrange within the same container.
      if (drag.index !== index) (side === 'bag' ? onMoveItem : onStashMove)(drag.index, index);
    } else if (drag.side === 'bag') {
      onStashDeposit(drag.uid, 0); // bag → locker (0 = whole stack)
    } else {
      onStashWithdraw(drag.uid, 0); // locker → bag
    }
    setDrag(null);
  };

  return (
    <div className="panel">
      <PanelHeader
        icon="inventory"
        title="Inventory"
        subtitle="Your bag is dropped on death — the locker is always safe"
        right={inventory && <WeightReadout inventory={inventory} />}
      />

      {inventory && stash ? (
        <div className="stash">
          <div className="stash__grids">
            <StashColumn
              title="LOADOUT"
              note="lost on death"
              icon="bag"
              danger
              state={inventory}
              side="bag"
              sel={sel}
              onSelect={(stack) => setSel({ side: 'bag', stack })}
              onActivate={(stack) => onStashDeposit(stack.uid, 0)}
              onDragStart={(index, uid) => setDrag({ side: 'bag', index, uid })}
              onDropSlot={(index) => dropOn('bag', index)}
            />
            <StashColumn
              title="LOCKER"
              note="safe storage"
              icon="vault"
              state={stash}
              side="locker"
              sel={sel}
              onSelect={(stack) => setSel({ side: 'locker', stack })}
              onActivate={(stack) => onStashWithdraw(stack.uid, 0)}
              onDragStart={(index, uid) => setDrag({ side: 'locker', index, uid })}
              onDropSlot={(index) => dropOn('locker', index)}
            />
          </div>

          <aside className="stash__detail framed">
            {sel ? (
              <StashDetail
                sel={sel}
                onUse={() => {
                  onUseItem(sel.stack.uid);
                  setSel(null);
                }}
                onDrop={() => {
                  onDropItem(sel.stack.uid, sel.stack.quantity);
                  setSel(null);
                }}
                onDeposit={() => {
                  onStashDeposit(sel.stack.uid, 0);
                  setSel(null);
                }}
                onWithdraw={() => {
                  onStashWithdraw(sel.stack.uid, 0);
                  setSel(null);
                }}
              />
            ) : (
              <div className="inv__detail-empty">
                <Icon name="transfer" className="inv__detail-empty-icon" />
                <span>Select an item, or drag it between your bag and the locker.</span>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="empty-note">Inventory unavailable.</div>
      )}
    </div>
  );
}

function StashColumn({
  title,
  note,
  icon,
  danger,
  state,
  sel,
  onSelect,
  onActivate,
  onDragStart,
  onDropSlot,
}: {
  title: string;
  note: string;
  icon: 'bag' | 'vault';
  danger?: boolean;
  state: InventoryState;
  side: Side;
  sel: Sel | null;
  onSelect: (s: ItemStack) => void;
  onActivate: (s: ItemStack) => void;
  onDragStart: (index: number, uid: string) => void;
  onDropSlot: (index: number) => void;
}) {
  const used = state.slots.filter(Boolean).length;
  return (
    <section className={`stashcol ${danger ? 'stashcol--danger' : ''}`}>
      <header className="stashcol__head">
        <span className="stashcol__title">
          <Icon name={icon} /> {title}
        </span>
        <span className={`stashcol__note ${danger ? 'is-danger' : 'is-safe'}`}>
          <Icon name={danger ? 'warning' : 'lock'} /> {note}
        </span>
      </header>
      <div className="stashcol__meta tnum">
        {used} / {state.maxSlots}
      </div>
      <div className="stashcol__grid">
        {state.slots.map((stack, i) => (
          <Slot
            key={i}
            index={i}
            stack={stack}
            selected={!!stack && sel?.stack.uid === stack.uid}
            onSelect={() => stack && onSelect(stack)}
            onActivate={() => stack && onActivate(stack)}
            onDragStart={() => stack && onDragStart(i, stack.uid)}
            onDrop={() => onDropSlot(i)}
          />
        ))}
      </div>
    </section>
  );
}

function StashDetail({
  sel,
  onUse,
  onDrop,
  onDeposit,
  onWithdraw,
}: {
  sel: Sel;
  onUse: () => void;
  onDrop: () => void;
  onDeposit: () => void;
  onWithdraw: () => void;
}) {
  const def = ITEMS[sel.stack.itemId];
  if (!def) return null;
  return (
    <div className="detail">
      <div className="detail__hero">
        <span className={`detail__hero-icon cat-fg--${def.category}`}>
          <Icon name={itemIcon(def.id, def.category)} />
        </span>
        <span className={`chip cat-bg--${def.category}`}>{def.category}</span>
      </div>
      <h3 className="detail__title">{def.label}</h3>
      {def.description && <p className="detail__desc">{def.description}</p>}
      <ul className="detail__stats">
        <li>
          <span>Quantity</span>
          <b className="tnum">{sel.stack.quantity}</b>
        </li>
        <li>
          <span>Weight</span>
          <b className="tnum">{(def.weight / 1000).toFixed(2)} kg</b>
        </li>
        {typeof sel.stack.durability === 'number' && (
          <li>
            <span>Durability</span>
            <b className="tnum">{sel.stack.durability}%</b>
          </li>
        )}
      </ul>
      <div className="detail__actions">
        {sel.side === 'bag' ? (
          <>
            <button className="btn-primary" onClick={onDeposit}>
              <Icon name="vault" />
              <span>STORE</span>
            </button>
            <button className="btn-ghost" onClick={onUse}>
              USE
            </button>
            <button className="btn-ghost btn-ghost--danger" onClick={onDrop}>
              DROP
            </button>
          </>
        ) : (
          <button className="btn-primary" onClick={onWithdraw}>
            <Icon name="bag" />
            <span>TAKE TO BAG</span>
          </button>
        )}
      </div>
    </div>
  );
}

// --- In-game overlay (bag only) --------------------------------------------
export function InventoryOverlay({
  inventory,
  onClose,
  ...handlers
}: { inventory: InventoryState; onClose: () => void } & InvHandlers) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="overlay__panel framed">
        <div className="overlay__head">
          <div className="overlay__head-title">
            <Icon name="inventory" />
            <span>MY BAG</span>
          </div>
          <div className="overlay__head-right">
            <WeightReadout inventory={inventory} />
            <button className="icon-btn" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
        </div>
        <InventoryGrid inventory={inventory} {...handlers} />
      </div>
    </div>
  );
}

function WeightReadout({ inventory }: { inventory: InventoryState }) {
  const pct = Math.min(100, (inventory.weight / inventory.maxWeight) * 100);
  return (
    <div className="weight">
      <Icon name="weight" className="weight__icon" />
      <div className="weight__bar">
        <div className={`weight__fill ${pct > 85 ? 'is-heavy' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="weight__text tnum">
        {kg(inventory.weight)} / {kg(inventory.maxWeight)} kg
      </span>
    </div>
  );
}

function InventoryGrid({
  inventory,
  onUseItem,
  onMoveItem,
  onDropItem,
}: { inventory: InventoryState } & InvHandlers) {
  const [selected, setSelected] = useState<ItemStack | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const drop = (to: number) => {
    if (dragFrom !== null && dragFrom !== to) onMoveItem(dragFrom, to);
    setDragFrom(null);
  };

  return (
    <div className="inv">
      <div className="inv__grid">
        {inventory.slots.map((stack, i) => (
          <Slot
            key={i}
            index={i}
            stack={stack}
            selected={!!stack && selected?.uid === stack.uid}
            onSelect={() => setSelected(stack)}
            onActivate={() => stack && onUseItem(stack.uid)}
            onDragStart={() => setDragFrom(i)}
            onDrop={() => drop(i)}
          />
        ))}
      </div>

      <aside className="inv__detail framed">
        {selected ? (
          <ItemDetail
            stack={selected}
            onUse={() => {
              onUseItem(selected.uid);
              setSelected(null);
            }}
            onDrop={() => {
              onDropItem(selected.uid, selected.quantity);
              setSelected(null);
            }}
          />
        ) : (
          <div className="inv__detail-empty">
            <Icon name="inventory" className="inv__detail-empty-icon" />
            <span>Select an item</span>
          </div>
        )}
      </aside>
    </div>
  );
}

function Slot({
  index,
  stack,
  selected,
  onSelect,
  onActivate,
  onDragStart,
  onDrop,
}: {
  index: number;
  stack: ItemStack | null;
  selected: boolean;
  onSelect: () => void;
  onActivate?: () => void;
  onDragStart: () => void;
  onDrop: () => void;
}) {
  const def = stack ? ITEMS[stack.itemId] : undefined;
  const rarity = def ? itemRarity(def.id, def.category, def.rarity) : 'common';
  return (
    <div
      className={`slot ${stack ? 'is-filled' : ''} ${selected ? 'is-selected' : ''} ${
        def ? `cat--${def.category} rar--${rarity}` : ''
      }`}
      draggable={!!stack}
      onClick={() => stack && onSelect()}
      onDoubleClick={() => stack && onActivate?.()}
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      title={def?.label}
    >
      {stack && def ? (
        <>
          <span className="slot__art">
            <Icon name={itemIcon(def.id, def.category)} className="slot__icon" />
          </span>
          <span className="slot__label">{def.label}</span>
          {stack.quantity > 1 && <span className="slot__qty tnum">{stack.quantity}</span>}
          {typeof stack.durability === 'number' && (
            <span className="slot__dura">
              <span style={{ width: `${stack.durability}%` }} />
            </span>
          )}
        </>
      ) : (
        <span className="slot__index tnum">{index + 1}</span>
      )}
    </div>
  );
}

function ItemDetail({
  stack,
  onUse,
  onDrop,
}: {
  stack: ItemStack;
  onUse: () => void;
  onDrop: () => void;
}) {
  const def = ITEMS[stack.itemId];
  if (!def) return null;
  return (
    <div className="detail">
      <div className="detail__hero">
        <span className={`detail__hero-icon cat-fg--${def.category}`}>
          <Icon name={itemIcon(def.id, def.category)} />
        </span>
        <span className={`chip cat-bg--${def.category}`}>{def.category}</span>
      </div>
      <h3 className="detail__title">{def.label}</h3>
      {def.description && <p className="detail__desc">{def.description}</p>}
      <ul className="detail__stats">
        <li>
          <span>Quantity</span>
          <b className="tnum">{stack.quantity}</b>
        </li>
        <li>
          <span>Weight</span>
          <b className="tnum">{(def.weight / 1000).toFixed(2)} kg</b>
        </li>
        {typeof stack.durability === 'number' && (
          <li>
            <span>Durability</span>
            <b className="tnum">{stack.durability}%</b>
          </li>
        )}
      </ul>
      <div className="detail__actions">
        <button className="btn-primary" onClick={onUse}>
          <Icon name="bolt" />
          <span>USE</span>
        </button>
        <button className="btn-ghost btn-ghost--danger" onClick={onDrop}>
          DROP
        </button>
      </div>
    </div>
  );
}
