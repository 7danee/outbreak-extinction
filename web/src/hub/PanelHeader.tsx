import type { ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon';

export function PanelHeader({
  icon,
  title,
  subtitle,
  right,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="panel-header">
      <div className="panel-header__left">
        <span className="panel-header__icon">
          <Icon name={icon} />
        </span>
        <div>
          <h2 className="panel-header__title">{title}</h2>
          {subtitle && <span className="panel-header__sub">{subtitle}</span>}
        </div>
      </div>
      {right && <div className="panel-header__right">{right}</div>}
    </div>
  );
}
