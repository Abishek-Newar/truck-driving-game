import type {
  Collider,
  DynamicRayCastVehicleController,
  RigidBody,
  Vector,
  World,
} from '@dimforge/rapier3d-compat';
import type { Tuning } from '../config/tuning';
import { rotate, setBoxMass, yawOf } from './math';
import { applyStabilityAssist, type TruckTelemetry } from './truckPhysics';

/**
 * Framework-agnostic semi-trailer: its own rigid body riding on a passive Rapier raycast
 * vehicle (no engine, no steering). Coupling lives in hitch.ts, orchestration in rig.ts.
 *
 * Trailer space: origin at the centre of the cargo box, +Z toward the tractor, +X left.
 */

export interface TrailerWheelSpec {
  position: Vector;
}

export interface TrailerTelemetry {
  coupled: boolean;
  /** Kingpin is lined up over the fifth wheel and slow enough to couple. */
  canCouple: boolean;
  /** Trailer heading minus tractor heading (rad), wrapped. 0 when parked. */
  articulation: number;
  /** Reverse assist toggle and whether it's steering right now. */
  assistEnabled: boolean;
  assistActive: boolean;
  /** Kingpin relative to the fifth wheel (tractor frame, m); see `HitchOffset`. */
  hitchAlong: number;
  hitchLateral: number;
  hitchDistance: number;
  x: number;
  z: number;
  heading: number;
  /** World Y of the trailer's up axis: 1 upright, below ~0.5 on its side. */
  upY: number;
}

export function createTrailerTelemetry(assistEnabled: boolean): TrailerTelemetry {
  return {
    coupled: false,
    canCouple: false,
    articulation: 0,
    assistEnabled,
    assistActive: false,
    hitchAlong: 0,
    hitchLateral: 0,
    hitchDistance: 0,
    x: 0,
    z: 0,
    heading: 0,
    upY: 1,
  };
}

export interface TrailerVehicle {
  controller: DynamicRayCastVehicleController;
  body: RigidBody;
  /** Landing legs: enabled only while the trailer is parked. */
  legs: Collider;
  wheels: TrailerWheelSpec[];
  /** Load on board (kg), on top of the empty trailer's `tuning.trailer.mass`. */
  cargoMassKg: number;
  massKey: string;
}

const SUSPENSION_DIR: Vector = { x: 0, y: -1, z: 0 };
const UP: Vector = { x: 0, y: 1, z: 0 };
const WHEEL_AXLE: Vector = { x: -1, y: 0, z: 0 };
const FORWARD_AXIS_Z = 2;
const INERTIA_BOX = { w: 2.5, h: 2.7, l: 13.6 };
/** Where a load's own centre of mass sits (trailer space): on the floor, mid-deck. */
const CARGO_COM: readonly [number, number, number] = [0, -0.75, -0.5];

export function trailerWheelLayout(cfg: Tuning['trailer']): TrailerWheelSpec[] {
  const specs: TrailerWheelSpec[] = [];
  for (const z of cfg.axlesZ) {
    specs.push({ position: { x: cfg.trackHalfWidth, y: cfg.mountHeight, z } });
    specs.push({ position: { x: -cfg.trackHalfWidth, y: cfg.mountHeight, z } });
  }
  return specs;
}

export function createTrailerVehicle(
  world: World,
  body: RigidBody,
  legs: Collider,
  tuning: Tuning,
): TrailerVehicle {
  const controller = world.createVehicleController(body);
  controller.setIndexForwardAxis = FORWARD_AXIS_Z;
  const cfg = tuning.trailer;
  const wheels = trailerWheelLayout(cfg);
  for (const w of wheels) {
    controller.addWheel(
      w.position,
      SUSPENSION_DIR,
      WHEEL_AXLE,
      cfg.suspensionRestLength,
      cfg.wheelRadius,
    );
  }
  const trailer: TrailerVehicle = { controller, body, legs, wheels, cargoMassKg: 0, massKey: '' };
  applyLiveParams(trailer, tuning);
  return trailer;
}

