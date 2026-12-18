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
  /** Extra chase distance / height while a trailer is coupled (blended in). */
  coupledExtraDistance: z.number().min(0),
  coupledExtraHeight: z.number().min(0),
  /** Close chase: distance and height as a fraction of the normal chase. */
  closeScale: z.number().positive(),
  /** Top-down camera height (m), plus extra while coupled. */
  topHeight: z.number().positive(),
  topCoupledExtraHeight: z.number().min(0),
  /** Free look: mouse sensitivity (rad per px), stick speed (rad/s). */
  mouseLookSensitivity: z.number().positive(),
  stickLookSpeed: z.number().positive(),
  /** Seconds after the last look input before the view eases back to centre. */
  lookRecenterDelay: z.number().min(0),
  lookRecenterStiffness: z.number().positive(),
  /** Limits for free look in the cab (rad). */
  cabMaxLookYaw: z.number().positive(),
  cabMaxLookPitch: z.number().positive(),
  /** Mouse-wheel zoom range for the chase cameras (distance multiplier). */
  minZoom: z.number().positive(),
  maxZoom: z.number().positive(),
});

const mirrorSchema = z.object({
  enabled: z.boolean(),
  /** Mirror cameras' vertical field of view (deg). */
  fov: z.number().positive(),
  /** How far each mirror is turned outward from straight back (deg). */
  outwardDeg: z.number(),
  /** Mirror camera position, chassis space, for the left mirror (right is mirrored in X). */
  mount: vec3,
  /** Render-target height (px); width follows the on-screen aspect. */
  resolution: z.number().int().positive(),
  /** Mirror draw distance (m): keeps the extra renders cheap. */
  far: z.number().positive(),
});

const trailerSchema = z.object({
  /** Empty trailer mass (kg). Cargo mass is added on top in Phase 3. */
  mass: z.number().positive(),
  /** Centre of mass, trailer space (origin = centre of the box). */
  centerOfMass: vec3,
  inertiaScale: z.number().positive(),
  linearDamping: z.number().min(0),
  angularDamping: z.number().min(0),
  wheelRadius: z.number().positive(),
  trackHalfWidth: z.number().positive(),
  /** Wheel mount height in trailer space (below the deck, on the running gear). */
  mountHeight: z.number(),
  /** Axle positions along the trailer (trailer space, +Z toward the kingpin). */
  axlesZ: z.array(z.number()).min(1),
  suspensionRestLength: z.number().positive(),
  suspensionMaxTravel: z.number().positive(),
  suspensionStiffness: z.number().positive(),
  suspensionCompression: z.number().min(0),
  suspensionRelaxation: z.number().min(0),
  suspensionMaxForce: z.number().positive(),
  frictionSlip: z.number().positive(),
  sideFrictionStiffness: z.number().positive(),
  /** Service brake per trailer wheel at full tractor brake (N). */
  brakeForce: z.number().min(0),
  /** Holding brake per wheel when parked or auto-holding (N). */
  parkingBrakeForce: z.number().min(0),
  /** Light drag per wheel while rolling free (N). */
  rollingResistance: z.number().min(0),
  antiRoll: z.number().min(0),
  airDrag: z.number().min(0),
  /** Max horizontal kingpin-to-fifth-wheel distance to couple (m). */
  couplingRange: z.number().positive(),
  couplingMaxHeightDiff: z.number().positive(),
  couplingMaxYawDeg: z.number().positive(),
  maxCoupleKmh: z.number().positive(),
  /** Couple automatically when reversing the fifth wheel into the kingpin (real jaws latch). */
  autoCouple: z.boolean(),
  /** Auto-latch: max sideways kingpin offset (m), window along the truck (m), max speed. */
  latchLateral: z.number().positive(),
  latchWindow: z.number().positive(),
  maxLatchKmh: z.number().positive(),
  /** Distance (m) the kingpin must move away after uncoupling before auto-latch re-arms. */
  latchRearmDistance: z.number().positive(),
  /** Articulation (deg) past which the jackknife stop pushes back. */
  jackknifeAngleDeg: z.number().positive(),
  /** Jackknife stop spring (N·m per rad past the limit) and damper (N·m per rad/s). */
  jackknifeStiffness: z.number().min(0),
  jackknifeDamping: z.number().min(0),
});

