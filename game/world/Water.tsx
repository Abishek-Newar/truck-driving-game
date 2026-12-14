import { SEA_LEVEL } from './map/mapData';

/** The sea along the south edge (visual only; trucks that end up in it are respawned). */
export function Water() {
  return (
    <mesh position={[0, SEA_LEVEL, -2200]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[8000, 3000]} />
      <meshStandardMaterial
        color="#3f7fa6"
        roughness={0.25}
        metalness={0.1}
        transparent
        opacity={0.88}
      />
    </mesh>
  );
}
