'use client';

import { getCargo } from '../missions/cargo';
import { useMissionStore } from '../store/missionStore';
import { useVehicleStore } from '../store/vehicleStore';
import { formatClock, formatDistance, formatMoney } from './format';
import { siteName } from './JobBoard';

/** Top-right: money, and the current job's target, distance, clock and cargo damage. */
export function MissionPanel() {
  const money = useMissionStore((s) => s.money);
  const job = useMissionStore((s) => s.job);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);

  return (
    <div className="w-64 rounded-lg bg-black/45 px-3 py-2 text-sm backdrop-blur-sm">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-white/60">Balance</span>
        <span className="font-mono text-emerald-300">{formatMoney(money)}</span>
      </div>
      {job ? (
        <ActiveJob />
      ) : (
        <div className="mt-1 text-xs text-white/70">
          Press <span className="font-mono text-white">{gamepad ? 'Start' : 'J'}</span> for the job
          board
        </div>
      )}
    </div>
  );
}

function ActiveJob() {
  const job = useMissionStore((s) => s.job);
  const stage = useMissionStore((s) => s.stage);
  const distance = useMissionStore((s) => s.distanceM);
  const timeLeft = useMissionStore((s) => s.timeLeftS);
  const damage = useMissionStore((s) => s.damagePct);
  if (!job) return null;
  const cargo = getCargo(job.cargoId);

  const goal =
    stage === 'hauling'
      ? `Deliver to ${siteName(job.to)}`
      : stage === 'detached'
        ? 'Couple your trailer again'
        : `Pick up at ${siteName(job.from)}`;
  const late = timeLeft !== null && timeLeft < 0;

  return (
    <div className="mt-2 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: cargo.color }} />
        <span>{cargo.name}</span>
      </div>
      <div className="text-amber-200">{goal}</div>
      <div className="flex justify-between text-xs text-white/70">
        <span>Distance</span>
        <span className="font-mono text-white">
          {distance === null ? '…' : formatDistance(distance)}
        </span>
      </div>
      <div className="flex justify-between text-xs text-white/70">
        <span>{late ? 'Late by' : 'Time left'}</span>
        <span className={`font-mono ${late ? 'text-red-400' : 'text-white'}`}>
          {timeLeft === null ? 'starts on pickup' : formatClock(timeLeft)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-white/70">
        <span>Cargo damage</span>
        <div className="h-1.5 flex-1 rounded-full bg-white/15">
          <div
            className={`h-1.5 rounded-full ${damage > 50 ? 'bg-red-500' : damage > 15 ? 'bg-amber-400' : 'bg-emerald-400'}`}
            style={{ width: `${damage}%` }}
          />
        </div>
        <span className="w-9 text-right font-mono text-white">{damage}%</span>
      </div>
    </div>
  );
}
