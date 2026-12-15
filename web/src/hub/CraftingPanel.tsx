import { RECIPES } from '@shared/crafting';
import { ITEMS } from '@shared/items';
import type { InventoryState } from '@shared/types';
import { Icon, itemIcon, itemRarity } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

function countOf(inv: InventoryState | null, itemId: string): number {
  if (!inv) return 0;
  return inv.slots.reduce((n, s) => n + (s?.itemId === itemId ? s.quantity : 0), 0);
}

export function CraftingPanel({
  inventory,
  stash,
  onCraft,
}: {
  inventory: InventoryState | null;
  stash: InventoryState | null;
  onCraft: (recipeId: string) => void;
}) {
  return (
    <div className="panel">
      <PanelHeader
        icon="craft"
        title="Crafting"
        subtitle="Turn salvage into gear — materials are pulled from your bag and locker"
      />
      <div className="craft__grid">
        {RECIPES.map((r) => {
          const out = ITEMS[r.outputId];
          const rarity = out ? itemRarity(out.id, out.category, out.rarity) : 'common';
          const canCraft = r.inputs.every(
            (inp) => countOf(inventory, inp.itemId) + countOf(stash, inp.itemId) >= inp.quantity,
          );
          return (
            <div key={r.id} className={`recipe framed rar--${rarity} ${canCraft ? '' : 'is-locked'}`}>
              <div className="recipe__head">
                <span className={`recipe__icon cat-fg--${out?.category ?? 'misc'}`}>
                  <Icon name={itemIcon(r.outputId, out?.category)} />
                </span>
                <div className="recipe__title">
                  <span className="recipe__name">
                    {r.outputQuantity}× {out?.label ?? r.outputId}
                  </span>
                  <span className={`recipe__rar rar-fg--${rarity}`}>{rarity}</span>
                </div>
              </div>
              {r.blurb && <p className="recipe__blurb">{r.blurb}</p>}
              <ul className="recipe__mats">
                {r.inputs.map((inp) => {
                  const have = countOf(inventory, inp.itemId) + countOf(stash, inp.itemId);
                  const ok = have >= inp.quantity;
                  const mat = ITEMS[inp.itemId];
                  return (
                    <li key={inp.itemId} className={ok ? 'is-ok' : 'is-missing'}>
                      <span className="recipe__mat-icon">
                        <Icon name={itemIcon(inp.itemId, mat?.category)} />
                      </span>
                      <span className="recipe__mat-name">{mat?.label ?? inp.itemId}</span>
                      <span className="recipe__mat-count tnum">
                        {have}/{inp.quantity}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <button
                className="btn-primary recipe__btn"
                disabled={!canCraft}
                onClick={() => onCraft(r.id)}
              >
                <Icon name="craft" />
                <span>{canCraft ? 'CRAFT' : 'NEED MATERIALS'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
