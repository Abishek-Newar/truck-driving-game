/**
 * The 2 km × 2 km map, as data. North is +Z; the map spans -1000..1000 m on X and Z.
 * Elevations are optional: anything left out follows the natural terrain (see network.ts).
 * All names are invented.
 */

export const MAP_HALF_SIZE = 1000;
export const SEA_LEVEL = -1;

export type RoadKind = 'highway' | 'road' | 'dirt';

export const roadHalfWidth: Record<RoadKind, number> = { highway: 7, road: 4, dirt: 3 };

export interface MapNode {
  x: number;
  z: number;
  /** Fixed elevation (m). Omit to follow the terrain. */
  elevation?: number;
  /** A site gate: takes the site's pad elevation. */
  site?: SiteId;
}

export interface RoadDef {
  id: string;
  kind: RoadKind;
  /** Node ids, in order. Roads that share a node meet exactly there. */
  path: string[];
  loop?: boolean;
}

export type ShapeKind = 'box' | 'cylinder' | 'cone';

/** A static prop on a site pad. `at` is in site space (x, z); size is [width, height, depth]. */
export interface ShapeDef {
  kind: ShapeKind;
  at: [number, number];
  size: [number, number, number];
  color: string;
  /** Height of the shape's base above the pad (m). */
  y?: number;
  yaw?: number;
  /** Defaults to true. */
  solid?: boolean;
}

/**
 * A trailer bay for pickups and deliveries. `yaw` = heading of a trailer parked in it: its
 * front points out of the open end, its rear at the back line (see world/map/docks.ts).
 */
export interface DockDef {
  at: [number, number];
  yaw: number;
}

export type SiteId =
  | 'home'
  | 'ashford'
  | 'distribution'
  | 'factory'
  | 'farm'
  | 'lumber'
  | 'quarry'
  | 'harbor'
  | 'millbrook'
  | 'fuel'
  | 'proving';

export type SiteKind = 'depot' | 'industry' | 'town' | 'service' | 'testing';

export interface SiteDef {
  id: SiteId;
  name: string;
  kind: SiteKind;
  center: [number, number];
  /** Pad size [x, z] (m). */
  size: [number, number];
  yaw: number;
  elevation?: number;
  padColor: string;
  shapes: ShapeDef[];
  docks: DockDef[];
}

// ---------------------------------------------------------------------------------------
// Sites
// ---------------------------------------------------------------------------------------

const box = (
  at: [number, number],
  size: [number, number, number],
  color: string,
  extra: Partial<ShapeDef> = {},
): ShapeDef => ({ kind: 'box', at, size, color, ...extra });
const cyl = (
  at: [number, number],
  size: [number, number, number],
  color: string,
  extra: Partial<ShapeDef> = {},
): ShapeDef => ({ kind: 'cylinder', at, size, color, ...extra });
const cone = (at: [number, number], size: [number, number, number], color: string): ShapeDef => ({
  kind: 'cone',
  at,
  size,
  color,
});

const HOUSE_COLORS = ['#d9cbb0', '#c7d3dc', '#e0b8a0', '#b9c9a8', '#d6d0c8', '#c9a98d'];

/** Houses in rows either side of a main street that runs along the site's X axis. */
function townBlocks(width: number, depth: number, seed: number): ShapeDef[] {
  const shapes: ShapeDef[] = [];
  const cols = Math.floor((width - 30) / 28);
  let k = seed;
  for (const side of [1, -1]) {
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < cols; c++) {
        k = (k * 9301 + 49297) % 233280;
        const w = 12 + (k % 7);
        const h = 6 + (k % 5) * 1.5;
        const d = 10 + (k % 4);
        const x = -width / 2 + 22 + c * 28;
        const z = side * (24 + row * (depth / 2 - 40));
        if (Math.abs(z) + d / 2 > depth / 2 - 4) continue;
        shapes.push(box([x, z], [w, h, d], HOUSE_COLORS[k % HOUSE_COLORS.length]!));
      }
    }
  }
  return shapes;
}

