import { useState } from 'react';
import type {
  InventoryState,
  LeaderboardEntry,
  MarketOffer,
  PlayerIdentity,
  ProfileStats,
} from '@shared/types';
import type { Appearance } from '@shared/appearance';
import type { CrewInfo, CrewSummary, FriendInfo } from '@shared/types';
import type { Settings } from '../settings';
import { Sidebar, type HubTab } from '../hub/Sidebar';
import { Topbar } from '../hub/Topbar';
import { Deploy } from '../hub/Deploy';
import { InventoryPanel } from '../hub/InventoryPanel';
import { CraftingPanel } from '../hub/CraftingPanel';
import { Marketplace } from '../hub/Marketplace';
import { Profile } from '../hub/Profile';
import { Leaderboard } from '../hub/Leaderboard';
import { StorePanel } from '../hub/StorePanel';
import { SettingsPanel } from '../hub/SettingsPanel';
import { CharacterPanel } from '../hub/CharacterPanel';
import { CrewsPanel } from '../hub/CrewsPanel';
import { FriendsPanel } from '../hub/FriendsPanel';
import { IN_GAME } from '../nui';
import { devInitialTab } from '../devMock';

const TABS: HubTab[] = [
  'deploy', 'character', 'inventory', 'crafting', 'marketplace',
  'crews', 'friends', 'profile', 'leaderboard', 'store', 'settings',
];

function initialTab(): HubTab {
  if (IN_GAME) return 'deploy';
  const t = devInitialTab();
  return t && (TABS as string[]).includes(t) ? (t as HubTab) : 'deploy';
}

export function Hub(props: {
  identity: PlayerIdentity | null;
  inventory: InventoryState | null;
  stash: InventoryState | null;
  market: MarketOffer[];
  leaderboard: LeaderboardEntry[];
  profile: ProfileStats | null;
  appearance: Appearance;
  onDeploy: (zoneId: string) => void;
  onUseItem: (uid: string) => void;
  onMoveItem: (from: number, to: number) => void;
  onDropItem: (uid: string, quantity: number) => void;
  onBuyOffer: (id: string) => void;
  onCreateOffer: (uid: string, price: number, quantity: number) => void;
  onCancelOffer: (id: string) => void;
  onEditorEnter: () => void;
  onEditorExit: () => void;
  onEditorUpdate: (a: Appearance) => void;
  onEditorSave: (a: Appearance) => void;
  onEditorCam: (mode: 'face' | 'body') => void;
  onEditorRotate: (deg: number) => void;
  crew: CrewInfo | null;
  crews: CrewSummary[];
  friends: FriendInfo[];
  onCreateCrew: (tag: string, name: string) => void;
  onJoinCrew: (tag: string) => void;
  onLeaveCrew: () => void;
  onRenameCrew: (name: string) => void;
  onKickMember: (name: string) => void;
  onAddFriend: (name: string) => void;
  onRemoveFriend: (id: string) => void;
  onStashDeposit: (uid: string, quantity: number) => void;
  onStashWithdraw: (uid: string, quantity: number) => void;
  onStashMove: (from: number, to: number) => void;
  onCraft: (recipeId: string) => void;
  onStoreBuy: (entryId: string) => void;
  onBuyRename: (name: string) => void;
  settings: Settings;
  onSettings: (next: Settings) => void;
}) {
  const [tab, setTab] = useState<HubTab>(initialTab);

  // On the character tab the hub goes transparent so the live ped shows through.
  const editing = tab === 'character';

  return (
    <div className={`hub ${editing ? 'hub--editing' : ''}`}>
      <Topbar identity={props.identity} />
      <div className="hub__body">
        <Sidebar active={tab} onChange={setTab} />
        <main className="hub__content" key={tab}>
          {tab === 'deploy' && <Deploy onDeploy={props.onDeploy} />}
          {tab === 'character' && (
            <CharacterPanel
              initial={props.appearance}
              onEnter={props.onEditorEnter}
              onExit={props.onEditorExit}
              onUpdate={props.onEditorUpdate}
              onSave={props.onEditorSave}
              onCam={props.onEditorCam}
              onRotate={props.onEditorRotate}
            />
          )}
          {tab === 'inventory' && (
            <InventoryPanel
              inventory={props.inventory}
              stash={props.stash}
              onUseItem={props.onUseItem}
              onMoveItem={props.onMoveItem}
              onDropItem={props.onDropItem}
              onStashDeposit={props.onStashDeposit}
              onStashWithdraw={props.onStashWithdraw}
              onStashMove={props.onStashMove}
            />
          )}
          {tab === 'crafting' && (
            <CraftingPanel
              inventory={props.inventory}
              stash={props.stash}
              onCraft={props.onCraft}
            />
          )}
          {tab === 'marketplace' && (
            <Marketplace
              offers={props.market}
              inventory={props.inventory}
              identity={props.identity}
              onBuyOffer={props.onBuyOffer}
              onCreateOffer={props.onCreateOffer}
              onCancelOffer={props.onCancelOffer}
            />
          )}
          {tab === 'crews' && (
            <CrewsPanel
              crew={props.crew}
              crews={props.crews}
              onCreate={props.onCreateCrew}
              onJoin={props.onJoinCrew}
              onLeave={props.onLeaveCrew}
              onRename={props.onRenameCrew}
              onKick={props.onKickMember}
            />
          )}
          {tab === 'friends' && (
            <FriendsPanel
              friends={props.friends}
              onAdd={props.onAddFriend}
              onRemove={props.onRemoveFriend}
            />
          )}
          {tab === 'profile' && <Profile identity={props.identity} profile={props.profile} />}
          {tab === 'leaderboard' && <Leaderboard entries={props.leaderboard} />}
          {tab === 'store' && <StorePanel identity={props.identity} onBuy={props.onStoreBuy} />}
          {tab === 'settings' && (
            <SettingsPanel
              identity={props.identity}
              settings={props.settings}
              onChange={props.onSettings}
              onBuyRename={props.onBuyRename}
            />
          )}
        </main>
      </div>
    </div>
  );
}
