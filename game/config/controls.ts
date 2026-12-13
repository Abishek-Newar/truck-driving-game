/** Input bindings (KeyboardEvent.code and standard-mapping Gamepad indices). */
export const keyBindings = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
  resetVehicle: ['KeyR'],
  toggleCamera: ['KeyC'],
} as const satisfies Record<string, readonly string[]>;

export const gamepadBindings = {
  throttleButton: 7, // RT / R2
  brakeButton: 6, // LT / L2
  handbrakeButton: 0, // A / Cross
  resetButton: 3, // Y / Triangle
  toggleCameraButton: 5, // RB / R1
  steerAxis: 0, // left stick X
  deadzone: 0.15,
} as const;
