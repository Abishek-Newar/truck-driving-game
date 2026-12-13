'use client';

import { ControlsHint } from './ControlsHint';
import { GearIndicator } from './GearIndicator';
import { Speedometer } from './Speedometer';

/** DOM overlay on top of the canvas. Pointer events pass through to the game. */
export function Hud() {
  return (
    <div className="pointer-events-none absolute inset-0 text-white select-none">
      <div className="absolute top-4 left-4">
        <ControlsHint />
      </div>
      <div className="absolute right-6 bottom-6 flex items-end gap-5 rounded-xl bg-black/45 px-5 py-4 backdrop-blur-sm">
        <GearIndicator />
        <Speedometer />
      </div>
    </div>
  );
}
