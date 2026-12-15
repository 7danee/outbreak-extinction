import { Icon, type IconName } from './Icon';

export interface Toast {
  id: number;
  type: 'info' | 'success' | 'error';
  message: string;
}

const ICON: Record<Toast['type'], IconName> = {
  info: 'dot',
  success: 'bolt',
  error: 'warning',
};

export type ToastVariant = 'default' | 'center' | 'hud';

export function Notifications({
  toasts,
  variant = 'default',
}: {
  toasts: Toast[];
  variant?: ToastVariant;
}) {
  return (
    <div className={`toasts toasts--${variant}`}>
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.type}`}>
          <span className="toast__icon">
            <Icon name={ICON[t.type]} />
          </span>
          <span className="toast__msg">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
