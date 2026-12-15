import { useState } from 'react';
import type { PlayerIdentity } from '@shared/types';
import type { Settings } from '../settings';
import { Icon } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

const RENAME_COST = 750;

type ToggleKey = keyof Settings['toggles'];
const TOGGLES: { key: ToggleKey; label: string; hint: string }[] = [
  { key: 'hints', label: 'Interaction hints', hint: 'Show the "press E" prompt near loot and events.' },
  { key: 'crosshair', label: 'Crosshair', hint: 'Show a centered reticle while deployed.' },
  { key: 'streamer', label: 'Streamer mode', hint: 'Hide your name and Discord avatar across the UI.' },
  { key: 'reduceMotion', label: 'Reduce motion', hint: 'Disable UI animations and transitions.' },
];

const KEYBINDS: { action: string; key: string }[] = [
  { action: 'Toggle inventory', key: 'CAPS' },
  { action: 'Despawn to menu', key: 'F1' },
  { action: 'Open lobby menu', key: 'F2' },
  { action: 'Interact / loot', key: 'E' },
];

export function SettingsPanel({
  identity,
  settings,
  onChange,
  onBuyRename,
}: {
  identity: PlayerIdentity | null;
  settings: Settings;
  onChange: (next: Settings) => void;
  onBuyRename: (name: string) => void;
}) {
  const [rename, setRename] = useState('');
  const cleanName = rename.replace(/[^A-Z0-9_-]/g, '');
  const gcoins = identity?.gcoins ?? 0;
  const canRename = cleanName.length >= 3 && cleanName.length <= 20 && gcoins >= RENAME_COST;

  const toggle = (key: ToggleKey) =>
    onChange({ ...settings, toggles: { ...settings.toggles, [key]: !settings.toggles[key] } });
  const setHudScale = (v: number) =>
    onChange({ ...settings, sliders: { ...settings.sliders, hudscale: v } });

  return (
    <div className="panel">
      <PanelHeader icon="settings" title="Settings" subtitle="Account, interface and keybinds" />

      <div className="account-box framed">
        <div className="account-box__left">
          <div className="settings__group-title">
            <Icon name="character" /> Account
          </div>
          <div className="account-box__name">
            Operator: <b>{identity?.name || '—'}</b>
          </div>
          <div className="account-box__hint">
            Change your permanent name for <b>{RENAME_COST.toLocaleString('en-US')}</b> G-Coins.
            Uppercase only, 3–20 characters.
          </div>
        </div>
        <div className="account-box__right">
          <input
            className="namegate__input account-box__input"
            value={cleanName}
            onChange={(e) => setRename(e.target.value.toUpperCase())}
            placeholder="NEW NAME"
            maxLength={20}
            spellCheck={false}
          />
          <button
            className="btn-primary account-box__btn"
            disabled={!canRename}
            onClick={() => {
              if (canRename) {
                onBuyRename(cleanName);
                setRename('');
              }
            }}
          >
            <Icon name="gcoins" />
            <span>{gcoins >= RENAME_COST ? `RENAME · ${RENAME_COST}` : 'NOT ENOUGH'}</span>
          </button>
        </div>
      </div>

      <div className="settings">
        <section className="settings__col">
          <div className="settings__group-title">Interface</div>
          {TOGGLES.map((t) => (
            <button key={t.key} className="setting-row" onClick={() => toggle(t.key)}>
              <div className="setting-row__text">
                <span className="setting-row__label">{t.label}</span>
                <span className="setting-row__hint">{t.hint}</span>
              </div>
              <span className={`switch ${settings.toggles[t.key] ? 'is-on' : ''}`}>
                <span className="switch__knob" />
              </span>
            </button>
          ))}

          <div className="setting-slider">
            <div className="setting-slider__head">
              <span>
                <Icon name="gauge" /> HUD scale
              </span>
              <span className="tnum">{settings.sliders.hudscale}%</span>
            </div>
            <input
              type="range"
              min={80}
              max={120}
              value={settings.sliders.hudscale}
              onChange={(e) => setHudScale(Number(e.target.value))}
            />
          </div>
        </section>

        <section className="settings__col">
          <div className="settings__group-title">
            <Icon name="keyboard" /> Keybinds
          </div>
          <ul className="keybinds">
            {KEYBINDS.map((k) => (
              <li key={k.action}>
                <span>{k.action}</span>
                <kbd>{k.key}</kbd>
              </li>
            ))}
          </ul>
          <p className="settings__note">
            Rebind keys in the FiveM menu (Settings → Key Bindings → Outbreak). Settings are saved on
            this PC.
          </p>
        </section>
      </div>
    </div>
  );
}
