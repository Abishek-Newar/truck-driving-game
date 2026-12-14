import { create } from 'zustand';

interface UiState {
  mapOpen: boolean;
  toggleMap: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  mapOpen: false,
  toggleMap: () => set((s) => ({ mapOpen: !s.mapOpen })),
}));
