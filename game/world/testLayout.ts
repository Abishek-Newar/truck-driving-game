/** Test-map layout data (Phase 1 blockout). Positions in metres; truck spawns at the origin facing +Z. */

export type Vec3 = [number, number, number];

export interface RampDef {
  /** Centre of the ramp's footprint on the ground. */
  position: [number, number];
  /** Heading the ramp climbs toward (rad, 0 = +Z). */
  yaw: number;
  /** Incline (deg). */
  angle: number;
  length: number;
  width: number;
  color: string;
}

export interface BlockDef {
  position: Vec3;
  size: Vec3;
  yaw?: number;
  color: string;
}

export const GROUND_SIZE = 1000;

export const ramps: RampDef[] = [
  { position: [0, 70], yaw: 0, angle: 8, length: 18, width: 8, color: '#e0a030' },
  { position: [30, 55], yaw: 0, angle: 14, length: 14, width: 7, color: '#e07a30' },
  { position: [-32, 60], yaw: 0, angle: 20, length: 9, width: 6, color: '#d9502b' },
  { position: [-70, -10], yaw: Math.PI / 2, angle: 12, length: 16, width: 10, color: '#e0a030' },
  { position: [-29, -10], yaw: -Math.PI / 2, angle: 12, length: 16, width: 10, color: '#e0a030' },
  { position: [80, 120], yaw: Math.PI, angle: 6, length: 30, width: 12, color: '#c7b04a' },
];

/** Static, immovable blocks (table-top, walls, pillars). */
export const staticBlocks: BlockDef[] = [
  // Table-top between the two facing ramps above
  { position: [-49.5, 1.66, -10], size: [26, 3.32, 10], color: '#9aa0a8' },
  // Concrete barrier line
  ...Array.from({ length: 8 }, (_, i): BlockDef => ({
    position: [45, 0.5, -20 - i * 5],
    size: [1, 1, 4],
    color: '#b9bcc0',
  })),
  // Pillars
  { position: [-20, 2, 25], size: [2, 4, 2], color: '#7d838c' },
  { position: [-12, 2, 32], size: [2, 4, 2], color: '#7d838c' },
  { position: [-4, 2, 25], size: [2, 4, 2], color: '#7d838c' },
  // Long low wall to scrape along
  { position: [-90, 0.75, 60], size: [1.5, 1.5, 60], color: '#8c8f94' },
];

/** Dynamic crates the truck can push over. */
export const crateStacks: {
  origin: Vec3;
  columns: number;
  rows: number;
  size: number;
  mass: number;
}[] = [
  { origin: [15, 0, 25], columns: 4, rows: 3, size: 1.2, mass: 120 },
  { origin: [-15, 0, -30], columns: 3, rows: 2, size: 1.5, mass: 200 },
  { origin: [60, 0, 40], columns: 5, rows: 1, size: 1.0, mass: 80 },
];