export function disposeTrailerVehicle(world: World, trailer: TrailerVehicle): void {
  world.removeVehicleController(trailer.controller);
}

/**
 * Advance the trailer one physics step. Coupled, its brakes follow the tractor's service
 * brake and auto-hold; parked, the parking brake holds it.
 */
export function stepTrailer(
  trailer: TrailerVehicle,
  tractor: TruckTelemetry,
  coupled: boolean,
  dt: number,
  tuning: Tuning,
  brakeScale = 1,
): void {
  const { controller, body } = trailer;
  const cfg = tuning.trailer;
  applyLiveParams(trailer, tuning);

  // Load-sensing brakes: braking force grows with the load, like a real trailer's valve.
  const load = (cfg.mass + trailer.cargoMassKg) / cfg.mass;
  let brake = cfg.rollingResistance;
  if (!coupled) {
    brake = cfg.parkingBrakeForce * load;
  } else if (tractor.brake > 0) {
    brake = Math.max(brake, tractor.brake * cfg.brakeForce * load * brakeScale);
  } else if (tractor.throttle === 0 && Math.abs(tractor.forwardKmh) < tuning.engine.autoHoldKmh) {
    brake = cfg.parkingBrakeForce * load;
  }

  let grounded = false;
  for (let i = 0; i < trailer.wheels.length; i++) {
    controller.setWheelEngineForce(i, 0);
    controller.setWheelSteering(i, 0);
    controller.setWheelBrake(i, brake * dt);
    if (controller.wheelIsInContact(i)) grounded = true;
  }

  const mass = cfg.mass + trailer.cargoMassKg;
  applyStabilityAssist(body, mass, cfg.antiRoll, 0, cfg.airDrag, dt, grounded);
  controller.updateVehicle(dt);
}

export function writeTrailerPose(trailer: TrailerVehicle, t: TrailerTelemetry): void {
  const p = trailer.body.translation();
  t.x = p.x;
  t.z = p.z;
  const q = trailer.body.rotation();
  t.heading = yawOf(q);
  t.upY = rotate(q, UP).y;
}

function applyLiveParams(trailer: TrailerVehicle, tuning: Tuning): void {
  const { controller, body } = trailer;
  const c = tuning.trailer;
  for (let i = 0; i < trailer.wheels.length; i++) {
    controller.setWheelSuspensionRestLength(i, c.suspensionRestLength);
    controller.setWheelMaxSuspensionTravel(i, c.suspensionMaxTravel);
    controller.setWheelSuspensionStiffness(i, c.suspensionStiffness);
    controller.setWheelSuspensionCompression(i, c.suspensionCompression);
    controller.setWheelSuspensionRelaxation(i, c.suspensionRelaxation);
    controller.setWheelMaxSuspensionForce(i, c.suspensionMaxForce);
    controller.setWheelRadius(i, c.wheelRadius);
    controller.setWheelFrictionSlip(i, c.frictionSlip);
    controller.setWheelSideFrictionStiffness(i, c.sideFrictionStiffness);
  }
  body.setLinearDamping(c.linearDamping);
  body.setAngularDamping(c.angularDamping);

  const cargo = trailer.cargoMassKg;
  const massKey = `${c.mass}|${cargo}|${c.centerOfMass.join(',')}|${c.inertiaScale}`;
  if (massKey !== trailer.massKey) {
    trailer.massKey = massKey;
    const total = c.mass + cargo;
    const com = c.centerOfMass.map((v, i) => (v * c.mass + CARGO_COM[i]! * cargo) / total);
    setBoxMass(body, total, [com[0]!, com[1]!, com[2]!], c.inertiaScale, INERTIA_BOX);
  }
}

/** Loads (or empties, with 0) the trailer. The mass change applies on the next step. */
export function setTrailerCargo(trailer: TrailerVehicle, massKg: number): void {
  trailer.cargoMassKg = Math.max(0, massKg);
}
