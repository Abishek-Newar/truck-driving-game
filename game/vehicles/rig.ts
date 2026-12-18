import type { ImpulseJoint, Vector, World } from '@dimforge/rapier3d-compat';
import { trailerDimensions, truckDimensions, type Tuning } from '../config/tuning';
import {
  KINGPIN,
  applyJackknifeStop,
  articulationAngle,
  canCouple,
  coupleBodies,
  fifthWheelWorld,
  hitchOffset,
  shouldLatch,
  uncoupleBodies,
} from './hitch';
import { collisionGroups, rotate, yawOf, yawQuat } from './math';
import { reverseAssistSteer, type AssistGeometry } from './reverseAssist';
import { PARKED_TRAILER_HEIGHT } from './spawn';
import {
  disposeTrailerVehicle,
  setTrailerCargo,
  stepTrailer,
  writeTrailerPose,
  type TrailerTelemetry,
  type TrailerVehicle,
} from './trailerPhysics';
import {
  disposeTruckVehicle,
  resetTruck,
  stepTruck,
  type StepOptions,
  type TruckVehicle,
  type VehicleInput,
} from './truckPhysics';

/**
 * Tractor + semi-trailer. One `stepRig` per physics step runs, in order:
 * reverse assist → truck → trailer → jackknife stop → telemetry.
 */
export interface Rig {
  world: World;
  truck: TruckVehicle;
  trailer: TrailerVehicle;
  joint: ImpulseJoint | null;
  telemetry: TrailerTelemetry;
  /** Scratch input (assist overrides steer here, never in the caller's object). */
  input: VehicleInput;
  opts: StepOptions;
  /** Auto-latch is armed once the kingpin has moved clear after an uncouple. */
  latchArmed: boolean;
}

/** Something that happened during a step that the game should react to. */
export type RigEvent = 'coupled' | null;

const GEOMETRY: AssistGeometry = {
  tractorWheelbase: truckDimensions.wheelbase,
  trailerWheelbase: trailerDimensions.kingpinToAxles,
};

export function createRig(
  world: World,
  truck: TruckVehicle,
  trailer: TrailerVehicle,
  telemetry: TrailerTelemetry,
): Rig {
  const rig: Rig = {
    world,
    truck,
    trailer,
    joint: null,
    telemetry,
    input: { throttle: 0, brake: 0, steer: 0, handbrake: false },
    opts: {},
    latchArmed: true,
  };
  setLegs(rig, true); // starts parked
  return rig;
}

export function disposeRig(rig: Rig): void {
  if (rig.joint) uncoupleBodies(rig.world, rig.joint);
  rig.joint = null;
  disposeTrailerVehicle(rig.world, rig.trailer);
  disposeTruckVehicle(rig.world, rig.truck);
}

export function isCoupled(rig: Rig): boolean {
  return rig.joint !== null;
}

export function stepRig(rig: Rig, input: VehicleInput, dt: number, tuning: Tuning): RigEvent {
  const { truck, trailer, telemetry: t } = rig;
  const coupled = rig.joint !== null;
  const articulation = coupled ? articulationAngle(truck.body, trailer.body) : 0;

  const assistActive = coupled && t.assistEnabled && truck.gearbox.gear === 0;
  Object.assign(rig.input, input);
  rig.opts.reverseMaxSpeedKmh = undefined;
  if (assistActive) {
    const absKmh = Math.abs(truck.telemetry.forwardKmh);
    rig.input.steer = reverseAssistSteer(input.steer, articulation, absKmh, GEOMETRY, tuning);
    rig.opts.reverseMaxSpeedKmh = tuning.reverseAssist.maxSpeedKmh;
  }

  stepTruck(truck, rig.input, dt, tuning, rig.opts);
  stepTrailer(trailer, truck.telemetry, coupled, dt, tuning, rig.opts.brakeScale);
  if (coupled) applyJackknifeStop(truck.body, trailer.body, articulation, dt, tuning.trailer);

  const offset = hitchOffset(truck.body, trailer.body);
  t.hitchAlong = offset.along;
  t.hitchLateral = offset.lateral;
  t.hitchDistance = offset.distance;
  t.coupled = coupled;
  t.canCouple = !coupled && canCouple(truck.body, trailer.body, tuning.trailer);
  t.articulation = articulation;
  t.assistActive = assistActive;
  writeTrailerPose(trailer, t);

  if (coupled) return null;
  if (offset.distance > tuning.trailer.latchRearmDistance) rig.latchArmed = true;
  const kmh = truck.telemetry.forwardKmh;
  if (!rig.latchArmed || !shouldLatch(truck.body, trailer.body, offset, kmh, tuning.trailer)) {
    return null;
  }
  couple(rig);
  return 'coupled';
}

function couple(rig: Rig): void {
  rig.joint = coupleBodies(rig.world, rig.truck.body, rig.trailer.body);
  setLegs(rig, false);
}

