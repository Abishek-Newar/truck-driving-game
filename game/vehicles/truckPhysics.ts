import type {
  DynamicRayCastVehicleController,
  RigidBody,
  Rotation,
  Vector,
  World,
} from '@dimforge/rapier3d-compat';
import type { Tuning } from '../config/tuning';
import {
  createGearboxState,
  engineRpm,
  gearRatio,
  updateGearbox,
  type GearboxState,
} from './gearbox';

/**
 * Framework-agnostic truck physics on top of Rapier's raycast vehicle controller.
 * No React or Three.js in here, so it can be stepped headless (e.g. in tests).
 *
 * Chassis space: +Z forward, +Y up, +X left.
 */

export interface VehicleInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 (also reverse when nearly stopped) */
  brake: number;
  /** -1 (right) .. 1 (left) */
  steer: number;
  handbrake: boolean;
}

export interface TruckTelemetry {
  /** Signed speed along the truck's forward axis (km/h). */
  forwardKmh: number;
  gear: number;
  rpm: number;
  /** Drive demand actually applied, 0..1 (forward or reverse). */
  throttle: number;
  /** Service brake actually applied, 0..1. */
  brake: number;
  handbrake: boolean;
  /** Sideways sliding speed of the chassis (m/s). */
  lateralSpeed: number;
  grounded: boolean;
}

export function createTelemetry(tuning: Tuning): TruckTelemetry {
  return {
    forwardKmh: 0,
    gear: 1,
    rpm: tuning.gearbox.idleRpm,
    throttle: 0,
    brake: 0,
    handbrake: false,
    lateralSpeed: 0,
    grounded: false,
  };
}

export interface WheelSpec {
  position: Vector;
  steers: boolean;
  drives: boolean;
  /** Rear wheels take the handbrake. */
  rear: boolean;
}

export interface TruckVehicle {
  controller: DynamicRayCastVehicleController;
  body: RigidBody;
  wheels: WheelSpec[];
  gearbox: GearboxState;
  steerAngle: number;
  massKey: string;
  telemetry: TruckTelemetry;
}

const SUSPENSION_DIR: Vector = { x: 0, y: -1, z: 0 };
// Axle pointing to the truck's right (-X) makes positive engine force push toward +Z.
const WHEEL_AXLE: Vector = { x: -1, y: 0, z: 0 };
const FORWARD_AXIS_Z = 2;

/** Box used to approximate the truck's inertia (width, height, length in m). */
const INERTIA_BOX = { w: 2.5, h: 2.2, l: 6.6 };

export function wheelLayout(cfg: Tuning['wheels']): WheelSpec[] {
  const { trackHalfWidth: x, mountHeight: y } = cfg;
  const specs: WheelSpec[] = [
    { position: { x, y, z: cfg.frontAxleZ }, steers: true, drives: false, rear: false },
    { position: { x: -x, y, z: cfg.frontAxleZ }, steers: true, drives: false, rear: false },
  ];
  for (const z of cfg.rearAxlesZ) {
    specs.push({ position: { x, y, z }, steers: false, drives: true, rear: true });
    specs.push({ position: { x: -x, y, z }, steers: false, drives: true, rear: true });
  }
  return specs;
}

/**
 * Creates the vehicle controller for `body`. Pass `telemetry` to have the truck write
 * its per-step state into an object you own (e.g. one shared with audio).
 */
export function createTruckVehicle(
  world: World,
  body: RigidBody,
  tuning: Tuning,
  telemetry: TruckTelemetry = createTelemetry(tuning),
): TruckVehicle {
  const controller = world.createVehicleController(body);
  // Typings name this setter oddly; it sets the chassis forward axis index.
  controller.setIndexForwardAxis = FORWARD_AXIS_Z;

  const wheels = wheelLayout(tuning.wheels);
  for (const w of wheels) {
    controller.addWheel(
      w.position,
      SUSPENSION_DIR,
      WHEEL_AXLE,
      tuning.suspension.restLength,
      tuning.wheels.radius,
    );
  }

  const vehicle: TruckVehicle = {
    controller,
    body,
    wheels,
    gearbox: createGearboxState(),
    steerAngle: 0,
    massKey: '',
    telemetry,
  };
  applyLiveParams(vehicle, tuning);
  return vehicle;
}

export function disposeTruckVehicle(world: World, vehicle: TruckVehicle): void {
  world.removeVehicleController(vehicle.controller);
}

