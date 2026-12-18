'use client';

import { useEconomyStore } from '../store/economyStore';

/** Fuel gauge and truck wear, beside the speedometer. */
export function TruckGauges() {
  const fuelFrac = useEconomyStore((s) => s.fuelFrac);
  const fuelL = useEconomyStore((s) => s.fuelL);
  const low = useEconomyStore((s) => s.lowFuel);
  const limp = useEconomyStore((s) => s.limp);
  const wear = useEconomyStore((s) => s.damagePct);

  const bar = limp ? 'bg-red-500' : low ? 'bg-amber-400' : 'bg-emerald-400';
  return (
    <div className="flex h-full flex-col justify-end gap-2 text-xs">
      <div className="flex items-end gap-2">
        <div className="flex h-16 w-2.5 flex-col-reverse overflow-hidden rounded-full bg-white/15">
          <div className={`w-full ${bar}`} style={{ height: `${fuelFrac * 100}%` }} />
        </div>
        <div className="flex flex-col">
          {limp ? (
            <span className="animate-pulse font-semibold text-red-400">LIMP</span>
          ) : (
            <span className={low ? 'text-amber-300' : 'text-white/60'}>Fuel</span>
          )}
          <span className="font-mono tabular-nums">{fuelL} L</span>
        </div>
      </div>
      {wear > 0 && (
        <span
          className={`font-mono ${wear > 40 ? 'text-red-400' : wear > 10 ? 'text-amber-300' : 'text-white/70'}`}
          title="Truck wear: reduces engine power. Repair at the Home Yard or Crossroads Fuel."
        >
          🔧 {wear}%
        </span>
      )}
    </div>
  );
}
