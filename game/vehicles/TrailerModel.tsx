import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { trailerDimensions, tuning } from '../config/tuning';
import { getCargo } from '../missions/cargo';
import { useMissionStore } from '../store/missionStore';
import { trailerTelemetry } from './playerTelemetry';
import { TrailerCargoLabel } from './TrailerCargoLabel';
import { trailerWheelLayout } from './trailerPhysics';
import { Wheel } from './Wheel';

const BOX = '#e8e6df';
const STRIPE = '#2f6fb3';
const FRAME = '#2b2d31';
const METAL = '#8d939b';

type Vec3 = [number, number, number];

interface TrailerModelProps {
  wheelRefs: RefObject<(Object3D | null)[]>;
}

/** Low-poly box semi-trailer. Trailer space: origin at the box centre, +Z toward the tractor. */
/** How far the landing legs rise when coupled (m), and how fast (1/s). */
const LEGS_RAISE = 0.55;
const LEGS_SPEED = 3;

export function TrailerModel({ wheelRefs }: TrailerModelProps) {
  const legsRef = useRef<Group>(null);
  // A job's trailer carries its cargo's colours and name; an empty one is plain.
  const cargoId = useMissionStore((s) => s.job?.cargoId ?? null);
  const cargo = cargoId ? getCargo(cargoId) : null;
  useFrame((_, delta) => {
    const legs = legsRef.current;
    if (!legs) return;
    const target = trailerTelemetry.coupled ? LEGS_RAISE : 0;
    legs.position.y += (target - legs.position.y) * (1 - Math.exp(-LEGS_SPEED * delta));
  });

  const [hx, hy, hz] = trailerDimensions.boxHalfExtents;
  const [, kingpinY, kingpinZ] = trailerDimensions.kingpin;
  const [, legsY, legsZ] = trailerDimensions.legsCenter;
  const [legsHX, legsHY] = trailerDimensions.legsHalfExtents;
  const wheels = trailerWheelLayout(tuning.trailer);
  const axles = tuning.trailer.axlesZ;
  const gearFront = Math.max(...axles) + 0.8;
  const gearRear = Math.min(...axles) - 0.8;
  const bottom = -hy;

  return (
    <group>
      {/* Cargo box, with a stripe (or the cargo's name band) along each side */}
      <Box size={[hx * 2, hy * 2, hz * 2]} position={[0, 0, 0]} color={BOX} />
      {cargo ? (
        <TrailerCargoLabel cargo={cargo} halfWidth={hx} length={hz * 2 - 0.4} />
      ) : (
        [1, -1].map((s) => (
          <Box
            key={s}
            size={[0.02, 0.35, hz * 2 - 0.4]}
            position={[s * (hx + 0.01), 0.55, 0]}
            color={STRIPE}
          />
        ))
      )}
      <Box size={[hx * 2 - 0.1, hy * 2 - 0.1, 0.04]} position={[0, 0, hz + 0.01]} color="#cfccc3" />

      {/* Rear doors, hinges and tail lights */}
      <Box size={[0.04, hy * 2 - 0.2, 0.03]} position={[0, 0, -hz - 0.02]} color={FRAME} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Box
            size={[0.06, hy * 2 - 0.3, 0.06]}
            position={[s * 0.45, 0, -hz - 0.03]}
            color={METAL}
          />
          <mesh position={[s * (hx - 0.25), bottom - 0.25, -hz - 0.05]}>
            <boxGeometry args={[0.35, 0.15, 0.05]} />
            <meshStandardMaterial color="#ff3a2a" emissive="#c3160b" emissiveIntensity={1.4} />
          </mesh>
        </group>
      ))}

      {/* Underframe: rails, kingpin plate, running gear, side skirts, rear underrun bar */}
      {[0.55, -0.55].map((x) => (
        <Box
          key={x}
          size={[0.18, 0.3, hz * 2 - 0.2]}
          position={[x, bottom - 0.15, 0]}
          color={FRAME}
        />
      ))}
      <Box size={[1.6, 0.06, 1.6]} position={[0, kingpinY - 0.03, kingpinZ]} color="#17181a" />
      <Box
        size={[1.5, 0.35, gearFront - gearRear]}
        position={[0, bottom - 0.4, (gearFront + gearRear) / 2]}
        color={FRAME}
      />
      {[1, -1].map((s) => (
        <Box
          key={s}
          size={[0.04, 0.6, legsZ - 0.6 - gearFront]}
          position={[s * (hx - 0.05), bottom - 0.35, (legsZ - 0.6 + gearFront) / 2]}
          color="#c9c6bd"
        />
      ))}
      <Box
        size={[hx * 2 - 0.3, 0.15, 0.15]}
        position={[0, bottom - 0.75, -hz + 0.15]}
        color={METAL}
      />
      {[1, -1].map((s) => (
        <Box
          key={s}
          size={[0.5, 0.55, 0.03]}
          position={[s * tuning.trailer.trackHalfWidth, bottom - 0.85, gearRear - 0.2]}
          color="#111"
        />
      ))}

      {/* Landing legs (drawn down; raised while coupled) */}
      <group ref={legsRef}>
        {[1, -1].map((s) => (
          <group key={s} position={[s * (legsHX - 0.1), legsY, legsZ]}>
            <Box size={[0.14, legsHY * 2, 0.14]} position={[0, 0, 0]} color={METAL} />
            <Box size={[0.35, 0.06, 0.35]} position={[0, -legsHY + 0.03, 0]} color={FRAME} />
          </group>
        ))}
        <Box
          size={[legsHX * 2 - 0.2, 0.08, 0.08]}
          position={[0, legsY + 0.1, legsZ]}
          color={METAL}
        />
      </group>

      {/* Wheels: positioned and spun by useRigController */}
      {wheels.map((w, i) => (
        <Wheel
          key={i}
          ref={(el) => {
            wheelRefs.current[i] = el;
          }}
          radius={tuning.trailer.wheelRadius}
          width={0.5}
          side={w.position.x > 0 ? 1 : -1}
        />
      ))}
    </group>
  );
}

function Box({ size, position, color }: { size: Vec3; position: Vec3; color: string }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading roughness={0.75} />
    </mesh>
  );
}
