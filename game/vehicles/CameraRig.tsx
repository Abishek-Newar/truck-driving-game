'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { Matrix4, PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three';
import { tuning } from '../config/tuning';
import { onAction } from '../input/actions';
import { resetLook, stepLook } from '../input/look';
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
const Y_AXIS = new Vector3(0, 1, 0);
/** Minimum chase-camera height above the terrain (m). */
const MIN_CAMERA_CLEARANCE = 1.2;
/** Chase orbit: free-look pitch range (rad) and the elevation limits it can reach. */
const CHASE_MAX_LOOK_PITCH = 0.9;
const CHASE_MIN_ELEVATION = 0.03;
const CHASE_MAX_ELEVATION = 1.35;
/** The top-down view centres this far behind the tractor when coupled (mid-rig, m). */
const TOP_COUPLED_SHIFT = 3.75;

/**
 * All player cameras. C / RB cycles chase → close chase → cab → top-down.
 * Mouse drag / right stick looks around (orbit outside, head turn in the cab).
 */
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
    tmpQuat: new Quaternion(),
    up: new Vector3(),
    mat: new Matrix4(),
    heading: 0,
    /** 0..1 blend toward the coupled (pulled-back) framing. */
    coupledT: 0,
    lastMode: null as CameraMode | null,
  });

  useEffect(
    () =>
      onAction('toggleCamera', () => {
        resetLook();
        useCameraStore.getState().next();
      }),
    [],
  );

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

    if (mode === 'cab') {
      const look = stepLook(dt, c.cabMaxLookYaw, c.cabMaxLookPitch);
      const [ox, oy, oz] = c.cabOffset;
      cam.position.set(ox, oy, oz).applyQuaternion(s.quat).add(s.pos);
      s.camQuat.copy(s.quat).multiply(FLIP_Y);
      s.camQuat.multiply(s.tmpQuat.setFromAxisAngle(Y_AXIS, look.yaw));
      s.camQuat.multiply(s.tmpQuat.setFromAxisAngle(X_AXIS, c.cabPitch + look.pitch));
      if (snap) cam.quaternion.copy(s.camQuat);
      else cam.quaternion.slerp(s.camQuat, damp(c.cabStiffness, dt));
      s.heading = truckHeading;
    } else if (mode === 'top') {
      const look = stepLook(dt, Math.PI, 0);
      s.heading = snap ? truckHeading : dampAngle(s.heading, truckHeading, c.headingStiffness, dt);
      const yaw = s.heading + look.yaw;
      const height = (c.topHeight + c.topCoupledExtraHeight * s.coupledT) * look.zoom;
      const shift = TOP_COUPLED_SHIFT * s.coupledT;
      s.lookTarget.set(s.pos.x - s.fwd.x * shift, s.pos.y, s.pos.z - s.fwd.z * shift);
      s.desired.set(s.lookTarget.x, s.lookTarget.y + height, s.lookTarget.z);
      // Straight down, with the truck's heading at the top of the screen.
      s.up.set(Math.sin(yaw), 0, Math.cos(yaw));
      s.camQuat.setFromRotationMatrix(s.mat.lookAt(s.desired, s.lookTarget, s.up));
      if (snap) {
        cam.position.copy(s.desired);
        cam.quaternion.copy(s.camQuat);
      } else {
        cam.position.lerp(s.desired, damp(c.followStiffness, dt));
        cam.quaternion.slerp(s.camQuat, damp(c.followStiffness, dt));
      }
    } else {
      const look = stepLook(dt, Math.PI, CHASE_MAX_LOOK_PITCH);
      const scale = (mode === 'close' ? c.closeScale : 1) * look.zoom;
      const distance = (c.chaseDistance + c.coupledExtraDistance * s.coupledT) * scale;
      const height = (c.chaseHeight + c.coupledExtraHeight * s.coupledT) * scale;
      s.heading = snap ? truckHeading : dampAngle(s.heading, truckHeading, c.headingStiffness, dt);

      // Orbit: azimuth from the free-look yaw, elevation from the free-look pitch.
      const azimuth = s.heading + look.yaw;
      const radius = Math.hypot(distance, height);
      const elevation = Math.min(
        CHASE_MAX_ELEVATION,
        Math.max(CHASE_MIN_ELEVATION, Math.atan2(height, distance) - look.pitch),
      );
      const horizontal = radius * Math.cos(elevation);
      s.desired.set(
        s.pos.x - Math.sin(azimuth) * horizontal,
        s.pos.y + radius * Math.sin(elevation),
        s.pos.z - Math.cos(azimuth) * horizontal,
      );
      const ahead = c.lookAhead * scale;
      s.lookTarget.set(
        s.pos.x + Math.sin(s.heading) * ahead,
        s.pos.y + c.lookHeight,
        s.pos.z + Math.cos(s.heading) * ahead,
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
