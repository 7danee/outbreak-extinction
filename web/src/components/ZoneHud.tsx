import type { ZoneStatus, ZoneType } from '@shared/types';
import { Icon, type IconName } from './Icon';

const TAG: Record<ZoneType, string> = {
  safe: 'SAFE ZONE',
  redzone: 'REDZONE',
  darkzone: 'DARKZONE',
};

const ZONE_ICON: Record<ZoneType, IconName> = {
  safe: 'shield',
  redzone: 'radiation',
  darkzone: 'skull',
};

export function ZoneHud({ zone }: { zone: ZoneStatus }) {
  return (
    <div className={`zone-hud zone-hud--${zone.type}`}>
      <div className="zone-hud__frame" />
      <Icon name={ZONE_ICON[zone.type]} className="zone-hud__icon" />
      <div className="zone-hud__body">
        <div className="zone-hud__tag">{TAG[zone.type]}</div>
        <div className="zone-hud__label">{zone.label}</div>
      </div>
      <div className={`zone-hud__pvp ${zone.pvp ? 'is-on' : 'is-off'}`}>
        <Icon name={zone.pvp ? 'crosshairs' : 'shield'} />
        <span>{zone.pvp ? 'PVP' : 'SAFE'}</span>
      </div>
    </div>
  );
}
