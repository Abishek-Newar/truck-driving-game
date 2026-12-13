import type { RefObject } from 'react';
import type { Object3D } from 'three';
import { truckDimensions, tuning } from '../config/tuning';
import { wheelLayout } from './truckPhysics';
import { Wheel } from './Wheel';

const PAINT = '#d9472b';
const DARK = '#2b2d31';
const CHROME = '#c9ccd1';
const GLASS = '#9fc3e0';
const INTERIOR = '#1d1f23';

interface TruckModelProps {
  wheelRefs: RefObject<(Object3D | null)[]>;
}

/** Low-poly semi-tractor (cab + chassis + 6 wheels). Chassis space: +Z forward, +X left. */
export function TruckModel({ wheelRefs }: TruckModelProps) {
  const wheels = wheelLayout(tuning.wheels);
  const [cabX, cabY, cabZ] = truckDimensions.cabCenter;
  const [cabHX, cabHY, cabHZ] = truckDimensions.cabHalfExtents;
  const cabFront = cabZ + cabHZ;

  return (
    <group>
      {/* Frame + deck */}
      <Box size={[1.0, 0.35, 6.6]} position={[0, 0, 0]} color={DARK} />
      <Box size={[2.2, 0.1, 4.2]} position={[0, 0.22, -1.1]} color="#3a3d42" />
      {/* Fifth wheel (trailer coupling, used in Phase 2) */}
      <mesh position={[0, 0.33, -1.9]} castShadow>
        <cylinderGeometry args={[0.6, 0.6, 0.12, 10]} />
        <meshStandardMaterial color="#17181a" flatShading />
      </mesh>

      {/* Cab */}
      <Box size={[cabHX * 2, cabHY * 2, cabHZ * 2]} position={[cabX, cabY, cabZ]} color={PAINT} />
      <Box size={[2.3, 0.5, 1.5]} position={[0, cabY + cabHY + 0.25, cabZ - 0.2]} color={PAINT} />
      <Glass size={[2.2, 0.85, 0.04]} position={[0, 1.9, cabFront + 0.01]} />
      <Glass size={[0.04, 0.7, 0.9]} position={[cabHX + 0.01, 1.9, cabZ + 0.4]} />
      <Glass size={[0.04, 0.7, 0.9]} position={[-cabHX - 0.01, 1.9, cabZ + 0.4]} />
      <Box size={[1.6, 0.8, 0.05]} position={[0, 0.85, cabFront + 0.02]} color={CHROME} />
      <Box size={[2.5, 0.35, 0.3]} position={[0, 0.1, cabFront + 0.1]} color={DARK} />
      <Lamp position={[0.9, 0.5, cabFront + 0.03]} />
      <Lamp position={[-0.9, 0.5, cabFront + 0.03]} />

      {/* Cab interior (seen from the cab camera; hidden inside the cab shell from outside) */}
      <Box size={[2.3, 0.35, 0.6]} position={[0, 1.42, cabFront - 0.35]} color={INTERIOR} />
      <Box size={[2.4, 0.18, 0.12]} position={[0, 2.38, cabFront - 0.08]} color={INTERIOR} />
      <Box
        size={[0.12, 0.95, 0.12]}
        position={[cabHX - 0.08, 1.9, cabFront - 0.08]}
        color={INTERIOR}
      />
      <Box
        size={[0.12, 0.95, 0.12]}
        position={[-cabHX + 0.08, 1.9, cabFront - 0.08]}
        color={INTERIOR}
      />
      <mesh position={[0.55, 1.68, cabFront - 0.62]} rotation={[-1.0, 0, 0]}>
        <torusGeometry args={[0.2, 0.03, 6, 16]} />
        <meshStandardMaterial color="#111" />
      </mesh>

      {/* Fuel tanks + exhaust stacks */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.85, -0.05, 0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 1.0, 10]} />
            <meshStandardMaterial color={CHROME} flatShading metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[s * 1.15, 2.0, cabZ - cabHZ - 0.12]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 2.0, 8]} />
            <meshStandardMaterial color={CHROME} flatShading metalness={0.6} roughness={0.3} />
          </mesh>
          <Box size={[0.5, 0.55, 0.04]} position={[s * 1.05, -0.35, -3.3]} color="#111" />
        </group>
      ))}

      {/* Wheels: positioned/steered/spun by useTruckController */}
      {wheels.map((w, i) => (
        <Wheel
          key={i}
          ref={(el) => {
            wheelRefs.current[i] = el;
          }}
          radius={tuning.wheels.radius}
          width={tuning.wheels.width}
          side={w.position.x > 0 ? 1 : -1}
        />
      ))}
    </group>
  );
}

type Vec3 = [number, number, number];

function Box({ size, position, color }: { size: Vec3; position: Vec3; color: string }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading roughness={0.7} />
    </mesh>
  );
}

function Glass({ size, position }: { size: Vec3; position: Vec3 }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={GLASS}
        transparent
        opacity={0.18}
        roughness={0.1}
        depthWrite={false}
      />
    </mesh>
  );
}

function Lamp({ position }: { position: Vec3 }) {
  return (
    <mesh position={position}>
      <boxGeometry args={[0.45, 0.2, 0.04]} />
      <meshStandardMaterial color="#fff6d5" emissive="#fff1b8" emissiveIntensity={1.2} />
    </mesh>
  );
}
