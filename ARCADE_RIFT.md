# Rift Runner

An original arcade racer at `/arcade/rift`. You race five AI rivals over two laps of Red Mesa Canyon, a 4.2 km desert circuit. It also has a Time Trial mode against your own ghost car.

Everything runs in the browser. There is no backend state. Saves live in localStorage under `riftrunner:v1` and hold prefs, best lap with its ghost, and race/win/podium counts.

## Layout

| Path | What |
| --- | --- |
| `arcade-server/rift/config.mjs` | Every tunable: car, tyres, surfaces, drift, boost, walls, race, rivals, AI |
| `arcade-server/rift/track.mjs` | Closed Catmull-Rom spline resampled at 1 m: kerbs, curvature, AI speed profile, projection |
| `arcade-server/rift/tracks.mjs` | Track definitions (control points, elevation, canyon depth) |
| `arcade-server/rift/car.mjs` | Car physics: bicycle model, slip-angle tyres, load transfer, ABS, handbrake, assists, wall slide |
| `arcade-server/rift/ai.mjs` | Rival drivers: pure pursuit, overtaking lane changes, light catch-up |
| `arcade-server/rift/race.mjs` | Race: grid, countdown, laps, order, car contacts, wrong way, stuck reset, ghost recording |
| `components/arcade/rift/engine/world.js` | Sky and lighting, track meshes and shaders, terrain, scenery, start gantry |
| `components/arcade/rift/engine/car.js` | Procedural GT car body and instanced wheels |
| `components/arcade/rift/engine/fx.js` | Smoke, sparks, skid marks, nitro flames |
| `components/arcade/rift/engine/audio.js` | Synthesized engine, tyres, wind, turbo, kerb and pack sounds; honours the arcade mute |
| `components/arcade/rift/engine/input.js` | Keyboard, gamepad and touch input |
| `components/arcade/rift/engine/post.js` | High/Ultra post: bloom, speed blur with nitro fringe, grade |
| `components/arcade/rift/engine/game.js` | Game loop, cameras, HUD, menus, saves |
| `app/arcade/rift/` | Page, client mount and styles |

### Sky and lighting (`world.js`)
- HDRI image-based lighting, with the lower hemisphere replaced by ground bounce.
- The sun is placed at the brightest HDR pixel and casts shadows.

### Track and terrain (`world.js`)
- The road shader paints the lines, checker and racing line.
- Kerbs use a stripe shader.
- Terrain is a triplanar sand/rock blend with red strata bands.
- Instanced scan scenery is split into chunks for culling, and small props are distance-culled.

### Game loop (`game.js`)
- Cameras: chase, far chase and hood, with FOV that widens with speed and shake on hits.
- The HUD and menus are DOM.
- Dynamic resolution steps down when the frame rate drops.

## Rules
- The `arcade-server/rift/` engine is pure ESM.
  - No `Date.now`, `Math.random` or `performance.now`; a test enforces this.
  - Time moves only through `stepRace(race, input, dt)`, in fixed 120 Hz steps.
- Rendering never changes race state. The only exception is the dev `__rift.sim` hook, used for tests.
- Assets come only through `scripts/rift-assets.mjs`:
  - Poly Haven CC0, run with `NODE_USE_ENV_PROXY=1`.
  - It writes `public/rift/CREDITS.md`.
  - The car is procedural and original. Never import or imitate a real car brand or model.
- Quality tiers are Low, Medium, High and Ultra. The tier can be forced with `?q=0..3` and is saved in Settings.
  - Touch devices default to Low.
  - Low has no post and must stay Chromebook-friendly.
  - `?perf=1`, or pressing P, shows fps, draw calls and triangles.
- Controls:
  - Keyboard: W/S/A/D or the arrows; Space to drift (handbrake); Shift to boost; C camera; R reset; Esc pause.
  - Gamepad: RT/LT, the stick, A/RB to drift, X/B to boost, Start to pause.
  - Touch: drag on the left half to steer; GAS, BRAKE, DRIFT and NITRO on the right; auto-gas is on by default.
- Phones play in landscape. Portrait shows a "turn your phone" card. The page never scrolls.

## Tests
- `node --test arcade-server/tests/rift.test.mjs`: 12 tests covering:
  - purity;
  - track sanity;
  - 0–100 km/h and top speed;
  - no spins;
  - drift, boost and wall slide;
  - clean AI laps;
  - determinism, the grid hold and the ghost.
- `node scripts/rift-e2e.mjs --url <dev server>`: 33 checks covering:
  - menus, garage and settings;
  - countdown and keyboard driving;
  - pause;
  - a full race to the results screen;
  - the saved best lap and ghost, and Time Trial with the ghost;
  - phone touch pedals, steering, auto-gas and the portrait card;
  - no scrolling.

## Not done yet / not verified
- Real-device frame rates. SwiftShader runs about 1 fps on High at 1366x768. Low at phone size runs 20–60 fps even in software, but that number is not a measurement on real hardware.
- Rift gates (world switching mid-lap), more tracks, a daily track, class ghosts, and unlockable cosmetics beyond the 8 paints.
- The car is detailed for a procedural build but is not a AAA hero model. There is no interior and no damage.
