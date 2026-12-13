import { forwardRef } from 'react';
import type { Group } from 'three';

interface WheelProps {
  radius: number;
  width: number;
  /** +1 for wheels on the left (+X) side, -1 for the right. */
  side: 1 | -1;
}

/**
 * Outer group: positioned + steered by the controller.
 * First child: spun around X by the controller (see syncWheelVisuals).
 */
export const Wheel = forwardRef<Group, WheelProps>(function Wheel({ radius, width, side }, ref) {
  return (
    <group ref={ref}>
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[radius, radius, width, 12]} />
          <meshStandardMaterial color="#1f2124" flatShading roughness={0.9} />
        </mesh>
        <mesh position={[(side * width) / 2 + side * 0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[radius * 0.55, radius * 0.55, 0.04, 8]} />
          <meshStandardMaterial color="#b8bcc2" flatShading metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
});
