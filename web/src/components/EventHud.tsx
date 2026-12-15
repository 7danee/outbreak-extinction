import { useEffect, useState } from 'react';
import type { LootEventState } from '@shared/types';
import { Icon } from './Icon';

function mmss(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

export function EventHud({ events }: { events: LootEventState[] }) {
  // Local clock so countdowns tick without server spam.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const rows = events
    .map((e) => {
      if (e.active) {
        return { id: e.id, label: e.label, active: true, text: mmss(e.endsAt - now), remaining: e.remaining };
      }
      if (e.nextAt > now) {
        return { id: e.id, label: e.label, active: false, text: mmss(e.nextAt - now), remaining: 0 };
      }
      return null;
    })
    .filter(Boolean) as { id: string; label: string; active: boolean; text: string; remaining: number }[];

  if (rows.length === 0) return null;

  return (
    <div className="event-hud">
      {rows.map((r) => (
        <div key={r.id} className={`event-hud__row ${r.active ? 'is-active' : ''}`}>
          <Icon name={r.active ? 'bolt' : 'location'} className="event-hud__icon" />
          <span className="event-hud__label">{r.label}</span>
          {r.active ? (
            <span className="event-hud__meta">
              LIVE · <span className="tnum">{r.text}</span> · {r.remaining} left
            </span>
          ) : (
            <span className="event-hud__meta">
              next in <span className="tnum">{r.text}</span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