function dockRow(x0: number, x1: number, z: number, yaw: number, spacing = 14): DockDef[] {
  const docks: DockDef[] = [];
  for (let x = x0; x <= x1 + 0.01; x += spacing) docks.push({ at: [x, z], yaw });
  return docks;
}

function crane(at: [number, number]): ShapeDef[] {
  const [x, z] = at;
  const yellow = '#e2b52b';
  return [
    box([x - 6, z - 8], [1.5, 30, 1.5], yellow),
    box([x + 6, z - 8], [1.5, 30, 1.5], yellow),
    box([x - 6, z + 8], [1.5, 30, 1.5], yellow),
    box([x + 6, z + 8], [1.5, 30, 1.5], yellow),
    box([x, z - 12], [16, 3, 52], yellow, { y: 30, solid: false }),
    box([x, z + 3], [6, 5, 6], '#3b4b5c', { y: 25, solid: false }),
  ];
}

const CONTAINER_COLORS = ['#b8422e', '#2f6fb3', '#3c8a4b', '#d18a2a', '#6b6f75', '#8c3d6e'];
function containerStack(
  at: [number, number],
  rows: number,
  cols: number,
  seed: number,
): ShapeDef[] {
  const shapes: ShapeDef[] = [];
  let k = seed;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      k = (k * 1103 + 12345) % 65536;
      const layers = 1 + (k % 3);
      for (let l = 0; l < layers; l++) {
        shapes.push(
          box([at[0] + c * 13, at[1] + r * 3], [12.2, 2.6, 2.44], CONTAINER_COLORS[(k + l) % 6]!, {
            y: l * 2.6,
          }),
        );
      }
    }
  }
  return shapes;
}

