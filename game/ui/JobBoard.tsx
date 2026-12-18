'use client';

import { useEffect, useMemo, useState } from 'react';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { cargoTypes, getCargo } from '../missions/cargo';
import type { Job } from '../missions/jobs';
import { abandonJob, acceptJob } from '../missions/missionRuntime';
import { useEconomyStore } from '../store/economyStore';
import { useMissionStore } from '../store/missionStore';
import { useUiStore } from '../store/uiStore';
import { useVehicleStore } from '../store/vehicleStore';
import { playerTelemetry } from '../vehicles/playerTelemetry';
import { getWorldMap } from '../world/map';
import type { SiteId } from '../world/map/mapData';
import { formatClock, formatDistance, formatMoney, formatTonnes } from './format';

export function siteName(id: SiteId): string {
  return getWorldMap().network.siteById.get(id)?.name ?? id;
}

/** Job board (J / Start): pick a delivery, or abandon the current one. */
export function JobBoard() {
  const open = useUiStore((s) => s.jobBoardOpen);
  useEffect(
    () =>
      onAction('toggleJobBoard', () => {
        const ui = useUiStore.getState();
        ui.setJobBoardOpen(!ui.jobBoardOpen);
      }),
    [],
  );
  return open ? <Board /> : null;
}

/** The next level that unlocks cargo, and what it unlocks. */
function nextUnlock(level: number): { level: number; names: string } | null {
  const locked = cargoTypes.filter((c) => c.minLevel > level);
  if (locked.length === 0) return null;
  const next = Math.min(...locked.map((c) => c.minLevel));
  const names = locked.filter((c) => c.minLevel === next).map((c) => c.name.toLowerCase());
  return { level: next, names: names.join(' and ') };
}

const ABANDON = 'abandon';

const ABANDONED = 'Job abandoned: the trailer has been emptied.';

function close() {
  useUiStore.getState().setJobBoardOpen(false);
}

/** Takes the job and closes the board; returns a message if it can't be taken. */
function takeJob(id: string): string | null {
  if (id === ABANDON) {
    abandonJob();
    return ABANDONED;
  }
  const result = acceptJob(id, playerTelemetry.forwardKmh);
  if (result === 'ok') {
    close();
    return null;
  }
  return result === 'tooFast'
    ? `Slow below ${tuning.missions.maxAcceptKmh} km/h to take a job.`
    : 'That job is no longer available.';
}

