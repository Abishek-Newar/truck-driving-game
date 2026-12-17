'use client';

import { tuning } from '../config/tuning';
import { useMissionStore } from '../store/missionStore';
import { useVehicleStore } from '../store/vehicleStore';

const BAR_WIDTH = 160;

/**
 * Delivery helper near the target bay: how far the trailer is from its spot (along the
 * bay), how far off to the side, and its angle. Turns green when it's in the bay.
 */
export function DockGuide() {
  const dock = useMissionStore((s) => s.dock);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  if (!dock) return null;

  const cfg = tuning.missions;
  const { along, lateral, yawDeg, inBay } = dock;
  // Backing in, the truck faces out of the bay, so + lateral (bay left) = screen left.
  const x = Math.max(-1, Math.min(1, -lateral / (cfg.dockLateral * 2))) * (BAR_WIDTH / 2 - 6);
  const sideOk = Math.abs(lateral) <= cfg.dockLateral;
  const depthOk = Math.abs(along) <= cfg.dockAlong;
  const angleOk = Math.abs(yawDeg) <= cfg.dockYawDeg;

  return (
    <div className="flex flex-col items-center gap-1 rounded-md bg-black/55 px-3 py-2">
      <div className={inBay ? 'font-semibold text-emerald-300' : 'text-white/90'}>
        {inBay
          ? `In the bay: uncouple (${gamepad ? 'X' : 'T'}) to deliver`
          : 'Back the trailer into the green bay'}
      </div>
      <div className="relative h-3 rounded-full bg-white/15" style={{ width: BAR_WIDTH }}>
        <div className="absolute top-0 left-1/2 h-3 w-px bg-white/60" />
        <div
          className={`absolute top-0 left-1/2 h-3 w-3 rounded-full ${sideOk ? 'bg-emerald-400' : 'bg-amber-400'}`}
          style={{ transform: `translateX(${x - 6}px)` }}
        />
      </div>
      <div className="flex gap-3 font-mono text-xs">
        <span className={depthOk ? 'text-emerald-300' : 'text-amber-300'}>
          {along > 0 ? `${along.toFixed(1)} m to go` : `${(-along).toFixed(1)} m too far`}
        </span>
        <span className={sideOk ? 'text-emerald-300' : 'text-amber-300'}>
          side {Math.abs(lateral).toFixed(1)} m
        </span>
        <span className={angleOk ? 'text-emerald-300' : 'text-amber-300'}>
          angle {Math.abs(yawDeg)}°
        </span>
      </div>
    </div>
  );
}
