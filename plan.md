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

## Phase 3: Data-driven delivery missions (started 2026-12-18)

Decisions: job board opens anywhere (J) · accepting parks a loaded trailer at the pickup bay (your trailer is swapped out) · no failing: lateness and damage only cut the pay, abandon any time.
Money lasts for the session only (saving is Phase 4).

### P3.1 Data and logic (pure TS, Node-tested)

- [x] `missions/cargo.ts`: 13 cargo types (mass 5–20 t, fragility, pay per km, colour), Zod-checked
- [x] `missions/economy.ts`: freight lanes (who ships what to where), Zod-checked
- [x] `world/map/routing.ts`: Dijkstra over road nodes (edges follow the sampled curves; a site's gates link across its pad); `spline.ts` now records each node's sample index
- [x] `world/map/docks.ts`: bay ↔ world poses; trailer parks 1 m from the back line
- [x] `missions/jobs.ts` (seeded board, pay and time formulas), `docking.ts` (bay fit + accuracy), `missionMachine.ts` (toPickup → hauling ⇄ detached → delivered; payout)
- [x] Checks: 506 lane routes in 28 ms, 1.1–2.3× the straight line, polyline length = route length; jobs deterministic, never to their own site; dock tolerances and yaw wrap; full state machine and payout (late cap, wrecked cargo)
- [x] Dock layout check (bay + 22 m approach on the pad, clear of buildings and other bays) found 3 bad bays: Farm bays overlapped, Harbor bay 3 approach hit a crane, Millbrook bay clipped a house. Fixed in `mapData`

### P3.2 Heavy loads

- [x] Trailer cargo mass (`setTrailerCargo`), centre of mass moves toward the load; load-sensing trailer brakes
- [x] Engine force 14 → 20 kN (20 t cargo was 0–50 in 33 s and topped out at 14 km/h on 7%)
- [x] Sim (empty / 8 / 14 / 20 t): 0–50 km/h 7.5 / 11.8 / 15.4 / 19.4 s; 7% climb top 68 / 47 / 40 / 27 km/h; stop from speed 46–52 m; hitch error 0; solo 0–50 4.0 s
- [x] Phase 2 sims at 0 and 20 t: lane change, hard braking, jackknife limiter, ramp, assisted reverse all fine; auto-latch coupling unchanged
- [x] Damage calibrated from wall crashes: Rapier reports ~0.65 MN per km/h, so threshold 2.5 MN (≈4 km/h bump); a 20 km/h head-on costs ~28% of medium-fragility cargo

### P3.3 Game wiring

- [x] `missions/missionRuntime.ts` (session: board, active job, money, guidance route, dock fit), `MissionSystem.tsx` (events + frame loop → `missionStore` at 15 Hz)
- [x] `vehicles/teleport.ts` trailer requests, `rig.loadTrailer` (swap + park on legs + set load); trailer telemetry reports upright
- [x] Events `jobAccepted` / `jobDelivered` / `jobAbandoned` with chimes; damage only counts while hauling (parked legs report the trailer's weight as contact force)

### P3.4 UI and input

- [x] `JobBoard` (J / Start): sorted by distance to pickup; mouse, arrows/W S + Enter, D-pad + A/B; menu mode stops the truck and remaps keys/D-pad
- [x] `MissionPanel` (balance, goal, distance, clock, damage), `DockGuide` (along / side / angle, "uncouple to deliver"), `DeliveryResult` (pay breakdown)
- [x] Trailer shows the cargo's name band while on a job

### P3.5 World guidance

- [x] `TargetMarker`: beam + arrow over the target (amber trailer, green bay) fading out up close; green trailer spot in the bay
- [x] Bays: back line moved to the building end, curb added
- [x] Route line, target pin and off-edge arrow on the minimap; route and pin on the full map

### P3.6 Wrap-up

- [x] Headless Chrome: board → accept (W didn't move the truck) → trailer at the quarry bay → reverse to couple → haul at 60 fps → drop in bay → "In the bay" → T → paid $2,190 + $217 parking; abandon from the board; no new console errors
- [x] typecheck, lint, format:check, build
- [ ] By hand (you): pay and time limits, backing into bays, damage feel, gamepad menu

## Phase 4: Economy + guest saves (started 2026-12-19)

Decisions (defaults, open to change): fuel and truck wear both in, and an empty tank means limp mode, never stranded · small upgrade shop at the Home Yard (no extra trucks) · light XP levels that unlock fragile and high-value cargo · no debt: services sell what you can afford.

### P4.1 Save library (`lib/save/`, no game imports)

- [x] `schema.ts`: Zod save v1 with `version` and `savedAt` (profile, truck, rig poses, missions, settings)
- [x] `migrate.ts`: `parseSave` runs migrations in order, rejects newer or malformed data and never throws
- [x] `storage.ts` adapter interface; `indexedDb.ts` (idb-keyval, key `openhaul:guest`; unreadable saves are copied to `:backup`); `index.ts`: `loadSave` / `writeSave` / `clearSave` / `peekSave`
- [x] New dependency: `idb-keyval`

### P4.2 Economy (pure TS + thin wiring)

- [x] Data: `economy/upgrades.ts` (engine, brakes, fuel tank, air-ride suspension × 3 tiers), `services.ts` (Home Yard: fuel, repair, garage; Crossroads Fuel: fuel, repair), `levels.ts` (10 levels); cargo `minLevel` (fuel drums and machinery 2, glass 3, electronics 4), and job boards only offer unlocked cargo
- [x] Logic: `fuel.ts` (burn = engine work × `fuelPerMJ` + idle), `pricing.ts` (full or partial refuel and repair quotes, XP), `modifiers.ts` (power, brake, cargo damage, limp cap)
- [x] `economyRuntime.ts` holds money, XP, level, stats, fuel, wear and upgrades. Money moved here from the mission runtime; a delivery calls `recordDelivery` before the board refreshes, so a level-up unlocks cargo straight away
- [x] `EconomySystem.tsx`: fuel burn and distance per frame (paused while the services menu is open), truck-body hits cause wear, detects the service site → `economyStore` at 15 Hz
- [x] Physics hooks: `StepOptions` gains `powerScale`, `brakeScale` and `maxSpeedKmh`; truck telemetry gains `drivePowerW`; `vehicles/playerModifiers.ts` feeds the rig each step (tuning stays the baseline). `truckImpact` now carries a `source`
- [x] Events `levelUp` and `serviceUsed`, each with a chime

### P4.3 Calibration (headless Rapier)

- [x] Fuel: real map routes driven by an autopilot at 20 t burn 12–27 MJ per haul (0.7–1.9 km); `fuelPerMJ` 2.8 → about 60–100 L per job with the pickup drive, about 6–8% of pay; a 500 L tank lasts about 5–7 jobs
- [x] No phantom wear: zero truck-body contacts while driving 5 real routes fully loaded
- [x] Limp mode: a pure power cut (even 35%) stranded a loaded truck on 5% grades. Now 0.6 power with a 20 km/h cap (drive cut only; no braking when the tank runs dry at speed): climbs 7% at 20 t at 14 km/h
- [x] Upgrade tiers at 20 t: 0–50 km/h 19.4 / 17.1 / 15.4 / 13.3 s; stopping from 80 km/h 46 / 42 / 40 / 37 m; hitch error 0
- [x] Phase 3 sims unchanged with modifiers at 1 (0–50 7.5 / 19.4 s, stop 52 / 46 m, coupling)

### P4.4 Save and load in the game (`game/save/`)

- [x] `snapshot.ts`: `captureSave` / `applySave`; drops offers or a job whose cargo, site or bay no longer exists; an off-map or underwater pose falls back to the spawn
- [x] `boot.ts`: `GameRoot` loads the save before mounting the canvas (runs once, so StrictMode is safe); a new game starts a fresh career and board; an unreadable save shows a notice
- [x] Rig restore: `teleport.requestRestore` → `rig.restoreRig` (tractor pose, then the trailer coupled silently or parked with its load); no saves until the restore has run
- [x] `SaveSystem.tsx` + `saveRuntime.ts`: saves after accept, deliver, abandon, purchases and level-up, every 30 s, when the tab is hidden or closed, and 3 s after starting; one write at a time

### P4.5 UI

- [x] Landing: Continue (money · deliveries · saved N ago) and New game (asks first, then wipes), or Play as Guest when there's no save
- [x] `ServiceMenu` (E / LB when stopped at a service site): Fuel / Repair / Garage tabs (← → or D-pad), with the price shown being the price charged; `ServicePrompt`
- [x] HUD: `TruckGauges` (fuel bar, LIMP, wear %), `CareerBadge` (balance, level, XP bar), level-up and load-notice toasts, "Saved ✓"; the job board shows the next cargo unlock
- [x] Menu mode now follows the UI store (job board or services open); Leva Economy folder (money, XP, fuel, wear, save now, wipe); `__openHaul.economy` / `economyApi` / `save`

### P4.6 Wrap-up

- [x] Node checks: save parse and reject cases, pricing (partial fill or repair, never negative money), modifiers, levels, level-gated boards (8 offers at level 1, no locked cargo), delivery pays through the economy, mid-haul capture → apply → capture identical, invalid data dropped
- [x] Headless Chrome: fresh landing → new game → accept + couple + drive → **reload restores job, clock, money, fuel, pose (0.00 m) and the coupled trailer, which drives off** → deliver (+$1,693, XP, "Saved ✓") → refuel at Crossroads Fuel (quote = charge) → repair + engine and tank upgrades at the Home Yard → limp at 19.8 km/h → landing Continue → New game wipes. 60 fps, no new console errors
- [x] typecheck, lint, format:check, build
- [ ] By hand (you): fuel use and prices, limp mode, value of the upgrades, pace of level unlocks, a reload mid-job

---

## Folder structure

```
app/
  layout.tsx, globals.css
  page.tsx, SaveMenu.tsx   landing (Continue / New game / Play as Guest)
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
              reverseAssist.ts, math.ts, spawn.ts, teleport.ts, wheelVisuals.ts, playerTelemetry.ts, playerModifiers.ts
  store/      vehicleStore.ts, trailerStore.ts, cameraStore.ts, uiStore.ts, audioStore.ts, debugStore.ts, gameStore.ts,
              missionStore.ts, economyStore.ts, saveStore.ts
  ui/         Hud.tsx, Speedometer.tsx, GearIndicator.tsx, ControlsHint.tsx, SoundStatus.tsx,
              TrailerStatus.tsx, HitchGuide.tsx, Minimap.tsx, FullMap.tsx, minimap/ (projection, renderStatic, markers),
              JobBoard.tsx, MissionPanel.tsx, DockGuide.tsx, DeliveryResult.tsx, ServiceMenu.tsx, ServicePrompt.tsx,
              TruckGauges.tsx, CareerBadge.tsx, Toasts.tsx, format.ts
  debug/      DevTools.tsx, DebugPanel.tsx, teleportTargets.ts, missionDebug.ts
  missions/   cargo.ts, economy.ts, jobs.ts, docking.ts, missionMachine.ts, missionRuntime.ts,
              MissionSystem.tsx, TargetMarker.tsx
  economy/    upgrades.ts, services.ts, levels.ts (data), fuel.ts, pricing.ts, modifiers.ts,
              economyRuntime.ts, EconomySystem.tsx
  save/       snapshot.ts, boot.ts, saveRuntime.ts, SaveSystem.tsx
  systems/    events.ts
lib/save/     schema.ts, migrate.ts, storage.ts, indexedDb.ts, index.ts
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

| Action                    | Keyboard                 | Gamepad (standard mapping)   |
| ------------------------- | ------------------------ | ---------------------------- |
| Throttle                  | W / ↑                    | RT (btn 7)                   |
| Brake / Reverse           | S / ↓                    | LT (btn 6)                   |
| Steer                     | A D / ← →                | Left stick X (deadzone 0.15) |
| Handbrake                 | Space                    | A / Cross (btn 0)            |
| Reset                     | R                        | Y / Triangle (btn 3)         |
| Next camera               | C                        | RB (btn 5)                   |
| Look around               | Mouse drag / wheel zoom  | Right stick                  |
| Horn                      | H                        | L3 (btn 10)                  |
| Mute                      | M                        | Back / Select (btn 8)        |
| Job board                 | J                        | Start (btn 9)                |
| Fuel & services (stopped) | E                        | LB (btn 4)                   |
| Menu: move / pick / close | ↑ ↓ or W S / Enter / Esc | D-pad / A / B                |
| Menu: switch tab          | ← → or A D               | D-pad left / right           |
| Couple / uncouple         | T                        | X / Square (btn 2)           |
| Reverse assist            | G                        | D-pad down (btn 13)          |
| Full map                  | N                        | D-pad up (btn 12)            |

## Notes / open questions

- Scaffolded by hand because running `create-next-app` in this folder was declined.
- `next dev` generates `AGENTS.md` (Next.js agent notes) and re-creates it if deleted.
- I can't judge how the handling feels through a browser driven by automation, so the physics values are starting points to fine-tune in Leva.
