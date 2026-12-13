'use client';

import { useVehicleStore } from '../store/vehicleStore';

export function GearIndicator() {
  const gear = useVehicleStore((s) => s.gear);
  return (
    <div className="flex flex-col items-center">
      <span className="text-[10px] tracking-widest text-white/60 uppercase">Gear</span>
      <span
        className={`flex h-14 w-12 items-center justify-center rounded-md border border-white/20 font-mono text-4xl font-bold ${
          gear === 'R' ? 'text-red-300' : 'text-white'
        }`}
      >
        {gear}
      </span>
      <span className="mt-0.5 text-[10px] text-white/50">AUTO</span>
    </div>
  );
}
