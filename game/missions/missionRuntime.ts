import { tuning } from '../config/tuning';
import { economy, recordDelivery } from '../economy/economyRuntime';
import { emitGameEvent } from '../systems/events';
import { requestTrailer } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';
import { dockTrailerPose, type DockPose } from '../world/map/docks';
import type { SiteId } from '../world/map/mapData';
import { findRoute, isInsideSite, type Route } from '../world/map/routing';
import { getCargo } from './cargo';
import { dockFit, type DockFit } from './docking';
import { generateJobs, type Job } from './jobs';
import {
  onCoupled,
  onImpact,
  onTrailerUpright,
  onUncoupled,
  startMission,
  timeLeft,
  type ActiveMission,
  type DeliveryResult,
} from './missionMachine';

/**
 * The mission session: job board, active delivery and guidance (money lives in the
 * economy runtime). Plain TypeScript
 * (no React), driven by MissionSystem.tsx; read directly by per-frame visuals (minimap
 * route, target marker) and pushed to missionStore for the HUD.
 */

export interface WorldSnapshot {
  truck: { x: number; z: number; kmh: number };
  trailer: { x: number; z: number; heading: number; coupled: boolean; upY: number };
}

/** Where to go: the job trailer, or the ideal trailer spot in the delivery bay. */
export interface MissionTarget {
  kind: 'trailer' | 'bay';
  x: number;
  /** Ground height (m). */
  y: number;
  z: number;
  yaw: number;
}

interface MissionRuntime {
  time: number;
  seed: number;
  offers: Job[];
  offersAge: number;
  /** Driving distance from the truck to each offer's pickup (m), by job id. */
  pickupDistance: Map<string, number>;
  mission: ActiveMission | null;
  target: MissionTarget | null;
  route: Route | null;
  routeAge: number;
  dock: DockFit | null;
  lastResult: DeliveryResult | null;
  /** Bumped on every change the HUD lists (offers, job, result). */
  version: number;
}

/** Recompute guidance routes this often (s). */
const ROUTE_INTERVAL = 1;
/** Show the docking guide within this distance of the delivery bay (m). */
const DOCK_GUIDE_RANGE = 40;
/** Trailer up-axis Y below this = on its side. */
const TIPPED_UP_Y = 0.5;

export const missions: MissionRuntime = {
  time: 0,
  seed: 1,
  offers: [],
  offersAge: 0,
  pickupDistance: new Map(),
  mission: null,
  target: null,
  route: null,
  routeAge: ROUTE_INTERVAL,
  dock: null,
  lastResult: null,
  version: 0,
};

function changed(): void {
  missions.version++;
}

function refreshOffers(): void {
  missions.seed = (missions.seed * 1103515245 + 12345) >>> 0;
  const { network } = getWorldMap();
  missions.offers = generateJobs(missions.seed, network, tuning.missions, economy.level);
  missions.offersAge = 0;
  missions.pickupDistance.clear();
  changed();
}

/** Starts a fresh board with no job (a new game). */
export function initMissions(seed: number): void {
  missions.time = 0;
  missions.seed = seed >>> 0;
  missions.mission = null;
  missions.target = null;
  missions.route = null;
  missions.dock = null;
  missions.lastResult = null;
  refreshOffers();
}

export interface MissionSave {
  seed: number;
  time: number;
  offers: Job[];
  offersAge: number;
  mission: ActiveMission | null;
}

/** Loads a saved session (already validated against the current data). */
export function restoreMissions(saved: MissionSave): void {
  missions.time = saved.time;
  missions.seed = saved.seed >>> 0;
  missions.offers = saved.offers;
  missions.offersAge = saved.offersAge;
  missions.pickupDistance.clear();
  missions.mission = saved.mission;
  missions.target = null;
  missions.route = null;
  missions.routeAge = ROUTE_INTERVAL;
  missions.dock = null;
  missions.lastResult = null;
  if (missions.offers.length === 0) refreshOffers();
  else changed();
}

function site(id: SiteId) {
  const s = getWorldMap().network.siteById.get(id);
  if (!s) throw new Error(`Unknown site ${id}`);
  return s;
}

export function pickupPose(job: Job): DockPose {
  return dockTrailerPose(site(job.from), job.fromDock);
}

export function deliveryPose(job: Job): DockPose {
  return dockTrailerPose(site(job.to), job.toDock);
}

export type AcceptResult = 'ok' | 'tooFast' | 'busy' | 'unknown';

/** Takes an offer: its loaded trailer is parked at the pickup bay (replacing yours). */
export function acceptJob(jobId: string, truckKmh: number): AcceptResult {
  if (missions.mission) return 'busy';
  const job = missions.offers.find((j) => j.id === jobId);
  if (!job) return 'unknown';
  if (Math.abs(truckKmh) > tuning.missions.maxAcceptKmh) return 'tooFast';

  const pose = pickupPose(job);
  requestTrailer({ cargoMassKg: getCargo(job.cargoId).massKg, place: pose });
  missions.offers = missions.offers.filter((j) => j.id !== jobId);
  missions.mission = startMission(job);
  missions.lastResult = null;
  missions.routeAge = ROUTE_INTERVAL;
  changed();
  emitGameEvent('jobAccepted', { jobId });
  return 'ok';
}

