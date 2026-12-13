import { create } from 'zustand';

/** Dev-only debug toggles, driven by the Leva panel. */
interface DebugState {
  physicsDebug: boolean;
  showStats: boolean;
}

export const useDebugStore = create<DebugState>(() => ({
  physicsDebug: false,
  showStats: false,
}));
