import type {
  DynamicRayCastVehicleController,
  RigidBody,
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
import { clamp, clamp01, lerp, moveTowards, rotate, setBoxMass, yawOf, yawQuat } from './math';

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
  /** Mechanical power the engine is delivering to the wheels (W), for fuel burn. */
  drivePowerW: number;
  /** World pose (m, rad) for the minimap and camera helpers. */
  x: number;
  z: number;
  heading: number;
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
    drivePowerW: 0,
    x: 0,
    z: 0,
    heading: 0,
  };
}

/** Optional per-step limits applied on top of tuning (e.g. by the reverse assist). */
export interface StepOptions {
  reverseMaxSpeedKmh?: number;
  /** Lowers the forward speed cap (e.g. limp mode on an empty tank). */
  maxSpeedKmh?: number;
  /** Multiplies engine force (upgrades, wear, an empty tank). Default 1. */
  powerScale?: number;
  /** Multiplies the service brake (upgrades). Default 1. */
  brakeScale?: number;
}

/** Max front-wheel angle (rad) at a given speed. */
export function maxSteerAngle(absKmh: number, steering: Tuning['steering']): number {
  const lockT = clamp01(absKmh / steering.fullReductionKmh);
  return lerp(steering.maxAngleLowSpeed, steering.maxAngleHighSpeed, lockT);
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
  opts: StepOptions = {},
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

  // --- Overspeed brake (like a retarder): holds the caps downhill or when a cap drops ---
  const reverseMax = Math.min(
    engine.reverseMaxSpeedKmh,
    opts.reverseMaxSpeedKmh ?? Number.POSITIVE_INFINITY,
  );
  const overspeed = forwardKmh >= 0 ? forwardKmh - engine.maxSpeedKmh : -forwardKmh - reverseMax;
  // A lowered forward cap (limp mode) only cuts the drive: the truck coasts down to it.
  const forwardMax = Math.min(engine.maxSpeedKmh, opts.maxSpeedKmh ?? Number.POSITIVE_INFINITY);
  if (overspeed > 1) brake = Math.max(brake, clamp01((overspeed - 1) / 4));

  const stayInReverse =
    gearbox.gear === 0 && throttleIn === 0 && forwardKmh < engine.reverseEngageKmh;
  updateGearbox(gearbox, forwardKmh, drive < 0 || stayInReverse, dt, tuning.gearbox);

  // --- Engine force (with a soft speed limiter and a cut while shifting) ---
  let force = 0;
  if (drive > 0 && gearbox.gear > 0) {
    const limiter = clamp01((forwardMax - forwardKmh) / 6);
    force = engine.force * gearRatio(gearbox.gear, tuning.gearbox) * drive * limiter;
  } else if (drive < 0 && gearbox.gear === 0) {
    const limiter = clamp01((reverseMax + forwardKmh) / 3);
    force = engine.force * engine.reverseForceScale * drive * limiter;
  }
  if (gearbox.shiftTimer > 0 && absKmh > 3) force *= 0.15;
  force *= opts.powerScale ?? 1;

  const drivenCount = wheels.reduce((n, w) => n + (w.drives ? 1 : 0), 0) || 1;
  const forcePerWheel = force / drivenCount;

  // --- Brakes ---
  let wheelBrake = brake * engine.brakeForce * (opts.brakeScale ?? 1);
  if (throttleIn === 0 && brakeIn === 0) {
    // Auto-hold at crawl speeds so the truck doesn't roll away on slopes.
    wheelBrake = absKmh < engine.autoHoldKmh ? engine.parkingBrakeForce : engine.engineBrakeForce;
  }

  // --- Speed-sensitive, rate-limited steering ---
  const maxAngle = maxSteerAngle(absKmh, steering);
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

  const s = tuning.stability;
  applyStabilityAssist(
    body,
    tuning.chassis.mass,
    s.antiRoll,
    s.downforce,
    engine.airDrag,
    dt,
    grounded,
  );
  controller.updateVehicle(dt);

  const t = vehicle.telemetry;
  t.forwardKmh = forwardKmh;
  t.gear = gearbox.gear;
  t.throttle = Math.abs(drive);
  t.brake = brake;
  t.handbrake = input.handbrake;
  t.grounded = grounded;
  t.drivePowerW = Math.abs(force * forwardKmh) / 3.6;
  t.lateralSpeed = lateralSpeed(body);
  const pos = body.translation();
  t.x = pos.x;
  t.z = pos.z;
  t.heading = yawOf(body.rotation());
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
  const yaw = yawOf(body.rotation());

  body.setTranslation(position ?? { x: t.x, y: t.y + 1.5, z: t.z }, true);
  body.setRotation(yawQuat(yaw), true);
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
    setBoxMass(body, c.mass, c.centerOfMass, c.inertiaScale, INERTIA_BOX);
  }
}

/**
 * Air drag, speed-based downforce and an anti-roll assist (impulses, so they don't persist).
 * Shared by the truck and the trailer.
 */
export function applyStabilityAssist(
  body: RigidBody,
  mass: number,
  antiRoll: number,
  downforce: number,
  airDrag: number,
  dt: number,
  grounded: boolean,
): void {
  const v = body.linvel();
  const speed = Math.hypot(v.x, v.y, v.z);
  const q = body.rotation();

  if (speed > 0.01) {
    const drag = airDrag * speed * dt;
    body.applyImpulse({ x: -v.x * drag, y: -v.y * drag, z: -v.z * drag }, true);
  }

  const up = rotate(q, { x: 0, y: 1, z: 0 });
  if (grounded && downforce > 0) {
    const down = downforce * speed * dt;
    body.applyImpulse({ x: -up.x * down, y: -up.y * down, z: -up.z * down }, true);
  }

  // Roll error = component of (up x worldUp) along the forward axis.
  const fwd = rotate(q, { x: 0, y: 0, z: 1 });
  const cx = -up.z; // (up x (0,1,0)) = (-up.z, 0, up.x)
  const cz = up.x;
  const roll = cx * fwd.x + cz * fwd.z;
  const k = antiRoll * mass * roll * dt;
  body.applyTorqueImpulse({ x: fwd.x * k, y: fwd.y * k, z: fwd.z * k }, true);
}

function lateralSpeed(body: RigidBody): number {
  const v = body.linvel();
  const left = rotate(body.rotation(), { x: 1, y: 0, z: 0 });
  return Math.abs(v.x * left.x + v.y * left.y + v.z * left.z);
}

export { rotate };
