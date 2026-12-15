import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { Tuning } from '../config/tuning';

const Y_AXIS = new Vector3(0, 1, 0);
const X_AXIS = new Vector3(1, 0, 0);
/** Slight downward tilt of the mirror cameras (rad). */
const MIRROR_PITCH = -0.05;
const turn = new Quaternion();

/**
 * Places a side-mirror camera on the truck: at the mount (X mirrored for the right side,
 * `side` = 1 left / -1 right), looking back down its -Z, turned outward and tilted down.
 */
export function aimMirrorCamera(
  camera: PerspectiveCamera,
  truckPos: Vector3,
  truckQuat: Quaternion,
  side: 1 | -1,
  cfg: Tuning['mirrors'],
): void {
  const [mx, my, mz] = cfg.mount;
  camera.position
    .set(mx * side, my, mz)
    .applyQuaternion(truckQuat)
    .add(truckPos);
  camera.quaternion
    .copy(truckQuat)
    .multiply(turn.setFromAxisAngle(Y_AXIS, (-side * cfg.outwardDeg * Math.PI) / 180))
    .multiply(turn.setFromAxisAngle(X_AXIS, MIRROR_PITCH));
  if (camera.fov !== cfg.fov || camera.far !== cfg.far) {
    camera.fov = cfg.fov;
    camera.far = cfg.far;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
}
