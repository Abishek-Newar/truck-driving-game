import { create } from 'zustand';

export type CameraMode = 'chase' | 'cab';

interface CameraState {
  mode: CameraMode;
  toggle: () => void;
}

export const useCameraStore = create<CameraState>((set) => ({
  mode: 'chase',
  toggle: () => set((s) => ({ mode: s.mode === 'chase' ? 'cab' : 'chase' })),
}));
