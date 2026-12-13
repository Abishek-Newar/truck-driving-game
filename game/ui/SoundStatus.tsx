'use client';

import { useAudioStore } from '../store/audioStore';

/** One-line sound state under the controls hint. */
export function SoundStatus() {
  const status = useAudioStore((s) => s.status);
  const muted = useAudioStore((s) => s.muted);

  let text: string;
  let tone = 'text-white/60';
  if (status === 'unavailable') text = 'Sound unavailable in this browser';
  else if (status === 'locked') {
    text = 'Click or press a key to enable sound';
    tone = 'text-amber-300';
  } else if (muted) text = 'Sound muted (M)';
  else text = 'Sound on';

  return <div className={`mt-1 border-t border-white/10 pt-1 ${tone}`}>{text}</div>;
}
