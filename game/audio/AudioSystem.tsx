'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { isHornPressed } from '../input/vehicleInput';
import { useAudioStore } from '../store/audioStore';
import { onGameEvent } from '../systems/events';
import { playerTelemetry } from '../vehicles/playerTelemetry';
import { applyVolumes, createAudioBus, type AudioBus } from './audioBus';
import { createTruckAudio, type TruckAudio } from './truckAudio';

/**
 * Owns the AudioContext for the game session. Unlocks on the first click/key press
 * (browser autoplay policy), pauses while the tab is hidden, and updates sounds per frame.
 */
export function AudioSystem() {
  const rig = useRef<{ bus: AudioBus; truck: TruckAudio } | null>(null);

  useEffect(() => {
    const bus = createAudioBus();
    if (!bus) {
      useAudioStore.setState({ status: 'unavailable' });
      return;
    }
    const truck = createTruckAudio(bus);
    rig.current = { bus, truck };
    const { ctx } = bus;

    const syncStatus = () =>
      useAudioStore.setState({ status: ctx.state === 'running' ? 'running' : 'locked' });
    const unlock = () => {
      if (!document.hidden && ctx.state === 'suspended') void ctx.resume();
    };
    const onVisibility = () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    };

    ctx.addEventListener('statechange', syncStatus);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    const offMute = onAction('toggleMute', () => useAudioStore.getState().toggleMute());
    const offImpact = onGameEvent('truckImpact', ({ force }) => truck.impact(force, tuning.audio));

    // Succeeds right away if the page already has a user gesture (e.g. the "Play" click).
    unlock();
    syncStatus();

    return () => {
      offMute();
      offImpact();
      ctx.removeEventListener('statechange', syncStatus);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
      rig.current = null;
      truck.dispose();
      void ctx.close();
    };
  }, []);

  useFrame((_, delta) => {
    const r = rig.current;
    if (!r) return;
    applyVolumes(r.bus, tuning.audio, useAudioStore.getState().muted);
    r.truck.update(playerTelemetry, isHornPressed(), Math.min(delta, 0.1), tuning);
  });

  return null;
}
