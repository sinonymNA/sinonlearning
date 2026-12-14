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
| `arcade-server/rift/race.mjs` | Race: grid, countdown, laps, order, car contacts, wrong way, stuck reset, ghost recording, slipstream, near misses, launch |
| `arcade-server/rift/tilt.mjs` | Tilt steering math (wheel angle from DeviceOrientation, dead zone, curve) |
| `arcade-server/rift/career.mjs` | Career tour: 4 cups x 3 events, star goals, cup gating (pure) |
| `components/arcade/rift/engine/formations.js` | Procedural sandstone buttes, hoodoos and boulders (merged, terrain material) |
| `components/arcade/rift/engine/world.js` | Sky and lighting, track meshes and shaders, terrain, scenery, start gantry |
| `components/arcade/rift/engine/car.js` | Car bodies (the real Car Concept model, or the procedural GT fallback) and instanced wheels |
| `components/arcade/rift/engine/carModel.js` | Loads `public/rift/cars/concept-{hi,lo}.glb`, fits its axles to the physics wheelbase, merges it per material, splits out one template wheel |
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
  - Cars: the only imported car is Khronos "Car Concept" (CC-BY 4.0, an original concept design, no real brand). The script trims hidden parts, strips every logo (plate, emblem, tyre sidewall art; the licence excludes them) and turns off the glow the plate map was driving. Never import a real car brand or model, and keep the credit in `CREDITS.md`.
  - If the car file fails to load, the procedural GT body is used instead.
  - High/Ultra use `concept-hi` (~70k tris, interior kept); Low/Medium use `concept-lo` (~15k tris) and bake the small trim parts into one vertex-coloured mesh (about 8 draws per car).
  - Pit-lane dressing (covered cars, drums, tool cart, toolbox, rims, tyre pump) is Poly Haven CC0, beside the start straight.
- Quality tiers are Low, Medium, High and Ultra. The tier can be forced with `?q=0..3` and is saved in Settings.
  - Touch devices default to Low.
  - Low has no post and must stay Chromebook-friendly.
  - `?perf=1`, or pressing P, shows fps, draw calls and triangles.
- Controls:
  - Keyboard: W/S/A/D or the arrows; Space to drift (handbrake); Shift to boost; C camera; R reset; Esc pause.
  - Gamepad: RT/LT, the stick, A/RB to drift, X/B to boost, Start to pause.
  - Touch, tilt (the default): hold the phone like a wheel. Straight is set at GO, and the CENTER button recalibrates.
    - Pedals: BRAKE/GAS on the left, NITRO/DRIFT on the right.
    - iOS asks for motion access from the Race tap.
    - Tilt needs https on real phones.
    - With no readings, the game falls back to the drag pad and says so.
  - Touch, drag pad (Settings > Steering): drag on the left half to steer; all pedals on the right.
  - Auto-gas is on by default on touch.
  - Vibration (Android only) fires on hits, kerbs and pedal presses.
- Feel mechanics (tunables in `config.mjs`):
  - `DRAFT`: slipstream.
  - `NEAR`: near miss.
  - `LAUNCH`: perfect or bogged start.
  - Scuffs are a per-car `damage` uniform in the paint shader.
- Phones play in landscape. Portrait shows a "turn your phone" card. The page never scrolls.

## Tests
- `node --test arcade-server/tests/rift.test.mjs`: 16 tests. Beyond the list below they cover slipstream, near miss, launch timing and tilt math. The original 12 covered:
  - purity;
  - track sanity;
  - 0–100 km/h and top speed;
  - no spins;
  - drift, boost and wall slide;
  - clean AI laps;
  - determinism, the grid hold and the ghost.
- `node scripts/rift-e2e.mjs --url <dev server>`: 47 checks. They now also cover tilt steering through emulated motion sensors (level, both turn directions, CENTER), the tilt pedal layout, and fallback to the drag pad. They cover:
  - menus, garage and settings;
  - countdown and keyboard driving;
  - pause;
  - a full race to the results screen;
  - the saved best lap and ghost, and Time Trial with the ghost;
  - phone touch pedals, steering, auto-gas and the portrait card;
  - no scrolling.

