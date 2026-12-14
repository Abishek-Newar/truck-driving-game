'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { useCameraStore, type CameraMode } from '../store/cameraStore';
import { useVehicleStore } from '../store/vehicleStore';
import { getWorldMap } from '../world/map';
import { trailerTelemetry } from './playerTelemetry';

/** Frame-rate independent smoothing factor. */
function damp(stiffness: number, dt: number): number {
  return 1 - Math.exp(-stiffness * dt);
}

function dampAngle(current: number, target: number, stiffness: number, dt: number): number {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * damp(stiffness, dt);
}

const FLIP_Y = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
const X_AXIS = new Vector3(1, 0, 0);
/** Minimum chase-camera height above the terrain (m). */
const MIN_CAMERA_CLEARANCE = 1.2;

/** Smooth chase camera + cab (first-person) camera. C / gamepad RB toggles. */
export function CameraRig({ target }: { target: RefObject<Object3D | null> }) {
  const rig = useRef({
    pos: new Vector3(),
    quat: new Quaternion(),
    scale: new Vector3(),
    fwd: new Vector3(),
    desired: new Vector3(),
    look: new Vector3(),
    lookTarget: new Vector3(),
    camQuat: new Quaternion(),
    pitchQuat: new Quaternion(),
    heading: 0,
    /** 0..1 blend toward the coupled (pulled-back) framing. */
    coupledT: 0,
    lastMode: null as CameraMode | null,
  });

  useEffect(() => onAction('toggleCamera', () => useCameraStore.getState().toggle()), []);

  useFrame((state, delta) => {
    const s = rig.current;
    const obj = target.current;
    const cam = state.camera;
    if (!obj || !(cam instanceof PerspectiveCamera)) return;

    const dt = Math.min(delta, 0.1);
    const c = tuning.camera;
    const mode = useCameraStore.getState().mode;
    const snap = mode !== s.lastMode;
    s.lastMode = mode;

    obj.updateWorldMatrix(true, false);
    obj.matrixWorld.decompose(s.pos, s.quat, s.scale);
    s.fwd.set(0, 0, 1).applyQuaternion(s.quat);
    const truckHeading = Math.atan2(s.fwd.x, s.fwd.z);

    const coupledTarget = trailerTelemetry.coupled ? 1 : 0;
    s.coupledT += (coupledTarget - s.coupledT) * damp(1.5, dt);
    const distance = c.chaseDistance + c.coupledExtraDistance * s.coupledT;
    const height = c.chaseHeight + c.coupledExtraHeight * s.coupledT;

    if (mode === 'chase') {
      s.heading = snap ? truckHeading : dampAngle(s.heading, truckHeading, c.headingStiffness, dt);
      const sin = Math.sin(s.heading);
      const cos = Math.cos(s.heading);
      s.desired.set(s.pos.x - sin * distance, s.pos.y + height, s.pos.z - cos * distance);
      s.lookTarget.set(
        s.pos.x + sin * c.lookAhead,
        s.pos.y + c.lookHeight,
        s.pos.z + cos * c.lookAhead,
      );
      if (snap) {
        cam.position.copy(s.desired);
        s.look.copy(s.lookTarget);
      } else {
        cam.position.lerp(s.desired, damp(c.followStiffness, dt));
        s.look.lerp(s.lookTarget, damp(c.followStiffness * 1.5, dt));
      }
      // Never dip into a hillside behind the truck.
      const ground = getWorldMap().terrain.heightAt(cam.position.x, cam.position.z);
      cam.position.y = Math.max(cam.position.y, ground + MIN_CAMERA_CLEARANCE);
      cam.lookAt(s.look);
    } else {
      const [ox, oy, oz] = c.cabOffset;
      cam.position.set(ox, oy, oz).applyQuaternion(s.quat).add(s.pos);
      s.pitchQuat.setFromAxisAngle(X_AXIS, c.cabPitch);
      s.camQuat.copy(s.quat).multiply(FLIP_Y).multiply(s.pitchQuat);
      if (snap) cam.quaternion.copy(s.camQuat);
      else cam.quaternion.slerp(s.camQuat, damp(c.cabStiffness, dt));
      s.heading = truckHeading;
    }

    const speedT = Math.min(1, useVehicleStore.getState().speedKmh / tuning.engine.maxSpeedKmh);
    const fov = c.fov + c.speedFovBoost * speedT;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * damp(3, dt);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
