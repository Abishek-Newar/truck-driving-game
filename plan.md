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

- [x] `vehicles/trailerPhysics.ts`: second raycast vehicle (passive wheels, brakes follow tractor, parking brake when parked, landing legs)
- [x] `vehicles/hitch.ts`: can-couple check, snap + generic joint (roll locked, yaw and pitch free, no tractor–trailer contacts), uncouple, articulation angle, jackknife limiter
- [x] `vehicles/rig.ts`: steps assist → truck → trailer → limiter; reset with trailer
- [x] `tuning.trailer`, `tuning.reverseAssist`; engine force 9000 → 14000 N; overspeed brake (retarder) holds the speed caps
- [x] Sim: couple, tow at 80 km/h, lane change, hard braking, handbrake jackknife, ramp, uncouple, reset, solo vs coupled numbers
  - coupled 0–50 km/h 11.2 s, top 86 km/h, stop from top 5.2 s · solo 0–50 5.6 s, top 97
  - couple from a 0.79 m offset: no yank, hitch error 0 throughout (ramps, jackknife, reset)
  - lane change at 70: peak 7° articulation, settles in about 2.5 s · straight braking from 80: no jackknife
  - handbrake turn at 55: jackknife caught at about 91°
  - gotcha: `Collider.setEnabled(false)` left the raised legs dragging on the ground; they now switch to an empty collision group

### P2.2 Trailer in the game

- [x] `Trailer.tsx`, `TrailerModel.tsx`, `PlayerRig.tsx`, `useRigController.ts` (replaces `useTruckController.ts`), `wheelVisuals.ts`, `spawn.ts`
- [x] Controls: T couple/uncouple (pad X), G reverse assist (pad D-down), N full map (pad D-up)
- [x] `trailerStore` + `TrailerStatus` HUD (couple prompt, assist badge, jackknife warning)
- [x] Chase camera pulls back when coupled; couple/uncouple clunk + hiss; Leva Trailer and Reverse assist folders
- [x] Browser check: creep back → prompt → T couples → tow at 60 fps → assisted reverse (tail goes left on A, capped 9 km/h) → T uncouples; no new console errors

### P2.3 Reverse assist

- [x] `vehicles/reverseAssist.ts`: steer sets target trailer angle, PD controller steers the tractor, reverse speed capped
- [x] Sim: corrects a 3.6° error and holds straight for 40 m; reaches ±30° exactly; left input swings the trailer's tail to the tractor's left. Without the assist the trailer jackknifes within 10–27 m

### P2.4 World blockout (2 km)

- [x] `world/map/mapData.ts`: road network, sites (Home Yard, Harbor, Lumber Mill, Quarry, Farm Co-op, Factory, Distribution Center, 2 towns, Fuel Stop, Proving Ground) with docks
- [x] `world/map/spline.ts`, `terrain.ts` (heightfield with roads and pads stamped in), `scatter.ts` (trees)
- [x] `Terrain.tsx` (heightfield collider + 10 × 10 chunk meshes), `Roads.tsx`, `Sites.tsx`, `Trees.tsx` (4115 instanced trees with trunk colliders), `ProvingGround.tsx`, `Water.tsx`
- [x] Spawn at Home Yard with a parked trailer; falling out or into the sea respawns at Home Yard; fog 250–950 m; dev teleport buttons (Leva → Teleport)
- [x] Sim: heightfield raycast matches `heightAt` to 0.0001 m; road grades ≤ 7%; map builds in about 50 ms
  - gotchas: Rapier heightfield is column-major with rows along Z, and splits cells along the (i+1, j)–(i, j+1) diagonal
  - gotcha: colliders created directly in Rapier crashed on React dev double-mount (stale handle after the library recreates its world), so all world colliders are `@react-three/rapier` components
- [x] Browser: 60 fps at spawn, harbor, distribution, Ashford, quarry, proving ground, lumber mill and on the highway at 82 km/h; no console errors

### P2.5 Minimap

- [x] `ui/minimap/renderStatic.ts` (shaded terrain, sea, pads, roads drawn once, mirrored X), `projection.ts`, `markers.ts`
- [x] `Minimap.tsx`: heading-up, zoom eases out with speed (260 → 560 m), trailer marker, N on the rim; own rAF loop reading telemetry
- [x] `FullMap.tsx` (N / D-pad up): north-up map with site names, legend, player and trailer
- [x] Browser: minimap and full map at 60 fps; turning left swings the map correctly

### P2.6 Wrap-up

