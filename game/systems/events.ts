/** Typed game-event bus for things that happen in the world (vs. input actions). */
export interface GameEvents {
  /** The player's truck hit something. `force` is Rapier's total contact force (N). */
  truckImpact: { force: number };
  /** The trailer was coupled to / uncoupled from the player's truck. */
  trailerCoupled: Record<string, never>;
  trailerUncoupled: Record<string, never>;
}

type AnyHandler = (payload: never) => void;

const handlers = new Map<keyof GameEvents, Set<AnyHandler>>();

export function onGameEvent<K extends keyof GameEvents>(
  type: K,
  handler: (payload: GameEvents[K]) => void,
): () => void {
  let set = handlers.get(type);
  if (!set) {
    set = new Set();
    handlers.set(type, set);
  }
  set.add(handler);
  return () => {
    set.delete(handler);
  };
}

export function emitGameEvent<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
  handlers.get(type)?.forEach((h) => (h as (p: GameEvents[K]) => void)(payload));
}
