// Vehicle items: using one spawns a car and seats the player; leaving it stores
// the car back into the inventory two seconds later (server returns the item).
import { Net } from '../shared/events';

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const EXIT_STORE_DELAY = 2000; // ms out of the car before it packs itself away

let vehEntity = 0;
let tickHandle: number | null = null;
let exitAt = 0; // GetGameTimer() when the player left the car (0 = seated/none)

async function createVehicleInFront(model: string): Promise<number> {
  const hash = GetHashKey(model);
  RequestModel(hash);
  let tries = 0;
  while (!HasModelLoaded(hash) && tries++ < 200) await delay(10);
  if (!HasModelLoaded(hash)) return 0;

  const ped = PlayerPedId();
  const [x, y, z] = GetEntityCoords(ped, true);
  const heading = GetEntityHeading(ped);
  const rad = (-heading * Math.PI) / 180;
  const fx = x + Math.sin(rad) * 3.2;
  const fy = y + Math.cos(rad) * 3.2;

  const veh = CreateVehicle(hash, fx, fy, z, heading, true, false);
  SetModelAsNoLongerNeeded(hash);
  SetVehicleOnGroundProperly(veh);
  SetVehicleHasBeenOwnedByPlayer(veh, true);
  SetEntityAsMissionEntity(veh, true, true);
  return veh;
}

function stopTick(): void {
  if (tickHandle !== null) {
    clearTick(tickHandle);
    tickHandle = null;
  }
}

function deleteVehicle(): void {
  if (!vehEntity) return;
  const e = vehEntity;
  vehEntity = 0;
  exitAt = 0;
  stopTick();
  if (DoesEntityExist(e)) {
    SetEntityAsMissionEntity(e, true, true);
    DeleteVehicle(e);
    if (DoesEntityExist(e)) DeleteEntity(e);
  }
}

/** Spawn the car for a used vehicle item and put the player in the driver seat. */
export function spawnVehicle(model: string): void {
  if (vehEntity) return; // one out at a time
  void (async () => {
    const veh = await createVehicleInFront(model);
    if (!veh) return;
    vehEntity = veh;
    exitAt = 0;
    SetPedIntoVehicle(PlayerPedId(), veh, -1); // -1 = driver
    startWatch();
  })();
}

function startWatch(): void {
  stopTick();
  tickHandle = setTick(() => {
    if (!vehEntity) {
      stopTick();
      return;
    }
    const inThisVehicle = GetVehiclePedIsIn(PlayerPedId(), false) === vehEntity;
    if (inThisVehicle) {
      exitAt = 0;
      return;
    }
    // Player is out of the car — start / check the store countdown.
    if (exitAt === 0) exitAt = GetGameTimer();
    else if (GetGameTimer() - exitAt >= EXIT_STORE_DELAY) storeVehicle();
  });
}

/** Despawn the car and ask the server to return the item to the inventory. */
export function storeVehicle(): void {
  if (!vehEntity) return;
  deleteVehicle();
  emitNet(Net.vehicleStore);
}

/** Hard-clear the car without returning the item (death cleanup). */
export function clearVehicle(): void {
  deleteVehicle();
}
