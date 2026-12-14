# Phase 1 Plan — Setup + Drivable Truck

Status legend: `[ ]` todo · `[~]` in progress · `[x]` done

## Context

The repo starts empty. Phase 1 sets up the Next.js + React Three Fiber + Rapier project and delivers a drivable low-poly truck on a test map. It also adds chase and cab cameras, a HUD, and a Leva tuning panel that only appears in development.

Nothing from Phase 2 onward (trailer, missions, saves, auth) gets built in this phase.

---

## Progress

### 1. Scaffold & tooling

- [x] Scaffolded by hand rather than with `create-next-app`, which was declined. Result: Next 16.5 App Router, Tailwind 4, ESLint, no `src/`, `@/*` alias
- [x] tsconfig: `strict: true` and `noUncheckedIndexedAccess: true`
- [x] Runtime deps: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, `zustand`, `zod`, `leva`, plus `@dimforge/rapier3d-compat` (pinned, for types)
- [x] Dev deps: `@types/three`, `prettier`, `eslint-config-prettier`, `prettier-plugin-tailwindcss`
- [x] Scripts: `dev`, `build`, `lint`, `typecheck`, `format`, `format:check`
- [x] `.prettierrc.json` and `.prettierignore`
- [x] ESLint blocks server-only imports in `game/**`: `server-only`, `next/server`, `next/headers`, `@prisma/*`, `@/app/*`
- [x] `game/missions`, `game/systems` and `lib/save` created, each with a `.gitkeep`

### 2. CLAUDE.md

- [x] Stack, folder conventions, architecture rules
- [x] Commands
- [x] Roadmap with Phases 1–7 (Phase 1 marked current)

### 3. Config & state

- [x] `game/config/tuning.ts`: Zod-checked `defaultTuning`, plus a live mutable `tuning` object
- [x] `game/config/controls.ts`: key and gamepad bindings
- [x] `game/store/vehicleStore.ts` (speed, gear, rpm, gamepadConnected), `cameraStore.ts`, `debugStore.ts`, `gameStore.ts` (ready flag)

### 4. Input

- [x] `game/input/keyboard.ts`: held keys; ignored while typing in inputs
- [x] `game/input/gamepad.ts`: polls the Gamepad API with a deadzone; reset and camera fire on button press
- [x] `game/input/actions.ts`: one-shot actions (`resetVehicle`, `toggleCamera`)
- [x] `game/input/vehicleInput.ts`: combines keyboard and gamepad into `VehicleInput`
- [x] `game/input/InputSystem.tsx`: mounts the keyboard listeners and polls the gamepad every frame

### 5. World

- [x] `Environment.tsx`: sky, fog, hemisphere light, and a sun whose shadow follows the truck
- [x] `Ground.tsx`: 1 km² fixed collider, plane, and drei shader grid
- [x] `Ramps.tsx`: six ramps (6°–20°), including a two-ramp table-top jump
- [x] `Obstacles.tsx`: fixed blocks (barriers, pillars, long wall) and three stacks of dynamic crates
- [x] `testLayout.ts`: all layout data

### 6. Truck

- [x] `TruckModel.tsx` + `Wheel.tsx`: low-poly semi-tractor (cab, chassis, tanks, stacks, fifth wheel, interior, 6 wheels)
- [x] `gearbox.ts`: automatic gearbox, 6 forward gears + R, shift hysteresis, RPM for the HUD
- [x] `truckPhysics.ts`: framework-agnostic driving logic on Rapier's raycast vehicle controller
  - [x] Throttle = engine force × gear ratio, with a soft limiter near max speed and a power cut while shifting
  - [x] Brake, then reverse once nearly stopped; auto-hold on slopes
  - [x] Speed-sensitive, rate-limited steering on the 2 front wheels
  - [x] Handbrake on the 4 rear wheels with lower rear grip
  - [x] Air drag, downforce, anti-roll assist, tunable mass, centre of mass and inertia
  - [x] Reset (R / gamepad Y): upright, keeps heading, +1.5 m, velocities cleared; auto-respawn if the truck falls off the map
- [x] `useTruckController.ts`: physics in the fixed step; wheel visuals and throttled (15 Hz) HUD updates in `useFrame`
- [x] `Truck.tsx`: rigid body with massless colliders; the 8000 kg mass comes from tuning

### 7. Camera

- [x] `CameraRig.tsx`: frame-rate-independent chase camera (position and heading smoothing, FOV widens with speed)
- [x] Cab / first-person view with a downward pitch, toggled with C or gamepad RB

### 8. HUD

- [x] `Hud.tsx`, `Speedometer.tsx` (km/h + RPM bar), `GearIndicator.tsx`, `ControlsHint.tsx` (switches to gamepad labels when a pad is connected)

