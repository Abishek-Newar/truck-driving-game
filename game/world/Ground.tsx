import { Grid } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { GROUND_SIZE } from './testLayout';

/** Large flat ground: one fixed box collider + a plane with a shader grid on top. */
export function Ground() {
  const half = GROUND_SIZE / 2;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[half, 0.5, half]} position={[0, -0.5, 0]} friction={1} />
      </RigidBody>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color="#6f8a5e" roughness={1} />
      </mesh>
      <Grid
        position={[0, 0.01, 0]}
        args={[GROUND_SIZE, GROUND_SIZE]}
        cellSize={2}
        cellThickness={0.6}
        cellColor="#5d7550"
        sectionSize={20}
        sectionThickness={1.2}
        sectionColor="#3f5236"
        fadeDistance={400}
        fadeStrength={1.5}
        followCamera={false}
        infiniteGrid={false}
      />
    </>
  );
}