export const sites: SiteDef[] = [
  {
    id: 'home',
    name: 'Home Yard',
    kind: 'depot',
    center: [0, -80],
    size: [120, 90],
    yaw: 0,
    padColor: '#8e8f8c',
    shapes: [
      box([-38, 28], [20, 7, 12], '#d8d2c4'),
      box([36, 26], [28, 9, 18], '#9aa7b4'),
      cyl([52, -32], [6, 7, 6], '#c9ccd1'),
      box([-56, 0], [1, 1.2, 40], '#b9bcc0'),
    ],
    docks: [...dockRow(-45, -31, -22, 0), ...dockRow(31, 45, -22, 0)],
  },
  {
    id: 'ashford',
    name: 'Ashford',
    kind: 'town',
    center: [330, 220],
    size: [180, 160],
    yaw: 0,
    padColor: '#9a968e',
    shapes: townBlocks(180, 160, 7),
    docks: [
      { at: [-30, 14], yaw: Math.PI / 2 },
      { at: [40, -14], yaw: -Math.PI / 2 },
    ],
  },
  {
    id: 'distribution',
    name: 'Northgate Distribution Center',
    kind: 'industry',
    center: [-300, -260],
    size: [200, 140],
    yaw: 0,
    padColor: '#8a8b88',
    shapes: [box([0, 25], [130, 14, 50], '#c9c3b5'), box([-80, -50], [16, 5, 10], '#d8d2c4')],
    docks: dockRow(-56, 56, -12, Math.PI),
  },
  {
    id: 'factory',
    name: 'Redline Steelworks',
    kind: 'industry',
    center: [380, -430],
    size: [170, 130],
    yaw: 0,
    padColor: '#7f807d',
    shapes: [
      box([-20, 15], [90, 16, 50], '#a3a8ad'),
      cyl([45, 35], [5, 40, 5], '#8a5a44'),
      cyl([62, -30], [8, 18, 8], '#c4c7cb'),
      cyl([74, -30], [8, 18, 8], '#c4c7cb'),
    ],
    docks: dockRow(-50, -22, -28, Math.PI),
  },
  {
    id: 'farm',
    name: 'Greenacre Farm Co-op',
    kind: 'industry',
    center: [740, -40],
    size: [120, 100],
    yaw: 0,
    padColor: '#9b8a6a',
    shapes: [
      box([15, 22], [30, 12, 20], '#a8432f'),
      cyl([42, 28], [7, 16, 7], '#cfd3d6'),
      cyl([42, 14], [7, 16, 7], '#cfd3d6'),
      box([-30, 30], [14, 3, 8], '#d9c27a'),
    ],
    docks: [
      { at: [-40, -35], yaw: Math.PI / 2 },
      { at: [-40, -21], yaw: Math.PI / 2 },
    ],
  },
  {
    id: 'lumber',
    name: 'Tall Pines Lumber Mill',
    kind: 'industry',
    center: [-680, 220],
    size: [150, 120],
    yaw: 0,
    padColor: '#8d7d64',
    shapes: [
      box([-10, 25], [60, 12, 30], '#8b6a4a'),
      box([-50, -20], [22, 4, 8], '#7a5634'),
      box([-50, -35], [22, 4, 8], '#7a5634'),
      box([-20, -35], [22, 3, 8], '#6f4c2d'),
      cyl([45, 35], [3, 20, 3], '#6b6f75'),
    ],
    docks: dockRow(10, 38, -30, 0),
  },
  {
    id: 'quarry',
    name: 'Grey Ridge Quarry',
    kind: 'industry',
    center: [-380, 690],
    size: [160, 140],
    yaw: 0,
    padColor: '#a29b8e',
    shapes: [
      cone([-45, 25], [26, 12, 26], '#9b958a'),
      cone([-10, 40], [20, 9, 20], '#b3aa98'),
      box([40, 30], [20, 15, 14], '#6d7278'),
      box([40, 5], [4, 2, 30], '#3b3e42', { y: 6, solid: false }),
    ],
    docks: dockRow(-20, 8, -35, 0),
  },
  {
    id: 'harbor',
    name: 'Saltmarsh Harbor',
    kind: 'industry',
    center: [-120, -760],
    size: [260, 110],
    yaw: 0,
    padColor: '#878985',
    shapes: [
      ...crane([-80, -30]),
      ...crane([20, -30]),
      ...containerStack([-40, 15], 4, 5, 3),
      ...containerStack([60, 10], 3, 4, 11),
      box([-110, 30], [30, 10, 30], '#b7b0a2'),
      box([0, -54], [258, 1.2, 1], '#d9c23a'),
    ],
    docks: dockRow(-124, -96, -5, Math.PI),
  },
  {
    id: 'millbrook',
    name: 'Millbrook',
    kind: 'town',
    center: [-665, -380],
    size: [160, 150],
    yaw: 0,
    padColor: '#9a968e',
    shapes: townBlocks(160, 150, 21),
    docks: [{ at: [-20, -10], yaw: Math.PI / 2 }],
  },
  {
    id: 'fuel',
    name: 'Crossroads Fuel',
    kind: 'service',
    center: [220, -60],
    size: [70, 50],
    yaw: 0,
    padColor: '#8e8f8c',
    shapes: [
      box([0, 2], [26, 0.6, 14], '#e8e6df', { y: 5.4, solid: false }),
      box([-11, 2], [0.6, 5.4, 0.6], '#c9ccd1'),
      box([11, 2], [0.6, 5.4, 0.6], '#c9ccd1'),
      box([-5, 2], [1.2, 1.6, 2.5], '#c0392b'),
      box([5, 2], [1.2, 1.6, 2.5], '#c0392b'),
      box([0, 19], [18, 4.5, 9], '#d8d2c4'),
    ],
    docks: [],
  },
  {
    id: 'proving',
    name: 'Proving Ground',
    kind: 'testing',
    center: [515, 577],
    size: [260, 220],
    yaw: 0,
    padColor: '#7c8a6e',
    shapes: [],
    docks: [],
  },
];

/** Where the Phase 1 test layout (ramps, blocks, crates) sits inside the proving ground. */
export const provingLayoutOffset: [number, number] = [5, -37];

// ---------------------------------------------------------------------------------------
// Road network
// ---------------------------------------------------------------------------------------

