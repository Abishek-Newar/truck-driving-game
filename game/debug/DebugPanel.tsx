'use client';

import { button, folder, useControls } from 'leva';
import { defaultTuning, tuning, type Tuning } from '../config/tuning';
import { debugSetCareer, economy, currentTankSize } from '../economy/economyRuntime';
import { emitAction } from '../input/actions';
import { saveNow, wipeSave } from '../save/saveRuntime';
import { useDebugStore } from '../store/debugStore';
import { sites } from '../world/map/mapData';
import { placeRigInBay, teleportToJobTrailer } from './missionDebug';
import { teleportToRoad, teleportToSite } from './teleportTargets';

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

/** A Leva number input that writes straight into the live tuning object (no re-render). */
function num<G extends keyof Tuning>(
  group: G,
  key: NumericKeys<Tuning[G]>,
  min: number,
  max: number,
  step: number,
) {
  const target = tuning[group] as Record<string, unknown>;
  return {
    value: target[key as string] as number,
    min,
    max,
    step,
    onChange: (v: number) => {
      target[key as string] = v;
    },
  };
}

/** A Leva vector input bound to a [x, y, z] tuple in the live tuning object. */
function vec(target: { [k: string]: unknown }, key: string) {
  const current = target[key] as [number, number, number];
  return {
    value: [...current] as [number, number, number],
    step: 0.05,
    onChange: (v: [number, number, number]) => {
      target[key] = [v[0], v[1], v[2]];
    },
  };
}

