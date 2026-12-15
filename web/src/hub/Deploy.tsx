import { useState } from 'react';
import type { ZoneSummary, ZoneType } from '@shared/types';
import { Icon, type IconName } from '../components/Icon';
import { MOCK_ZONES } from '../data/mock';
import { PanelHeader } from './PanelHeader';

const ZONE_ICON: Record<ZoneType, IconName> = {
  safe: 'shield',
  redzone: 'radiation',
  darkzone: 'skull',
};

const TIER_LABEL = { low: 'LOW LOOT', medium: 'MEDIUM LOOT', high: 'HIGH LOOT' } as const;

export function Deploy({ onDeploy }: { onDeploy: (zoneId: string) => void }) {
  const zones = MOCK_ZONES;
  const [selected, setSelected] = useState<string>(zones[1]?.id ?? zones[0]?.id ?? '');
  const active = zones.find((z) => z.id === selected) ?? null;

  return (
    <div className="panel deploy">
      <PanelHeader
        icon="deploy"
        title="Deploy"
        subtitle="Choose an insertion zone and drop in"
      />

      <div className="deploy__grid">
        {zones.map((z) => (
          <ZoneCard
            key={z.id}
            zone={z}
            selected={z.id === selected}
            onSelect={() => setSelected(z.id)}
          />
        ))}
      </div>

      <div className="deploy__action">
        <div className="deploy__action-info">
          {active && (
            <>
              <span className={`deploy__action-tag zone-fg--${active.type}`}>
                <Icon name={ZONE_ICON[active.type]} /> {active.label}
              </span>
              <span className="deploy__action-sub">
                {active.playersOnline} operators active · {TIER_LABEL[active.lootTier]}
              </span>
            </>
          )}
        </div>
        <button className="btn-primary btn-primary--lg" disabled={!active} onClick={() => onDeploy(selected)}>
          <Icon name="deploy" />
          <span>DEPLOY</span>
        </button>
      </div>
    </div>
  );
}

function ZoneCard({
  zone,
  selected,
  onSelect,
}: {
  zone: ZoneSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`zone-card zone-card--${zone.type} ${selected ? 'is-selected' : ''}`}
      onClick={onSelect}
    >
      <div className="zone-card__frame" />
      <div className="zone-card__top">
        <Icon name={ZONE_ICON[zone.type]} className="zone-card__icon" />
        <span className={`zone-card__tier tier--${zone.lootTier}`}>{TIER_LABEL[zone.lootTier]}</span>
      </div>
      <h3 className="zone-card__title">{zone.label}</h3>
      <div className="zone-card__type">{zone.type.toUpperCase()}</div>
      <p className="zone-card__desc">{zone.description}</p>
      <div className="zone-card__foot">
        <span className="statusdot statusdot--online" />
        <span className="tnum">{zone.playersOnline}</span> online
      </div>
    </button>
  );
}