export const nodes: Record<string, MapNode> = {
  // Highway ring
  hS: { x: 0, z: -560 },
  hSE: { x: 450, z: -560 },
  hE: { x: 620, z: -250 },
  hEF: { x: 640, z: -40 },
  hE2: { x: 640, z: 300 },
  hNE: { x: 420, z: 420 },
  hN: { x: 0, z: 620 },
  hNW: { x: -450, z: 520 },
  hW: { x: -560, z: 120 },
  hSW: { x: -520, z: -420 },
  hS2: { x: -260, z: -560 },
  // Site gates (on pad edges)
  homeN: { x: 0, z: -35, site: 'home' },
  homeS: { x: 0, z: -125, site: 'home' },
  homeW: { x: -60, z: -80, site: 'home' },
  homeE: { x: 60, z: -80, site: 'home' },
  ashW: { x: 240, z: 220, site: 'ashford' },
  ashE: { x: 420, z: 220, site: 'ashford' },
  dcN: { x: -300, z: -190, site: 'distribution' },
  dcS: { x: -300, z: -330, site: 'distribution' },
  facN: { x: 380, z: -365, site: 'factory' },
  facS: { x: 380, z: -495, site: 'factory' },
  farmW: { x: 680, z: -40, site: 'farm' },
  lumE: { x: -605, z: 220, site: 'lumber' },
  quaS: { x: -380, z: 620, site: 'quarry' },
  harN: { x: -120, z: -705, site: 'harbor' },
  milE: { x: -585, z: -380, site: 'millbrook' },
  fuelW: { x: 185, z: -60, site: 'fuel' },
  fuelS: { x: 220, z: -85, site: 'fuel' },
  proS: { x: 515, z: 467, site: 'proving' },
  // Local road shaping points
  jC: { x: 0, z: 150 },
  c1: { x: 0, z: 60 },
  c2: { x: 0, z: 400 },
  c3: { x: 0, z: -330 },
  c4: { x: 120, z: 190 },
  c5: { x: 540, z: 250 },
  c6: { x: -200, z: 170 },
  c7: { x: -400, z: 150 },
  c8: { x: -170, z: -120 },
  c9: { x: -280, z: -450 },
  c10: { x: -80, z: -630 },
  c11: { x: 300, z: -250 },
  c12: { x: -575, z: 170 },
};

export const roads: RoadDef[] = [
  {
    id: 'ring',
    kind: 'highway',
    loop: true,
    path: ['hS', 'hSE', 'hE', 'hEF', 'hE2', 'hNE', 'hN', 'hNW', 'hW', 'hSW', 'hS2'],
  },
  { id: 'north', kind: 'road', path: ['homeN', 'c1', 'jC', 'c2', 'hN'] },
  { id: 'south', kind: 'road', path: ['homeS', 'c3', 'hS'] },
  { id: 'ashfordW', kind: 'road', path: ['jC', 'c4', 'ashW'] },
  { id: 'ashfordE', kind: 'road', path: ['ashE', 'c5', 'hE2'] },
  { id: 'west', kind: 'road', path: ['jC', 'c6', 'c7', 'hW'] },
  { id: 'dcNorth', kind: 'road', path: ['homeW', 'c8', 'dcN'] },
  { id: 'dcSouth', kind: 'road', path: ['dcS', 'c9', 'hS2'] },
  { id: 'harbor', kind: 'road', path: ['harN', 'c10', 'hS'] },
  { id: 'fuel', kind: 'road', path: ['homeE', 'fuelW'] },
  { id: 'factoryN', kind: 'road', path: ['fuelS', 'c11', 'facN'] },
  { id: 'factoryS', kind: 'road', path: ['facS', 'hSE'] },
  { id: 'farm', kind: 'road', path: ['farmW', 'hEF'] },
  { id: 'proving', kind: 'road', path: ['proS', 'hNE'] },
  { id: 'quarry', kind: 'dirt', path: ['quaS', 'hNW'] },
  { id: 'lumber', kind: 'dirt', path: ['lumE', 'c12', 'hW'] },
  { id: 'millbrook', kind: 'road', path: ['milE', 'hSW'] },
];

/** Player start: inside the Home Yard, facing the north gate. */
export const spawnSite: SiteId = 'home';
export const spawnOffset: [number, number] = [0, 10];