/** Advance the truck by one physics step. Call before `world.step()`. */
export function stepTruck(
  vehicle: TruckVehicle,
  input: VehicleInput,
  dt: number,
  tuning: Tuning,
): void {
  const { controller, body, wheels, gearbox } = vehicle;
  const { engine, steering } = tuning;

  applyLiveParams(vehicle, tuning);

  const forwardKmh = controller.currentVehicleSpeed() * 3.6;
  const absKmh = Math.abs(forwardKmh);
  const throttleIn = input.throttle > 0.05 ? input.throttle : 0;
  const brakeIn = input.brake > 0.05 ? input.brake : 0;

  // --- Decide drive direction vs. braking (arcade: S brakes, then reverses) ---
  let drive = 0; // -1..1, negative = reverse
  let brake = 0; // 0..1
  if (throttleIn > 0 && brakeIn > 0) {
    brake = brakeIn;
  } else if (throttleIn > 0) {
    if (forwardKmh < -engine.reverseEngageKmh) brake = throttleIn;
    else drive = throttleIn;
  } else if (brakeIn > 0) {
    if (forwardKmh > engine.reverseEngageKmh) brake = brakeIn;
    else drive = -brakeIn;
  }

  const stayInReverse =
    gearbox.gear === 0 && throttleIn === 0 && forwardKmh < engine.reverseEngageKmh;
  updateGearbox(gearbox, forwardKmh, drive < 0 || stayInReverse, dt, tuning.gearbox);

  // --- Engine force (with a soft speed limiter and a cut while shifting) ---
  let force = 0;
  if (drive > 0 && gearbox.gear > 0) {
    const limiter = clamp01((engine.maxSpeedKmh - forwardKmh) / 6);
    force = engine.force * gearRatio(gearbox.gear, tuning.gearbox) * drive * limiter;
  } else if (drive < 0 && gearbox.gear === 0) {
    const limiter = clamp01((engine.reverseMaxSpeedKmh + forwardKmh) / 3);
    force = engine.force * engine.reverseForceScale * drive * limiter;
  }
  if (gearbox.shiftTimer > 0 && absKmh > 3) force *= 0.15;

  const drivenCount = wheels.reduce((n, w) => n + (w.drives ? 1 : 0), 0) || 1;
  const forcePerWheel = force / drivenCount;

  // --- Brakes ---
  let wheelBrake = brake * engine.brakeForce;
  if (throttleIn === 0 && brakeIn === 0) {
    // Auto-hold at crawl speeds so the truck doesn't roll away on slopes.
    wheelBrake = absKmh < engine.autoHoldKmh ? engine.parkingBrakeForce : engine.engineBrakeForce;
  }

  // --- Speed-sensitive, rate-limited steering ---
  const lockT = clamp01(absKmh / steering.fullReductionKmh);
  const maxAngle = lerp(steering.maxAngleLowSpeed, steering.maxAngleHighSpeed, lockT);
  const target = clamp(input.steer, -1, 1) * maxAngle;
  const returning =
    Math.abs(target) < Math.abs(vehicle.steerAngle) || target * vehicle.steerAngle < 0;
  const rate = returning ? steering.returnRate : steering.rate;
  vehicle.steerAngle = clamp(
    moveTowards(vehicle.steerAngle, target, rate * dt),
    -maxAngle,
    maxAngle,
  );

  // --- Apply per wheel ---
  let grounded = false;
  wheels.forEach((w, i) => {
    controller.setWheelEngineForce(i, w.drives ? forcePerWheel : 0);
    controller.setWheelSteering(i, w.steers ? vehicle.steerAngle : 0);

    const handbrakeOn = input.handbrake && w.rear;
    const brakeForce = handbrakeOn
      ? Math.max(wheelBrake, tuning.wheels.handbrakeForce)
      : wheelBrake;
    // Rapier treats the brake value as a max impulse per step, so convert force -> impulse.
    controller.setWheelBrake(i, brakeForce * dt);
    controller.setWheelFrictionSlip(
      i,
      handbrakeOn ? tuning.wheels.handbrakeFrictionSlip : tuning.wheels.frictionSlip,
    );
    if (controller.wheelIsInContact(i)) grounded = true;
  });

  applyAssistForces(body, dt, tuning, grounded);
  controller.updateVehicle(dt);

  const t = vehicle.telemetry;
  t.forwardKmh = forwardKmh;
  t.gear = gearbox.gear;
  t.throttle = Math.abs(drive);
  t.brake = brake;
  t.handbrake = input.handbrake;
  t.grounded = grounded;
  t.lateralSpeed = lateralSpeed(body);
  t.rpm = engineRpm(
    gearbox.gear,
    absKmh,
    t.throttle,
    tuning.gearbox,
    engine.reverseMaxSpeedKmh,
    engine.maxSpeedKmh,
  );
}

