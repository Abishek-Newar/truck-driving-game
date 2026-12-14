import { requestTeleport } from '../vehicles/teleport';
import { getWorldMap } from '../world/map';
import { nodes, type SiteId } from '../world/map/mapData';

/** How far inside the gate to drop the rig (m). */
const INSIDE_GATE = 18;

/** Dev helper: drop the rig just inside a site's first gate, facing into the site. */
export function teleportToSite(id: SiteId): void {
  const site = getWorldMap().network.siteById.get(id);
  if (!site) return;
  const [cx, cz] = site.center;
  const gate = Object.values(nodes).find((n) => n.site === id);
  if (!gate) {
    requestTeleport({ x: cx, y: site.elevation, z: cz, yaw: site.yaw });
    return;
  }
  const dx = cx - gate.x;
  const dz = cz - gate.z;
  const len = Math.hypot(dx, dz) || 1;
  requestTeleport({
    x: gate.x + (dx / len) * INSIDE_GATE,
    y: site.elevation,
    z: gate.z + (dz / len) * INSIDE_GATE,
    yaw: Math.atan2(dx, dz),
  });
}

/** Dev helper: drop the rig on a road, `along` metres from its start, facing along it. */
export function teleportToRoad(roadId: string, along = 0): void {
  const road = getWorldMap().network.roads.find((r) => r.def.id === roadId);
  if (!road) return;
  const s = road.samples.find((p) => p.s >= along) ?? road.samples[0]!;
  requestTeleport({ x: s.x, y: s.y, z: s.z, yaw: Math.atan2(s.tx, s.tz) });
}
