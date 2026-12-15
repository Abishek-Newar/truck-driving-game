'use client';

import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import { getWorldMap } from './map';
import { buildRoadRibbons, type Ribbon } from './map/roadMesh';

function toGeometry(r: Ribbon): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(r.positions, 3));
  g.setIndex(new BufferAttribute(r.indices, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Road surfaces and markings: three merged meshes for the whole network. */
export function Roads() {
  const geo = useMemo(() => {
    const { network, terrain } = getWorldMap();
    const r = buildRoadRibbons(network, terrain);
    return {
      asphalt: toGeometry(r.asphalt),
      dirt: toGeometry(r.dirt),
      markings: toGeometry(r.markings),
    };
  }, []);

  useEffect(
    () => () => {
      geo.asphalt.dispose();
      geo.dirt.dispose();
      geo.markings.dispose();
    },
    [geo],
  );

  return (
    <>
      <mesh geometry={geo.asphalt} receiveShadow>
        <meshStandardMaterial
          color="#3d3f43"
          roughness={0.95}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh geometry={geo.dirt} receiveShadow>
        <meshStandardMaterial
          color="#8b7a5a"
          roughness={1}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh geometry={geo.markings}>
        <meshStandardMaterial
          color="#e9e7df"
          roughness={0.8}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </>
  );
}
