import { create } from 'zustand';

/** Session-level game flags. */
interface GameState {
  /** True once physics has loaded and the truck exists. */
  ready: boolean;
}

export const useGameStore = create<GameState>(() => ({
  ready: false,
}));
