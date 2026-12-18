'use client';

import { useEconomyStore } from '../store/economyStore';
import { formatMoney } from './format';

/** Balance, driver level and progress to the next level. */
export function CareerBadge() {
  const money = useEconomyStore((s) => s.money);
  const level = useEconomyStore((s) => s.level);
  const progress = useEconomyStore((s) => s.levelProgress);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-white/60">Balance</span>
        <span className="font-mono text-emerald-300">{formatMoney(money)}</span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
        <span className="shrink-0">Level {level}</span>
        <div className="h-1 flex-1 rounded-full bg-white/15">
          <div className="h-1 rounded-full bg-sky-400" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