const reverseAssistSchema = z.object({
  /** Default on/off (toggled in game with G). */
  enabled: z.boolean(),
  /** Trailer angle (deg) commanded at full steer input. */
  maxAngleDeg: z.number().positive(),
  /** How quickly the trailer angle converges, per metre travelled (1/m). */
  gain: z.number().positive(),
  /** Reverse speed cap while the assist is active (km/h). */
  maxSpeedKmh: z.number().positive(),
});

const missionsSchema = z.object({
  /** Multiplies every cargo's pay per km. */
  payScale: z.number().min(0),
  /** Flat pay added to every job. */
  basePay: z.number().min(0),
  /** Heavier cargo pays more: pay × (1 + tonnes / massPayTonnes). */
  massPayTonnes: z.number().positive(),
  /** Time limit from coupling = route km / refSpeedKmh × timeSlack + timeBonusMin. */
  refSpeedKmh: z.number().positive(),
  timeSlack: z.number().min(1),
  timeBonusMin: z.number().min(0),
  /** Pay cut per minute late (0..1), capped at maxLatePenalty. */
  latePenaltyPerMin: z.number().min(0).max(1),
  maxLatePenalty: z.number().min(0).max(1),
  /**
   * Contact force (N, per physics step) below which hits don't damage the cargo. Rapier
   * reports about 0.65 MN per km/h of a head-on stop, so 2.5 MN ≈ a 4 km/h bump.
   */
  impactThreshold: z.number().min(0),
  /** Damage (0..1) per newton above the threshold, before cargo fragility. */
  damagePerNewton: z.number().min(0),
  /** Damage added when the trailer rolls over. */
  rolloverDamage: z.number().min(0).max(1),
  /** Delivery bay tolerances: trailer centre off the bay centre (m) and heading (deg). */
  dockLateral: z.number().positive(),
  dockAlong: z.number().positive(),
  dockYawDeg: z.number().positive(),
  /** Parking bonus at perfect accuracy, as a fraction of the pay. */
  parkingBonus: z.number().min(0),
  /** Job offers on the board, and how often it refreshes (min). */
  offerCount: z.number().int().min(1).max(20),
  boardRefreshMin: z.number().positive(),
  /** A job can only be accepted below this speed (km/h). */
  maxAcceptKmh: z.number().positive(),
});

