import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { crateStacks, staticBlocks, type Vec3 } from './testLayout';

/** Static blocks + dynamic crate stacks for collision testing. */
export function Obstacles() {
  return (
    <>
      {staticBlocks.map((b, i) => (
        <RigidBody
          key={i}
          type="fixed"
          colliders="cuboid"
          position={b.position}
          rotation={[0, b.yaw ?? 0, 0]}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial color={b.color} flatShading />
          </mesh>
        </RigidBody>
      ))}
      {crateStacks.flatMap((stack, si) => {
        const crates: Vec3[] = [];
        for (let r = 0; r < stack.rows; r++) {
          for (let c = 0; c < stack.columns - r; c++) {
            const x = stack.origin[0] + (c - (stack.columns - r - 1) / 2) * stack.size * 1.02;
            const y = stack.origin[1] + stack.size / 2 + r * stack.size;
            crates.push([x, y, stack.origin[2]]);
          }
        }
        return crates.map((p, ci) => (
          <Crate key={`${si}-${ci}`} position={p} size={stack.size} mass={stack.mass} />
        ));
      })}
    </>
  );
}

function Crate({ position, size, mass }: { position: Vec3; size: number; mass: number }) {
  const h = size / 2;
  return (
    <RigidBody colliders={false} position={position}>
      <CuboidCollider args={[h, h, h]} mass={mass} friction={0.8} />
      <mesh castShadow receiveShadow>
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial color="#b07a3f" flatShading />
      </mesh>
    </RigidBody>
  );
}
