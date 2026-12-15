// Client world logic: zone detection, PvP/safe enforcement, loot interaction.
import { LootConfig, ZONES, ZoneConfig } from '../shared/config';
import { Net } from '../shared/events';
import type { LootPointDef, ZoneDef, ZoneStatus } from '../shared/types';
import { sendZone } from './nui';
import { flushPrompt, requestPrompt } from './prompt';
import { lootEventTick } from './lootevents';
import { clearZombies, setZombieState, startZombies } from './zombies';

const E_KEY = 38; // INPUT_PICKUP (defaults to E)

// Flatten all loot points, remembering their parent zone. Rebuilt whenever the
// server pushes fresh content (zones can change without a code edit).
function buildLootPoints(): { point: LootPointDef; zone: ZoneDef }[] {
  return ZONES.flatMap((zone) => (zone.lootPoints ?? []).map((point) => ({ point, zone })));
}
let LOOT_POINTS = buildLootPoints();

/** Recompute loot points after zones are replaced by a content sync. */
export function rebuildLootPoints(): void {
  LOOT_POINTS = buildLootPoints();
}

let currentZone: ZoneDef | null = null;
let deployed = false;
let deathHandled = false;
let onDeath: (() => void) | null = null;

/** Gate in-world logic (loot, PvP enforcement) until the player has deployed. */
export function setDeployed(value: boolean): void {
  deployed = value;
  if (value) deathHandled = false;
}

/** Register what happens when the deployed player dies (return to the hub). */
export function setOnDeath(cb: () => void): void {
  onDeath = cb;
}

function dist(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function playerCoords(): { x: number; y: number; z: number } {
  const [x, y, z] = GetEntityCoords(PlayerPedId(), true);
  return { x, y, z };
}

function zoneStatusFor(zone: ZoneDef | null): ZoneStatus {
  if (!zone) {
    return { zoneId: null, label: 'Wilderness', type: 'safe', pvp: false };
  }
  return {
    zoneId: zone.id,
    label: zone.label,
    type: zone.type,
    pvp: zone.type !== 'safe',
  };
}

/** Determine which zone the player is currently in (with exit hysteresis). */
function resolveZone(pos: { x: number; y: number; z: number }): ZoneDef | null {
  for (const zone of ZONES) {
    const d = dist(pos, zone.center);
    const staying = currentZone?.id === zone.id;
    const limit = zone.radius + (staying ? ZoneConfig.exitPadding : 0);
    if (d <= limit) return zone;
  }
  return null;
}

/** Slow poll: which zone are we in? Update HUD + notify server on change. */
function startZonePolling(): void {
  setInterval(() => {
    const zone = resolveZone(playerCoords());
    if (zone?.id !== currentZone?.id) {
      currentZone = zone;
      const status = zoneStatusFor(zone);
      sendZone(status);
      emitNet(Net.zoneChanged, zone?.id ?? null);
    }
  }, ZoneConfig.pollInterval);
}

/** Per-frame tick: safe-zone enforcement + loot marker/interaction. */
function startWorldTick(): void {
  setTick(async () => {
    // Keep the zombie manager in sync with our deploy/zone state every frame.
    setZombieState(deployed, currentZone?.type ?? null);

    // Nothing to render or enforce until the player has actually deployed.
    if (!deployed) {
      flushPrompt(); // clears any lingering prompt
      await new Promise<void>((r) => setTimeout(r, 250));
      return;
    }

    const ped = PlayerPedId();

    // Never let the AFK/idle camera kick in during a run.
    InvalidateIdleCam();
    InvalidateVehicleIdleCam();

    // Death → resolve the killer, notify the server, hand back to the hub.
    if (!deathHandled && IsEntityDead(ped)) {
      deathHandled = true;
      clearZombies();
      let killerServerId = 0;
      const killerPed = GetPedSourceOfDeath(ped);
      if (killerPed && killerPed !== ped && IsPedAPlayer(killerPed)) {
        const idx = NetworkGetPlayerIndexFromPed(killerPed);
        if (idx !== -1) killerServerId = GetPlayerServerId(idx);
      }
      emitNet(Net.playerDied, currentZone?.id ?? null, killerServerId, GetPedCauseOfDeath(ped));
      onDeath?.();
      return;
    }

    // Timed loot-event markers + looting.
    lootEventTick();

    const pos = playerCoords();

    // Safe-zone enforcement: block weapon fire + make the player damage-proof.
    const inSafe = currentZone?.type === 'safe';
    SetEntityInvincible(ped, inSafe);
    if (inSafe) {
      DisablePlayerFiring(PlayerId(), true);
      DisableControlAction(0, 24, true); // attack
      DisableControlAction(0, 25, true); // aim
    }

    // Nearest loot point in range.
    let nearest: LootPointDef | null = null;
    let nearestDist = Infinity;
    for (const { point } of LOOT_POINTS) {
      const d = dist(pos, point.coords);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = point;
      }
    }

    if (nearest && nearestDist <= 15) {
      const c = nearest.coords;
      DrawMarker(
        1,
        c.x,
        c.y,
        c.z - 0.95,
        0, 0, 0,
        0, 0, 0,
        0.8, 0.8, 0.6,
        90, 190, 120, 120,
        false, false, 2, false,
        // @ts-expect-error optional native args accept undefined
        undefined, undefined, false,
      );

      if (nearestDist <= LootConfig.interactDistance) {
        requestPrompt('E', 'to loot');
        if (IsControlJustReleased(0, E_KEY)) {
          emitNet(Net.lootPoint, nearest.id);
        }
      }
    }

    // Push whatever prompt (if any) was requested this frame to the NUI.
    flushPrompt();

    void ped;
  });
}

export function startWorld(): void {
  // Enable PvP globally; safe zones re-disable firing per tick.
  NetworkSetFriendlyFireOption(true);
  SetCanAttackFriendly(PlayerPedId(), true, true);
  startZonePolling();
  startWorldTick();
  startZombies();
}
