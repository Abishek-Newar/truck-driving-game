/** One-shot game actions (edge-triggered), decoupled from the device that fired them. */
export type GameAction =
  | 'resetVehicle'
  | 'toggleCamera'
  | 'toggleMute'
  | 'toggleCoupling'
  | 'toggleReverseAssist'
  | 'toggleMap'
  | 'toggleJobBoard'
  | 'toggleServices'
  // Menu navigation: only emitted while a menu has the input (see menuMode.ts).
  | 'menuUp'
  | 'menuDown'
  | 'menuLeft'
  | 'menuRight'
  | 'menuConfirm'
  | 'menuBack';

type Listener = () => void;

const listeners = new Map<GameAction, Set<Listener>>();

export function onAction(action: GameAction, listener: Listener): () => void {
  let set = listeners.get(action);
  if (!set) {
    set = new Set();
    listeners.set(action, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function emitAction(action: GameAction): void {
  listeners.get(action)?.forEach((listener) => listener());
}
