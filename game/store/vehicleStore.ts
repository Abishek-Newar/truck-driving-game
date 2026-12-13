import { create } from 'zustand';

/** HUD-facing vehicle state. Written at a throttled rate from the game loop. */
export interface VehicleHudState {
  speedKmh: number;
  gear: string;
  rpm: number;
  gamepadConnected: boolean;
}

export const useVehicleStore = create<VehicleHudState>(() => ({
  speedKmh: 0,
  gear: '1',
  rpm: 0,
  gamepadConnected: false,
}));
