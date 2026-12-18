import type { Tuning } from '../config/tuning';
import { dockTrailerPose } from '../world/map/docks';
import type { SiteId } from '../world/map/mapData';
import type { RoadNetwork } from '../world/map/network';
import { createRng } from '../world/map/noise';
import { findRoute } from '../world/map/routing';
import { getCargo } from './cargo';
import { freightLanes } from './economy';

/** One delivery offer on the job board. */
export interface Job {
  id: string;
  cargoId: string;
  from: SiteId;
  fromDock: number;
  to: SiteId;
  toDock: number;
  /** Driving distance from the pickup bay to the delivery bay (m). */
  routeM: number;
  pay: number;
  timeLimitS: number;
}

type MissionTuning = Tuning['missions'];

/** Pay for a route: per-km rate with a bonus for heavy loads, plus a flat base. */
export function jobPay(cargoId: string, routeM: number, cfg: MissionTuning): number {
  const cargo = getCargo(cargoId);
  const km = routeM / 1000;
  const massBonus = 1 + cargo.massKg / 1000 / cfg.massPayTonnes;
  const pay = km * cargo.payPerKm * cfg.payScale * massBonus + cfg.basePay;
  return Math.round(pay / 10) * 10;
}

/** Time allowed: the route at a reference speed, with slack, plus a fixed bonus. */
export function jobTimeLimit(routeM: number, cfg: MissionTuning): number {
  const driveS = (routeM / 1000 / cfg.refSpeedKmh) * 3600;
  return Math.round(driveS * cfg.timeSlack + cfg.timeBonusMin * 60);
}

/**
 * A board of `cfg.offerCount` offers. Deterministic for a seed and level: lanes whose cargo
 * the driver has unlocked are drawn at random (no repeated lane-destination pair), each
 * with random pickup and delivery bays.
 */
export function generateJobs(
  seed: number,
  network: RoadNetwork,
  cfg: MissionTuning,
  level = Number.POSITIVE_INFINITY,
): Job[] {
  const lanes = freightLanes.filter((l) => getCargo(l.cargo).minLevel <= level);
  const rng = createRng(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  const jobs: Job[] = [];
  const used = new Set<string>();

  for (let tries = 0; jobs.length < cfg.offerCount && tries < cfg.offerCount * 20; tries++) {
    const lane = pick(lanes);
    const to = pick(lane.to);
    const key = `${lane.from}>${lane.cargo}>${to}`;
    if (used.has(key)) continue;
    const fromSite = network.siteById.get(lane.from);
    const toSite = network.siteById.get(to);
    if (!fromSite?.docks.length || !toSite?.docks.length) continue;

    const fromDock = Math.floor(rng() * fromSite.docks.length);
    const toDock = Math.floor(rng() * toSite.docks.length);
    const start = dockTrailerPose(fromSite, fromDock);
    const end = dockTrailerPose(toSite, toDock);
    const route = findRoute(network, start.x, start.z, { site: to, x: end.x, z: end.z });
    if (!route) continue;

    used.add(key);
    jobs.push({
      id: `${seed.toString(36)}-${jobs.length}`,
      cargoId: lane.cargo,
      from: lane.from,
      fromDock,
      to,
      toDock,
      routeM: Math.round(route.length),
      pay: jobPay(lane.cargo, route.length, cfg),
      timeLimitS: jobTimeLimit(route.length, cfg),
    });
  }
  return jobs;
}