### 9. Debug

- [x] `DebugPanel.tsx`: Leva folders for engine, steering, chassis, suspension, grip, stability and camera, writing straight into `tuning`
- [x] `DevTools.tsx`: loaded lazily in development only; FPS stats and physics debug toggles; buttons to reset, log tuning JSON, and restore defaults

### 10. Pages

- [x] `game/GameRoot.tsx`, `game/Scene.tsx`
- [x] `app/play/page.tsx` + `GameLoader.tsx` (client-only through `next/dynamic` with `ssr:false`, plus a loading state)
- [x] `app/page.tsx`: landing page with Play as Guest and a disabled Login

### 11. Verification

- [x] `npm run typecheck` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes
- [x] `npm run dev`: landing page → `/play` with no console errors (only upstream deprecation warnings from R3F and Rapier)
- [x] Driving, reverse, camera toggle, reset and HUD updates checked by driving the game in headless Chrome
- [x] Ramp jumps, slope hold, flip + reset checked in a headless Rapier simulation
- [ ] Pushing the crates, Leva live edits and a real gamepad: still need someone to try them by hand
- [x] About 60 fps in Chrome on Apple M5 (1280×720) while idle and while driving

### 12. Wrap-up

- [x] Summary, open questions and tuning suggestions given in chat

---

## Add-on: Sound (pulled forward from Phase 6, done 2026-12-14)

Everything is synthesized with the Web Audio API: no audio files, so no added download size or licensing issues.

- [x] `game/audio/audioBus.ts`: one AudioContext; mixer channels (engine, road, skid, effects, horn, beeper) → master → limiter
- [x] `engineSound.ts`: diesel tone at the firing frequency (rpm/60 × cylinders/2), soft-clipped and filtered; opens up with rpm and throttle; intake roar, lumpy idle, faint turbo whistle
- [x] `roadSound.ts`: tyre roll and wind that grow with speed; tyre squeal driven by sideways slip
- [x] `horn.ts`: three-note air horn (H / gamepad L3)
- [x] `effects.ts`: gear-shift clunk, air-brake hiss (on stopping and on the handbrake), impacts, reverse beeper
- [x] `truckAudio.ts`: plain TypeScript mapping from truck state to sound, plus event triggers; impacts only fire on a sharp rise in force
- [x] `AudioSystem.tsx`: unlocks on the first click or key press (browser autoplay rule), pauses while the tab is hidden, cleans up on leaving the page
- [x] Mute (M / gamepad Back); HUD sound status line; Leva "Audio" folder; volumes and thresholds in `tuning.audio`
- [x] Truck reports its state via `vehicles/playerTelemetry.ts`; impacts are sent from `onContactForce` through `systems/events.ts`
- [x] Verified: typecheck, lint and build pass; in headless Chrome the audio unlocks from the Play click, levels look sane with no clipping, mute brings output to about −90 dB, no console errors
- [x] Calibrated in the headless physics sim: chassis never touches the ground in normal driving; one impact sound per crash (crate ≈ 0.16, wall at 32 km/h ≈ 0.89); squeal starts at hard cornering
- [ ] Listen on real speakers and headphones and tune the mix in Leva (Audio folder)

## Phase 2: Trailer, 2 km world and minimap (started 2026-12-14)

Decisions: 2 km × 2 km map · trailer on a real Rapier joint (can jackknife) · reversing assist.
Full plan: approved in plan mode; summary below.

### P2.1 Trailer physics (pure TS, headless-tested)
- [ ] `vehicles/trailerPhysics.ts`: second raycast vehicle (passive wheels, brakes follow tractor, parking brake when parked, landing legs)
- [ ] `vehicles/hitch.ts`: can-couple check, snap + generic joint (roll locked, yaw and pitch free, no tractor–trailer contacts), uncouple, articulation angle, jackknife limiter
- [ ] `vehicles/rig.ts`: steps assist → truck → trailer → limiter; reset with trailer
- [ ] `tuning.trailer`, `tuning.reverseAssist`; engine and brakes retuned for a 15 t rig
- [ ] Sim: couple, tow at 80 km/h, lane change, hard braking, handbrake jackknife, ramp, uncouple, reset, solo vs coupled numbers

### P2.2 Trailer in the game
- [ ] `Trailer.tsx`, `TrailerModel.tsx`, `useRigController.ts` (replaces `useTruckController.ts`)
- [ ] Controls: T couple/uncouple (pad X), G reverse assist (pad D-down), N full map (pad D-up)
- [ ] `trailerStore` + `TrailerStatus` HUD (couple prompt, assist badge, jackknife warning)
- [ ] Chase camera pulls back when coupled; couple/uncouple clunk + hiss