/** Couples when lined up, uncouples when coupled. Returns what happened. */
export function toggleCoupling(rig: Rig, tuning: Tuning): 'coupled' | 'uncoupled' | null {
  if (rig.joint) {
    uncoupleBodies(rig.world, rig.joint);
    rig.joint = null;
    rig.latchArmed = false;
    setLegs(rig, true);
    return 'uncoupled';
  }
  if (!canCouple(rig.truck.body, rig.trailer.body, tuning.trailer)) return null;
  couple(rig);
  return 'coupled';
}

/** Couples immediately, placing the trailer straight behind the tractor. */
export function attachTrailer(rig: Rig): void {
  placeTrailerBehind(rig);
  if (!rig.joint) rig.joint = coupleBodies(rig.world, rig.truck.body, rig.trailer.body);
  setLegs(rig, false);
}

/**
 * R: tractor back on its wheels. A coupled trailer is re-placed straight behind it;
 * a parked trailer that has tipped over is set upright where it is.
 */
export function resetRig(rig: Rig, position?: Vector): void {
  resetTruck(rig.truck, position);
  if (rig.joint) {
    placeTrailerBehind(rig);
    return;
  }
  const body = rig.trailer.body;
  const up = rotate(body.rotation(), { x: 0, y: 1, z: 0 });
  if (up.y < 0.7) {
    const p = body.translation();
    body.setTranslation({ x: p.x, y: p.y + 1.5, z: p.z }, true);
    body.setRotation(yawQuat(yawOf(body.rotation())), true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
}

/** Moves the tractor (and a coupled trailer) to a ground point, facing `yaw`, at rest. */
export function teleportRig(rig: Rig, ground: Vector, yaw: number): void {
  const body = rig.truck.body;
  body.setTranslation({ x: ground.x, y: ground.y + 1.2, z: ground.z }, true);
  body.setRotation(yawQuat(yaw), true);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  rig.truck.steerAngle = 0;
  if (rig.joint) placeTrailerBehind(rig);
}

/** Teleports a parked (uncoupled) trailer, upright, to `position` facing `yaw`. */
export function placeParkedTrailer(rig: Rig, position: Vector, yaw: number): void {
  if (rig.joint) return;
  const body = rig.trailer.body;
  body.setTranslation(position, true);
  body.setRotation(yawQuat(yaw), true);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
}

/**
 * Swaps in a job trailer: uncouples (no event), parks the trailer upright on its legs at
 * `ground` facing `yaw`, and sets its load. Without `ground` only the load changes.
 */
export function loadTrailer(rig: Rig, cargoMassKg: number, ground?: Vector, yaw = 0): void {
  setTrailerCargo(rig.trailer, cargoMassKg);
  if (!ground) return;
  if (rig.joint) {
    uncoupleBodies(rig.world, rig.joint);
    rig.joint = null;
  }
  setLegs(rig, true);
  rig.latchArmed = true;
  const y = ground.y + PARKED_TRAILER_HEIGHT;
  placeParkedTrailer(rig, { x: ground.x, y, z: ground.z }, yaw);
}

/** A saved rig: ground points and headings, and whether the trailer was hitched. */
export interface RigPose {
  truck: { ground: Vector; yaw: number };
  trailer: { ground: Vector; yaw: number; coupled: boolean; cargoKg: number };
}

/** Puts the rig back as saved (loading a game): no coupling events are raised. */
export function restoreRig(rig: Rig, pose: RigPose): void {
  if (rig.joint) {
    uncoupleBodies(rig.world, rig.joint);
    rig.joint = null;
  }
  teleportRig(rig, pose.truck.ground, pose.truck.yaw);
  const t = pose.trailer;
  if (t.coupled) {
    setTrailerCargo(rig.trailer, t.cargoKg);
    attachTrailer(rig);
    rig.latchArmed = false;
  } else {
    loadTrailer(rig, t.cargoKg, t.ground, t.yaw);
  }
}

function placeTrailerBehind(rig: Rig): void {
  const { truck, trailer } = rig;
  const rot = yawQuat(yawOf(truck.body.rotation()));
  const fw = fifthWheelWorld(truck.body);
  const k = rotate(rot, KINGPIN);
  trailer.body.setRotation(rot, true);
  trailer.body.setTranslation({ x: fw.x - k.x, y: fw.y - k.y, z: fw.z - k.z }, true);
  trailer.body.setLinvel(truck.body.linvel(), true);
  trailer.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
}

/**
 * Raised legs are moved to an empty collision group. (`Collider.setEnabled(false)` alone
 * still left them in contact with the ground in Rapier 0.19, dragging the rig.)
 */
function setLegs(rig: Rig, down: boolean): void {
  rig.trailer.legs.setCollisionGroups(down ? collisionGroups.trailer : collisionGroups.none);
}

export function legsDown(rig: Rig): boolean {
  return rig.trailer.legs.collisionGroups() !== collisionGroups.none;
}
