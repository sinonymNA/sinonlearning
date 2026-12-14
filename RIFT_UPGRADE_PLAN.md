# Rift Runner upgrade plan

**Goal:** turn Rift Runner from a cool solo demo into the game a class begs to play. The real gap is having other people to race, so phases are ordered by fun per hour of work, not by graphics.

Status key: [x] done and verified, [ ] not done.

## Phase 1: Tilt steering and feel (done)
- [x] **Tilt steering.**
  - Hold the phone like a wheel, in either landscape direction and at any lean-back angle.
  - The math is pure and unit-tested in `arcade-server/rift/tilt.mjs`. It uses orientation angles, not raw accelerometer values, so iOS and Android agree.
  - "Straight" is set automatically at GO, capped at 12° (that cap guards against grabbing the phone mid-turn).
  - A CENTER button lets you pick any comfortable hold up to 40°.
  - Dead zone, response curve, smoothing, and a sensitivity setting (Low, Normal, High).
  - It is the default on touch devices, and Drag pad stays available in Settings.
  - If motion access is refused or no readings arrive, the game switches to drag steering and says so.
  - Layout: BRAKE/GAS go to the left thumb and NITRO/DRIFT to the right. There's a tilt bar under the timer.
- [x] **Slipstream:** tucked behind a car you get less drag and slowly charge nitro, with a SLIPSTREAM callout.
- [x] **Near miss:** passing a car close beside it, untouched, gives +50 points, a nitro top-up and a whoosh.
- [x] **Perfect start:** pressing the gas in the last 0.45 s of the countdown gives a nitro top-up and a launch kick. Holding it from too early gives a bogged start.
- [x] **Sound:** gear-shift pops, and backfire crackle with an exhaust flash on lift-off.
- [x] **Vibration:** on wall hits, bumps, kerbs and pedal presses, with a setting to turn it off. Works on Android only; iPhones do not allow web vibration.
- [x] **Scuffs:** scratches and grime build up on each car from wall hits and contact.
- [ ] **Not verified:** the feel of tilt on a real phone, real iOS permission prompts, and real vibration. These need a person holding a phone, and tuning may follow.

## Phase 2: Class Grand Prix (built: see ARCADE_RIFT.md)
- **Setup:** the teacher opens a room, students join with the usual code, and everyone races the same track at once.
- **Projector:** a live map with every dot, a standings ticker and overtake call-outs.
- **How it works:**
  - Each device drives its own car and sends its position about 8 times a second.
  - Other players render as smoothed see-through ghosts slightly behind real time.
  - This is needed because the host has no WebSockets, only polling. With polling, human-to-human contact would look glitchy, so humans don't collide with each other; bots stay solid.
- **Server:**
  - The room pattern holds the authoritative positions and results.
  - Lap times and speeds get sanity checks.
  - Chat is presets only.

## Phase 3: Modes (built except Answer Gates and a class Daily leaderboard: see ARCADE_RIFT.md)
1. **Bomb:** one car carries a ticking bomb, and a bump passes it on.
2. **Elimination:** last place is out at every sector gate.
3. **Drift Attack:** 60 seconds of scored drift zones with multipliers.
4. **Getaway:** bot pursuers try to box you in, and you survive by staying ahead.
5. **Daily Run:** one seeded challenge per day, with a class leaderboard.
6. **Answer Gates (optional):** three lanes with answers from class content sets; the correct lane gives a boost.

## Phase 4: World and progression (built: see ARCADE_RIFT.md)
- **Rift gates:** passing a gate mid-lap switches the world (for example, canyon to a neon night city). Start with one new world.
- **Tracks:** a second track, plus mirrored and reversed layouts.
- **Car bodies:** three procedural bodies (GT, rally hatch, muscle), each with its own handling.
- **Unlocks:** more paints and decals, earned by playing only. No random rewards and no real money.
- **Photo mode** and a replay of your best lap.
- [x] Built: Neon Harbor + mirror/reverse layouts (8), rift gates switching between the sunlit canyon and a neon night city, three bodies with their own handling, six liveries and three finishes, earn-only unlocks, best-lap replay with camera cuts, and photo mode with PNG snaps. Covered by `riftWorld.test.mjs` (7 tests) and the Phase 4 section of `rift-e2e.mjs`.
- [ ] Not verified: real-device frame rates in the neon world, and how the bodies feel to real players.

## Phase 5: Downtown (built: see ARCADE_RIFT.md)
- A city track with skyscrapers, a street grid, an elevated highway, traffic lights and civilian traffic; Getaway always runs there.
- LOOK BACK button (click toggles, hold or B for a quick look) and a rear-view mirror.
- [x] Built and covered by `riftTraffic.test.mjs` and the city sections of `rift-e2e.mjs`.
- [ ] Not verified: real-device fps downtown, real players' feel of city Getaway.

## Deliberately skipped for now
- More graphics polish before multiplayer exists.
- Solid real-time human-to-human collisions (would need WebSockets).
