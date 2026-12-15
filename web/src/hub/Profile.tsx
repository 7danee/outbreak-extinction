import type { PlayerIdentity, ProfileStats } from '@shared/types';
import { Icon, type IconName } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export function Profile({
  identity,
  profile,
}: {
  identity: PlayerIdentity | null;
  profile: ProfileStats | null;
}) {
  const kd = profile && profile.deaths > 0 ? (profile.kills / profile.deaths).toFixed(2) : '—';
  const hours = profile ? Math.round(profile.playtimeMinutes / 60) : 0;

  return (
    <div className="panel">
      <PanelHeader icon="profile" title="Profile" subtitle="Your record across the wasteland" />

      {identity && (
        <div className="profile__hero framed">
          <div className="profile__avatar">
            {identity.avatarUrl ? (
              <img className="profile__avatar-img" src={identity.avatarUrl} alt="" />
            ) : (
              identity.name.slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="profile__id">
            <h3 className="profile__name">{identity.name}</h3>
            <div className="profile__meta">
              <span className="chip chip--outline">P{identity.prestige}</span>
              <span className="chip chip--outline">LVL {identity.level}</span>
              {identity.crew && <span className="chip chip--outline">[{identity.crew}]</span>}
            </div>
          </div>
          <div className="profile__ep">
            <span className="profile__ep-num tnum">{fmt(identity.extinctionPoints)}</span>
            <span className="profile__ep-label">EXTINCTION POINTS</span>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <Stat icon="crosshairs" label="Kills" value={profile ? fmt(profile.kills) : '—'} />
        <Stat icon="skull" label="Deaths" value={profile ? fmt(profile.deaths) : '—'} />
        <Stat icon="trend" label="K/D" value={kd} accent />
        <Stat icon="radiation" label="Redzone kills" value={profile ? fmt(profile.killsRedzone) : '—'} />
        <Stat icon="skull" label="Darkzone kills" value={profile ? fmt(profile.killsDarkzone) : '—'} />
        <Stat icon="health" label="Zombie kills" value={profile ? fmt(profile.zombieKills) : '—'} />
        <Stat icon="bolt" label="Playtime" value={`${fmt(hours)}h`} />
        <Stat icon="crew" label="Crew" value={identity?.crew ?? 'None'} />
      </div>

      {profile && profile.badges.length > 0 && (
        <div className="badges">
          <div className="badges__title">BADGES</div>
          <div className="badges__list">
            {profile.badges.map((b) => (
              <span key={b} className="badge">
                <Icon name="bolt" /> {b}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: IconName;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="stat framed">
      <Icon name={icon} className="stat__icon" />
      <span className={`stat__value tnum ${accent ? 'accent' : ''}`}>{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}
