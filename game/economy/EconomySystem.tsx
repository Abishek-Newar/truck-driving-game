'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { useEconomyStore, type EconomyHudState } from '../store/economyStore';
import { useUiStore } from '../store/uiStore';
import { onGameEvent } from '../systems/events';
import { playerTelemetry } from '../vehicles/playerTelemetry';
import { getWorldMap } from '../world/map';
import type { SiteId } from '../world/map/mapData';
import { isInsideSite } from '../world/map/routing';
import { addTruckImpact, currentTankSize, economy, tickEconomy } from './economyRuntime';
import { levelProgress } from './levels';
import { servicesAt } from './services';

const HUD_INTERVAL = 1 / 15;

/** Wires the economy runtime to the truck (fuel, wear) and publishes the HUD store. */
export function EconomySystem() {
  const hudTimer = useRef(0);
  const publishedVersion = useRef(-1);

  useEffect(() => {
    const offs = [
      onGameEvent('truckImpact', ({ force, source }) => {
        if (source === 'truck') addTruckImpact(force);
      }),
      onAction('toggleServices', () => {
        const ui = useUiStore.getState();
        if (ui.servicesOpen) ui.setServicesOpen(false);
        else if (useEconomyStore.getState().serviceSite) ui.setServicesOpen(true);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = playerTelemetry;
    // Engine off at the pump: no burn while the services menu is open.
    if (!useUiStore.getState().servicesOpen) tickEconomy(dt, t.drivePowerW, t.forwardKmh);
    hudTimer.current += dt;
    if (hudTimer.current < HUD_INTERVAL) return;
    hudTimer.current = 0;
    publishedVersion.current = publishHud(publishedVersion.current);
  });

  return null;
}

/** The service site the truck is stopped in (and still allowed in while its menu is open). */
function serviceSiteHere(): SiteId | null {
  const t = playerTelemetry;
  const menuOpen = useUiStore.getState().servicesOpen;
  if (!menuOpen && Math.abs(t.forwardKmh) > tuning.economy.serviceMaxKmh) return null;
  for (const site of getWorldMap().network.sites) {
    if (servicesAt(site.id).length && isInsideSite(site, t.x, t.z)) return site.id;
  }
  return null;
}

function publishHud(lastVersion: number): number {
  const cfg = tuning.economy;
  const tankL = currentTankSize();
  const fuelFrac = Math.round((economy.fuelL / tankL) * 200) / 200;
  const serviceSite = serviceSiteHere();
  const next: Partial<EconomyHudState> = {
    money: economy.money,
    xp: economy.xp,
    level: economy.level,
    levelProgress: Math.round(levelProgress(economy.xp) * 100) / 100,
    fuelL: Math.round(economy.fuelL),
    tankL,
    fuelFrac,
    lowFuel: fuelFrac <= cfg.lowFuelWarn,
    limp: economy.fuelL <= 0,
    damagePct: Math.round(economy.damage * 100),
    serviceSite,
  };
  const prev = useEconomyStore.getState();
  if (economy.version !== lastVersion) next.upgrades = economy.upgrades;
  if (serviceSite !== prev.serviceSite) next.services = servicesAt(serviceSite);

  const keys = Object.keys(next) as (keyof EconomyHudState)[];
  if (keys.some((k) => prev[k] !== next[k])) useEconomyStore.setState(next);
  return economy.version;
}
