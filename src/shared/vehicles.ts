// Vehicle item → GTA vehicle model mapping. Shared by server (validation) and
// client (spawning). Keyed by the item id in the registry.
export interface VehicleDef {
  model: string;
  label: string;
}

export const VEHICLES: Record<string, VehicleDef> = {
  veh_kuruma: { model: 'kuruma', label: 'Kuruma' },
  veh_bifta: { model: 'bifta', label: 'Bifta Buggy' },
  veh_sultan: { model: 'sultan', label: 'Sultan' },
};

export function getVehicle(itemId: string): VehicleDef | undefined {
  return VEHICLES[itemId];
}
