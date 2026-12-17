'use client';

import { ControlsHint } from './ControlsHint';
import { DeliveryResult } from './DeliveryResult';
import { FullMap } from './FullMap';
import { JobBoard } from './JobBoard';
import { GearIndicator } from './GearIndicator';
import { MissionPanel } from './MissionPanel';
import { Minimap } from './Minimap';
import { Speedometer } from './Speedometer';
import { TrailerStatus } from './TrailerStatus';

/** DOM overlay on top of the canvas. Pointer events pass through to the game. */
export function Hud() {
  return (
    <div className="pointer-events-none absolute inset-0 text-white select-none">
      <div className="absolute top-4 left-4">
        <ControlsHint />
      </div>
      {/* Below the dev-only Leva bar, which sits in the top-right corner. */}
      <div className="absolute top-16 right-4">
        <MissionPanel />
      </div>
      <div className="absolute top-4 left-1/2 -translate-x-1/2">
        <DeliveryResult />
      </div>
      <div className="absolute bottom-6 left-6">
        <Minimap />
      </div>
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        <TrailerStatus />
      </div>
      <div className="absolute right-6 bottom-6 flex items-end gap-5 rounded-xl bg-black/45 px-5 py-4 backdrop-blur-sm">
        <GearIndicator />
        <Speedometer />
      </div>
      <FullMap />
      <JobBoard />
    </div>
  );
}
