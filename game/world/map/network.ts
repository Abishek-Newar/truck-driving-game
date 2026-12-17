import { averageBaseHeight } from './baseTerrain';
import {
  nodes,
  roadHalfWidth,
  roads,
  SEA_LEVEL,
  sites,
  type RoadDef,
  type SiteDef,
  type SiteId,
} from './mapData';
import { sampleCurve, type CurveSample, type P3 } from './spline';

/** Map data with every elevation decided and every road sampled. Pure and deterministic. */

export interface ResolvedSite extends SiteDef {
  elevation: number;
}

export interface ResolvedRoad {
  def: RoadDef;
  halfWidth: number;
  samples: CurveSample[];
  /** Sample index of each node in `def.path` (a loop also ends back on its first node). */
  nodeSamples: number[];
  /** Steepest grade along the road (rise / run). */
  maxGrade: number;
}

export interface RoadNetwork {
  sites: ResolvedSite[];
  siteById: Map<SiteId, ResolvedSite>;
  roads: ResolvedRoad[];
  nodeElevation: Map<string, number>;
}

const ROAD_SAMPLE_STEP = 2;
/** Pads never sit lower than this above the sea. */
const MIN_PAD_ABOVE_SEA = 2.5;

function siteElevation(site: SiteDef): number {
  if (site.elevation !== undefined) return site.elevation;
  const [w, d] = site.size;
  let sum = 0;
  let n = 0;
  for (let u = -2; u <= 2; u++) {
    for (let v = -2; v <= 2; v++) {
      sum += averageBaseHeight(site.center[0] + (u * w) / 5, site.center[1] + (v * d) / 5, 10);
      n++;
    }
  }
  return Math.max(SEA_LEVEL + MIN_PAD_ABOVE_SEA, Math.round((sum / n) * 2) / 2);
}

export function buildNetwork(): RoadNetwork {
  const resolvedSites = sites.map((s) => ({ ...s, elevation: siteElevation(s) }));
  const siteById = new Map(resolvedSites.map((s) => [s.id, s]));

  const nodeElevation = new Map<string, number>();
  for (const [id, n] of Object.entries(nodes)) {
    const site = n.site ? siteById.get(n.site) : undefined;
    const e =
      n.elevation ??
      site?.elevation ??
      Math.max(SEA_LEVEL + MIN_PAD_ABOVE_SEA, averageBaseHeight(n.x, n.z, 30));
    nodeElevation.set(id, e);
  }

  const resolvedRoads = roads.map((def): ResolvedRoad => {
    const points: P3[] = def.path.map((id) => {
      const n = nodes[id];
      if (!n) throw new Error(`Road ${def.id}: unknown node ${id}`);
      return [n.x, nodeElevation.get(id) ?? 0, n.z];
    });
    const nodeSamples: number[] = [];
    const samples = sampleCurve(points, def.loop ?? false, ROAD_SAMPLE_STEP, nodeSamples);
    let maxGrade = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]!;
      const b = samples[i]!;
      const run = b.s - a.s;
      if (run > 0.5) maxGrade = Math.max(maxGrade, Math.abs(b.y - a.y) / run);
    }
    return { def, halfWidth: roadHalfWidth[def.kind], samples, nodeSamples, maxGrade };
  });

  return { sites: resolvedSites, siteById, roads: resolvedRoads, nodeElevation };
}
