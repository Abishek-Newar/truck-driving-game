/**
 * While a menu (the job board) is open it owns the input: keys and D-pad emit menu actions
 * instead of their driving actions, and the truck gets no throttle, brake or steering.
 */
let active = false;

export function setMenuMode(on: boolean): void {
  active = on;
}

export function isMenuMode(): boolean {
  return active;
}
