// Client side of timed loot events: map blips, world markers, contested looting
// via `E`, and pushing the state to the NUI HUD.
import { Net } from '../shared/events';
import type { LootEventState } from '../shared/types';
import { sendLootEvents } from './nui';
import { requestPrompt } from './prompt';

const E_KEY = 38; // INPUT_PICKUP

let states: LootEventState[] = [];
const blips = new Map<string, number>();

function setBlip(ev: LootEventState): void {
  let blip = blips.get(ev.id);
  if (!blip) {
    blip = AddBlipForCoord(ev.x, ev.y, ev.z);
    blips.set(ev.id, blip);
    SetBlipSprite(blip, ev.blipSprite);
    SetBlipColour(blip, ev.blipColor);
    SetBlipScale(blip, 1.1);
    SetBlipFlashes(blip, true);
    SetBlipAsShortRange(blip, false);
    BeginTextCommandSetBlipName('STRING');
    AddTextComponentSubstringPlayerName(ev.label);
    EndTextCommandSetBlipName(blip);
  }
}

function removeBlip(id: string): void {
  const blip = blips.get(id);
  if (blip) {
    RemoveBlip(blip);
    blips.delete(id);
  }
}

/** Handle a fresh state snapshot from the server. */
export function handleLootEventSync(next: LootEventState[]): void {
  states = Array.isArray(next) ? next : [];
  for (const ev of states) {
    if (ev.active) setBlip(ev);
    else removeBlip(ev.id);
  }
  sendLootEvents(states);
}

export function requestLootEvents(): void {
  emitNet(Net.lootEventSync);
}

/** Per-frame: draw markers + handle looting for nearby active events. */
export function lootEventTick(): void {
  const active = states.filter((e) => e.active);
  if (active.length === 0) return;

  const [px, py, pz] = GetEntityCoords(PlayerPedId(), true);

  for (const ev of active) {
    const dx = ev.x - px;
    const dy = ev.y - py;
    const dz = ev.z - pz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > 25) continue;

    DrawMarker(
      1,
      ev.x, ev.y, ev.z - 0.9,
      0, 0, 0,
      0, 0, 0,
      2.0, 2.0, 1.2,
      240, 180, 40, 140,
      false, false, 2, false,
      // @ts-expect-error optional native args accept undefined
      undefined, undefined, false,
    );

    if (dist <= 3.0) {
      requestPrompt('E', `to loot ${ev.label} · ${ev.remaining} left`);
      if (IsControlJustReleased(0, E_KEY)) {
        emitNet(Net.lootEventLoot, ev.id);
      }
    }
  }
}

export function clearLootEventBlips(): void {
  for (const id of [...blips.keys()]) removeBlip(id);
}
