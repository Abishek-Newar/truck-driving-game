'use client';

import { useEffect, useMemo, useState } from 'react';
import { tuning } from '../config/tuning';
import { buyUpgrade, economy, refuel, repair } from '../economy/economyRuntime';
import { refuelQuote, repairQuote } from '../economy/pricing';
import type { ServiceKind } from '../economy/services';
import { nextTier, upgrades, type UpgradeDef } from '../economy/upgrades';
import { onAction } from '../input/actions';
import { useEconomyStore } from '../store/economyStore';
import { useUiStore } from '../store/uiStore';
import { useVehicleStore } from '../store/vehicleStore';
import { formatMoney } from './format';
import { siteName } from './JobBoard';

const TAB_LABELS: Record<ServiceKind, string> = {
  fuel: 'Fuel',
  repair: 'Repair',
  garage: 'Garage',
};

function close() {
  useUiStore.getState().setServicesOpen(false);
}

/** Services menu (E / LB, stopped at a service site): refuel, repair, upgrades. */
export function ServiceMenu() {
  const open = useUiStore((s) => s.servicesOpen);
  const site = useEconomyStore((s) => s.serviceSite);
  const services = useEconomyStore((s) => s.services);
  // Driving away (or a teleport) closes it.
  useEffect(() => {
    if (open && !site) close();
  }, [open, site]);
  return open && site && services.length ? (
    <Menu siteLabel={siteName(site)} services={services} />
  ) : null;
}

interface Row {
  id: string;
  label: string;
  detail: string;
  price: number | null;
  /** Why it can't be bought right now, if so. */
  blocked: string | null;
  run: () => string;
}

function Menu({ siteLabel, services }: { siteLabel: string; services: readonly ServiceKind[] }) {
  const money = useEconomyStore((s) => s.money);
  const fuelL = useEconomyStore((s) => s.fuelL);
  const tankL = useEconomyStore((s) => s.tankL);
  const wear = useEconomyStore((s) => s.damagePct);
  const levels = useEconomyStore((s) => s.upgrades);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  const [tabIndex, setTabIndex] = useState(0);
  const [rowIndex, setRowIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const tab = services[Math.min(tabIndex, services.length - 1)]!;
  // Quotes use the runtime's exact values (the store's are rounded for display), so the
  // price shown is the price charged. No fuel burns while this menu is open (engine off
  // at the pump), so they only change when money, wear or upgrades do.
  const rows = useMemo((): Row[] => {
    const cfg = tuning.economy;
    if (tab === 'fuel') {
      const q = refuelQuote(economy.fuelL, tankL, economy.money, cfg.fuelPrice);
      return [
        {
          id: 'fuel',
          label: q.full ? 'Fill up' : 'Buy what you can afford',
          detail:
            q.litres < 0.5
              ? 'The tank is full'
              : `${Math.round(q.litres)} L at ${formatMoney(cfg.fuelPrice)}/L`,
          price: q.litres < 0.5 ? null : q.cost,
          blocked:
            q.litres < 0.5
              ? 'The tank is already full.'
              : q.cost <= 0
                ? 'No money for fuel.'
                : null,
          run: () => `Bought ${Math.round(refuel())} L of diesel.`,
        },
      ];
    }
    if (tab === 'repair') {
      const q = repairQuote(economy.damage, economy.money, cfg.repairPerPct);
      return [
        {
          id: 'repair',
          label: q.full ? 'Full repair' : 'Repair what you can afford',
          detail: wear === 0 ? 'No wear to fix' : `${Math.round(q.amount * 100)}% of ${wear}% wear`,
          price: wear === 0 ? null : q.cost,
          blocked:
            wear === 0
              ? 'The truck is in perfect shape.'
              : q.cost <= 0
                ? 'No money for repairs.'
                : null,
          run: () => `Repaired ${Math.round(repair() * 100)}% wear.`,
        },
      ];
    }
    return upgrades.map((u) => upgradeRow(u, levels[u.id], money));
  }, [tab, tankL, money, wear, levels]);

  const row = rows[Math.min(rowIndex, rows.length - 1)];
  const activate = (r: Row | undefined) => {
    if (!r) return;
    setMessage(r.blocked ?? r.run());
  };

  useEffect(() => {
    const switchTab = (step: number) => {
      setTabIndex((i) => (i + step + services.length) % services.length);
      setRowIndex(0);
      setMessage(null);
    };
    const moveRow = (step: number) =>
      setRowIndex((i) => (Math.min(i, rows.length - 1) + step + rows.length) % rows.length);
    const offs = [
      onAction('menuLeft', () => switchTab(-1)),
      onAction('menuRight', () => switchTab(1)),
      onAction('menuUp', () => moveRow(-1)),
      onAction('menuDown', () => moveRow(1)),
      onAction('menuConfirm', () => activate(row)),
      onAction('menuBack', close),
    ];
    return () => offs.forEach((off) => off());
  }, [services.length, rows, row]);

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/40">
      <div className="w-[min(620px,94vw)] rounded-xl bg-neutral-900/90 p-4 text-sm shadow-2xl backdrop-blur">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{siteLabel}</h2>
          <span className="font-mono text-emerald-300">{formatMoney(money)}</span>
        </div>

        <div className="mb-3 flex gap-1">
          {services.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setTabIndex(i);
                setRowIndex(0);
                setMessage(null);
              }}
              className={`rounded-md px-3 py-1 ${s === tab ? 'bg-amber-500/30 text-amber-100' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}
            >
              {TAB_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1">
          {rows.map((r, i) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setRowIndex(i);
                activate(r);
              }}
              className={`flex items-center justify-between rounded-md px-3 py-2 text-left ${
                r === row
                  ? 'bg-amber-500/25 outline outline-amber-400/70'
                  : 'bg-white/5 hover:bg-white/10'
              } ${r.blocked ? 'text-white/45' : ''}`}
            >
              <span>
                <span className="block">{r.label}</span>
                <span className="block text-xs text-white/55">{r.detail}</span>
              </span>
              {r.price !== null && (
                <span className={`font-mono ${r.blocked ? '' : 'text-emerald-300'}`}>
                  {formatMoney(r.price)}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-white/60">
          <span className={message ? 'text-amber-300' : ''}>
            {message ??
              (tab === 'fuel'
                ? `Tank ${fuelL} / ${tankL} L`
                : tab === 'repair'
                  ? 'Wear costs engine power.'
                  : 'Upgrades apply straight away.')}
          </span>
          <span>
            {gamepad ? 'D-pad · A buy · B close' : '← → tabs · ↑ ↓ · Enter buy · Esc / E close'}
          </span>
        </div>
      </div>
    </div>
  );
}

function formatEffect(u: UpgradeDef, value: number): string {
  if (u.id === 'tank') return `${value} L`;
  const pct = Math.round((value - 1) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

function upgradeRow(u: UpgradeDef, tier: number, money: number): Row {
  const next = nextTier(u.id, tier);
  const pips = u.tiers.map((_, i) => (i < tier ? '●' : '○')).join('');
  return {
    id: u.id,
    label: `${u.name}  ${pips}`,
    detail: next
      ? `${u.effect}: ${formatEffect(u, next.value)} (tier ${next.tier})`
      : 'Fully upgraded',
    price: next?.price ?? null,
    blocked: !next
      ? 'That upgrade is maxed out.'
      : next.price > money
        ? `You need ${formatMoney(next.price - money)} more.`
        : null,
    run: () =>
      buyUpgrade(u.id) === 'ok' ? `${u.name} upgraded to tier ${tier + 1}.` : 'Not enough money.',
  };
}
