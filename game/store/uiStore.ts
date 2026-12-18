import { create } from 'zustand';

interface UiState {
  mapOpen: boolean;
  jobBoardOpen: boolean;
  servicesOpen: boolean;
  toggleMap: () => void;
  /** Opening one menu closes the other (and the full map). */
  setJobBoardOpen: (open: boolean) => void;
  setServicesOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  mapOpen: false,
  jobBoardOpen: false,
  servicesOpen: false,
  toggleMap: () => set((s) => ({ mapOpen: !s.mapOpen })),
  setJobBoardOpen: (open) =>
    set({ jobBoardOpen: open, ...(open ? { mapOpen: false, servicesOpen: false } : {}) }),
  setServicesOpen: (open) =>
    set({ servicesOpen: open, ...(open ? { mapOpen: false, jobBoardOpen: false } : {}) }),
}));
