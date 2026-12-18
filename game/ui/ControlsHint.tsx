'use client';

import { CAMERA_LABELS, useCameraStore } from '../store/cameraStore';
import { SoundStatus } from './SoundStatus';
import { useVehicleStore } from '../store/vehicleStore';

const ROWS: [string, string, string][] = [
  ['W / ↑', 'RT', 'Throttle'],
  ['S / ↓', 'LT', 'Brake / Reverse'],
  ['A D / ← →', 'L-Stick', 'Steer'],
  ['Space', 'A', 'Handbrake'],
  ['R', 'Y', 'Reset truck'],
  ['C', 'RB', 'Next camera'],
  ['Mouse drag', 'R-Stick', 'Look around'],
  ['H', 'L3', 'Horn'],
  ['T', 'X', 'Couple / uncouple'],
  ['G', 'D-pad ↓', 'Reverse assist'],
  ['N', 'D-pad ↑', 'Map'],
  ['J', 'Start', 'Job board'],
  ['E', 'LB', 'Fuel & services (stopped at a service site)'],
  ['M', 'Back', 'Mute'],
];

export function ControlsHint() {
  const gamepad = useVehicleStore((s) => s.gamepadConnected);
  const mode = useCameraStore((s) => s.mode);

  return (
    <div className="rounded-lg bg-black/45 px-3 py-2 text-xs backdrop-blur-sm">
      <div className="mb-1 flex items-center justify-between gap-4 text-white/60">
        <span>Controls</span>
        <span>
          {CAMERA_LABELS[mode]} · {gamepad ? 'Gamepad ✓' : 'Keyboard'}
        </span>
      </div>
      <table>
        <tbody>
          {ROWS.map(([key, pad, label]) => (
            <tr key={label}>
              <td className="pr-3 font-mono text-white">{gamepad ? pad : key}</td>
              <td className="text-white/70">{label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <SoundStatus />
    </div>
  );
}
