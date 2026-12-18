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
  toggleJobBoard: ['KeyJ'],
  toggleServices: ['KeyE'],
} as const satisfies Record<string, readonly string[]>;

/** Keys while a menu (job board, services) has the input. */
export const menuKeyBindings = {
  menuUp: ['ArrowUp', 'KeyW'],
  menuDown: ['ArrowDown', 'KeyS'],
  menuLeft: ['ArrowLeft', 'KeyA'],
  menuRight: ['ArrowRight', 'KeyD'],
  menuConfirm: ['Enter', 'Space'],
  menuBack: ['Escape', 'Backspace'],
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
  toggleJobBoardButton: 9, // Start / Menu / Options
  toggleServicesButton: 4, // LB / L1
  // While a menu is open:
  menuUpButton: 12, // D-pad up
  menuDownButton: 13, // D-pad down
  menuLeftButton: 14, // D-pad left
  menuRightButton: 15, // D-pad right
  menuConfirmButton: 0, // A / Cross
  menuBackButton: 1, // B / Circle
  steerAxis: 0, // left stick X
  lookXAxis: 2, // right stick X (free look)
  lookYAxis: 3, // right stick Y
  deadzone: 0.15,
} as const;
