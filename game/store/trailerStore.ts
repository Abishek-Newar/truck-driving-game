import { create } from 'zustand';

/** HUD-facing trailer/hitch state. Written at a throttled rate from the game loop. */
export interface TrailerHudState {
  coupled: boolean;
  canCouple: boolean;
  assistEnabled: boolean;
  assistActive: boolean;
  /** |articulation| ≥ the warning angle while coupled. */
  jackknifeWarning: boolean;
}

export const useTrailerStore = create<TrailerHudState>(() => ({
  coupled: false,
  canCouple: false,
  assistEnabled: true,
  assistActive: false,
  jackknifeWarning: false,
}));
