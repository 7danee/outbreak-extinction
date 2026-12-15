// Client appearance: apply an Appearance to the ped, and run the in-menu
// character editor (hidden creation interior + framing camera + live preview).
import type { Appearance } from '../shared/appearance';
import { FACE_FEATURE_COUNT } from '../shared/appearance';

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const MODEL_MALE = 'mp_m_freemode_01';
const MODEL_FEMALE = 'mp_f_freemode_01';

// Standard GTA character-creation interior, far below the map (private).
const INTERIOR = { x: 402.88, y: -996.45, z: -100.0, heading: 180.0 };
const CAMS = {
  face: { coords: [402.88, -997.9, -98.5] as const, rot: [0, 0, 0] as const, fov: 40 },
  body: { coords: [402.88, -999.6, -98.9] as const, rot: [0, 0, 0] as const, fov: 68 },
};
export type CamMode = keyof typeof CAMS;

let editorCam = 0;
let editorActive = false;
let editorSex: boolean | null = null;

/** Give the player the right freemode model (only when it actually changes). */
export async function ensureModel(isFemale: boolean): Promise<void> {
  const wanted = GetHashKey(isFemale ? MODEL_FEMALE : MODEL_MALE);
  if (GetEntityModel(PlayerPedId()) === wanted) return;
  RequestModel(wanted);
  let tries = 0;
  while (!HasModelLoaded(wanted) && tries++ < 200) await delay(10);
  if (!HasModelLoaded(wanted)) return;
  SetPlayerModel(PlayerId(), wanted);
  SetModelAsNoLongerNeeded(wanted);
  await delay(50);
  SetPedDefaultComponentVariation(PlayerPedId());
}

/** Apply an appearance to a ped (face blend, features, hair, overlays). */
export function applyAppearance(ped: number, a: Appearance): void {
  if (!ped || ped <= 0) return;
  SetPedHeadBlendData(
    ped,
    a.shapeFirst, a.shapeSecond, 0,
    a.shapeFirst, a.shapeSecond, 0,
    a.shapeMix, a.skinMix, 0.0,
    false,
  );
  for (let i = 0; i < FACE_FEATURE_COUNT; i++) SetPedFaceFeature(ped, i, a.faceFeatures[i] ?? 0);
  SetPedComponentVariation(ped, 2, a.hair, 0, 0);
  SetPedHairColor(ped, a.hairColor, a.hairHighlight);
  SetPedEyeColor(ped, a.eyeColor);
  // Eyebrows (overlay 2) — uses the hair colour palette (type 1).
  SetPedHeadOverlay(ped, 2, a.eyebrows, 1.0);
  SetPedHeadOverlayColor(ped, 2, 1, a.eyebrowColor, a.eyebrowColor);
  // Beard (overlay 1) — 255 = none.
  SetPedHeadOverlay(ped, 1, a.beard, a.beard === 255 ? 0.0 : 1.0);
  SetPedHeadOverlayColor(ped, 1, 1, a.beardColor, a.beardColor);
}

/** Apply the full model + appearance to the local player ped. */
export async function applyToPlayer(a: Appearance): Promise<void> {
  await ensureModel(a.isFemale);
  applyAppearance(PlayerPedId(), a);
}

export function setEditorCam(mode: CamMode): void {
  const c = CAMS[mode];
  if (editorCam) DestroyCam(editorCam, false);
  editorCam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true);
  SetCamCoord(editorCam, c.coords[0], c.coords[1], c.coords[2]);
  SetCamRot(editorCam, c.rot[0], c.rot[1], c.rot[2], 2);
  SetCamFov(editorCam, c.fov);
  SetCamActive(editorCam, true);
  RenderScriptCams(true, true, 400, true, false);
}

export function setEditorHeading(deg: number): void {
  const ped = PlayerPedId();
  if (ped > 0) SetEntityHeading(ped, (INTERIOR.heading + deg) % 360);
}

/** Enter the editor: place the ped in the interior, show it, frame the camera. */
export async function enterEditor(a: Appearance): Promise<void> {
  editorActive = true;
  editorSex = a.isFemale;
  await applyToPlayer(a);
  const ped = PlayerPedId();
  // No weapon in the character preview — empty hands only.
  RemoveAllPedWeapons(ped, true);
  SetCurrentPedWeapon(ped, GetHashKey('WEAPON_UNARMED'), true);
  RequestCollisionAtCoord(INTERIOR.x, INTERIOR.y, INTERIOR.z);
  // SetEntityCoords (not …NoOffset) so the ped stands ON the floor, not sunk in.
  SetEntityCoords(ped, INTERIOR.x, INTERIOR.y, INTERIOR.z, false, false, false, false);
  SetEntityHeading(ped, INTERIOR.heading);
  FreezeEntityPosition(ped, true);
  SetEntityVisible(ped, true, false);
  SetEntityInvincible(ped, true);
  let tries = 0;
  while (!HasCollisionLoadedAroundEntity(ped) && tries++ < 100) await delay(20);
  setEditorCam('face');
}

/**
 * Live-update the ped while editing. Only re-positions/re-freezes when the MODEL
 * actually changes (male⇄female) — otherwise we just re-apply the look. Doing a
 * teleport on every slider tick made the ped snap/twitch ("spacking").
 */
export async function updateEditor(a: Appearance): Promise<void> {
  if (!editorActive) return;

  if (editorSex !== a.isFemale) {
    await ensureModel(a.isFemale);
    editorSex = a.isFemale;
    const ped = PlayerPedId();
    SetEntityCoords(ped, INTERIOR.x, INTERIOR.y, INTERIOR.z, false, false, false, false);
    SetEntityHeading(ped, INTERIOR.heading);
    FreezeEntityPosition(ped, true);
    SetEntityInvincible(ped, true);
    RemoveAllPedWeapons(ped, true);
  }

  // Appearance-only change (skin, hair, features) — no coords, no snap.
  applyAppearance(PlayerPedId(), a);
}

export function exitEditor(): void {
  editorActive = false;
  editorSex = null;
  if (editorCam) {
    RenderScriptCams(false, false, 0, true, false);
    DestroyCam(editorCam, false);
    editorCam = 0;
  }
}

export function isEditorActive(): boolean {
  return editorActive;
}