function Board() {
  const offers = useMissionStore((s) => s.offers);
  const job = useMissionStore((s) => s.job);
  const money = useEconomyStore((s) => s.money);
  const level = useEconomyStore((s) => s.level);
  const unlock = nextUnlock(level);
  const pickup = useMissionStore((s) => s.pickupDistance);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...offers].sort((a, b) => (pickup[a.id] ?? 1e9) - (pickup[b.id] ?? 1e9)),
    [offers, pickup],
  );
  const choices = useMemo(() => (job ? [ABANDON] : sorted.map((j) => j.id)), [job, sorted]);
  const selected = selectedId && choices.includes(selectedId) ? selectedId : (choices[0] ?? null);

  useEffect(() => {
    const move = (step: number) => {
      if (choices.length === 0) return;
      const i = selected ? choices.indexOf(selected) : -1;
      setSelectedId(choices[(i + step + choices.length) % choices.length]!);
    };
    const offs = [
      onAction('menuUp', () => move(-1)),
      onAction('menuDown', () => move(1)),
      onAction('menuConfirm', () => selected && setMessage(takeJob(selected))),
      onAction('menuBack', close),
    ];
    return () => offs.forEach((off) => off());
  }, [choices, selected]);

  const pick = (id: string) => {
    setSelectedId(id);
    setMessage(takeJob(id));
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/40">
      <div className="w-[min(860px,94vw)] rounded-xl bg-neutral-900/90 p-4 text-sm shadow-2xl backdrop-blur">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Job board</h2>
          <span className="text-xs text-white/60">
            Level {level}
            {unlock && `: ${unlock.names} unlock at level ${unlock.level}`}
          </span>
          <span className="font-mono text-emerald-300">{formatMoney(money)}</span>
        </div>

        {job && (
          <CurrentJob job={job} selected={selected === ABANDON} onAbandon={() => pick(ABANDON)} />
        )}

        <table className="w-full border-separate border-spacing-y-1">
          <thead className="text-left text-xs text-white/50">
            <tr>
              <th className="px-2 font-normal">Cargo</th>
              <th className="px-2 font-normal">From → To</th>
              <th className="px-2 text-right font-normal">To pickup</th>
              <th className="px-2 text-right font-normal">Haul</th>
              <th className="px-2 text-right font-normal">Time</th>
              <th className="px-2 text-right font-normal">Pay</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((offer) => (
              <OfferRow
                key={offer.id}
                job={offer}
                pickupM={pickup[offer.id]}
                selected={!job && selected === offer.id}
                disabled={!!job}
                onPick={() => pick(offer.id)}
              />
            ))}
          </tbody>
        </table>

        <div className="mt-3 flex items-center justify-between text-xs text-white/60">
          <span className={message ? 'text-amber-300' : ''}>
            {message ??
              (job
                ? 'Finish or abandon your current job to take another.'
                : 'The loaded trailer waits at the pickup bay. The clock starts when you couple it.')}
          </span>
          <span>
            {gamepad ? 'D-pad · A select · B close' : '↑ ↓ · Enter select · Esc / J close'}
          </span>
        </div>
      </div>
    </div>
  );
}

function CurrentJob({
  job,
  selected,
  onAbandon,
}: {
  job: Job;
  selected: boolean;
  onAbandon: () => void;
}) {
  const cargo = getCargo(job.cargoId);
  return (
    <div className="mb-3 flex items-center justify-between rounded-lg bg-sky-900/50 px-3 py-2">
      <div>
        <div className="text-xs text-white/60">Current job</div>
        <div>
          {cargo.name} ({formatTonnes(cargo.massKg)}): {siteName(job.from)} → {siteName(job.to)}
        </div>
      </div>
      <button
        type="button"
        onClick={onAbandon}
        className={`rounded-md px-3 py-1 ${selected ? 'bg-red-500 text-white' : 'bg-white/10 text-red-300'}`}
      >
        Abandon (no pay)
      </button>
    </div>
  );
}

function OfferRow({
  job,
  pickupM,
  selected,
  disabled,
  onPick,
}: {
  job: Job;
  pickupM: number | undefined;
  selected: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const cargo = getCargo(job.cargoId);
  const row = disabled
    ? 'text-white/35'
    : selected
      ? 'bg-amber-500/25 outline outline-amber-400/70'
      : 'bg-white/5 hover:bg-white/10 cursor-pointer';
  return (
    <tr className={row} onClick={disabled ? undefined : onPick}>
      <td className="rounded-l-md px-2 py-1.5">
        <span
          className="mr-2 inline-block h-2.5 w-2.5 rounded-sm"
          style={{ background: cargo.color }}
        />
        {cargo.name}
        <span className="ml-1 text-white/50">{formatTonnes(cargo.massKg)}</span>
        {cargo.fragility >= 0.6 && <span className="ml-1 text-xs text-sky-300">fragile</span>}
      </td>
      <td className="px-2">
        {siteName(job.from)} → {siteName(job.to)}
      </td>
      <td className="px-2 text-right font-mono">
        {pickupM === undefined ? '…' : formatDistance(pickupM)}
      </td>
      <td className="px-2 text-right font-mono">{formatDistance(job.routeM)}</td>
      <td className="px-2 text-right font-mono">{formatClock(job.timeLimitS)}</td>
      <td
        className={`rounded-r-md px-2 text-right font-mono ${disabled ? '' : 'text-emerald-300'}`}
      >
        {formatMoney(job.pay)}
      </td>
    </tr>
  );
}
