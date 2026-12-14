'use client';

import { ProvingGround } from './ProvingGround';
import { Roads } from './Roads';
import { Sites } from './Sites';
import { Terrain } from './Terrain';
import { Trees } from './Trees';

/** The 2 km map (must be inside <Physics>): terrain, roads, sites, trees, proving ground. */
export function WorldMap() {
  return (
    <>
      <Terrain />
      <Roads />
      <Sites />
      <Trees />
      <ProvingGround />
    </>
  );
}
