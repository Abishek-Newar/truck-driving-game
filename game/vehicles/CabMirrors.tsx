'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  HalfFloatType,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Vector3,
  WebGLRenderTarget,
  type Mesh,
  type Object3D,
} from 'three';
import { tuning } from '../config/tuning';
import { useCameraStore } from '../store/cameraStore';
import { createMirrorMaterial } from './mirrorMaterial';
import { aimMirrorCamera } from './mirrorRig';

/** On-screen mirror size as a fraction of the viewport height, and its width / height. */
const PANEL_HEIGHT = 0.3;
/** Vertical centre of the mirrors (NDC, 0 = middle): a bit low, clear of the controls card. */
const PANEL_CENTER_Y = -0.06;
const PANEL_ASPECT = 0.6;
/** Gap between a mirror and the screen edge (px). */
const PANEL_MARGIN = 14;

/** Left (+X, driver's side) and right mirrors. */
const SIDES = [1, -1] as const;

/**
 * Side mirrors for the cab camera: a rear-facing camera at each mirror mount renders into
 * a small texture, shown as a mirror panel at that side of the screen. The two mirrors
 * update on alternate frames (30 Hz each) to keep the cost of the extra renders down.
 */
export function CabMirrors({ target }: { target: RefObject<Object3D | null> }) {
  const size = useThree((s) => s.size);
  const meshes = useRef<(Mesh | null)[]>([]);
  const frame = useRef(0);

  const mirrors = useMemo(
    () =>
      SIDES.map(() => {
        const h = tuning.mirrors.resolution;
        const rt = new WebGLRenderTarget(Math.round(h * PANEL_ASPECT), h, { type: HalfFloatType });
        const camera = new PerspectiveCamera(
          tuning.mirrors.fov,
          PANEL_ASPECT,
          0.2,
          tuning.mirrors.far,
        );
        return { rt, camera, material: createMirrorMaterial(rt.texture) };
      }),
    [],
  );
  const geometry = useMemo(() => new PlaneGeometry(1, 1), []);
  const tmp = useMemo(() => ({ q: new Quaternion(), p: new Vector3(), s: new Vector3() }), []);

  useEffect(
    () => () => {
      for (const m of mirrors) {
        m.rt.dispose();
        m.material.dispose();
      }
      geometry.dispose();
    },
    [mirrors, geometry],
  );

  // Panel rectangles in NDC, recomputed when the viewport changes.
  useEffect(() => {
    const hPx = size.height * PANEL_HEIGHT;
    const wPx = hPx * PANEL_ASPECT;
    const y0 = PANEL_CENTER_Y - PANEL_HEIGHT;
    const y1 = PANEL_CENTER_Y + PANEL_HEIGHT;
    SIDES.forEach((side, i) => {
      const left = side > 0 ? PANEL_MARGIN : size.width - PANEL_MARGIN - wPx;
      const x0 = (left / size.width) * 2 - 1;
      const x1 = ((left + wPx) / size.width) * 2 - 1;
      mirrors[i]!.material.uniforms.rect!.value.set(x0, y0, x1, y1);
    });
  }, [size, mirrors]);

  useFrame(({ gl, scene }) => {
    const obj = target.current;
    const cab = useCameraStore.getState().mode === 'cab' && tuning.mirrors.enabled;
    for (const mesh of meshes.current) if (mesh) mesh.visible = cab;
    if (!cab || !obj) return;

    // One mirror per frame.
    const i = frame.current++ % SIDES.length;
    const side = SIDES[i]!;
    const mirror = mirrors[i]!;
    const cfg = tuning.mirrors;
    obj.updateWorldMatrix(true, false);
    obj.matrixWorld.decompose(tmp.p, tmp.q, tmp.s);
    aimMirrorCamera(mirror.camera, tmp.p, tmp.q, side, cfg);

    for (const mesh of meshes.current) if (mesh) mesh.visible = false;
    const shadowAuto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false; // reuse this frame's shadow map
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(mirror.rt);
    gl.render(scene, mirror.camera);
    gl.setRenderTarget(prev);
    gl.shadowMap.autoUpdate = shadowAuto;
    for (const mesh of meshes.current) if (mesh) mesh.visible = true;
  });

  return (
    <>
      {mirrors.map((m, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          geometry={geometry}
          material={m.material}
          frustumCulled={false}
          renderOrder={1000}
          visible={false}
        />
      ))}
    </>
  );
}
