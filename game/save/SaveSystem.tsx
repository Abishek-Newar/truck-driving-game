'use client';

import { useEffect } from 'react';
import { tuning } from '../config/tuning';
import { onGameEvent, type GameEvents } from '../systems/events';
import { saveNow } from './saveRuntime';

/** Moments worth saving straight away. */
const SAVE_EVENTS: (keyof GameEvents)[] = [
  'jobAccepted',
  'jobDelivered',
  'jobAbandoned',
  'serviceUsed',
  'levelUp',
];

/** Autosave: after key events, on a timer, and when the tab is hidden or closed. */
export function SaveSystem() {
  useEffect(() => {
    const save = () => void saveNow();
    const offs = SAVE_EVENTS.map((type) => onGameEvent(type, save));
    const onHidden = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', save);
    // First save soon after start, so a new game shows up on the landing page.
    const first = window.setTimeout(save, 3000);
    const timer = window.setInterval(save, tuning.economy.autosaveSec * 1000);
    return () => {
      offs.forEach((off) => off());
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', save);
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
