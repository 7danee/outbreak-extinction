// Client-side zombie manager. Each client spawns + drives the zombies around
// its own player (standard FiveM pattern for AI density). Zombies only appear
// in combat zones (red/darkzone), chase the player, and award XP/EP on death.
import { ZombieConfig } from '../shared/config';
import { Net } from '../shared/events';
import type { ZoneType } from '../shared/types';

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const zombies = new Set<number>();
let zGroup = 0;
let started = false;
let tickCounter = 0;

// Live context, updated each frame by world.ts.
let ctxDeployed = false;
let ctxZone: ZoneType | null = null;

export function setZombieState(deployed: boolean, zone: ZoneType | null): void {
  ctxDeployed = deployed;
  ctxZone = zone;
}

function randomModel(): string {
  const list = ZombieConfig.models;
  return list[Math.floor(Math.random() * list.length)];
}

async function loadClipset(): Promise<void> {
  RequestAnimSet(ZombieConfig.walkClipset);
  let t = 0;
  while (!HasAnimSetLoaded(ZombieConfig.walkClipset) && t < 100) {
    await delay(20);
    t++;
  }
}

async function spawnZombie(): Promise<void> {
  const player = PlayerPedId();
  const [px, py, pz] = GetEntityCoords(player, true);

  const angle = Math.random() * Math.PI * 2;
  const dist = ZombieConfig.spawnMinDist + Math.random() * (ZombieConfig.spawnMaxDist - ZombieConfig.spawnMinDist);
  const x = px + Math.cos(angle) * dist;
  const y = py + Math.sin(angle) * dist;
  const [foundGround, groundZ] = GetGroundZFor_3dCoord(x, y, pz + 60.0, false);
  const z = foundGround ? groundZ : pz;

  const model = randomModel();
  const hash = GetHashKey(model);
  RequestModel(hash);
  let t = 0;
  while (!HasModelLoaded(hash) && t < 150) {
    await delay(15);
    t++;
  }
  if (!HasModelLoaded(hash)) return;

  const zomb = CreatePed(4, hash, x, y, z, Math.random() * 360.0, false, false);
  SetModelAsNoLongerNeeded(hash);
  if (!zomb || !DoesEntityExist(zomb)) return;

  SetPedMaxHealth(zomb, ZombieConfig.health);
  SetEntityHealth(zomb, ZombieConfig.health);
  SetPedRelationshipGroupHash(zomb, zGroup);
  GiveWeaponToPed(zomb, GetHashKey('WEAPON_UNARMED'), 0, false, true);

  // Aggressive, fearless melee behaviour.
  SetPedFleeAttributes(zomb, 0, false);
  SetPedCombatAttributes(zomb, 46, true); // BF_AlwaysFight
  SetPedCombatAttributes(zomb, 5, true); // BF_CanFightArmedPedsWhenNotArmed
  SetPedCombatAttributes(zomb, 0, false); // BF_CanUseCover off — rush the player
  SetPedCombatAttributes(zomb, 1, false); // BF_CanUseVehicles off
  SetPedCombatRange(zomb, 2); // far
  SetPedDropsWeaponsWhenDead(zomb, false);
  SetPedMovementClipset(zomb, ZombieConfig.walkClipset, 1.0);

  TaskCombatPed(zomb, player, 0, 16);
  zombies.add(zomb);
}

function despawn(zomb: number): void {
  if (DoesEntityExist(zomb)) {
    SetEntityAsMissionEntity(zomb, true, true);
    DeleteEntity(zomb);
  }
  zombies.delete(zomb);
}

/** Remove every zombie (on death / return to hub / leaving a combat zone). */
export function clearZombies(): void {
  for (const z of [...zombies]) despawn(z);
}

function maintain(): void {
  const player = PlayerPedId();
  const [px, py, pz] = GetEntityCoords(player, true);

  for (const z of [...zombies]) {
    if (!DoesEntityExist(z)) {
      zombies.delete(z);
      continue;
    }
    if (IsEntityDead(z)) {
      if (GetPedSourceOfDeath(z) === player) emitNet(Net.zombieKilled);
      // Let the engine clean up the corpse; stop tracking it.
      SetPedAsNoLongerNeeded(z);
      zombies.delete(z);
      continue;
    }
    const [zx, zy, zz] = GetEntityCoords(z, true);
    if (GetDistanceBetweenCoords(px, py, pz, zx, zy, zz, true) > ZombieConfig.despawnDist) {
      despawn(z);
    }
  }
}

function loop(): void {
  tickCounter++;

  const inCombatZone = ctxDeployed && (ctxZone === 'redzone' || ctxZone === 'darkzone');

  // Always maintain (kill detection + cleanup), even after leaving a zone.
  maintain();

  if (!inCombatZone) {
    // Outside combat zones we let existing zombies drift away via despawnDist,
    // but stop spawning new ones.
    return;
  }

  if (tickCounter % ZombieConfig.spawnEveryTicks === 0 && zombies.size < ZombieConfig.maxAlive) {
    void spawnZombie();
  }
}

export function startZombies(): void {
  if (started) return;
  started = true;

  const [, group] = AddRelationshipGroup('OBEXT_ZOMBIE');
  zGroup = group;
  // Zombies hate players; players are treated as their enemies.
  SetRelationshipBetweenGroups(5, zGroup, GetHashKey('PLAYER'));
  SetRelationshipBetweenGroups(5, GetHashKey('PLAYER'), zGroup);

  void loadClipset();
  setInterval(loop, ZombieConfig.tickMs);
}
