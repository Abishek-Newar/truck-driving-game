import { getWorldMap } from './map';
import { provingLayoutOffset } from './map/mapData';
import { Obstacles } from './Obstacles';
import { Ramps } from './Ramps';

/** The Phase 1 test layout (ramps, walls, crates), moved onto the Proving Ground pad. */
export function ProvingGround() {
  const site = getWorldMap().network.siteById.get('proving');
  if (!site) return null;
  const [ox, oz] = provingLayoutOffset;
  return (
    <group position={[site.center[0] + ox, site.elevation, site.center[1] + oz]}>
      <Ramps />
      <Obstacles />
    </group>
  );
}
