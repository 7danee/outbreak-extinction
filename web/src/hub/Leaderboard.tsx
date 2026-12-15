import type { LeaderboardEntry } from '@shared/types';
import { PanelHeader } from './PanelHeader';

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export function Leaderboard({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="panel">
      <PanelHeader
        icon="leaderboard"
        title="Leaderboard"
        subtitle="Top operators by Extinction Points"
      />

      <div className="lb framed">
        <div className="lb__row lb__row--head">
          <span className="lb__rank">#</span>
          <span>Operator</span>
          <span className="lb__crew">Crew</span>
          <span className="lb__num">Kills</span>
          <span className="lb__num">Deaths</span>
          <span className="lb__num">Ext. Points</span>
        </div>
        <div className="lb__scroll">
          {entries.map((e) => (
            <div key={e.rank} className={`lb__row ${e.rank <= 3 ? `lb__row--top${e.rank}` : ''}`}>
              <span className="lb__rank tnum">{e.rank}</span>
              <span className="lb__name">{e.name}</span>
              <span className="lb__crew">{e.crew ? `[${e.crew}]` : '—'}</span>
              <span className="lb__num tnum">{fmt(e.kills)}</span>
              <span className="lb__num tnum">{fmt(e.deaths)}</span>
              <span className="lb__num lb__num--ep tnum">{fmt(e.extinctionPoints)}</span>
            </div>
          ))}
          {entries.length === 0 && <div className="empty-note">No leaderboard data yet.</div>}
        </div>
      </div>
    </div>
  );
}
