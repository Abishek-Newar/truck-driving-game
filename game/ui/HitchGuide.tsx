'use client';

import { tuning } from '../config/tuning';
import { useTrailerStore } from '../store/trailerStore';

/** Metres of sideways offset shown across the full width of the alignment bar. */
const BAR_RANGE = 2;
const BAR_WIDTH = 160;

/**
 * Coupling helper while a parked trailer is near: distance to the kingpin and a
 * left/right alignment bar (the dot is where the kingpin is, seen from the driver's seat).
 */
export function HitchGuide() {
  const distance = useTrailerStore((s) => s.hitchDistance);
  const lateral = useTrailerStore((s) => s.hitchLateral);
  const ahead = useTrailerStore((s) => s.hitchAhead);
  const canCouple = useTrailerStore((s) => s.canCouple);
  if (distance === null || canCouple) return null;

  if (ahead) {
    return (
      <div className="rounded-md bg-black/55 px-3 py-1 text-amber-300">
        Missed the kingpin: pull forward and reverse again
      </div>
    );
  }

  const lined = Math.abs(lateral) <= tuning.trailer.latchLateral;
  // +lateral = tractor's left = screen left.
  const x = Math.max(-1, Math.min(1, -lateral / BAR_RANGE)) * (BAR_WIDTH / 2 - 6);
  const side = lateral > 0 ? 'left' : 'right';
  return (
    <div className="flex flex-col items-center gap-1 rounded-md bg-black/55 px-3 py-2">
      <div className="text-white/90">
        Reverse slowly to the trailer · <span className="font-mono">{distance.toFixed(1)} m</span>
      </div>
      <div className="relative h-3 rounded-full bg-white/15" style={{ width: BAR_WIDTH }}>
        <div className="absolute top-0 left-1/2 h-3 w-px bg-white/60" />
        <div
          className={`absolute top-0 left-1/2 h-3 w-3 rounded-full ${lined ? 'bg-emerald-400' : 'bg-amber-400'}`}
          style={{ transform: `translateX(${x - 6}px)` }}
        />
      </div>
      <div className={`text-xs ${lined ? 'text-emerald-300' : 'text-amber-300'}`}>
        {lined
          ? 'Lined up: it will couple on contact'
          : `Kingpin ${Math.abs(lateral).toFixed(1)} m to your ${side}`}
      </div>
    </div>
  );
}
