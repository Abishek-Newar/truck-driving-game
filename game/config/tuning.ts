import { z } from 'zod';

/**
 * Every gameplay tunable lives here. Physics and camera code read from the
 * mutable `tuning` object each frame, so the Leva debug panel can tweak values live.
 *
 * Units: metres, kilograms, newtons, seconds, radians, km/h where noted.
 * Truck local axes: +Z forward, +Y up, +X left.
 */

const vec3 = z.tuple([z.number(), z.number(), z.number()]);

const chassisSchema = z.object({
  /** Total vehicle mass (kg). */
  mass: z.number().positive(),
  /** Centre-of-mass offset from the body origin (m). Lower Y = harder to roll. */
  centerOfMass: vec3,
  /** Scales the box inertia. >1 makes the truck lazier to pitch/roll/yaw. */
  inertiaScale: z.number().positive(),
  linearDamping: z.number().min(0),
  angularDamping: z.number().min(0),
});

const engineSchema = z.object({
  /** Base drive force (N) shared by all driven wheels, before gear ratio. */
  force: z.number().positive(),
  /** Forward top speed (km/h). Drive force fades out approaching this. */
  maxSpeedKmh: z.number().positive(),
  /** Reverse top speed (km/h). */
  reverseMaxSpeedKmh: z.number().positive(),
  /** Reverse drive force multiplier (applied to `force`). */
  reverseForceScale: z.number().positive(),
  /** Service brake force per wheel (N). */
  brakeForce: z.number().min(0),
  /** Light braking per wheel when coasting (engine braking), N. */
  engineBrakeForce: z.number().min(0),
  /** Holding brake per wheel when crawling with no input, N. */
  parkingBrakeForce: z.number().min(0),
  /** Below this speed (km/h) with no input, the parking brake engages. */
  autoHoldKmh: z.number().min(0),
  /** Quadratic air drag coefficient: F = k * v^2 (N per (m/s)^2). */
  airDrag: z.number().min(0),
  /** Below this speed (km/h), S engages reverse instead of braking. */
  reverseEngageKmh: z.number().min(0),
});

const gearboxSchema = z.object({
  /** Force multipliers for forward gears 1..N. Lower gears pull harder. */
  ratios: z.array(z.number().positive()).min(1),
  /** Upshift speeds (km/h): length must be ratios.length - 1. */
  upshiftKmh: z.array(z.number().positive()),
  /** Downshift happens this many km/h below the upshift point. */
  downshiftGapKmh: z.number().min(0),
  /** Drive force is cut for this long while shifting (s). */
  shiftTime: z.number().min(0),
  idleRpm: z.number().positive(),
  maxRpm: z.number().positive(),
});

const steeringSchema = z.object({
  /** Max wheel angle at standstill (rad). */
  maxAngleLowSpeed: z.number().positive(),
  /** Max wheel angle at/above `fullReductionKmh` (rad). */
  maxAngleHighSpeed: z.number().positive(),
  /** Speed (km/h) where steering lock reaches its minimum. */
  fullReductionKmh: z.number().positive(),
  /** How fast the wheels turn toward the target (rad/s). */
  rate: z.number().positive(),
  /** How fast the wheels return to centre with no input (rad/s). */
  returnRate: z.number().positive(),
});

const suspensionSchema = z.object({
  restLength: z.number().positive(),
  maxTravel: z.number().positive(),
  stiffness: z.number().positive(),
  compression: z.number().min(0),
  relaxation: z.number().min(0),
  /** Upper bound on suspension force per wheel (N). Must exceed mass*g/wheels. */
  maxForce: z.number().positive(),
});

const wheelsSchema = z.object({
  radius: z.number().positive(),
  /** Visual tyre width (m). */
  width: z.number().positive(),
  /** Grip: higher = more traction before sliding. */
  frictionSlip: z.number().positive(),
  sideFrictionStiffness: z.number().positive(),
  /** Rear-wheel grip while the handbrake is held. */
  handbrakeFrictionSlip: z.number().positive(),
  /** Handbrake force per rear wheel (N). */
  handbrakeForce: z.number().min(0),
  /** Wheel mount points (chassis space, +Z forward). Front axle steers, rear axles drive. */
  trackHalfWidth: z.number().positive(),
  mountHeight: z.number(),
  frontAxleZ: z.number(),
  rearAxlesZ: z.array(z.number()).min(1),
});

const stabilitySchema = z.object({
  /** Torque gain pulling the truck back upright around its forward axis. */
  antiRoll: z.number().min(0),
  /** Extra downward force per (m/s) of speed while grounded (N). */
  downforce: z.number().min(0),
  /** Below this height (m) the truck is respawned. */
  fallResetY: z.number(),
});

