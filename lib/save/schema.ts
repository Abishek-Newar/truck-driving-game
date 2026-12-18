import { z } from 'zod';

/**
 * The save file. Plain data with no imports from game/, so the same schema can validate
 * guest saves (IndexedDB) and, later, cloud saves on the server.
 *
 * Changing the shape: bump SAVE_VERSION, keep the old schema's data readable and add a
 * step to `migrations` in migrate.ts that turns version N-1 into N.
 */
export const SAVE_VERSION = 1;

const finite = z.number().finite();
const money = z.number().int().min(0);

const jobSchema = z.object({
  id: z.string().min(1),
  cargoId: z.string().min(1),
  from: z.string().min(1),
  fromDock: z.number().int().min(0),
  to: z.string().min(1),
  toDock: z.number().int().min(0),
  routeM: finite.min(0),
  pay: money,
  timeLimitS: finite.min(0),
});

const missionSchema = z.object({
  job: jobSchema,
  stage: z.enum(['toPickup', 'hauling', 'detached']),
  startedAt: finite.nullable(),
  damage: z.number().min(0).max(1),
});

const poseSchema = z.object({ x: finite, z: finite, yaw: finite });

export const saveSchema = z.object({
  version: z.literal(SAVE_VERSION),
  /** Epoch ms. */
  savedAt: z.number().int().min(0),
  profile: z.object({
    money,
    xp: z.number().int().min(0),
    stats: z.object({
      deliveries: z.number().int().min(0),
      earned: money,
      distanceKm: finite.min(0),
    }),
  }),
  truck: z.object({
    fuelL: finite.min(0),
    /** Truck wear, 0..1. */
    damage: z.number().min(0).max(1),
    /** Upgrade tier per line id (0 = stock). */
    upgrades: z.record(z.string(), z.number().int().min(0)),
  }),
  rig: z.object({
    truck: poseSchema,
    trailer: poseSchema.extend({
      coupled: z.boolean(),
      cargoKg: finite.min(0),
    }),
  }),
  missions: z.object({
    seed: z.number().int().min(0),
    time: finite.min(0),
    offers: z.array(jobSchema),
    offersAge: finite.min(0),
    active: missionSchema.nullable(),
  }),
  settings: z.object({
    reverseAssist: z.boolean(),
    camera: z.string(),
    muted: z.boolean(),
  }),
});

export type SaveData = z.infer<typeof saveSchema>;
export type SavedJob = z.infer<typeof jobSchema>;
export type SavedMission = z.infer<typeof missionSchema>;

/** What the landing page shows about a save without loading the game. */
export interface SaveSummary {
  savedAt: number;
  money: number;
  xp: number;
  deliveries: number;
}
