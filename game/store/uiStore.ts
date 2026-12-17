import { create } from 'zustand';

interface UiState {
  mapOpen: boolean;
  jobBoardOpen: boolean;
  toggleMap: () => void;
  setJobBoardOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  mapOpen: false,
  jobBoardOpen: false,
  toggleMap: () => set((s) => ({ mapOpen: !s.mapOpen })),
  setJobBoardOpen: (open) => set({ jobBoardOpen: open, ...(open ? { mapOpen: false } : {}) }),
}));
