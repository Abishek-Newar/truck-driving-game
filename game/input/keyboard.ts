import { keyBindings } from '../config/controls';
import { emitAction, type GameAction } from './actions';

/** Currently held keys (KeyboardEvent.code). Mutated by DOM events, read every frame. */
const held = new Set<string>();

const gameKeys = new Set<string>(Object.values(keyBindings).flat());

const actionKeys: [GameAction, readonly string[]][] = [
  ['resetVehicle', keyBindings.resetVehicle],
  ['toggleCamera', keyBindings.toggleCamera],
  ['toggleMute', keyBindings.toggleMute],
  ['toggleCoupling', keyBindings.toggleCoupling],
  ['toggleReverseAssist', keyBindings.toggleReverseAssist],
  ['toggleMap', keyBindings.toggleMap],
];

export function isAnyKeyDown(codes: readonly string[]): boolean {
  for (const code of codes) if (held.has(code)) return true;
  return false;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** Starts listening to the keyboard. Returns a cleanup function. */
export function attachKeyboard(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target)) return;
    if (gameKeys.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      for (const [action, codes] of actionKeys) if (codes.includes(e.code)) emitAction(action);
    }
    held.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => held.delete(e.code);
  const clear = () => held.clear();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clear);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clear);
    clear();
  };
}
