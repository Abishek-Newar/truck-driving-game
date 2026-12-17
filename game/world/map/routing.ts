import { nodes, type SiteId } from './mapData';
import type { ResolvedRoad, ResolvedSite, RoadNetwork } from './network';

/**
 * Shortest-path routing over the road network (pure, deterministic). Graph nodes are the
 * map's road nodes; edges follow the sampled road curves. A site's gates are also linked
 * to each other in a straight line across its pad, so routes can cut through a yard.
 */

export interface Route {
  /** Driving distance (m). */
  length: number;
  /** Polyline from the start to the target, as x, z pairs. */
  points: Float32Array;
}

export interface RouteTarget {
  site: SiteId;
  x: number;
  z: number;
}

interface Edge {
  to: string;
  length: number;
  /** Road samples `from`..`until` (either direction); null = straight line across a pad. */
  road: ResolvedRoad | null;
  from: number;
  until: number;
}

interface Graph {
  network: RoadNetwork;
  adj: Map<string, Edge[]>;
  gates: Map<SiteId, string[]>;
}

/** Extra metres around a pad that still count as "inside the site". */
const PAD_MARGIN = 5;

const graphs = new WeakMap<RoadNetwork, Graph>();

function getGraph(network: RoadNetwork): Graph {
  const cached = graphs.get(network);
  if (cached) return cached;
  const adj = new Map<string, Edge[]>();
  const link = (a: string, e: Edge) => {
    let list = adj.get(a);
    if (!list) adj.set(a, (list = []));
    list.push(e);
  };
  const connect = (a: string, b: string, road: ResolvedRoad | null, ia: number, ib: number) => {
    const length = road
      ? Math.abs(road.samples[ib]!.s - road.samples[ia]!.s)
      : Math.hypot(nodes[b]!.x - nodes[a]!.x, nodes[b]!.z - nodes[a]!.z);
    link(a, { to: b, length, road, from: ia, until: ib });
    link(b, { to: a, length, road, from: ib, until: ia });
  };

  for (const road of network.roads) {
    const { path } = pathWithIndices(road);
    for (let i = 0; i + 1 < path.length; i++) {
      connect(path[i]!.id, path[i + 1]!.id, road, path[i]!.index, path[i + 1]!.index);
    }
  }

  const gates = new Map<SiteId, string[]>();
  for (const [id, n] of Object.entries(nodes)) {
    if (!n.site) continue;
    const list = gates.get(n.site) ?? [];
    list.push(id);
    gates.set(n.site, list);
  }
  for (const list of gates.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) connect(list[i]!, list[j]!, null, 0, 0);
    }
  }

  const graph = { network, adj, gates };
  graphs.set(network, graph);
  return graph;
}

/** The road's nodes with their sample indices; a loop repeats its first node at the end. */
function pathWithIndices(road: ResolvedRoad): { path: { id: string; index: number }[] } {
  const path = road.def.path.map((id, i) => ({ id, index: road.nodeSamples[i]! }));
  if (road.def.loop) path.push({ id: road.def.path[0]!, index: road.samples.length - 1 });
  return { path };
}

/** True if (x, z) is on the site's pad (plus a small margin). */
export function isInsideSite(site: ResolvedSite, x: number, z: number): boolean {
  const dx = x - site.center[0];
  const dz = z - site.center[1];
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return (
    Math.abs(lx) <= site.size[0] / 2 + PAD_MARGIN && Math.abs(lz) <= site.size[1] / 2 + PAD_MARGIN
  );
}

interface StartLink {
  node: string;
  cost: number;
  /** Polyline from the start point to the node. */
  points: number[];
}

