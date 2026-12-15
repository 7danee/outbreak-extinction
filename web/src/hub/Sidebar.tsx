import { Icon, type IconName } from '../components/Icon';

export type HubTab =
  | 'deploy'
  | 'character'
  | 'inventory'
  | 'crafting'
  | 'marketplace'
  | 'crews'
  | 'friends'
  | 'profile'
  | 'leaderboard'
  | 'store'
  | 'settings';

const NAV: { tab: HubTab; icon: IconName; label: string }[] = [
  { tab: 'deploy', icon: 'deploy', label: 'Deploy' },
  { tab: 'character', icon: 'character', label: 'Character' },
  { tab: 'inventory', icon: 'inventory', label: 'Inventory' },
  { tab: 'crafting', icon: 'craft', label: 'Crafting' },
  { tab: 'marketplace', icon: 'marketplace', label: 'Marketplace' },
  { tab: 'crews', icon: 'crews', label: 'Crews' },
  { tab: 'friends', icon: 'crew', label: 'Friends' },
  { tab: 'profile', icon: 'profile', label: 'Profile' },
  { tab: 'leaderboard', icon: 'leaderboard', label: 'Leaderboard' },
];

const NAV_BOTTOM: { tab: HubTab; icon: IconName; label: string }[] = [
  { tab: 'store', icon: 'store', label: 'Outstore' },
  { tab: 'settings', icon: 'settings', label: 'Settings' },
];

export function Sidebar({ active, onChange }: { active: HubTab; onChange: (t: HubTab) => void }) {
  const item = (n: (typeof NAV)[number]) => (
    <button
      key={n.tab}
      className={`nav-item ${active === n.tab ? 'is-active' : ''}`}
      onClick={() => onChange(n.tab)}
    >
      <span className="nav-item__bar" />
      <Icon name={n.icon} className="nav-item__icon" />
      <span className="nav-item__label">{n.label}</span>
    </button>
  );

  return (
    <nav className="sidebar">
      <div className="sidebar__group">{NAV.map(item)}</div>
      <div className="sidebar__group">{NAV_BOTTOM.map(item)}</div>
    </nav>
  );
}