export function DebugPanel() {
  useControls(() => ({
    Engine: folder({
      force: num('engine', 'force', 1000, 40000, 250),
      maxSpeedKmh: num('engine', 'maxSpeedKmh', 20, 200, 1),
      reverseMaxSpeedKmh: num('engine', 'reverseMaxSpeedKmh', 5, 40, 1),
      reverseForceScale: num('engine', 'reverseForceScale', 0.2, 4, 0.05),
      brakeForce: num('engine', 'brakeForce', 0, 20000, 100),
      engineBrakeForce: num('engine', 'engineBrakeForce', 0, 3000, 50),
      airDrag: num('engine', 'airDrag', 0, 20, 0.1),
    }),
    Steering: folder(
      {
        maxAngleLowSpeed: num('steering', 'maxAngleLowSpeed', 0.1, 1, 0.01),
        maxAngleHighSpeed: num('steering', 'maxAngleHighSpeed', 0.01, 0.6, 0.005),
        fullReductionKmh: num('steering', 'fullReductionKmh', 10, 150, 1),
        rate: num('steering', 'rate', 0.2, 6, 0.05),
        returnRate: num('steering', 'returnRate', 0.2, 8, 0.05),
      },
      { collapsed: true },
    ),
    Chassis: folder(
      {
        mass: num('chassis', 'mass', 1000, 30000, 100),
        centerOfMass: vec(tuning.chassis, 'centerOfMass'),
        inertiaScale: num('chassis', 'inertiaScale', 0.3, 5, 0.05),
        linearDamping: num('chassis', 'linearDamping', 0, 1, 0.01),
        angularDamping: num('chassis', 'angularDamping', 0, 5, 0.05),
      },
      { collapsed: true },
    ),
    Suspension: folder(
      {
        restLength: num('suspension', 'restLength', 0.1, 1.2, 0.01),
        maxTravel: num('suspension', 'maxTravel', 0.05, 1, 0.01),
        stiffness: num('suspension', 'stiffness', 5, 120, 1),
        compression: num('suspension', 'compression', 0, 20, 0.1),
        relaxation: num('suspension', 'relaxation', 0, 20, 0.1),
        maxForce: num('suspension', 'maxForce', 10000, 400000, 1000),
      },
      { collapsed: true },
    ),
    Grip: folder(
      {
        frictionSlip: num('wheels', 'frictionSlip', 0.2, 5, 0.05),
        sideFrictionStiffness: num('wheels', 'sideFrictionStiffness', 0.1, 3, 0.05),
        handbrakeFrictionSlip: num('wheels', 'handbrakeFrictionSlip', 0.1, 3, 0.05),
        handbrakeForce: num('wheels', 'handbrakeForce', 0, 30000, 250),
      },
      { collapsed: true },
    ),
    Stability: folder(
      {
        antiRoll: num('stability', 'antiRoll', 0, 40, 0.5),
        downforce: num('stability', 'downforce', 0, 1000, 10),
      },
      { collapsed: true },
    ),
    Camera: folder(
      {
        fov: num('camera', 'fov', 30, 100, 1),
        speedFovBoost: num('camera', 'speedFovBoost', 0, 30, 0.5),
        chaseDistance: num('camera', 'chaseDistance', 4, 40, 0.5),
        chaseHeight: num('camera', 'chaseHeight', 0, 20, 0.25),
        lookAhead: num('camera', 'lookAhead', -5, 20, 0.25),
        lookHeight: num('camera', 'lookHeight', 0, 8, 0.1),
        followStiffness: num('camera', 'followStiffness', 0.5, 20, 0.25),
        headingStiffness: num('camera', 'headingStiffness', 0.5, 20, 0.25),
        cabOffset: vec(tuning.camera, 'cabOffset'),
        cabPitch: num('camera', 'cabPitch', -0.6, 0.3, 0.01),
        coupledExtraDistance: num('camera', 'coupledExtraDistance', 0, 30, 0.5),
        coupledExtraHeight: num('camera', 'coupledExtraHeight', 0, 15, 0.25),
        closeScale: num('camera', 'closeScale', 0.2, 1, 0.05),
        topHeight: num('camera', 'topHeight', 8, 80, 1),
        mouseLookSensitivity: num('camera', 'mouseLookSensitivity', 0.001, 0.02, 0.0005),
        lookRecenterDelay: num('camera', 'lookRecenterDelay', 0, 10, 0.1),
      },
      { collapsed: true },
    ),
    Mirrors: folder(
      {
        'mirrors on': {
          value: tuning.mirrors.enabled,
          onChange: (v: boolean) => {
            tuning.mirrors.enabled = v;
          },
        },
        'mirror fov': num('mirrors', 'fov', 10, 80, 1),
        'mirror outward': num('mirrors', 'outwardDeg', -20, 40, 0.5),
        'mirror mount': vec(tuning.mirrors, 'mount'),
        'mirror far': num('mirrors', 'far', 50, 1500, 10),
      },
      { collapsed: true },
    ),
    Trailer: folder(
      {
        'trailer mass': num('trailer', 'mass', 2000, 40000, 250),
        'trailer CoM': vec(tuning.trailer, 'centerOfMass'),
        'trailer brake': num('trailer', 'brakeForce', 0, 20000, 100),
        'trailer parking brake': num('trailer', 'parkingBrakeForce', 0, 20000, 100),
        'trailer grip': num('trailer', 'frictionSlip', 0.2, 5, 0.05),
        'trailer side grip': num('trailer', 'sideFrictionStiffness', 0.1, 4, 0.05),
        'trailer suspension': num('trailer', 'suspensionStiffness', 5, 100, 1),
        'trailer antiRoll': num('trailer', 'antiRoll', 0, 30, 0.5),
        'trailer angDamping': num('trailer', 'angularDamping', 0, 5, 0.05),
        'trailer airDrag': num('trailer', 'airDrag', 0, 10, 0.1),
        'trailer auto-couple': {
          value: tuning.trailer.autoCouple,
          onChange: (v: boolean) => {
            tuning.trailer.autoCouple = v;
          },
        },
        'trailer latch lateral': num('trailer', 'latchLateral', 0.1, 2, 0.05),
        'trailer latch max km/h': num('trailer', 'maxLatchKmh', 1, 30, 1),
        couplingRange: num('trailer', 'couplingRange', 0.2, 3, 0.05),
        jackknifeAngleDeg: num('trailer', 'jackknifeAngleDeg', 30, 120, 1),
        jackknifeStiffness: num('trailer', 'jackknifeStiffness', 0, 10000000, 50000),
        jackknifeDamping: num('trailer', 'jackknifeDamping', 0, 2000000, 10000),
      },
      { collapsed: true },
    ),
    'Reverse assist': folder(
      {
        'assist max angle': num('reverseAssist', 'maxAngleDeg', 5, 70, 1),
        'assist gain': num('reverseAssist', 'gain', 0.05, 3, 0.05),
        'assist max km/h': num('reverseAssist', 'maxSpeedKmh', 2, 20, 0.5),
      },
      { collapsed: true },
    ),
    Audio: folder(
      {
        masterVolume: num('audio', 'masterVolume', 0, 1, 0.01),
        engineVolume: num('audio', 'engineVolume', 0, 1, 0.01),
        roadVolume: num('audio', 'roadVolume', 0, 1, 0.01),
        skidVolume: num('audio', 'skidVolume', 0, 1, 0.01),
        effectsVolume: num('audio', 'effectsVolume', 0, 1, 0.01),
        hornVolume: num('audio', 'hornVolume', 0, 1, 0.01),
        reverseBeeperVolume: num('audio', 'reverseBeeperVolume', 0, 1, 0.01),
        cylinders: num('audio', 'cylinders', 2, 12, 1),
        skidStartSpeed: num('audio', 'skidStartSpeed', 0, 10, 0.1),
        skidFullSpeed: num('audio', 'skidFullSpeed', 0.5, 20, 0.1),
        impactMinForce: num('audio', 'impactMinForce', 1000, 500000, 1000),
        impactMaxForce: num('audio', 'impactMaxForce', 500000, 20000000, 100000),
      },
      { collapsed: true },
    ),
    Missions: folder(
      {
        payScale: num('missions', 'payScale', 0, 5, 0.05),
        basePay: num('missions', 'basePay', 0, 5000, 50),
        refSpeedKmh: num('missions', 'refSpeedKmh', 10, 100, 1),
        timeSlack: num('missions', 'timeSlack', 1, 4, 0.05),
        timeBonusMin: num('missions', 'timeBonusMin', 0, 15, 0.5),
        latePenaltyPerMin: num('missions', 'latePenaltyPerMin', 0, 0.5, 0.01),
        maxLatePenalty: num('missions', 'maxLatePenalty', 0, 1, 0.05),
        impactThreshold: num('missions', 'impactThreshold', 0, 20000000, 100000),
        damagePerNewton: num('missions', 'damagePerNewton', 0, 0.000001, 0.00000001),
        rolloverDamage: num('missions', 'rolloverDamage', 0, 1, 0.05),
        dockLateral: num('missions', 'dockLateral', 0.2, 4, 0.1),
        dockAlong: num('missions', 'dockAlong', 0.5, 8, 0.1),
        dockYawDeg: num('missions', 'dockYawDeg', 2, 30, 1),
        parkingBonus: num('missions', 'parkingBonus', 0, 0.5, 0.01),
        maxAcceptKmh: num('missions', 'maxAcceptKmh', 1, 100, 1),
        'go: job trailer': button(() => teleportToJobTrailer()),
        'drop rig in bay': button(() => placeRigInBay()),
      },
      { collapsed: true },
    ),
    Economy: folder(
      {
        startMoney: num('economy', 'startMoney', 0, 100000, 500),
        fuelPrice: num('economy', 'fuelPrice', 0, 10, 0.1),
        fuelPerMJ: num('economy', 'fuelPerMJ', 0, 20, 0.1),
        idleLitresPerMin: num('economy', 'idleLitresPerMin', 0, 5, 0.1),
        limpPower: num('economy', 'limpPower', 0, 1, 0.05),
        limpMaxKmh: num('economy', 'limpMaxKmh', 5, 60, 1),
        truckImpactThreshold: num('economy', 'truckImpactThreshold', 0, 20000000, 100000),
        truckDamagePerNewton: num('economy', 'truckDamagePerNewton', 0, 0.000001, 0.000000005),
        damagePowerLoss: num('economy', 'damagePowerLoss', 0, 1, 0.05),
        repairPerPct: num('economy', 'repairPerPct', 0, 500, 5),
        xpPerDollar: num('economy', 'xpPerDollar', 0, 2, 0.01),
        '+ $10,000': button(() => debugSetCareer({ money: economy.money + 10000 })),
        '+ 500 XP': button(() => debugSetCareer({ xp: economy.xp + 500 })),
        'fuel: 5 L': button(() => debugSetCareer({ fuelL: 5 })),
        'fuel: full': button(() => debugSetCareer({ fuelL: currentTankSize() })),
        'wear: 50%': button(() => debugSetCareer({ damage: 0.5 })),
        'save now': button(() => void saveNow()),
        'wipe save (reload)': button(() => {
          void wipeSave().then(() => window.location.reload());
        }),
      },
      { collapsed: true },
    ),
    Teleport: folder(
      {
        ...Object.fromEntries(
          sites.map((s) => [`go: ${s.name}`, button(() => teleportToSite(s.id))]),
        ),
        'go: highway': button(() => teleportToRoad('ring', 200)),
      },
      { collapsed: true },
    ),
    Debug: folder({
      showStats: {
        value: useDebugStore.getState().showStats,
        onChange: (v: boolean) => useDebugStore.setState({ showStats: v }),
      },
      physicsDebug: {
        value: useDebugStore.getState().physicsDebug,
        onChange: (v: boolean) => useDebugStore.setState({ physicsDebug: v }),
      },
      'reset truck': button(() => emitAction('resetVehicle')),
      'log tuning JSON': button(() => console.info(JSON.stringify(tuning, null, 2))),
      'restore defaults (reload)': button(() => {
        Object.assign(tuning, structuredClone(defaultTuning));
        window.location.reload();
      }),
    }),
  }));

  return null;
}
