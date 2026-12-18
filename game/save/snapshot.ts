import type { SaveData, SavedJob, SavedMission } from '@/lib/save';
import { SAVE_VERSION } from '@/lib/save';
import { economy, restoreCareer } from '../economy/economyRuntime';
import { cargoById, getCargo } from '../missions/cargo';
import type { Job } from '../missions/jobs';
import type { ActiveMission } from '../missions/missionMachine';
import { missions, restoreMissions } from '../missions/missionRuntime';
import { useAudioStore } from '../store/audioStore';
import { CAMERA_MODES, useCameraStore, type CameraMode } from '../store/cameraStore';
import { playerTelemetry, trailerTelemetry } from '../vehicles/playerTelemetry';
import { requestRestore } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';
import { MAP_HALF_SIZE, SEA_LEVEL, type SiteId } from '../world/map/mapData';

/**
 * Game state ⇄ save data. `captureSave` reads the runtimes, telemetry and settings stores;
 * `applySave` writes them back and queues the rig restore for the next physics step.
 */

export function captureSave(now = Date.now()): SaveData {
  const p = playerTelemetry;
  const t = trailerTelemetry;
  const m = missions.mission;
  return {
    version: SAVE_VERSION,
    savedAt: now,
    profile: {
      money: economy.money,
      xp: economy.xp,
      stats: { ...economy.stats },
    },
    truck: {
      fuelL: economy.fuelL,
      damage: economy.damage,
      upgrades: { ...economy.upgrades },
    },
    rig: {
      truck: { x: p.x, z: p.z, yaw: p.heading },
      trailer: {
        x: t.x,
        z: t.z,
        yaw: t.heading,
        coupled: t.coupled,
        // A job's trailer is loaded from accept until delivery or abandon.
        cargoKg: m ? getCargo(m.job.cargoId).massKg : 0,
      },
    },
    missions: {
      seed: missions.seed,
      time: missions.time,
      offers: missions.offers.map((j) => ({ ...j })),
      offersAge: missions.offersAge,
      active: m && {
        job: { ...m.job },
        stage: m.stage,
        startedAt: m.startedAt,
        damage: m.damage,
      },
    },
    settings: {
      reverseAssist: t.assistEnabled,
      camera: useCameraStore.getState().mode,
      muted: useAudioStore.getState().muted,
    },
  };
}

/** A saved job, if its cargo, sites and bays still exist in the current data. */
export function validJob(j: SavedJob): Job | null {
  const { siteById } = getWorldMap().network;
  const from = siteById.get(j.from as SiteId);
  const to = siteById.get(j.to as SiteId);
  if (!cargoById.has(j.cargoId) || !from || !to) return null;
  if (j.fromDock >= from.docks.length || j.toDock >= to.docks.length) return null;
  return { ...j, from: from.id, to: to.id };
}

function validMission(m: SavedMission | null): ActiveMission | null {
  const job = m && validJob(m.job);
  if (!m || !job) return null;
  return { job, stage: m.stage, startedAt: m.startedAt, damage: m.damage, tipped: false };
}

/** A pose on dry land inside the map, with its ground height; else null. */
function groundAt(x: number, z: number): { x: number; y: number; z: number } | null {
  const limit = MAP_HALF_SIZE - 20;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return null;
  const y = getWorldMap().terrain.heightAt(x, z);
  return y > SEA_LEVEL + 0.3 ? { x, y, z } : null;
}

export function applySave(data: SaveData): void {
  restoreCareer({
    money: data.profile.money,
    xp: data.profile.xp,
    stats: data.profile.stats,
    fuelL: data.truck.fuelL,
    damage: data.truck.damage,
    upgrades: data.truck.upgrades,
  });

  const mission = validMission(data.missions.active);
  restoreMissions({
    seed: data.missions.seed,
    time: data.missions.time,
    offers: data.missions.offers.map(validJob).filter((j): j is Job => j !== null),
    offersAge: data.missions.offersAge,
    mission,
  });

  const s = data.settings;
  trailerTelemetry.assistEnabled = s.reverseAssist;
  if ((CAMERA_MODES as readonly string[]).includes(s.camera)) {
    useCameraStore.setState({ mode: s.camera as CameraMode });
  }
  useAudioStore.setState({ muted: s.muted });

  const { truck, trailer } = data.rig;
  const truckGround = groundAt(truck.x, truck.z);
  const trailerGround = groundAt(trailer.x, trailer.z);
  if (!truckGround) return; // off the map or in the sea: start at the spawn
  requestRestore({
    truck: { ground: truckGround, yaw: truck.yaw },
    trailer: {
      ground: trailerGround ?? truckGround,
      yaw: trailer.yaw,
      // A dropped job (data changed) leaves an empty trailer.
      coupled: trailer.coupled || !trailerGround,
      cargoKg: mission ? getCargo(mission.job.cargoId).massKg : 0,
    },
  });
}