- [x] CLAUDE.md (Phase 2 current, folders, trailer/world notes, rule 10), controls hint, this checklist
- [x] typecheck, lint, build, format:check
- [x] Headless Chrome: no console errors, screenshots, scripted couple + drive, 60 fps at spawn / highway / site; leaving /play while coupled and coming back is clean
- [ ] By hand (you): towing and reversing feel, gamepad, Leva trailer edits

### P2.7 Playtest fixes (2026-12-15)

- [x] Coupling: holding S overshot the 0.9 m / 5 km/h window. Now the fifth wheel **auto-latches** when you reverse into the kingpin lined up within 0.5 m (up to 20 km/h, momentum shared, so it clunks and slows you); re-arms after pulling 1.5 m away. `HitchGuide` HUD shows distance and a left/right alignment bar
  - sim: held full reverse couples (17.9 → 9.3 km/h on the clunk), also at 0.3–0.4 m offsets; 1 m off doesn't latch; no re-latch right after uncoupling
- [x] Cameras: C cycles chase → close chase → cab → top-down; mouse drag / right stick looks around (orbit outside, head turn in the cab) and recentres after 1.5 s; mouse wheel zooms
- [x] Cab side mirrors: rear-facing cameras at the mirror mounts render to textures (alternate frames), shown as flipped mirror panels; 60 fps in every camera
- [x] Roads disappearing: the terrain stamp copied heights from the first road segment in reach, up to 10 m along a slope, burying 39% of the road surface. Now nearest segment per road, heights blended across roads at junctions, ribbons follow the terrain surface with a settle pass (min 3 cm clearance everywhere, max float 13 cm)
- [x] Millbrook and the Quarry overlapped the highway: moved 25 m west and 30 m north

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
  world/      WorldMap.tsx, Terrain.tsx, Roads.tsx, Sites.tsx, Trees.tsx, Water.tsx, ProvingGround.tsx,
              Ramps.tsx, Obstacles.tsx, Environment.tsx, spawn.ts, testLayout.ts (proving-ground data)
  world/map/  mapData.ts (data), noise.ts, spline.ts, baseTerrain.ts, network.ts, terrain.ts,
              colliders.ts, terrainMesh.ts, roadMesh.ts, scatter.ts, index.ts (getWorldMap)
  vehicles/   PlayerRig.tsx, useRigController.ts, Truck.tsx, TruckModel.tsx, Trailer.tsx, TrailerModel.tsx,
              Wheel.tsx, CameraRig.tsx, truckPhysics.ts, gearbox.ts, trailerPhysics.ts, hitch.ts, rig.ts,
              reverseAssist.ts, math.ts, spawn.ts, teleport.ts, wheelVisuals.ts, playerTelemetry.ts
  store/      vehicleStore.ts, trailerStore.ts, cameraStore.ts, uiStore.ts, audioStore.ts, debugStore.ts, gameStore.ts
  ui/         Hud.tsx, Speedometer.tsx, GearIndicator.tsx, ControlsHint.tsx, SoundStatus.tsx,
              TrailerStatus.tsx, Minimap.tsx, FullMap.tsx, minimap/ (projection, renderStatic, markers)
  debug/      DevTools.tsx, DebugPanel.tsx, teleportTargets.ts
  missions/   (empty)
  systems/    events.ts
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

| Action            | Keyboard                | Gamepad (standard mapping)   |
| ----------------- | ----------------------- | ---------------------------- |
| Throttle          | W / ↑                   | RT (btn 7)                   |
| Brake / Reverse   | S / ↓                   | LT (btn 6)                   |
| Steer             | A D / ← →               | Left stick X (deadzone 0.15) |
| Handbrake         | Space                   | A / Cross (btn 0)            |
| Reset             | R                       | Y / Triangle (btn 3)         |
| Next camera       | C                       | RB (btn 5)                   |
| Look around       | Mouse drag / wheel zoom | Right stick                  |
| Horn              | H                       | L3 (btn 10)                  |
| Mute              | M                       | Back / Select (btn 8)        |
| Couple / uncouple | T                       | X / Square (btn 2)           |
| Reverse assist    | G                       | D-pad down (btn 13)          |
| Full map          | N                       | D-pad up (btn 12)            |

## Notes / open questions

- Scaffolded by hand because running `create-next-app` in this folder was declined.
- `next dev` generates `AGENTS.md` (Next.js agent notes) and re-creates it if deleted.
- I can't judge how the handling feels through a browser driven by automation, so the physics values are starting points to fine-tune in Leva.