const cameraSchema = z.object({
  fov: z.number().positive(),
  /** Extra FOV added at top speed (deg). */
  speedFovBoost: z.number().min(0),
  chaseDistance: z.number().positive(),
  chaseHeight: z.number(),
  /** How far ahead of the truck the chase camera looks (m). */
  lookAhead: z.number(),
  lookHeight: z.number(),
  /** Position follow stiffness (1/s). Higher = tighter. */
  followStiffness: z.number().positive(),
  /** Heading follow stiffness (1/s). Lower = more swing in turns. */
  headingStiffness: z.number().positive(),
  /** Driver eye position in chassis space. */
  cabOffset: vec3,
  /** Cab camera pitch (rad, negative looks down at the dashboard). */
  cabPitch: z.number(),
  cabStiffness: z.number().positive(),
});

const volume = z.number().min(0).max(1);

const audioSchema = z.object({
  masterVolume: volume,
  engineVolume: volume,
  /** Tyre roll + wind noise. */
  roadVolume: volume,
  skidVolume: volume,
  /** Shifts, air-brake hiss, impacts. */
  effectsVolume: volume,
  hornVolume: volume,
  /** 0 disables the reverse beeper. */
  reverseBeeperVolume: volume,
  /** Engine cylinder count: sets the firing frequency (rpm/60 * cylinders/2). */
  cylinders: z.number().int().min(1).max(16),
  /** Sideways slide speed (m/s) where tyre skid starts / reaches full volume. */
  skidStartSpeed: z.number().min(0),
  skidFullSpeed: z.number().positive(),
  /** Contact force (N) for the quietest / loudest impact sound. */
  impactMinForce: z.number().positive(),
  impactMaxForce: z.number().positive(),
});

export const tuningSchema = z.object({
  chassis: chassisSchema,
  engine: engineSchema,
  gearbox: gearboxSchema,
  steering: steeringSchema,
  suspension: suspensionSchema,
  wheels: wheelsSchema,
  stability: stabilitySchema,
  camera: cameraSchema,
  audio: audioSchema,
});

export type Tuning = z.infer<typeof tuningSchema>;

export const defaultTuning: Tuning = {
  chassis: {
    mass: 8000,
    centerOfMass: [0, -0.6, 0.2],
    inertiaScale: 1.4,
    linearDamping: 0.02,
    angularDamping: 0.8,
  },
  engine: {
    force: 9000,
    maxSpeedKmh: 100,
    reverseMaxSpeedKmh: 18,
    reverseForceScale: 1.6,
    brakeForce: 6000,
    engineBrakeForce: 500,
    parkingBrakeForce: 4000,
    autoHoldKmh: 5,
    airDrag: 3,
    reverseEngageKmh: 2,
  },
  gearbox: {
    ratios: [2.6, 2.0, 1.55, 1.25, 1.0, 0.82],
    upshiftKmh: [14, 26, 40, 56, 74],
    downshiftGapKmh: 5,
    shiftTime: 0.25,
    idleRpm: 700,
    maxRpm: 2300,
  },
  steering: {
    maxAngleLowSpeed: 0.6,
    maxAngleHighSpeed: 0.07,
    fullReductionKmh: 80,
    rate: 1.4,
    returnRate: 2.2,
  },
  suspension: {
    restLength: 0.45,
    maxTravel: 0.3,
    stiffness: 30,
    compression: 4.5,
    relaxation: 5.5,
    maxForce: 120000,
  },
  wheels: {
    radius: 0.55,
    width: 0.45,
    frictionSlip: 1.4,
    sideFrictionStiffness: 1.2,
    handbrakeFrictionSlip: 0.6,
    handbrakeForce: 8000,
    trackHalfWidth: 1.05,
    mountHeight: -0.15,
    frontAxleZ: 2.35,
    rearAxlesZ: [-1.15, -2.55],
  },
  stability: {
    antiRoll: 6,
    downforce: 120,
    fallResetY: -30,
  },
  camera: {
    fov: 60,
    speedFovBoost: 8,
    chaseDistance: 15,
    chaseHeight: 5.5,
    lookAhead: 5,
    lookHeight: 1.8,
    followStiffness: 6,
    headingStiffness: 3,
    cabOffset: [0.55, 2.0, 2.3],
    cabPitch: -0.1,
    cabStiffness: 25,
  },
  audio: {
    masterVolume: 0.8,
    engineVolume: 0.6,
    roadVolume: 0.35,
    skidVolume: 0.45,
    effectsVolume: 0.7,
    hornVolume: 0.6,
    reverseBeeperVolume: 0.2,
    cylinders: 6,
    skidStartSpeed: 0.9,
    skidFullSpeed: 5,
    impactMinForce: 40000,
    impactMaxForce: 8000000,
  },
};

/** Live, mutable tuning. Read every frame; written by the debug panel. */
export const tuning: Tuning = tuningSchema.parse(structuredClone(defaultTuning));

/** Chassis collider half-extents and cab box (geometry, not tunable live). */
export const truckDimensions = {
  chassisHalfExtents: [1.2, 0.35, 3.3] as const,
  cabHalfExtents: [1.25, 1.1, 1.05] as const,
  cabCenter: [0, 1.35, 2.15] as const,
  spawnPosition: [0, 2, 0] as const,
};