### P2.3 Reverse assist
- [ ] `vehicles/reverseAssist.ts`: steer sets target trailer angle, PD controller steers the tractor, reverse speed capped
- [ ] Sim: holds straight for 30 m, reaches ±30° without jackknifing

### P2.4 World blockout (2 km)
- [ ] `world/map/mapData.ts`: road network, sites (Home Yard, Harbor, Lumber Mill, Quarry, Farm Co-op, Factory, Distribution Center, 2 towns, Fuel Stop, Proving Ground) with docks
- [ ] `world/map/spline.ts`, `terrain.ts` (heightfield with roads and pads stamped in), `scatter.ts` (trees)
- [ ] `Terrain.tsx` (heightfield collider + chunked meshes), `Roads.tsx`, `Sites.tsx`, `Trees.tsx`, `ProvingGround.tsx`
- [ ] Spawn at Home Yard with a parked trailer; fall reset to Home Yard; fog for the bigger map
- [ ] Sim: heightfield raycast matches `heightAt`; road grades ≤ 7%

### P2.5 Minimap
- [ ] `ui/minimap/renderStatic.ts` (static map layer, mirrored X), `Minimap.tsx` (heading-up, speed zoom), `FullMap.tsx` (N)

### P2.6 Wrap-up
- [ ] CLAUDE.md (Phase 2 current, folders, physics notes), controls hint, this checklist
- [ ] typecheck, lint, build, format:check
- [ ] Headless Chrome: no console errors, screenshots, scripted couple + drive, 60 fps at spawn / highway / site
- [ ] By hand (you): towing and reversing feel, gamepad, Leva trailer edits

---

## Folder structure

```
app/
  layout.tsx, globals.css
  page.tsx                 landing
  play/page.tsx            client-only game loader
game/
  GameRoot.tsx, Scene.tsx
  config/tuning.ts
  config/controls.ts
  audio/      audioBus.ts, noise.ts, engineSound.ts, roadSound.ts, horn.ts, effects.ts, truckAudio.ts, AudioSystem.tsx
  input/      keyboard.ts, gamepad.ts, actions.ts, vehicleInput.ts, InputSystem.tsx
  world/      testLayout.ts (data)
  world/      Ground.tsx, Ramps.tsx, Obstacles.tsx, Environment.tsx
  vehicles/   Truck.tsx, TruckModel.tsx, Wheel.tsx, useTruckController.ts, truckPhysics.ts, gearbox.ts, CameraRig.tsx
  store/      vehicleStore.ts, cameraStore.ts, debugStore.ts, gameStore.ts
  ui/         Hud.tsx, Speedometer.tsx, GearIndicator.tsx, ControlsHint.tsx
  debug/      DevTools.tsx, DebugPanel.tsx
  missions/   (empty)
  systems/    (empty)
lib/save/     (empty)
CLAUDE.md  plan.md  .prettierrc  eslint.config.mjs
```

## Key decisions

- **Physics:** Rapier's built-in raycast vehicle controller (`world.createVehicleController`). It gives arcade-friendly suspension and grip and is cheap to run. 2 front wheels steer; the 4 rear wheels drive and take the handbrake.
- **Steering at speed:** the maximum steering angle shrinks as speed rises, `lerp(steerLow, steerHigh, speed/maxSpeed)`, and the wheels ease toward the target angle at `steerRate`.
- **State:** `useFrame` only touches refs and mutates objects directly, with no React setState. The HUD reads from Zustand using narrow selectors.
- **Tuning:** every value lives in `tuning.ts`. Leva writes straight into the live `tuning` object, so tweaking a value doesn't re-render the scene.
- **TypeScript:** pinned to `~6.0` (and ESLint to 9) because `eslint-config-next@16.5` requires TS `<6.1`.
- **Rapier quirk:** the wheel brake value is an impulse per step, so `stepTruck` converts with `force * dt`.

## Controls

| Action          | Keyboard  | Gamepad (standard mapping)   |
| --------------- | --------- | ---------------------------- |
| Throttle        | W / ↑     | RT (btn 7)                   |
| Brake / Reverse | S / ↓     | LT (btn 6)                   |
| Steer           | A D / ← → | Left stick X (deadzone 0.15) |
| Handbrake       | Space     | A / Cross (btn 0)            |
| Reset           | R         | Y / Triangle (btn 3)         |
| Camera toggle   | C         | RB (btn 5)                   |
| Horn            | H         | L3 (btn 10)                  |
| Mute            | M         | Back / Select (btn 8)        |

## Notes / open questions

- Scaffolded by hand because running `create-next-app` in this folder was declined.
- `next dev` generates `AGENTS.md` (Next.js agent notes) and re-creates it if deleted.
- I can't judge how the handling feels through a browser driven by automation, so the physics values are starting points to fine-tune in Leva.