## Solo modes (`arcade-server/rift/modes.mjs`, tunables `BOMB`, `ELIM`, `DRIFTX`, `GETAWAY` in `config.mjs`)
- Menu > **Modes**. Rules are pure and run inside every fixed race step (`stepMode`), so they are deterministic and tested without a browser (`riftModes.test.mjs`).
- **Bomb Tag** (5 rivals): 3 s after GO the leader gets a bomb. Any touch passes it on; the last holder is immune for 1.5 s. When the fuse runs out the carrier is knocked out and the bomb re-arms on the car nearest the blast with a shorter fuse (20 s, then -2 s down to 11 s). AI carriers hunt the nearest car and ease off when it is behind them. Last car running wins.
- **Elimination** (5 rivals): each time the leader passes another half lap, the car in last place is knocked out.
- **Drift Attack** (alone, 60 s): drift zones are the real corners (curvature, at least 30 m, gold on the minimap). Zone drifts score ×2; drifts that end within 2.5 s of each other chain up to ×5; a wall or a lost drift resets the chain.
- **Getaway** (3 interceptors, head start): heat builds while an interceptor is within 9 m (fast if you are slow) and with each bump, and cools when clear. Full heat = busted; survive 90 s = escaped (+1000).
- **Daily Run**: `dailyRun(day)` picks one challenge per UTC date (a mode or a time trial, rival pace 0.97–1.03, a score goal), the same for everyone. Your best of the day is saved locally (14 days).
- Knocked-out cars stop, leave contact, slipstream and the order, and are hidden.

## Class Grand Prix (arcade room game `rift_gp`)
- The teacher adds **Class Grand Prix** to a room playlist; students join with the usual code and race two laps together.
- Server (`arcade-server/games/riftGP.mjs`, tunables `GP` in `config.mjs`):
  - `grid` phase waits until every connected device has loaded its 3D scene (`ready`), or 25 s, then sets one start time for everyone (GO 5 s later).
  - Each device runs the pure race engine for its own car and uploads `pos` samples (progress, x/z, heading, speed, its race clock) 5 times a second through `act`. Uploads have their own rate-limit bucket.
  - The referee: before GO nobody may leave the line; after it, progress can grow no faster than `vmax * slack * time + jump` (faster than any car with nitro and slipstream). Excess is clamped and counted. A client clock is never believed when it runs ahead of the server's.
  - Laps and finish times are derived on the server from accepted progress (the crossing time is interpolated between samples). Order, podium call-outs, points (place, distance for non-finishers, fastest-lap bonus) and awards are all server-side.
  - The race ends when everyone connected is home, 45 s after the winner, or at 7 minutes. Clamp counts appear only in teacher/dev views.
- Client (`components/arcade/games/RiftGP.tsx`, `engine/gp.js`, `start(root, { gp })` in `game.js`):
  - The full 3D game in Grand Prix mode: no menus or pause, countdown held on the server clock, your car painted in the colour classmates see.
  - Classmates are see-through ghosts drawn 0.35 s behind real time and smoothed between samples. All ghosts are one instanced draw call; the nearest five get name tags. Humans never collide (polling is too coarse to make contact fair).
  - After the finish, a live standings board shows until the race ends.
  - The projector and host pages show a live map with every car, the standings and the call-outs (2D canvas, no 3D).
- Lab bots drive a simple pace line through `room.act`.