/**
 * Put the truck back on its wheels, keeping its heading.
 * With `position` given, teleports there instead of lifting in place.
 */
export function resetTruck(vehicle: TruckVehicle, position?: Vector): void {
  const { body } = vehicle;
  const t = body.translation();
  const f = rotate(body.rotation(), { x: 0, y: 0, z: 1 });
  const yaw = Math.atan2(f.x, f.z);

  body.setTranslation(position ?? { x: t.x, y: t.y + 1.5, z: t.z }, true);
  body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  vehicle.steerAngle = 0;
  vehicle.gearbox.gear = 1;
  vehicle.gearbox.shiftTimer = 0;
}

/** Pushes tuning values that can change live (Leva) into Rapier. Cheap setters only. */
function applyLiveParams(vehicle: TruckVehicle, tuning: Tuning): void {
  const { controller, body } = vehicle;
  const { suspension: s, wheels: w, chassis: c } = tuning;

  for (let i = 0; i < vehicle.wheels.length; i++) {
    controller.setWheelSuspensionRestLength(i, s.restLength);
    controller.setWheelMaxSuspensionTravel(i, s.maxTravel);
    controller.setWheelSuspensionStiffness(i, s.stiffness);
    controller.setWheelSuspensionCompression(i, s.compression);
    controller.setWheelSuspensionRelaxation(i, s.relaxation);
    controller.setWheelMaxSuspensionForce(i, s.maxForce);
    controller.setWheelRadius(i, w.radius);
    controller.setWheelSideFrictionStiffness(i, w.sideFrictionStiffness);
  }

  body.setLinearDamping(c.linearDamping);
  body.setAngularDamping(c.angularDamping);

  const massKey = `${c.mass}|${c.centerOfMass.join(',')}|${c.inertiaScale}`;
  if (massKey !== vehicle.massKey) {
    vehicle.massKey = massKey;
    const k = (c.mass / 12) * c.inertiaScale;
    const { w: bw, h: bh, l: bl } = INERTIA_BOX;
    const [cx, cy, cz] = c.centerOfMass;
    body.setAdditionalMassProperties(
      c.mass,
      { x: cx, y: cy, z: cz },
      { x: k * (bh * bh + bl * bl), y: k * (bw * bw + bl * bl), z: k * (bw * bw + bh * bh) },
      { x: 0, y: 0, z: 0, w: 1 },
      true,
    );
  }
}

/** Air drag, speed-based downforce and an anti-roll assist (impulses, so they don't persist). */
function applyAssistForces(body: RigidBody, dt: number, tuning: Tuning, grounded: boolean): void {
  const v = body.linvel();
  const speed = Math.hypot(v.x, v.y, v.z);
  const q = body.rotation();
  const mass = tuning.chassis.mass;

  if (speed > 0.01) {
    const drag = (tuning.engine.airDrag * speed * speed * dt) / speed;
    body.applyImpulse({ x: -v.x * drag, y: -v.y * drag, z: -v.z * drag }, true);
  }

  const up = rotate(q, { x: 0, y: 1, z: 0 });
  if (grounded) {
    const down = tuning.stability.downforce * speed * dt;
    body.applyImpulse({ x: -up.x * down, y: -up.y * down, z: -up.z * down }, true);
  }

  // Roll error = component of (up x worldUp) along the forward axis.
  const fwd = rotate(q, { x: 0, y: 0, z: 1 });
  const cx = -up.z; // (up x (0,1,0)) = (-up.z, 0, up.x)
  const cz = up.x;
  const roll = cx * fwd.x + cz * fwd.z;
  const k = tuning.stability.antiRoll * mass * roll * dt;
  body.applyTorqueImpulse({ x: fwd.x * k, y: fwd.y * k, z: fwd.z * k }, true);
}

function lateralSpeed(body: RigidBody): number {
  const v = body.linvel();
  const left = rotate(body.rotation(), { x: 1, y: 0, z: 0 });
  return Math.abs(v.x * left.x + v.y * left.y + v.z * left.z);
}

export function rotate(q: Rotation, v: Vector): Vector {
  // v' = v + 2w(q x v) + 2(q x (q x v))
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
function clamp01(v: number): number {
  return clamp(v, 0, 1);
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function moveTowards(current: number, target: number, maxDelta: number): number {
  const d = target - current;
  return Math.abs(d) <= maxDelta ? target : current + Math.sign(d) * maxDelta;
}
