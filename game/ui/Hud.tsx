'use client';

import { ControlsHint } from './ControlsHint';
import { DeliveryResult } from './DeliveryResult';
import { FullMap } from './FullMap';
import { JobBoard } from './JobBoard';
import { GearIndicator } from './GearIndicator';
import { MissionPanel } from './MissionPanel';
import { Minimap } from './Minimap';
import { ServiceMenu } from './ServiceMenu';
import { ServicePrompt } from './ServicePrompt';
import { Speedometer } from './Speedometer';
import { SavedMark, Toasts } from './Toasts';
import { TrailerStatus } from './TrailerStatus';
import { TruckGauges } from './TruckGauges';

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
      <div className="absolute top-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <DeliveryResult />
        <Toasts />
      </div>
      <div className="absolute bottom-6 left-6">
        <Minimap />
      </div>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <ServicePrompt />
        <TrailerStatus />
      </div>
      <div className="absolute right-6 bottom-6 flex flex-col items-end gap-1">
        <SavedMark />
        <div className="flex items-end gap-5 rounded-xl bg-black/45 px-5 py-4 backdrop-blur-sm">
          <TruckGauges />
          <GearIndicator />
          <Speedometer />
        </div>
      </div>
      <FullMap />
      <JobBoard />
      <ServiceMenu />
    </div>
  );
}
