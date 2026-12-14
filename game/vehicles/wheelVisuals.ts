import type { DynamicRayCastVehicleController, Vector } from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';

/**
 * Moves wheel meshes to match a Rapier raycast vehicle: suspension travel, steering
 * (outer object, Y) and spin (first child, X). Used for both the truck and the trailer.
 */
export function syncWheelVisuals(
  controller: DynamicRayCastVehicleController,
  mounts: readonly { position: Vector }[],
  wheels: readonly (Object3D | null)[],
  restLength: number,
): void {
  mounts.forEach((spec, i) => {
    const wheel = wheels[i];
    if (!wheel) return;
    const suspension = controller.wheelSuspensionLength(i) ?? restLength;
    wheel.position.set(spec.position.x, spec.position.y - suspension, spec.position.z);
    wheel.rotation.y = controller.wheelSteering(i) ?? 0;
    const spinner = wheel.children[0];
    if (spinner) spinner.rotation.x = controller.wheelRotation(i) ?? 0;
  });
}
