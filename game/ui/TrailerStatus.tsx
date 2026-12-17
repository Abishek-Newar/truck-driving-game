'use client';

import { useTrailerStore } from '../store/trailerStore';
import { useVehicleStore } from '../store/vehicleStore';
import { DockGuide } from './DockGuide';
import { HitchGuide } from './HitchGuide';

/** Coupling prompt, trailer state, reverse-assist badge and jackknife warning. */
export function TrailerStatus() {
  const coupled = useTrailerStore((s) => s.coupled);
  const canCouple = useTrailerStore((s) => s.canCouple);
  const assistEnabled = useTrailerStore((s) => s.assistEnabled);
  const assistActive = useTrailerStore((s) => s.assistActive);
  const jackknife = useTrailerStore((s) => s.jackknifeWarning);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  const coupleKey = gamepad ? 'X' : 'T';

  return (
    <div className="flex flex-col items-center gap-2 text-sm">
      {jackknife && (
        <div className="rounded-md bg-red-600/85 px-3 py-1 font-semibold tracking-wide">
          JACKKNIFE: pull forward to straighten
        </div>
      )}
      <HitchGuide />
      <DockGuide />
      {canCouple && (
        <div className="animate-pulse rounded-md bg-amber-500/90 px-3 py-1 font-semibold text-black">
          Press {coupleKey} (or keep reversing) to couple
        </div>
      )}
      <div className="flex items-center gap-2 rounded-md bg-black/45 px-3 py-1 backdrop-blur-sm">
        <span className={coupled ? 'text-emerald-300' : 'text-white/60'}>
          {coupled ? 'Trailer coupled' : 'No trailer'}
        </span>
        {coupled && (
          <span
            className={
              assistActive
                ? 'rounded bg-sky-500/80 px-1.5 text-xs'
                : 'rounded bg-white/10 px-1.5 text-xs text-white/70'
            }
          >
            Reverse assist {assistEnabled ? 'on' : 'off'}
          </span>
        )}
      </div>
    </div>
  );
}
