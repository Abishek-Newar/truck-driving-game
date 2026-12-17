'use client';

import { useEffect } from 'react';
import { getCargo } from '../missions/cargo';
import { dismissResult } from '../missions/missionRuntime';
import { useMissionStore } from '../store/missionStore';
import { formatMoney } from './format';

/** How long the delivery summary stays up (ms). */
const SHOW_MS = 8000;

/** Pay breakdown after a delivery. Dismisses itself, or on click. */
export function DeliveryResult() {
  const result = useMissionStore((s) => s.lastResult);

  useEffect(() => {
    if (!result) return;
    const id = window.setTimeout(dismissResult, SHOW_MS);
    return () => window.clearTimeout(id);
  }, [result]);

  if (!result) return null;
  const cargo = getCargo(result.cargoId);
  const rows: [string, number, string][] = [
    ['Delivery pay', result.base, 'text-white'],
    [`Cargo damage (${Math.round(result.damage * 100)}%)`, -result.damageCut, 'text-red-300'],
    [`Late (${result.lateMin.toFixed(1)} min)`, -result.lateCut, 'text-red-300'],
    [`Parking (${Math.round(result.accuracy * 100)}% accurate)`, result.bonus, 'text-emerald-300'],
  ];

  return (
    <button
      type="button"
      onClick={dismissResult}
      className="pointer-events-auto w-80 rounded-xl bg-neutral-900/85 px-4 py-3 text-left text-sm shadow-xl backdrop-blur"
    >
      <div className="text-xs text-white/60">Delivered</div>
      <div className="mb-2 text-base font-semibold">{cargo.name}</div>
      {rows
        .filter(([, amount], i) => i === 0 || amount !== 0)
        .map(([label, amount, color]) => (
          <div key={label} className="flex justify-between">
            <span className="text-white/70">{label}</span>
            <span className={`font-mono ${color}`}>
              {amount > 0 && label !== 'Delivery pay' ? '+' : ''}
              {formatMoney(amount)}
            </span>
          </div>
        ))}
      <div className="mt-2 flex justify-between border-t border-white/15 pt-2 font-semibold">
        <span>Total</span>
        <span className="font-mono text-emerald-300">{formatMoney(result.total)}</span>
      </div>
    </button>
  );
}
