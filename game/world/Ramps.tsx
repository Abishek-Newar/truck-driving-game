import { RigidBody } from '@react-three/rapier';
import { ramps, type RampDef } from './testLayout';

const THICKNESS = 0.4;

/** Angled box ramps. Low edge sits flush with the ground. */
export function Ramps() {
  return (
    <>
      {ramps.map((ramp, i) => (
        <Ramp key={i} {...ramp} />
      ))}
    </>
  );
}

function Ramp({ position: [x, z], yaw, angle, length, width, color }: RampDef) {
  const a = (angle * Math.PI) / 180;
  const centerY = (length / 2) * Math.sin(a) - (THICKNESS / 2) * Math.cos(a);
  return (
    <RigidBody
      type="fixed"
      colliders="cuboid"
      position={[x, 0, z]}
      rotation={[0, yaw, 0]}
      friction={1}
    >
      <mesh position={[0, centerY, 0]} rotation={[-a, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, THICKNESS, length]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
    </RigidBody>
  );
}
