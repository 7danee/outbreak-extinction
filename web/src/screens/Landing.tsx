import { useState } from 'react';
import type { PlayerIdentity } from '@shared/types';
import { Icon } from '../components/Icon';

export function Landing({
  identity,
  onPlay,
  onSetName,
}: {
  identity: PlayerIdentity | null;
  onPlay: () => void;
  onSetName: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const clean = name.replace(/[^A-Z0-9_-]/g, '');
  const valid = clean.length >= 3 && clean.length <= 20;
  // Identity not loaded yet → wait; loaded + not locked → must pick a name first.
  const needsName = !!identity && !identity.nameLocked;

  const submit = () => {
    if (valid) onSetName(clean);
  };

  return (
    <div className="landing">
      <div className="landing__glow" />
      <div className="landing__scan" />

      <div className="landing__top">
        <div className="brandmark">
          <Icon name="biohazard" className="brandmark__icon" />
          <span className="brandmark__text">OUTBREAK</span>
        </div>
        <div className="landing__server">
          <span className="statusdot statusdot--online" />
          SERVERS ONLINE
        </div>
      </div>

      <div className="landing__center">
        <div className="landing__eyebrow">STANDALONE · SURVIVAL · PVP</div>
        <h1 className="landing__title">
          OUTBREAK
          <span className="landing__title-sub">EXTINCTION</span>
        </h1>
        <p className="landing__tagline">Survive the zones. Loot everything. Outlast everyone.</p>

        {needsName ? (
          <div className="namegate">
            <div className="namegate__label">
              <Icon name="character" />
              <span>CHOOSE YOUR OPERATOR NAME</span>
            </div>
            <div className="namegate__row">
              <input
                className="namegate__input"
                value={clean}
                onChange={(e) => setName(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                placeholder="V0LTAGE"
                maxLength={20}
                autoFocus
                spellCheck={false}
              />
              <button className="btn-primary namegate__btn" disabled={!valid} onClick={submit}>
                <Icon name="chevron" />
                <span>CONFIRM</span>
              </button>
            </div>
            <div className="namegate__hint">
              <Icon name="lock" /> Uppercase only · 3–20 characters · permanent — choose carefully.
            </div>
          </div>
        ) : (
          <button className="btn-primary landing__play" onClick={onPlay} disabled={!identity}>
            <Icon name="play" />
            <span>{identity ? 'PLAY' : 'CONNECTING…'}</span>
          </button>
        )}

        {identity?.nameLocked && (
          <div className="landing__welcome">
            Welcome back, <b>{identity.name}</b> · Level {identity.level}
          </div>
        )}
      </div>

      <div className="landing__foot">
        <span>v0.9.0 · FREE ON GITHUB</span>
        <span className="landing__foot-sep" />
        <span>{needsName ? 'SET YOUR NAME TO CONTINUE' : 'PRESS PLAY TO ENTER THE LOBBY'}</span>
      </div>
    </div>
  );
}
