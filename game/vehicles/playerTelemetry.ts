import { tuning } from '../config/tuning';
import { createTrailerTelemetry } from './trailerPhysics';
import { createTelemetry } from './truckPhysics';

/**
 * Live per-step state of the player's truck, written by the physics step and read
 * every frame by systems that need more than the throttled HUD store (e.g. audio).
 * Read-only outside useTruckController.
 */
export const playerTelemetry = createTelemetry(tuning);

/** Live state of the player's trailer and hitch (coupling, articulation, pose). */
export const trailerTelemetry = createTrailerTelemetry(tuning.reverseAssist.enabled);
