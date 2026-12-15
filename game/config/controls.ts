/** Input bindings (KeyboardEvent.code and standard-mapping Gamepad indices). */
export const keyBindings = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
  resetVehicle: ['KeyR'],
  toggleCamera: ['KeyC'],
  horn: ['KeyH'],
  toggleMute: ['KeyM'],
  toggleCoupling: ['KeyT'],
  toggleReverseAssist: ['KeyG'],
  toggleMap: ['KeyN'],
} as const satisfies Record<string, readonly string[]>;

export const gamepadBindings = {
  throttleButton: 7, // RT / R2
  brakeButton: 6, // LT / L2
  handbrakeButton: 0, // A / Cross
  resetButton: 3, // Y / Triangle
  toggleCameraButton: 5, // RB / R1
  hornButton: 10, // L3 (left stick press)
  toggleMuteButton: 8, // Back / Select / Share
  toggleCouplingButton: 2, // X / Square
  toggleReverseAssistButton: 13, // D-pad down
  toggleMapButton: 12, // D-pad up
  steerAxis: 0, // left stick X
  lookXAxis: 2, // right stick X (free look)
  lookYAxis: 3, // right stick Y
  deadzone: 0.15,
} as const;
