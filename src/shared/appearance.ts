// Character appearance model — shared between the NUI editor, the client (which
// applies it to the ped) and the server (which persists it as a JSON string).

export interface Appearance {
  isFemale: boolean;
  /** Heritage: parent face ids (0-45) + blend (0-1) + skin blend (0-1). */
  shapeFirst: number;
  shapeSecond: number;
  shapeMix: number;
  skinMix: number;
  /** Hair component + colours. */
  hair: number;
  hairColor: number;
  hairHighlight: number;
  /** Eye colour (0-31). */
  eyeColor: number;
  /** Eyebrows (head overlay 2). */
  eyebrows: number;
  eyebrowColor: number;
  /** Beard / facial hair (head overlay 1); 255 = none. */
  beard: number;
  beardColor: number;
  /** 20 micro face features, each -1..1. */
  faceFeatures: number[];
}

export const FACE_FEATURE_COUNT = 20;

export function defaultAppearance(isFemale = false): Appearance {
  return {
    isFemale,
    shapeFirst: 0,
    shapeSecond: 0,
    shapeMix: 0.5,
    skinMix: 0.5,
    hair: 0,
    hairColor: 0,
    hairHighlight: 0,
    eyeColor: 0,
    eyebrows: 0,
    eyebrowColor: 0,
    beard: 255,
    beardColor: 0,
    faceFeatures: new Array(FACE_FEATURE_COUNT).fill(0),
  };
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Coerce arbitrary input into a valid Appearance (defensive on both ends). */
export function normalizeAppearance(input: Partial<Appearance> | undefined): Appearance {
  const d = defaultAppearance(!!input?.isFemale);
  if (!input) return d;
  const feats = Array.isArray(input.faceFeatures) ? input.faceFeatures : d.faceFeatures;
  return {
    isFemale: !!input.isFemale,
    shapeFirst: clamp(Math.floor(input.shapeFirst ?? d.shapeFirst), 0, 45),
    shapeSecond: clamp(Math.floor(input.shapeSecond ?? d.shapeSecond), 0, 45),
    shapeMix: clamp(input.shapeMix ?? d.shapeMix, 0, 1),
    skinMix: clamp(input.skinMix ?? d.skinMix, 0, 1),
    hair: Math.max(0, Math.floor(input.hair ?? d.hair)),
    hairColor: clamp(Math.floor(input.hairColor ?? d.hairColor), 0, 63),
    hairHighlight: clamp(Math.floor(input.hairHighlight ?? d.hairHighlight), 0, 63),
    eyeColor: clamp(Math.floor(input.eyeColor ?? d.eyeColor), 0, 31),
    eyebrows: clamp(Math.floor(input.eyebrows ?? d.eyebrows), 0, 33),
    eyebrowColor: clamp(Math.floor(input.eyebrowColor ?? d.eyebrowColor), 0, 63),
    beard: clamp(Math.floor(input.beard ?? d.beard), 0, 255),
    beardColor: clamp(Math.floor(input.beardColor ?? d.beardColor), 0, 63),
    faceFeatures: Array.from({ length: FACE_FEATURE_COUNT }, (_, i) => clamp(feats[i] ?? 0, -1, 1)),
  };
}

export function encodeAppearance(a: Appearance): string {
  return JSON.stringify(a);
}

export function decodeAppearance(raw: string | null | undefined): Appearance {
  if (!raw) return defaultAppearance(false);
  try {
    return normalizeAppearance(JSON.parse(raw) as Partial<Appearance>);
  } catch {
    return defaultAppearance(false);
  }
}
