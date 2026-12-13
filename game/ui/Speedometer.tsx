'use client';

import { tuning } from '../config/tuning';
import { useVehicleStore } from '../store/vehicleStore';

export function Speedometer() {
  const speed = useVehicleStore((s) => s.speedKmh);
  const rpm = useVehicleStore((s) => s.rpm);
  const { idleRpm, maxRpm } = tuning.gearbox;
  const rpmT = Math.max(0, Math.min(1, (rpm - idleRpm) / (maxRpm - idleRpm)));

  return (
    <div className="flex flex-col items-end">
      <div className="flex items-baseline gap-1">
        <span className="font-mono text-6xl leading-none font-bold tabular-nums">{speed}</span>
        <span className="text-sm text-white/70">km/h</span>
      </div>
      <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-white/15">
        <div
          className={`h-full rounded-full ${rpmT > 0.9 ? 'bg-red-400' : 'bg-amber-300'}`}
          style={{ width: `${rpmT * 100}%` }}
        />
      </div>
      <span className="mt-1 font-mono text-xs text-white/60 tabular-nums">{rpm} rpm</span>
    </div>
  );
}