const economySchema = z.object({
  /** Money at the start of a new game. */
  startMoney: z.number().int().min(0),
  /** Diesel price ($ per litre). */
  fuelPrice: z.number().min(0),
  /** Stock tank size (L); the fuel tank upgrade raises it. */
  baseTankL: z.number().positive(),
  /** Litres per MJ of engine work at the wheels (game-scaled, not real diesel). */
  fuelPerMJ: z.number().min(0),
  /** Burn while the engine idles (L/min). */
  idleLitresPerMin: z.number().min(0),
  /**
   * Limp mode on an empty tank (running on reserve): engine force multiplier and a speed
   * cap. Keep enough power to climb the steepest road loaded, so nobody is stranded.
   */
  limpPower: z.number().min(0).max(1),
  limpMaxKmh: z.number().positive(),
  /** Fuel fraction where the gauge warns. */
  lowFuelWarn: z.number().min(0).max(1),
  /** Truck-body contact force (N) below which hits don't wear the truck. */
  truckImpactThreshold: z.number().min(0),
  /** Truck wear (0..1) per newton above the threshold. */
  truckDamagePerNewton: z.number().min(0),
  /** Engine power lost at 100% wear (fraction). */
  damagePowerLoss: z.number().min(0).max(1),
  /** Repair price per 1% of wear ($). */
  repairPerPct: z.number().min(0),
  /** XP per dollar earned on a delivery. */
  xpPerDollar: z.number().min(0),
  /** Autosave interval (s). */
  autosaveSec: z.number().positive(),
  /** Services open when stopped below this speed inside a service site (km/h). */
  serviceMaxKmh: z.number().positive(),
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
  mirrors: mirrorSchema,
  audio: audioSchema,
  trailer: trailerSchema,
  reverseAssist: reverseAssistSchema,
  missions: missionsSchema,
  economy: economySchema,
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
    force: 20000,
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
    coupledExtraDistance: 11,
    coupledExtraHeight: 3,
    closeScale: 0.55,
    topHeight: 30,
    topCoupledExtraHeight: 16,
    mouseLookSensitivity: 0.005,
    stickLookSpeed: 2.5,
    lookRecenterDelay: 1.5,
    lookRecenterStiffness: 3,
    cabMaxLookYaw: 2.3,
    cabMaxLookPitch: 0.8,
    minZoom: 0.5,
    maxZoom: 2.2,
  },
  mirrors: {
    enabled: true,
    fov: 40,
    outwardDeg: 4,
    mount: [1.62, 2.15, 2.9],
    resolution: 320,
    far: 400,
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
  trailer: {
    mass: 7000,
    centerOfMass: [0, -0.6, 0],
    inertiaScale: 1,
    linearDamping: 0.02,
    angularDamping: 0.5,
    wheelRadius: 0.5,
    trackHalfWidth: 0.95,
    mountHeight: -1.9,
    axlesZ: [-0.8, -2.1, -3.4],
    suspensionRestLength: 0.5,
    suspensionMaxTravel: 0.3,
    suspensionStiffness: 30,
    suspensionCompression: 4.5,
    suspensionRelaxation: 5.5,
    suspensionMaxForce: 120000,
    frictionSlip: 1.4,
    sideFrictionStiffness: 1.2,
    brakeForce: 5000,
    parkingBrakeForce: 4000,
    rollingResistance: 150,
    antiRoll: 6,
    airDrag: 1.5,
    couplingRange: 0.9,
    couplingMaxHeightDiff: 0.4,
    couplingMaxYawDeg: 30,
    maxCoupleKmh: 8,
    autoCouple: true,
    latchLateral: 0.5,
    latchWindow: 0.5,
    maxLatchKmh: 20,
    latchRearmDistance: 1.5,
    jackknifeAngleDeg: 85,
    jackknifeStiffness: 3000000,
    jackknifeDamping: 400000,
  },
  reverseAssist: {
    enabled: true,
    maxAngleDeg: 40,
    gain: 0.6,
    maxSpeedKmh: 10,
  },
  missions: {
    payScale: 1,
    basePay: 300,
    massPayTonnes: 40,
    refSpeedKmh: 45,
    timeSlack: 1.5,
    timeBonusMin: 3,
    latePenaltyPerMin: 0.05,
    maxLatePenalty: 0.5,
    impactThreshold: 2500000,
    damagePerNewton: 0.00000005,
    rolloverDamage: 0.25,
    dockLateral: 1.2,
    dockAlong: 3,
    dockYawDeg: 10,
    parkingBonus: 0.1,
    offerCount: 8,
    boardRefreshMin: 5,
    maxAcceptKmh: 10,
  },
  economy: {
    startMoney: 1000,
    fuelPrice: 2,
    baseTankL: 500,
    fuelPerMJ: 2.8,
    idleLitresPerMin: 0.5,
    limpPower: 0.6,
    limpMaxKmh: 20,
    lowFuelWarn: 0.15,
    truckImpactThreshold: 2500000,
    truckDamagePerNewton: 0.00000002,
    damagePowerLoss: 0.4,
    repairPerPct: 30,
    xpPerDollar: 0.1,
    autosaveSec: 30,
    serviceMaxKmh: 3,
  },
};

/** Live, mutable tuning. Read every frame; written by the debug panel. */
export const tuning: Tuning = tuningSchema.parse(structuredClone(defaultTuning));

/** Chassis collider half-extents and cab box (geometry, not tunable live). */
export const truckDimensions = {
  chassisHalfExtents: [1.2, 0.35, 3.3] as const,
  cabHalfExtents: [1.25, 1.1, 1.05] as const,
  cabCenter: [0, 1.35, 2.15] as const,
  /** Fifth-wheel coupling point (top of the plate), chassis space. */
  fifthWheel: [0, 0.39, -1.9] as const,
  /** Steered front axle to the middle of the rear tandem (m), for the reverse assist. */
  wheelbase: 4.2,
};

/** Trailer geometry, trailer space (origin = centre of the cargo box, +Z toward the tractor). */
export const trailerDimensions = {
  boxHalfExtents: [1.25, 1.35, 6.8] as const,
  /** Kingpin, on the underside of the box. */
  kingpin: [0, -1.35, 5.6] as const,
  /** Landing legs: a box from the deck down to the ground, enabled only while parked. */
  legsCenter: [0, -2.1, 3.4] as const,
  legsHalfExtents: [1.0, 0.75, 0.15] as const,
  /** Kingpin to the middle of the axle group (m), for the reverse assist. */
  kingpinToAxles: 7.7,
};