## Worlds and progression (Phase 4)
- **Tracks** (`tracks.mjs`): Red Mesa Canyon (4.2 km, sunlit) and **Neon Harbor** (3.1 km city street circuit, night, tight 90° corners and a flyover). `trackDef(id)` builds the variants: `<id>:m` mirrored, `<id>:r` reversed (same start, driven the other way; rift fractions flipped), `<id>:mr` both. `LAYOUTS` = all 8. Bests and ghosts are saved per layout id. Picking a track in Menu > Track rebuilds the game in place (`start()` reboots `boot()`).
- **Rift gates** (pure, in `race.mjs`): each track lists two lap fractions (`rifts`). The player's *net* gate count decides the world: through gate 1 you cross into the other world, through gate 2 you come back, so every lap starts at home. Each forward crossing gives +0.12 nitro (`RIFT` in `config.mjs`) and a `rift` event; backing through a gate flips the world back with no reward. `race.riftCount` feeds the career.
- **Two worlds** (`world.js`, `setWorld("mesa" | "neon")`): one scene holds both looks and swaps lighting, sky, fog, surfaces and scenery at the peak of a white-violet flash.
  - Mesa: the golden-hour HDRI, canyon rock, quiver trees and bushes.
  - Neon: moonlight, reflections from the CC0 `shanghai_bund` night HDRI, a backdrop drawn in code (navy sky, violet city glow, stars), wet asphalt, and dark city ground (a `uNight` blend in the terrain shader). It adds ~300–700 instanced city blocks (lit windows, shop fronts and neon roof lines all drawn in the shader; one draw call), neon strips on both barriers, street-light poles with glow and light pools, Poly Haven wall lamps and kerbside props, and headlights (a spot light from Medium up, a light pool on every tier).
  - The rift gates are glowing arches with a shimmering portal film, visible in both worlds.
  - City tracks (`world: "neon"`) keep the terrain level near the road (`canyon.flat`).
  - Low tier: only two kinds of kerbside props, in big chunks; in our measurements the neon world never drew more than the mesa world at the same spot.
- **Car bodies** (`BODIES` in `config.mjs`; `makeCar(..., { body })`): **Rift GT** (balanced), **Dust Hatch** (light, quick steering, keeps grip and speed on dirt, lowest top speed), **Iron Comet** (highest top speed and boost, heavy, loose rear, slower launch). The renderer re-proportions the one real car per body (`BODY_LOOK`: wheelbase scale matches the physics) and adds fitted parts: a roof light pod, mud flaps and a skid plate for the hatch; a hood scoop, rear wing and side pipes for the Comet. The Grand Prix always uses the GT (fair for everyone).
- **Liveries and finishes** (`car.js`): six liveries drawn in the paint shader from the body's bounding box (stripes, side bolt, flames, checker hood, roundel, two-tone), plus chrome, matte and pearl finishes. They work on the real car and the fallback body.
- **Unlocks** (`unlocks.mjs`, pure): career stats (races, wins, podiums, laps, drift points, near misses, rift gates, trials, mode wins) are added after every run (`addRun`). Two bodies, Neon Harbor, the three layout variants, six paints and five liveries each need one stat goal. Earned by playing only: no currency, shop, random reward or real money. The results screen shows what just unlocked, or the nearest next goal. The Garage has Car, Paint and Livery tabs; locked items show the goal and progress.
- **Replay**: while racing, every car is recorded at 30 Hz (pose, steer, wheel spin, brakes, boost, which world). **Results > Replay** plays your best lap of that race with every car and cuts between chase, trackside, low front and helicopter cameras. **Menu > Watch record lap** replays your saved record lap (from the ghost, your car only).
- **Photo mode** (pause menu, results, or replay): the scene freezes. Drag to orbit, use the wheel or −/+ to zoom, and **Snap** saves a PNG.

## Downtown: city, traffic, look back (Phase 5)
- **Track** `metro` (`downtown()` in `tracks.mjs`, 3.1 km, open from the start, plus `:m/:r/:mr`): a street grid (`def.city` = grid lines every 120 m), a rise onto an elevated highway on the east side, and back down to the streets. No kerbs (`kerbs: false`); the run-off is a drivable pavement (`offroad: "sidewalk"`, surface `sidewalk` in `SURFACES`). No rift gates.
- **Traffic** (`arcade-server/rift/traffic.mjs`, tunables `TRAFFIC`/`VEHICLES` in `config.mjs`, tests `riftTraffic.test.mjs`): pure and seeded like the rest of the engine; `makeRace` adds `race.traffic` when the track has `traffic: true` (`opts.traffic: false` turns it off, the menu showroom does).
  - ~30 civilian cars (sedan, hatch, SUV, van, pickup, taxi) drive the route in lanes with IDM car following, slow for corners, change lanes round slow cars, and keep the leftmost lane mostly free as a passing lane. Near a red light they queue in their lane instead of swerving out of the line. Cars are recycled between 230 m behind and 680 m ahead of the player.
  - **Junctions** are found where the route crosses a grid street square on at ground level (11 on every layout). Each has signals: green 11 s, amber 2.5, all-red 1.2, cross green 8, amber 2, all-red 1.2, offset as a green wave. Cross traffic enters only on its green or amber, at most `crossMax` cars at once.
  - Hitting a civilian slows you, turns it into a sliding wreck that can knock into others, and it is towed 5 s later once you are 70 m away. Hard hits (closing speed > 8 m/s) are `crash` events; scraping past is a near miss. Running a red (crossing the junction centre on red) is a `redLight` event, counted in `traffic.redRuns`.
  - AI drivers (rivals and cops) look ahead for slower civilians, pick the clearest lane, and ease off when boxed in. They compare against the speed they *want*, so they don't stay stuck behind a slow car.
