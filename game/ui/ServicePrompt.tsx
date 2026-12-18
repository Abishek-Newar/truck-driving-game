'use client';

import { useEconomyStore } from '../store/economyStore';
import { useUiStore } from '../store/uiStore';
import { useVehicleStore } from '../store/vehicleStore';
import { siteName } from './JobBoard';

/** "E — Fuel & services" while stopped at a service site. */
export function ServicePrompt() {
  const site = useEconomyStore((s) => s.serviceSite);
  const open = useUiStore((s) => s.servicesOpen || s.jobBoardOpen);
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  if (!site || open) return null;
  return (
    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-sm backdrop-blur-sm">
      <span className="mr-2 rounded bg-white/15 px-1.5 font-mono">{gamepad ? 'LB' : 'E'}</span>
      Fuel &amp; services at {siteName(site)}
    </div>
  );
}
