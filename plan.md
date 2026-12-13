# Phase 1 Plan — Setup + Drivable Truck

Status legend: `[ ]` todo · `[~]` in progress · `[x]` done

## Context
The repo starts empty. Phase 1 sets up the Next.js + React Three Fiber + Rapier project and delivers a drivable low-poly truck on a test map. It also adds chase and cab cameras, a HUD, and a Leva tuning panel that only appears in development.

Nothing from Phase 2 onward (trailer, missions, saves, auth) gets built in this phase.

---

## Progress

### 1. Scaffold & tooling
- [ ] Scaffold the project with `create-next-app`: TypeScript, App Router, Tailwind, ESLint, no `src/` folder, `@/*` alias
- [ ] tsconfig: `strict: true` and `noUncheckedIndexedAccess: true`
- [ ] Install runtime deps: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, `zustand`, `zod`, `leva`
- [ ] Install dev deps: `@types/three`, `prettier`, `eslint-config-prettier`, `prettier-plugin-tailwindcss`
- [ ] Add scripts: `dev`, `build`, `lint`, `typecheck`, `format`
- [ ] Add `.prettierrc`
- [ ] ESLint: block `server-only`, `next/server`, `next/headers` and `@prisma/*` imports inside `game/**`
- [ ] Create the empty folders `game/missions`, `game/systems` and `lib/save`, each with a `.gitkeep`

### 2. CLAUDE.md
- [ ] Record the stack, folder conventions and architecture rules
- [ ] List the commands (dev / lint / typecheck / format)
- [ ] Add the Roadmap with Phases 1–7, with Phase 1 marked as current

### 3. Config & state
- [ ] `game/config/tuning.ts`: every tunable value lives here, checked by a Zod schema, with a mutable `tuningRef`
- [ ] `game/store/vehicleStore.ts`: speed, gear, rpm, throttle
- [ ] `game/store/cameraStore.ts`: `'chase' | 'cab'`

### 4. Input
- [ ] `game/input/keyboard.ts`: WASD, arrow keys, Space, R and C
- [ ] `game/input/gamepad.ts`: Gamepad API polling with a deadzone
- [ ] `game/input/useVehicleInput.ts`: combine keyboard and gamepad into `{ throttle, brake, steer, handbrake }`

### 5. World
- [ ] `game/world/Environment.tsx`: lights, sky, fog, one shadow-casting light
- [ ] `game/world/Ground.tsx`: large fixed collider with a grid texture
- [ ] `game/world/Ramps.tsx`: several angled ramps
- [ ] `game/world/Obstacles.tsx`: fixed boxes plus some movable boxes

### 6. Truck
- [ ] `game/vehicles/TruckModel.tsx`: low-poly chassis, cab and 6 wheels
- [ ] `game/vehicles/gearbox.ts`: automatic gearbox with 6 forward gears and R, plus RPM
- [ ] `game/vehicles/useTruckController.ts`: uses Rapier's raycast vehicle controller to drive:
  - [ ] Throttle, using the engine force × gear ratio, cut off at max speed
  - [ ] Brake, switching to reverse when the truck is nearly stopped
  - [ ] Speed-sensitive, smoothed steering on the 2 front wheels
  - [ ] Handbrake on the rear wheels, with lower rear grip
  - [ ] Damping and an anti-roll force, to keep it forgiving like an arcade game
  - [ ] R / gamepad Y resets the truck: upright, lifted 2 m, velocities cleared
  - [ ] Wheel meshes follow the suspension, steering and wheel spin
  - [ ] HUD values go to Zustand at about 15 Hz, and only when they change
- [ ] `game/vehicles/Truck.tsx`: rigid body (~8000 kg, low centre of mass) holding the controller and the model

### 7. Camera
- [ ] `game/vehicles/CameraRig.tsx`: smooth chase camera whose smoothing doesn't depend on frame rate (`1 - exp(-k·dt)`)
- [ ] Cab / first-person camera, toggled with C or gamepad RB

### 8. HUD
- [ ] `game/ui/Hud.tsx` overlay
- [ ] `Speedometer.tsx` (km/h)
- [ ] `GearIndicator.tsx`
- [ ] `ControlsHint.tsx`

### 9. Debug
- [ ] `game/debug/DebugPanel.tsx`: Leva controls that write into `tuningRef`; development only
- [ ] FPS counter (drei `<Stats>`), switched on with a Leva checkbox

### 10. Pages
- [ ] `game/GameRoot.tsx` and `game/Scene.tsx`: Canvas, Physics and scene composition
- [ ] `app/play/page.tsx`: loads the game client-only with `dynamic(..., { ssr: false })` and shows a loading state
- [ ] `app/page.tsx`: landing page with "Play as Guest" (goes to `/play`) and "Login" (disabled, "coming soon")

### 11. Verification
- [ ] `npm run typecheck` passes
- [ ] `npm run lint` passes
- [ ] `npm run build` passes
- [ ] `npm run dev`: landing page goes to `/play` with no console errors
- [ ] Driving works: ramps, pushing boxes, reset (R), camera toggle (C), HUD updates
- [ ] Leva changes take effect while driving
- [ ] Runs at about 60 fps on a normal laptop

### 12. Wrap-up
- [ ] Summarise what was built
- [ ] List what I was unsure about
- [ ] Suggest physics values to tune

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
  input/      keyboard.ts, gamepad.ts, useVehicleInput.ts
  world/      Ground.tsx, Ramps.tsx, Obstacles.tsx, Environment.tsx
  vehicles/   Truck.tsx, TruckModel.tsx, useTruckController.ts, gearbox.ts, CameraRig.tsx
  store/      vehicleStore.ts, cameraStore.ts
  ui/         Hud.tsx, Speedometer.tsx, GearIndicator.tsx, ControlsHint.tsx
  debug/      DebugPanel.tsx
  missions/   (empty)
  systems/    (empty)
lib/save/     (empty)
CLAUDE.md  plan.md  .prettierrc  eslint.config.mjs
```

## Key decisions
- **Physics:** Rapier's built-in raycast vehicle controller (`world.createVehicleController`). It gives arcade-friendly suspension and grip and is cheap to run. 2 front wheels steer; the 4 rear wheels drive and take the handbrake.
- **Steering at speed:** the maximum steering angle shrinks as speed rises, `lerp(steerLow, steerHigh, speed/maxSpeed)`, and the wheels ease toward the target angle at `steerRate`.
- **State:** `useFrame` only touches refs and mutates objects directly, with no React setState. The HUD reads from Zustand using narrow selectors.
- **Tuning:** every value lives in `tuning.ts`. Leva writes straight into `tuningRef`, so tweaking a value doesn't re-render the scene.
- **TypeScript:** keep the version `create-next-app` installs. If TS 7 doesn't work with Next 16, pin TS 5.x and note it here.

## Controls
| Action | Keyboard | Gamepad (standard mapping) |
|---|---|---|
| Throttle | W / ↑ | RT (btn 7) |
| Brake / Reverse | S / ↓ | LT (btn 6) |
| Steer | A D / ← → | Left stick X (deadzone 0.15) |
| Handbrake | Space | A / Cross (btn 0) |
| Reset | R | Y / Triangle (btn 3) |
| Camera toggle | C | RB (btn 5) |

## Notes / open questions
- `create-next-app` refuses to run in a folder with unexpected files, and this `plan.md` counts as one. While scaffolding, move `plan.md` out of the folder and back afterwards, or scaffold another way.
- I can't judge how the handling feels through a browser driven by automation, so the physics values are starting points to fine-tune in Leva.