function startLinks(graph: Graph, x: number, z: number): StartLink[] {
  const links: StartLink[] = [];

  // Nearest road sample, then along that road to the nodes either side of it.
  let best: { road: ResolvedRoad; k: number; d: number } | null = null;
  for (const road of graph.network.roads) {
    const { samples } = road;
    for (let k = 0; k < samples.length; k++) {
      const p = samples[k]!;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (!best || d < best.d) best = { road, k, d };
    }
  }
  if (best) {
    const { road, k } = best;
    const gap = Math.sqrt(best.d);
    const { path } = pathWithIndices(road);
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i]!;
      const b = path[i + 1]!;
      if (k < a.index || k > b.index) continue;
      for (const end of [a, b]) {
        const points = [x, z];
        appendSamples(points, road, k, end.index);
        const along = Math.abs(road.samples[end.index]!.s - road.samples[k]!.s);
        links.push({ node: end.id, cost: gap + along, points });
      }
      break;
    }
  }

  // Inside a site: straight across the pad to each of its gates.
  for (const site of graph.network.sites) {
    if (!isInsideSite(site, x, z)) continue;
    for (const gate of graph.gates.get(site.id) ?? []) {
      const n = nodes[gate]!;
      links.push({ node: gate, cost: Math.hypot(n.x - x, n.z - z), points: [x, z, n.x, n.z] });
    }
  }
  return links;
}

function appendSamples(out: number[], road: ResolvedRoad, from: number, until: number): void {
  const dir = until >= from ? 1 : -1;
  for (let i = from; i !== until + dir; i += dir) {
    const p = road.samples[i]!;
    out.push(p.x, p.z);
  }
}

/** Shortest driving route from (x, z) to a point inside a site. Null if unreachable. */
export function findRoute(
  network: RoadNetwork,
  x: number,
  z: number,
  target: RouteTarget,
): Route | null {
  const graph = getGraph(network);
  const site = network.siteById.get(target.site);
  if (!site) return null;
  if (isInsideSite(site, x, z)) {
    return {
      length: Math.hypot(target.x - x, target.z - z),
      points: new Float32Array([x, z, target.x, target.z]),
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { node: string; edge: Edge } | { start: StartLink }>();
  const open = new Set<string>();
  for (const link of startLinks(graph, x, z)) {
    if (link.cost < (dist.get(link.node) ?? Infinity)) {
      dist.set(link.node, link.cost);
      prev.set(link.node, { start: link });
      open.add(link.node);
    }
  }

  const done = new Set<string>();
  while (open.size > 0) {
    let node = '';
    let nodeDist = Infinity;
    for (const id of open) {
      const d = dist.get(id)!;
      if (d < nodeDist) {
        nodeDist = d;
        node = id;
      }
    }
    open.delete(node);
    done.add(node);
    for (const edge of graph.adj.get(node) ?? []) {
      if (done.has(edge.to)) continue;
      const d = nodeDist + edge.length;
      if (d < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, d);
        prev.set(edge.to, { node, edge });
        open.add(edge.to);
      }
    }
  }

  let end = '';
  let total = Infinity;
  for (const gate of graph.gates.get(target.site) ?? []) {
    const n = nodes[gate]!;
    const d = (dist.get(gate) ?? Infinity) + Math.hypot(target.x - n.x, target.z - n.z);
    if (d < total) {
      total = d;
      end = gate;
    }
  }
  if (!end) return null;

  // Walk back from the gate, then reverse.
  const legs: number[][] = [];
  let at = end;
  for (;;) {
    const step = prev.get(at);
    if (!step) return null;
    if ('start' in step) {
      legs.push(step.start.points);
      break;
    }
    const leg: number[] = [];
    const { edge } = step;
    if (edge.road) appendSamples(leg, edge.road, edge.from, edge.until);
    else leg.push(nodes[step.node]!.x, nodes[step.node]!.z, nodes[at]!.x, nodes[at]!.z);
    legs.push(leg);
    at = step.node;
  }
  legs.reverse();
  const flat: number[] = [];
  for (const leg of legs) flat.push(...leg);
  flat.push(target.x, target.z);
  return { length: total, points: new Float32Array(flat) };
}