- **Getaway is always in Downtown**: Modes > Getaway (and a Getaway Daily Run) reboots into the city and offers Start. City tuning `GETAWAY_CITY`: the cops start 70 m back, "slow" means under 12 m/s (traffic speed), and they lock onto your line only within 30 m; further back they have to get through the traffic themselves. +100 score per red light run. In the AI balance test, a driver that uses the pavement to get round jams escapes about 9 times in 20; one that stays on the road almost never does. Hopping the curb is the skill, and the mode text says so.
- **Renderer** (`engine/city.js`, `engine/civilians.js`): instanced towers (podium, shaft and crown; glass curtain walls or punched windows in one facade shader), a far skyline ring, grid streets with lane paint, zebra crossings and junction boxes (a shader, no textures), pavements, the highway deck on pillars with sign gantries (text drawn in code), signal poles whose lamps follow `lightAt` every frame, bollards, trees, kerbside props, and parked cars. Civilian cars are generic shapes made in code (no real brands): one instanced mesh per type plus shared head/tail-light quads (brake lights glow). The interceptors get flashing red/blue light bars and a siren that gets louder as they close in.
- **LOOK BACK**: a HUD button (top right, thumb-sized on phones). A quick click or tap toggles it; holding it (or holding **B**) looks back only while held. The camera cuts to in front of the car looking back, with a REAR VIEW tag. Works in every race and mode.
- **Rear-view mirror**: a second small render (HDR target, tone-mapped and flipped like a mirror) in a frame at the top centre. Settings > Rear mirror: *Getaway (Medium+)* (default), *Always*, *Off*. Medium redraws it every other frame; Low never shows it unless forced on.
- Replays record nearby traffic too (30 Hz) and play it back. `/arcade/rift?track=metro` opens straight into Downtown (if the layout is open).

## Computers: input and graphics defaults
- **Touch controls only on phones and tablets** (`(pointer: coarse)`). A touchscreen laptop or Chromebook reports `maxTouchPoints > 1` but is driven with the keyboard. It used to get the phone layer, so auto-gas held full throttle and the lid's motion sensor steered through tilt. Now touch controls appear only once the screen is really touched, and pressing a driving key hands control back to the keyboard. `rift-e2e.mjs` checks this with an emulated touchscreen laptop with a lid sensor.
- **Gamepads** count only with the standard mapping, and only once a button or stick has moved from where it sat when first seen. This guards against devices that show up with an axis or trigger stuck off-centre.
- **Starting graphics** (`guessTier` in `game.js`): `?q=` > the player's choice in Settings > `prefs.autoTier` > the GPU's name. Phones, Chromebooks (`CrOS`) and software GL get Low; integrated graphics (most school laptops) get Medium; only a known discrete or Apple-silicon GPU gets High. Opening Settings no longer saves the auto-picked tier as a choice. `prefs.qv = 2` re-detects once for players whose old auto tier was pinned that way.
- **Running slow mid-race** (`lighten()`): when dynamic resolution is at its floor (0.6x) and a race still runs under ~36 fps for 2.5 s, the game drops one thing at a time: the rear mirror, then post-processing, then shadows, then far traffic. It says so once ("GRAPHICS LOWERED TO KEEP IT SMOOTH"). If the tier was auto-picked, the next session starts one tier lower.
- The mirror now refreshes every 3rd frame on Medium and every 2nd on High and up, with a 600 m far plane.