/** Gives up the current job: no pay, the trailer is emptied where it stands. */
export function abandonJob(): void {
  const m = missions.mission;
  if (!m) return;
  requestTrailer({ cargoMassKg: 0 });
  endMission();
  emitGameEvent('jobAbandoned', { jobId: m.job.id });
}

function endMission(): void {
  missions.mission = null;
  missions.target = null;
  missions.route = null;
  missions.dock = null;
  changed();
}

export function handleCoupled(): void {
  if (!missions.mission) return;
  missions.mission = onCoupled(missions.mission, missions.time);
  missions.routeAge = ROUTE_INTERVAL;
  changed();
}

/** Uncoupling in the delivery bay completes the job. */
export function handleUncoupled(world: WorldSnapshot): void {
  const m = missions.mission;
  if (!m) return;
  const fit = dockFit(world.trailer, deliveryPose(m.job), tuning.missions);
  const { mission, result } = onUncoupled(m, fit, missions.time, tuning.missions);
  if (!result) {
    missions.mission = mission;
    missions.routeAge = ROUTE_INTERVAL;
    changed();
    return;
  }
  missions.lastResult = result;
  requestTrailer({ cargoMassKg: 0 }); // unloaded at the dock
  endMission();
  recordDelivery(result.total); // before the refresh, so a level-up unlocks new cargo
  refreshOffers();
  emitGameEvent('jobDelivered', { jobId: result.jobId, total: result.total });
}

export function handleImpact(force: number): void {
  const m = missions.mission;
  if (!m) return;
  const next = onImpact(m, force, tuning.missions, economy.modifiers.cargoDamage);
  if (next !== m) missions.mission = next;
}

export function dismissResult(): void {
  if (!missions.lastResult) return;
  missions.lastResult = null;
  changed();
}

/** Per-frame update: clock, board refresh, guidance route, docking fit, rollover. */
export function tickMissions(dt: number, world: WorldSnapshot, boardOpen: boolean): void {
  missions.time += dt;
  missions.offersAge += dt;
  if (missions.offersAge > tuning.missions.boardRefreshMin * 60) refreshOffers();

  missions.routeAge += dt;
  const routeDue = missions.routeAge >= ROUTE_INTERVAL;
  if (routeDue) missions.routeAge = 0;
  if (routeDue && boardOpen) updatePickupDistances(world);

  const m = missions.mission;
  if (!m) return;
  const upright = world.trailer.upY > TIPPED_UP_Y;
  const scale = economy.modifiers.cargoDamage;
  missions.mission = onTrailerUpright(m, upright, tuning.missions, scale);

  const target = targetFor(missions.mission, world);
  missions.target = target;
  if (routeDue) missions.route = routeTo(target, world);

  missions.dock = null;
  if (m.stage === 'hauling') {
    const ideal = deliveryPose(m.job);
    const d = Math.hypot(world.trailer.x - ideal.x, world.trailer.z - ideal.z);
    if (d < DOCK_GUIDE_RANGE) missions.dock = dockFit(world.trailer, ideal, tuning.missions);
  }
}

export function missionTimeLeft(): number | null {
  return missions.mission ? timeLeft(missions.mission, missions.time) : null;
}

function targetFor(m: ActiveMission, world: WorldSnapshot): MissionTarget {
  if (m.stage === 'hauling') {
    const bay = deliveryPose(m.job);
    return { kind: 'bay', x: bay.x, y: bay.y, z: bay.z, yaw: bay.yaw };
  }
  const t = world.trailer;
  const y = getWorldMap().terrain.heightAt(t.x, t.z);
  return { kind: 'trailer', x: t.x, y, z: t.z, yaw: t.heading };
}

/** Road route to the target's site, or a straight line if the target is off-site. */
function routeTo(target: MissionTarget, world: WorldSnapshot): Route {
  const { network } = getWorldMap();
  const { x, z } = world.truck;
  const targetSite = network.sites.find((s) => isInsideSite(s, target.x, target.z));
  const route =
    targetSite && findRoute(network, x, z, { site: targetSite.id, x: target.x, z: target.z });
  if (route) return route;
  return {
    length: Math.hypot(target.x - x, target.z - z),
    points: new Float32Array([x, z, target.x, target.z]),
  };
}

function updatePickupDistances(world: WorldSnapshot): void {
  const { network } = getWorldMap();
  for (const job of missions.offers) {
    const pose = pickupPose(job);
    const route = findRoute(network, world.truck.x, world.truck.z, {
      site: job.from,
      x: pose.x,
      z: pose.z,
    });
    missions.pickupDistance.set(job.id, route?.length ?? Infinity);
  }
}
