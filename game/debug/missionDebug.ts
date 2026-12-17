import { trailerDimensions, truckDimensions } from '../config/tuning';
import { deliveryPose, missions } from '../missions/missionRuntime';
import { trailerTelemetry } from '../vehicles/playerTelemetry';
import { requestTeleport } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';

/** Fifth wheel ahead of the tractor's origin, kingpin ahead of the trailer's centre (m). */
const FIFTH_WHEEL_Z = truckDimensions.fifthWheel[2];
const KINGPIN_Z = trailerDimensions.kingpin[2];

/**
 * Dev helper: put the tractor in front of the job trailer, lined up, `gap` metres between
 * fifth wheel and kingpin, ready to reverse onto it.
 */
export function teleportToJobTrailer(gap = 6): void {
  const t = trailerTelemetry;
  const ahead = KINGPIN_Z - FIFTH_WHEEL_Z + gap;
  const x = t.x + Math.sin(t.heading) * ahead;
  const z = t.z + Math.cos(t.heading) * ahead;
  requestTeleport({ x, y: getWorldMap().terrain.heightAt(x, z), z, yaw: t.heading });
}

/** Dev helper: drop the coupled rig with its trailer exactly in the delivery bay. */
export function placeRigInBay(): boolean {
  const m = missions.mission;
  if (!m || !trailerTelemetry.coupled) return false;
  const bay = deliveryPose(m.job);
  const ahead = KINGPIN_Z - FIFTH_WHEEL_Z;
  requestTeleport({
    x: bay.x + Math.sin(bay.yaw) * ahead,
    y: bay.y,
    z: bay.z + Math.cos(bay.yaw) * ahead,
    yaw: bay.yaw,
  });
  return true;
}