## Full upgrade: world art, menus, Career, race presentation
- **Rock formations** (`formations.js`): flat-topped buttes with terraced ledges, waisted hoodoos with a cap rock and half-buried boulders, built in code and drawn with the terrain material, so the same world-space strata and sand/rock blend run through them. They replace the 3-9x scaled boulder scans, which looked like faceted crates. Geometry is merged per 600 m chunk with the transform baked in, because the terrain shader works in world space and ignores instancing. Counts barely drop on Low (a few draw calls in all), so even Low has a skyline. The small scans stay near the road.
- **Contact shadow** (`car.js` `blob()`): a rounded-box falloff under the whole footprint, replacing the radial smudge. It is on every tier, so cars sit on the road even with no shadow maps.
- **Title**: a button rail (Career first), cards on the right (next Career event with its goal, the track with a drawn map and best lap, the next unlock with a progress bar) and key caps along the bottom.
- **Track menu**: one card per track with a drawn outline (`trackOutline`, built from the real spline; mirrored layouts flip it), plus four layout chips. A locked chip shakes and says how to earn it.
- **Garage** docks on the right and the camera shifts the car left (a projection offset, so the orbit is unchanged). Bodies show Speed / Accel / Grip / Drift bars from `rating` in `BODIES`. These are authored to match the tuning; they are for display only and the physics never reads them.
- **Results**: a big place number in medal colour, top-3 rows coloured, drift points (or near misses) instead of "Style points 0", the next unlock with a progress bar, and the Career block when it applies. Unlock wording uses the singular when the count is 1 (`STAT_ONE`): "1 race finished".
- **Career** (`career.mjs`, saved as `tour` in `riftrunner:v1`): 12 events in 4 cups (Dust Devils open; Neon Nights 5 stars, Rift Masters 12, Legends 20). Each event has three goals, easiest first: finish place, best lap, mode score, or Getaway survive/escape. The best stars per event are kept. An event loads its own layout through `reboot({ track, then: { career } })`, even one the Track menu has not opened, and the briefing comes back with Start. Event rival pace and laps come from the event. Targets were set from bot runs: a 0.92-0.97 pace bot wins First Light; canyon trial laps run 102-115 s at bot pace 0.85-1.0; a crude handbrake bot scores 300-1,000 in Drift Attack, so 600 / 1,500 / 3,000 are guesses that need real players. Tests: `riftCareer.test.mjs`.
- **Race presentation** (camera and real-time pacing only; the race is stepped the same way and finish times are race clock):
  - A lower-third title card during the countdown.
  - The camera sweeps from a low front three-quarter to the chase position by GO.
  - Punchier 3-2-1-GO.
  - At the finish (solo only, never in the Grand Prix): a trackside shot in letterbox, with slow motion (0.28x easing back to 1x over about 2 s) while an AI driver takes the car. Then a sliding place card, then results.

