import { useEffect, useRef, useState } from 'react';
import type { Appearance } from '@shared/appearance';
import { normalizeAppearance } from '@shared/appearance';
import { Icon } from '../components/Icon';

interface Props {
  initial: Appearance;
  onEnter: () => void;
  onExit: () => void;
  onUpdate: (a: Appearance) => void;
  onSave: (a: Appearance) => void;
  onCam: (mode: 'face' | 'body') => void;
  onRotate: (deg: number) => void;
}

// A handful of expressive face features (index → label). See SetPedFaceFeature.
const FACE: { index: number; label: string }[] = [
  { index: 0, label: 'Nose width' },
  { index: 1, label: 'Nose height' },
  { index: 10, label: 'Cheeks' },
  { index: 11, label: 'Eyes' },
  { index: 12, label: 'Lips' },
  { index: 13, label: 'Jaw' },
  { index: 16, label: 'Chin' },
];

export function CharacterPanel(props: Props) {
  const [a, setA] = useState<Appearance>(() => normalizeAppearance(props.initial));
  const [cam, setCam] = useState<'face' | 'body'>('face');
  const [rot, setRot] = useState(0);
  const entered = useRef(false);

  // Enter the in-game editor on mount, leave on unmount.
  useEffect(() => {
    entered.current = true;
    props.onEnter();
    // Push the starting look so the ped matches the UI immediately.
    props.onUpdate(normalizeAppearance(props.initial));
    return () => props.onExit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If the saved appearance arrives (or changes) after mount, adopt it so the
  // editor always reflects the stored character.
  useEffect(() => {
    setA(normalizeAppearance(props.initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.initial]);

  const change = (patch: Partial<Appearance>) => {
    setA((prev) => {
      const next = normalizeAppearance({ ...prev, ...patch });
      props.onUpdate(next);
      return next;
    });
  };

  const setFeature = (index: number, value: number) => {
    setA((prev) => {
      const feats = prev.faceFeatures.slice();
      feats[index] = value;
      const next = normalizeAppearance({ ...prev, faceFeatures: feats });
      props.onUpdate(next);
      return next;
    });
  };

  return (
    <div className="editor">
      <div className="editor__panel framed">
        <div className="editor__head">
          <div className="editor__head-title">
            <Icon name="character" />
            <span>CHARACTER</span>
          </div>
          <div className="editor__cam">
            <button
              className={`seg ${cam === 'face' ? 'is-active' : ''}`}
              onClick={() => {
                setCam('face');
                props.onCam('face');
              }}
            >
              Face
            </button>
            <button
              className={`seg ${cam === 'body' ? 'is-active' : ''}`}
              onClick={() => {
                setCam('body');
                props.onCam('body');
              }}
            >
              Body
            </button>
          </div>
        </div>

        <div className="editor__scroll">
          <Section title="Model">
            <div className="editor__sex">
              <button
                className={`sex ${!a.isFemale ? 'is-active' : ''}`}
                onClick={() => change({ isFemale: false })}
              >
                Male
              </button>
              <button
                className={`sex ${a.isFemale ? 'is-active' : ''}`}
                onClick={() => change({ isFemale: true })}
              >
                Female
              </button>
            </div>
            <Slider label="Skin tone" value={a.skinMix} min={0} max={1} step={0.05}
              onChange={(v) => change({ skinMix: v })} />
          </Section>

          <Section title="Heritage">
            <Stepper label="Father" value={a.shapeFirst} min={0} max={45}
              onChange={(v) => change({ shapeFirst: v })} />
            <Stepper label="Mother" value={a.shapeSecond} min={0} max={45}
              onChange={(v) => change({ shapeSecond: v })} />
            <Slider label="Resemblance" value={a.shapeMix} min={0} max={1} step={0.05}
              onChange={(v) => change({ shapeMix: v })} />
          </Section>

          <Section title="Hair & Colour">
            <Stepper label="Hair style" value={a.hair} min={0} max={45}
              onChange={(v) => change({ hair: v })} />
            <Stepper label="Hair colour" value={a.hairColor} min={0} max={63}
              onChange={(v) => change({ hairColor: v })} />
            <Stepper label="Eye colour" value={a.eyeColor} min={0} max={31}
              onChange={(v) => change({ eyeColor: v })} />
          </Section>

          <Section title="Brows & Beard">
            <Stepper label="Eyebrows" value={a.eyebrows} min={0} max={33}
              onChange={(v) => change({ eyebrows: v })} />
            <Stepper label="Brow colour" value={a.eyebrowColor} min={0} max={63}
              onChange={(v) => change({ eyebrowColor: v })} />
            <div className="editor__beard-row">
              <Stepper
                label="Beard"
                value={a.beard === 255 ? 0 : a.beard}
                min={0}
                max={28}
                disabled={a.beard === 255}
                onChange={(v) => change({ beard: v })}
              />
              <button
                className={`chip--outline editor__none ${a.beard === 255 ? 'is-active' : ''}`}
                onClick={() => change({ beard: a.beard === 255 ? 0 : 255 })}
              >
                None
              </button>
            </div>
            <Stepper label="Beard colour" value={a.beardColor} min={0} max={63}
              onChange={(v) => change({ beardColor: v })} />
          </Section>

          <Section title="Face shape">
            {FACE.map((f) => (
              <Slider
                key={f.index}
                label={f.label}
                value={a.faceFeatures[f.index] ?? 0}
                min={-1}
                max={1}
                step={0.1}
                onChange={(v) => setFeature(f.index, v)}
              />
            ))}
          </Section>
        </div>

        <div className="editor__footer">
          <div className="editor__rotate">
            <Icon name="rotate" className="editor__rotate-icon" />
            <input
              type="range"
              min={0}
              max={360}
              value={rot}
              onChange={(e) => {
                const deg = Number(e.target.value);
                setRot(deg);
                props.onRotate(deg);
              }}
            />
          </div>
          <button className="btn-primary" onClick={() => props.onSave(a)}>
            <Icon name="save" />
            <span>SAVE</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="editor__section">
      <div className="editor__section-title">{title}</div>
      {children}
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className={`ctl ${disabled ? 'is-disabled' : ''}`}>
      <span className="ctl__label">{label}</span>
      <div className="ctl__stepper">
        <button className="ctl__btn" disabled={disabled} onClick={() => onChange(clamp(value - 1))}>
          −
        </button>
        <span className="ctl__value tnum">{value}</span>
        <button className="ctl__btn" disabled={disabled} onClick={() => onChange(clamp(value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="ctl">
      <span className="ctl__label">{label}</span>
      <input
        className="ctl__range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
