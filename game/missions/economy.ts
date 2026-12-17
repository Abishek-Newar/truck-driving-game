import { z } from 'zod';
import type { SiteId } from '../world/map/mapData';
import { cargoById, type CargoId } from './cargo';

/**
 * Who ships what, and where it can go. Each row: one cargo from one site to a list of
 * receiving sites. Job offers are drawn from these rows (see jobs.ts).
 */
export interface FreightLane {
  from: SiteId;
  cargo: CargoId;
  to: SiteId[];
}

const lanes: FreightLane[] = [
  { from: 'lumber', cargo: 'logs', to: ['harbor', 'factory'] },
  { from: 'lumber', cargo: 'timber', to: ['distribution', 'ashford', 'millbrook', 'home'] },
  { from: 'quarry', cargo: 'gravel', to: ['ashford', 'millbrook', 'distribution', 'home'] },
  { from: 'quarry', cargo: 'stone', to: ['harbor', 'factory', 'ashford'] },
  { from: 'harbor', cargo: 'containers', to: ['distribution', 'factory', 'home'] },
  { from: 'harbor', cargo: 'fuelDrums', to: ['farm', 'quarry', 'lumber'] },
  { from: 'farm', cargo: 'grain', to: ['harbor', 'distribution'] },
  { from: 'farm', cargo: 'produce', to: ['ashford', 'millbrook', 'distribution'] },
  { from: 'factory', cargo: 'steelCoils', to: ['harbor', 'distribution', 'home'] },
  { from: 'factory', cargo: 'machinery', to: ['farm', 'quarry', 'lumber'] },
  { from: 'distribution', cargo: 'goods', to: ['ashford', 'millbrook', 'home'] },
  { from: 'distribution', cargo: 'glass', to: ['ashford', 'millbrook'] },
  { from: 'distribution', cargo: 'electronics', to: ['ashford', 'millbrook', 'harbor'] },
  { from: 'home', cargo: 'machinery', to: ['quarry', 'lumber', 'farm'] },
];

const laneSchema = z
  .object({ from: z.string(), cargo: z.string(), to: z.array(z.string()).min(1) })
  .refine((l) => cargoById.has(l.cargo), { message: 'unknown cargo' })
  .refine((l) => !l.to.includes(l.from), { message: 'a lane cannot deliver to its own site' });

z.array(laneSchema).parse(lanes);

export const freightLanes: readonly FreightLane[] = lanes;