## Long Haul: truck driving and deliveries (`arcade-server/rift/haul.mjs`, tunables `HAUL` and `RIG` in `config.mjs`)
- **Route** `interstate` (`interstate()` in `tracks.mjs`, kept in `ROUTES`, not `TRACKS`, so it is never a race track and has no mirror/reverse layouts): a 7.8 km loop, Mesa Interstate. A small low-rise desert town (`def.city` with `lowrise`, traffic lights) sits at the depot; the rest is a 3-4 lane freeway through the canyon, with 3.3% grades at most and 149 m minimum freeway radius. Five stops (`def.stops`): Mesa Freight Depot, Dust Devil Truck Stop, Juniper Ranch Supply, Red Rock Quarry, Canyon View Diner. Each stop is a lay-by pad on the right, made by widening the run-off to 10 m over about 100 m; spline overshoot is clamped so the run-off never closes. Three speed cameras (`def.cams`). Limits: 50 km/h in town, 90 km/h on the freeway (`limitAt`).
- **The rig** (`RIG`, not in `BODIES`, so it is never in the garage and the Grand Prix never sees it): 8.2 t tractor with a 9-speed box, about 105 km/h top speed, slow to accelerate, long to stop, no nitro. The cargo's weight is added to it. The **trailer** is kinematic (a tractrix: the kingpin is pulled by the fifth wheel, the axle follows with no side slip), so it cuts the inside of a turn like a real one. Folding past 1.15 rad at speed is a jackknife; the cab can never fold past 1.45 rad. Traffic treats the trailer as part of the rig (`bodies()` in `traffic.mjs`, with its swept width at an angle).
- **A shift**: three jobs, chained from the depot, each one or two stops ahead, seeded (`makeJobs`). Cargo: parcels, produce, glassware, furniture, medical supplies (rush), steel, hay and feed, cut stone. Each has a weight, a fragility and a pay rate. The deadline comes from the distance (town at 8 m/s, road at 20 m/s), the cargo's rush factor and 25 s of grace. Docking: cab on the pad, trailer in, under 1 m/s for 5 s. Driving off early resets the clock on the paperwork.
- **Cargo condition** drops with cornering over 3.4 m/s², braking over 5.6 m/s², wall hits, hitting traffic, trailer scrapes (the trailer's corners are checked against the run-off at 30 Hz) and jackknifes, times the cargo's fragility. If a civilian drives into the trailer (it closed the gap faster than the rig did), the hit costs only `theirFault` (25%) of the damage. **Fines**: a speed camera over the limit + 5 km/h costs $150, a red light $100.
- **Pay** = distance x rate x condition factor (0.25 + 0.75 x condition) x timing (+15% on time, -1% per second late, floor 40%). Fines come off the total. **Stars**: 1 for delivering every load, 2 at 60% of the best possible pay, 3 at 85%. A careful legal driver (`haulPilot`, the test bot) earns 3 stars on most seeds; its occasional losses are its own trailer swinging into cars beside it on town corners.
- **Game** (`game.js`): Modes > Long Haul reboots into the Interstate (`haulGo`); `?track=interstate` opens it directly. The Interstate always opens on the Long Haul menu (Start shift, Back to racing, Settings) with a logbook card; any other mode asked for there becomes a shift. The windscreen is kept clear: no job card, minimap, speedo, limit sign or LOOK BACK (see the driver's seat below), a gold beacon over the next pad (it fades as you arrive), a HORN button (H), a VIEW button (C) and pause. Small events (load shifting, trailer scrape, camera OK, unloading, new load) are notifications on the dash phone; only DELIVERED, JACKKNIFE, CARGO RUINED and a short FINED flash cross the screen. No nitro, drift buttons or start lights. Views (VIEW or C, remembered as `prefs.haulCam`): the driver's seat (default), a high chase that sees the whole trailer, a far chase. R resets and re-hitches the trailer (`rehitch`). Results list each delivery (on time or late, condition, pay), take-home, fines, distance, the biggest cause of damage, and stars. Saved in `riftrunner:v1`: `best.modes.haul`, `best.haulStars`, `best.haul` (shifts, loads, km, earned). A completed shift counts as a mode win for unlocks.
- **The driver's seat** (`engine/cockpit.js`): a cab interior built in code and merged per material (dash, gauge binnacle with a canvas cluster (tach, speed, gear, cargo, CRUISE), a steering wheel that turns with the front wheels at a truck's slow ratio, A-pillars, headliner, visor, door panels), parented to the rig's body so it pitches and rolls with the cab. The camera sits at the driver's eye (left-hand drive) and looks a few degrees down the road; the outside mirror heads are hidden from the seat. **Door mirrors**: two HUD frames at the screen edges (`.rr-cabmir`) showing real renders from the left and right mirror positions, aimed 9 degrees outboard so the trailer's side runs down the inner edge, flipped like a mirror. Only one of the two is refreshed on a frame (Low: one every third frame at 0.75x resolution with a 260 m view; Medium every other frame; High every frame), and `lighten()` halves that rate. **The dash phone** (`engine/gps.js`, a DOM sat-nav in a cradle): the next direction from `haulNav` (turn/bend left or right, traffic light with its colour, speed camera, town ahead, your stop on the right, pull onto the pad, unloading), a heading-up map of the road with the route to the stop in blue, the lights and the stop pin, the speed against the limit, the stop, time left (LATE) and a cargo bar, plus notifications. Spoken directions use the browser's own speech synthesis (no cloud), once per instruction as it comes into range; primed inside the Start tap for iOS; a speaker button on the phone and a setting turn them off. On touch with tilt the phone sits right of the wheel; with drag steering it sits in the middle; on desktop bottom right.
- **Driving aids** (`haulAids`, pure, applied to the player's input before `stepRace`; Settings: Truck steering help / Truck cruise control): *strong* steering help holds the lane (pure pursuit on the lane centre, counted from the right edge so it survives the road narrowing into town; off a lane it holds the pad line only while pulling in to the stop, otherwise merges into the right lane); *light* only feeds in the bend's curvature; both hand the wheel straight back when the driver steers past 0.12 and pick a lane again 0.35 s after they let go. *Cruise control*: touch auto-gas with no pedal pressed (`input.read().cruise`) holds the limit minus 0.8 m/s, slows for bends (80% of the cargo's comfort), lower limits and slower traffic ahead. Red lights and the pad stay the driver's job. GAS is full throttle and BRAKE the brake, as before. Tilt steering is smoothed more for the rig (`setTiltSmoothing`).
- **Sound**: diesel engine (a low straight-six note, darker filter), air-brake hiss on stopping and docking, reverse beeper, air horn, register chime when paid, camera shutter.
- **Renderer**: `engine/truck.js` (procedural long-nose tractor merged per material plus a box trailer with an original "Mesa Freight" livery; 18 instanced wheels), `engine/haulScenery.js` (pad markings, a yard per kind of stop, approach signs at 400 m and 150 m, speed cameras with warning signs, limit signs, the beacon), and the desert branch of `buildWorld` (terrain flattened under the town and the yards, a low-rise town from `buildCity`, street lights, scenery scaled to the longer route). On Low in SwiftShader it measures about 90 draw calls and 530k triangles, in the range of the canyon on Low.
- Tests: `riftHaul.test.mjs` (15): route geometry and pads, rig speed/acceleration/braking, seeded job chains, a careful driver earns 3 stars, trailer kinematics and jackknife, docking and early undock, fragile vs sturdy cargo, speed camera and red-light fines, traffic never runs into the trailer, reset re-hitches, the civilian-at-fault rule, a phone driver with the aids (no steering except onto the pads, braking only for red lights and the stops) earns 3 stars with no speeding, the driver always has the wheel (aids hand over, pedals switch cruise off, nothing changes outside Long Haul or in the countdown), and the phone's directions (every kind appears, an instruction keeps its key as you approach). `rift-e2e.mjs` has a Long Haul section (desktop: driver's seat, mirrors, phone, clear windscreen, VIEW cycling, a full shift; phone: layout on screen with no overlaps, draw calls with the mirrors on Low, cruise holds a speed).

## Not done yet / not verified
- See `RIFT_UPGRADE_PLAN.md` for the phased plan. Phases 1–4 and the Downtown city are built.
- Long Haul's driver's seat: checked in screenshots (SwiftShader, desktop and 844x390), not on a real phone; the speech voice, the iOS speech priming and how the mirrors' cost feels on a real phone are unverified. The phone is a flat HUD widget, not a 3D object on the dash.
- Long Haul: tuned with the test pilot only (deadlines, damage rates and star lines need real players). The rig has no manual gearbox or reversing aids; reversing onto a pad is never required. Traffic does not yet give the rig extra room on town corners, so a trailer swinging into a car beside it is on the driver. Real-device frame rates on the 7.8 km route are not measured.
- Downtown: real-device frame rates, and how city Getaway feels to real players, are not verified. It was balanced with AI drivers only. The mirror costs a second render on Medium and up. Civilian cars are simple procedural shapes (no detail models) and there are no pedestrians.
- Daily Run has no class leaderboard yet: bests stay on each device (a class board would need backend state). Answer Gates (optional in the plan) are not built.
- Mode balance was tuned with AI drivers only (a 0.9-pace driver is caught in Getaway at about 24 s, a 1.02-pace driver escapes). Real players may find it harder or easier.
- Class Grand Prix has not been tried with a real class of phones on school Wi-Fi. The browser test drives one real 3D client with lab bots.
- Tilt feel on a real phone, the iOS permission prompt and real vibration have not been tested on hardware.
- Real-device frame rates. SwiftShader runs about 1 fps on High at 1366x768. Low at phone size runs 20–60 fps even in software, but that number is not a measurement on real hardware.
- Body handling was tuned with test drives by the AI and acceleration/dirt tests, not by people. Scuffs are a shader effect; there is no dented geometry.
- The neon world's look was checked in screenshots (High and Low), not on real Chromebooks or phones. Replays of the race are in memory only (not saved). A record-lap replay shows only your car (the ghost has no rivals).
- The Grand Prix still runs only on Red Mesa Canyon with the GT.
