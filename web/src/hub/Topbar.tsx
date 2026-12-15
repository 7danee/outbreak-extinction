import type { PlayerIdentity } from '@shared/types';
import { Icon } from '../components/Icon';

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export function Topbar({ identity }: { identity: PlayerIdentity | null }) {
  const xpPct = identity ? Math.min(100, (identity.xp / identity.xpMax) * 100) : 0;

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <Icon name="biohazard" className="topbar__brand-icon" />
        <div className="topbar__brand-text">
          <span className="topbar__brand-main">OUTBREAK</span>
          <span className="topbar__brand-sub">EXTINCTION</span>
        </div>
      </div>

      {identity && (
        <div className="topbar__account">
          <div className="wallet">
            <span className="wallet__chip">
              <Icon name="gcoins" className="wallet__icon wallet__icon--gcoins" />
              <span className="tnum">{fmt(identity.gcoins)}</span>
            </span>
            <span className="wallet__chip">
              <Icon name="cash" className="wallet__icon wallet__icon--cash" />
              <span className="tnum">{fmt(identity.cash)}</span>
            </span>
          </div>

          <div className="account-card">
            <div className="account-card__info">
              <span className="account-card__name">{identity.name || 'OPERATOR'}</span>
              <div className="account-card__sub">
                <span className={`account-card__crew ${identity.crew ? '' : 'is-none'}`}>
                  {identity.crew ? `[${identity.crew}]` : 'NO CREW'}
                </span>
                {identity.prestige > 0 && (
                  <span className="account-card__prestige">
                    <Icon name="trend" /> P{identity.prestige}
                  </span>
                )}
              </div>
              <div className="account-card__xp">
                <div className="account-card__xp-fill" style={{ width: `${xpPct}%` }} />
              </div>
            </div>

            <div className="account-card__avatar">
              {identity.avatarUrl ? (
                <img src={identity.avatarUrl} alt="" />
              ) : (
                <Icon name="profile" />
              )}
              <span className="account-card__level tnum">{identity.level}</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
