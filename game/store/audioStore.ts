import { create } from 'zustand';

/** 'locked' = waiting for a click/key press (browser autoplay policy). */
export type AudioStatus = 'unavailable' | 'locked' | 'running';

interface AudioState {
  muted: boolean;
  status: AudioStatus;
  toggleMute: () => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  muted: false,
  status: 'locked',
  toggleMute: () => set((s) => ({ muted: !s.muted })),
}));
