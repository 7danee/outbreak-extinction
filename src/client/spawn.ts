// Spawn / lobby-camera system.
//
// Pre-spawn ("lobby") state: the ped is frozen, hidden and invincible while a
// scenic scripted camera plays behind the NUI menu. On deploy we fade out,
// place + reset the ped at a zone spawn point, restore the gameplay camera and
// fade back in — a clean, real spawn instead of a raw teleport.
import { ZONES } from '../shared/config';
import type { SpawnPoint } from '../shared/types';

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// Scenic camera used while the menu is open (overlooking downtown).
const LOBBY_CAM = {
  pos: { x: 172.0, y: -945.0, z: 45.0 },
  look: { x: 235.0, y: -905.0, z: 28.0 },
  fov: 55.0,
};

let lobbyCam = 0;

function pickSpawn(zoneId: string): SpawnPoint {
  const zone = ZONES.find((z) => z.id === zoneId);
  if (zone?.spawns && zone.spawns.length > 0) {
    return zone.spawns[Math.floor(Math.random() * zone.spawns.length)];
  }
  const c = zone?.center ?? { x: 0, y: 0, z: 72 };
  return { x: c.x, y: c.y, z: c.z, heading: 0 };
}

/**
 * Prepare the very first spawn without spawnmanager: wait for the session, force
 * a ped to exist at a holding spot, and dismiss the loading screen. This makes
 * the resource self-sufficient (like rpHub, which also spawns itself).
 */
export async function prepareInitialSpawn(): Promise<void> {
  let tries = 0;
  while (!NetworkIsSessionStarted() && tries < 400) {
    await delay(50);
    tries++;
  }

  const hold = LOBBY_CAM.look;
  RequestCollisionAtCoord(hold.x, hold.y, hold.z);
  NetworkResurrectLocalPlayer(hold.x, hold.y, hold.z, 0.0, 0, false);

  // End the GAME-side loading screen (world renders behind), but keep the branded
  // loadscreen NUI up until the login is ready — dismissLoadingScreen() does that.
  ShutdownLoadingScreen();
}

/** Dismiss the branded loadscreen NUI (call once the login is on screen). */
export function dismissLoadingScreen(): void {
  ShutdownLoadingScreenNui();
}

/** Enter the pre-spawn lobby: hide + freeze the ped, start the scenic camera. */
export function enterLobby(): void {
  const ped = PlayerPedId();
  FreezeEntityPosition(ped, true);
  SetEntityVisible(ped, false, false);
  SetEntityInvincible(ped, true);
  SetEntityCollision(ped, false, false);
  SetPlayerControl(PlayerId(), false, 0);
  DisplayRadar(false);

  if (!lobbyCam) {
    lobbyCam = CreateCamWithParams(
      'DEFAULT_SCRIPTED_CAMERA',
      LOBBY_CAM.pos.x, LOBBY_CAM.pos.y, LOBBY_CAM.pos.z,
      0.0, 0.0, 0.0,
      LOBBY_CAM.fov,
      true, 2,
    );
    PointCamAtCoord(lobbyCam, LOBBY_CAM.look.x, LOBBY_CAM.look.y, LOBBY_CAM.look.z);
    SetCamActive(lobbyCam, true);
    RenderScriptCams(true, false, 0, true, false);
  }

  DoScreenFadeIn(600);
}

/**
 * Deploy the player into a zone with a proper fade + reset. `applyLook` sets the
 * ped model + appearance while the screen is black (it may change the ped handle,
 * so everything after is re-fetched).
 */
export async function deploySpawn(
  zoneId: string,
  applyLook?: () => Promise<void>,
): Promise<void> {
  const spawn = pickSpawn(zoneId);

  DoScreenFadeOut(500);
  let t = 0;
  while (!IsScreenFadedOut() && t < 40) {
    await delay(50);
    t++;
  }

  // Tear down the lobby camera.
  RenderScriptCams(false, false, 0, true, false);
  if (lobbyCam) {
    DestroyCam(lobbyCam, false);
    lobbyCam = 0;
  }

  // Stream collision in around the target before we drop the player.
  RequestCollisionAtCoord(spawn.x, spawn.y, spawn.z);
  NetworkResurrectLocalPlayer(spawn.x, spawn.y, spawn.z, spawn.heading, 0, false);

  // Apply model + appearance while black (changes the ped handle).
  if (applyLook) await applyLook();

  const ped = PlayerPedId();
  SetEntityCoordsNoOffset(ped, spawn.x, spawn.y, spawn.z, false, false, false);
  SetEntityHeading(ped, spawn.heading);
  ClearPedTasksImmediately(ped);
  RemoveAllPedWeapons(ped, true);
  ClearPedBloodDamage(ped);
  SetEntityHealth(ped, GetEntityMaxHealth(ped));
  ClearPlayerWantedLevel(PlayerId());

  // Wait for the world to load around the spawn point.
  let waited = 0;
  while (!HasCollisionLoadedAroundEntity(ped) && waited < 100) {
    await delay(50);
    waited++;
  }

  SetEntityCollision(ped, true, true);
  SetEntityVisible(ped, true, false);
  FreezeEntityPosition(ped, false);
  SetEntityInvincible(ped, false);
  SetPlayerControl(PlayerId(), true, 0);
  DisplayRadar(true);

  // Faster sprint for everyone (1.0–1.49).
  SetRunSprintMultiplierForPlayer(PlayerId(), 1.25);

  DoScreenFadeIn(700);
}
