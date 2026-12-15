import { STORE, type StoreEntry } from '@shared/store';
import { ITEMS } from '@shared/items';
import type { PlayerIdentity } from '@shared/types';
import { Icon, type IconName, itemIcon, itemRarity } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

const SECTIONS: { key: StoreEntry['section']; title: string; icon: IconName }[] = [
  { key: 'vehicles', title: 'Vehicles', icon: 'car' },
  { key: 'gear', title: 'Gear', icon: 'shield' },
  { key: 'ammo', title: 'Ammo', icon: 'ammo' },
];

export function StorePanel({
  identity,
  onBuy,
}: {
  identity: PlayerIdentity | null;
  onBuy: (entryId: string) => void;
}) {
  const gcoins = identity?.gcoins ?? 0;
  return (
    <div className="panel">
      <PanelHeader
        icon="store"
        title="Outstore"
        subtitle="Spend G-Coins on vehicles, gear and ammo — delivered to your bag"
        right={
          <span className="store__balance">
            <Icon name="gcoins" />
            <span className="tnum">{gcoins.toLocaleString('en-US')}</span>
          </span>
        }
      />
      <div className="store">
        {SECTIONS.map((sec) => {
          const items = STORE.filter((e) => e.section === sec.key);
          if (items.length === 0) return null;
          return (
            <section key={sec.key} className="store__section">
              <div className="store__section-head">
                <Icon name={sec.icon} />
                <span>{sec.title}</span>
              </div>
              <div className="store__grid">
                {items.map((e) => {
                  const def = ITEMS[e.itemId];
                  const rarity = def ? itemRarity(def.id, def.category, def.rarity) : 'common';
                  const afford = gcoins >= e.price;
                  return (
                    <div key={e.id} className={`store-card framed rar--${rarity}`}>
                      {e.tag && <span className="store-card__tag">{e.tag}</span>}
                      <span className={`store-card__icon rar-fg--${rarity}`}>
                        <Icon name={itemIcon(e.itemId, def?.category)} />
                      </span>
                      <div className="store-card__name">
                        {e.quantity > 1 ? `${e.quantity}× ` : ''}
                        {def?.label ?? e.itemId}
                      </div>
                      <p className="store-card__desc">{def?.description ?? ''}</p>
                      <button
                        className={`btn-primary store-card__buy ${afford ? '' : 'is-poor'}`}
                        disabled={!afford}
                        onClick={() => onBuy(e.id)}
                      >
                        <Icon name="gcoins" />
                        <span className="tnum">{e.price.toLocaleString('en-US')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
