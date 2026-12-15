import { create } from 'zustand';

/** HUD-facing trailer/hitch state. Written at a throttled rate from the game loop. */
export interface TrailerHudState {
  coupled: boolean;
  canCouple: boolean;
  assistEnabled: boolean;
  assistActive: boolean;
  /** |articulation| ≥ the warning angle while coupled. */
  jackknifeWarning: boolean;
  /** Parked trailer close by: kingpin distance (m), else null. */
  hitchDistance: number | null;
  /** Kingpin offset across the tractor (m, + = tractor's left). */
  hitchLateral: number;
  /** Fifth wheel has gone past the kingpin (pull forward and try again). */
  hitchAhead: boolean;
}

export const useTrailerStore = create<TrailerHudState>(() => ({
  coupled: false,
  canCouple: false,
  assistEnabled: true,
  assistActive: false,
  jackknifeWarning: false,
  hitchDistance: null,
  hitchLateral: 0,
  hitchAhead: false,
}));
