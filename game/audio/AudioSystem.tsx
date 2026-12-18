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
import { CHIMES, playChime } from './effects';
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
      if (!document.hidden && ctx.state === 'suspended') ctx.resume().catch(ignore);
    };
    const onVisibility = () => {
      if (ctx.state === 'closed') return;
      if (document.hidden) ctx.suspend().catch(ignore);
      else ctx.resume().catch(ignore);
    };

    ctx.addEventListener('statechange', syncStatus);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    const offMute = onAction('toggleMute', () => useAudioStore.getState().toggleMute());
    const offImpact = onGameEvent('truckImpact', ({ force }) => truck.impact(force, tuning.audio));
    const offCouple = onGameEvent('trailerCoupled', () => truck.coupling(true));
    const offUncouple = onGameEvent('trailerUncoupled', () => truck.coupling(false));
    const chime = (notes: readonly number[]) => {
      if (ctx.state === 'running') playChime(ctx, bus.effects, notes);
    };
    const offJobs = [
      onGameEvent('jobAccepted', () => chime(CHIMES.accepted)),
      onGameEvent('jobDelivered', () => chime(CHIMES.delivered)),
      onGameEvent('jobAbandoned', () => chime(CHIMES.abandoned)),
      onGameEvent('serviceUsed', () => chime(CHIMES.purchase)),
      onGameEvent('levelUp', () => chime(CHIMES.levelUp)),
    ];

    // Succeeds right away if the page already has a user gesture (e.g. the "Play" click).
    unlock();
    syncStatus();

    return () => {
      offMute();
      offImpact();
      offCouple();
      offUncouple();
      offJobs.forEach((off) => off());
      ctx.removeEventListener('statechange', syncStatus);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
      rig.current = null;
      truck.dispose();
      ctx.close().catch(ignore);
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

/** State changes race with close() when the page unmounts (e.g. dev double-mount). */
function ignore(): void {}
