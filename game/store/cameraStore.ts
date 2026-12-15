import { create } from 'zustand';

export const CAMERA_MODES = ['chase', 'close', 'cab', 'top'] as const;
export type CameraMode = (typeof CAMERA_MODES)[number];

export const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase cam',
  close: 'Close chase',
  cab: 'Cab cam',
  top: 'Top-down',
};

interface CameraState {
  mode: CameraMode;
  /** Cycle to the next camera (C / RB). */
  next: () => void;
}

export const useCameraStore = create<CameraState>((set) => ({
  mode: 'chase',
  next: () =>
    set((s) => ({
      mode: CAMERA_MODES[(CAMERA_MODES.indexOf(s.mode) + 1) % CAMERA_MODES.length]!,
    })),
}));
