// RIFT RUNNER tunables. Everything the handling, AI and scoring depend on lives here (SI units: m, s, kg, N, W).
export const STEP = 1 / 120; // fixed physics step
export const G = 9.81;

export const CAR = {
  mass: 1250,
  inertia: 1900, // yaw moment of inertia
  a: 1.22, // centre of mass -> front axle
  b: 1.38, // centre of mass -> rear axle
  cgHeight: 0.42,
  halfWidth: 0.98,
  halfLength: 2.2,
  power: 285000, // rear-wheel drive
  boostPower: 470000,
  maxDrive: 10500, // traction-limited launch force cap before tyres
  drag: 0.58, // F = drag * v^2  -> top speed ~ 78 m/s (280 km/h)
  boostDrag: 0.44,
  rolling: 14, // F = rolling * v
  brake: 15500,
  reverse: 4200,
  maxReverse: 9,
  maxSteer: 0.56, // radians at standstill
  steerFade: 8, // steering lock fades with speed: maxSteer / (1 + v / steerFade)
  steerRate: 4.2, // rad/s the wheel can turn
  grip: 1.32, // tyre friction on asphalt (arcade-high)
  peakSlip: 0.13, // slip angle (rad) of peak lateral grip
  shape: 1.32, // > 1 = grip falls after the peak (drifty); 1 = flat
  rearGrip: 1.1, // wider rear tyres: a touch of understeer at the limit keeps it predictable
  downforce: 1.1, // N per (m/s)^2
  esc: 12, // yaw damping (1/s) beyond the steering's intent in normal driving
  escDrift: 2.2, // ... while a drift is going
  handbrakeGrip: 0.42, // rear lateral grip while the handbrake is pulled
  handbrakeForce: 5200,
  traction: 0.82, // traction control: share of rear grip available for drive (normal driving)
  driftTraction: 0.97, // while drifting, let the rear spin to hold the slide
  countersteer: 0.55, // auto countersteer assist (fraction of body slip fed back into the front wheels)
  spinGuard: 0.62, // body slip (rad) above which a corrective yaw torque kicks in
  gears: [0, 3.2, 2.2, 1.65, 1.3, 1.06, 0.88], // for sound and HUD only
  final: 3.7,
  wheelRadius: 0.34,
  idleRpm: 950,
  redline: 7800,
};

// Car bodies: each one overrides a few CAR values. Earned in the garage (unlocks.mjs); the Grand Prix always uses "gt".
// rally: light and agile, the best on dirt, lower top speed. muscle: big power and weight, loose rear, slower to turn in.
export const BODIES = {
  gt: { id: "gt", name: "Rift GT", blurb: "Balanced. Fast and planted.", rating: { speed: 7, accel: 7, grip: 8, drift: 5 } },
  rally: {
    id: "rally",
    name: "Dust Hatch",
    blurb: "Light and nimble. Keeps its speed on dirt.",
    rating: { speed: 5, accel: 8, grip: 9, drift: 6 }, // garage bars only (1-10), authored to match the tuning below
    mass: 1080,
    inertia: 1500,
    a: 1.12,
    b: 1.28,
    power: 250000,
    boostPower: 420000,
    drag: 0.64,
    maxSteer: 0.62,
    steerRate: 5.2,
    grip: 1.36,
    rearGrip: 1.04,
    handbrakeGrip: 0.36,
    esc: 10,
    surfaces: { asphalt: { grip: 1, drag: 0, id: 0 }, kerb: { grip: 0.98, drag: 3, id: 1 }, dirt: { grip: 0.9, drag: 110, id: 2 } },
  },
  muscle: {
    id: "muscle",
    name: "Iron Comet",
    blurb: "Top speed and a huge boost. Loose rear, built to slide.",
    rating: { speed: 9, accel: 8, grip: 5, drift: 9 },
    mass: 1460,
    inertia: 2350,
    a: 1.3,
    b: 1.45,
    power: 340000,
    boostPower: 540000,
    maxDrive: 14500,
    drag: 0.6,
    grip: 1.25,
    rearGrip: 1.0,
    traction: 0.8,
    steerRate: 3.7,
    esc: 9,
    escDrift: 1.7,
    downforce: 0.8,
  },
};
// Long Haul's tractor unit (not in the garage: BODIES is the garage list). The trailer is not simulated with tyres; it
// follows the hitch kinematically (haul.mjs), and the cargo's weight is added to this mass when it is loaded.
export const RIG = {
  id: "rig",
  name: "Hauler",
  blurb: "Tractor unit and a box trailer.",
  mass: 8200,
  inertia: 42000,
  a: 1.7,
  b: 2.1,
  cgHeight: 1.0,
  halfWidth: 1.25,
  halfLength: 3.1,
  power: 340000, // top speed ~106 km/h
  boostPower: 340000,
  maxDrive: 26000,
  drag: 8,
  boostDrag: 8,
  rolling: 150,
  brake: 52000,
  reverse: 14000,
  maxReverse: 5,
  maxSteer: 0.6,
  steerFade: 7,
  steerRate: 2.2,
  grip: 1.0,
  peakSlip: 0.11,
  shape: 1.1,
  rearGrip: 1.1,
  downforce: 0,
  esc: 16,
  escDrift: 16,
  handbrakeGrip: 0.85,
  handbrakeForce: 26000,
  traction: 0.85,
  driftTraction: 0.85,
  countersteer: 0.35,
  spinGuard: 0.35,
  gears: [0, 11.4, 5.7, 3.8, 2.86, 2.29, 1.9, 1.63, 1.43, 1.27], // nine-speed box (sound and HUD only)
  final: 3,
  shift: 12, // km/h per gear
  wheelRadius: 0.52,
  idleRpm: 600,
  redline: 2100,
};
export const bodySpec = (id) => {
  const b = BODIES[id] ?? (id === "rig" ? RIG : null);
  return { ...CAR, ...(b ?? BODIES.gt), id: b ? id : "gt" };
};

// Surface by lateral band. grip multiplies tyre friction, drag adds rolling resistance (N per m/s).
export const SURFACES = {
  asphalt: { grip: 1, drag: 0, id: 0 },
  kerb: { grip: 0.94, drag: 6, id: 1 },
  dirt: { grip: 0.7, drag: 260, id: 2 },
  sidewalk: { grip: 0.92, drag: 45, id: 3 }, // city tracks: the run-off is a pavement, not sand
};
export const KERB = 1.1; // kerb width outside the asphalt edge
export const KERB_CURVE = 0.006; // kerbs only where |curvature| exceeds this (1/m)

export const DRIFT = {
  minSlip: 0.16, // body slip angle (rad) that counts as drifting
  endSlip: 0.08,
  minSpeed: 13,
  grace: 0.45, // seconds below endSlip before a drift is banked
  points: 4.2, // score per (m/s * rad) per second
  boostGain: 0.0034, // boost meter per point
};
export const BOOST = { start: 0.35, burn: 0.3, max: 1, thrust: 5200 };

// Slipstream: tucked in behind a car (within range, close to its line) cuts drag and slowly charges nitro.
export const DRAFT = { min: 2.5, range: 30, lane: 1.8, drag: 0.4, charge: 0.06 };
// Near miss: passing a car (or being passed) this close without touching it.
export const NEAR = { lateral: 2.7, minRel: 3, boost: 0.08, points: 50, clean: 0.6 };
// Launch: press the gas in the last `window` seconds of the countdown for a perfect start; holding it from early bogs.
export const LAUNCH = { window: 0.45, boost: 0.25, kick: 5, early: 1.2 };

// Rift gates: driving through one flips the world and tops up the nitro.
export const RIFT = { boost: 0.12 };
export const WALL = { restitution: 0.18, scrape: 0.22, spark: 3 };
export const RACE = { laps: 2, countdown: 3, rivals: 5, ghostHz: 20, wrongWay: 1.6 };

// Rival drivers: pace = share of the track's speed limit they drive at, lane = preferred lateral offset (m).
export const RIVALS = [
  { name: "Vega", color: 0x1d6fe0, pace: 0.95, lane: -1.4 },
  { name: "Okoro", color: 0xf2f2ef, pace: 0.935, lane: 1.6 },
  { name: "Sato", color: 0x111214, pace: 0.925, lane: 0.2 },
  { name: "Lindqvist", color: 0xf2b21b, pace: 0.915, lane: -2.2 },
  { name: "Reyes", color: 0x1e9b5a, pace: 0.9, lane: 2.4 },
];
export const AI = { gripUse: 0.84, stuck: 2.2, brakeDecel: 9.5, lookahead: 9, lookSpeed: 0.55, catchup: 0.035, gapRange: 120 };

// Class Grand Prix (arcade room game). Each device drives its own car and uploads samples; the server checks them,
// owns the start time, laps, finish order and points. Humans are see-through ghosts to each other (no contact).
export const GP = {
  track: "canyon",
  laps: 2,
  gridMs: 25000, // wait for everyone's 3D scene to load (or until this runs out)
  countdownMs: 5000, // GO this long after the grid closes (the 3-2-1 beeps are the last 3 s)
  sendHz: 5, // client uploads per second
  vmax: 125, // m/s: faster than any car can go (nitro + slipstream); progress beyond this is clamped
  slack: 1.2, // extra allowance on vmax * time between samples
  jump: 15, // m: plus a fixed allowance (resets, rounding)
  clockSlack: 1.5, // s: how far a client's race clock may sit behind the server's
  graceS: 45, // after the first finisher, everyone else has this long
  capS: 420, // hard limit for one race
  lanes: [-2.6, 0, 2.6], // everyone starts on the same line (no contact between humans, so no grid penalty)
  ghostDelay: 0.35, // s: classmates are drawn this far behind real time, smoothed between samples
  colors: [0xd8261c, 0x1d6fe0, 0xf2b21b, 0x1e9b5a, 0x8d4fe0, 0xff7a1a, 0x12b5c9, 0xe0407f, 0xf2f2ef, 0x2a2c30, 0x9bd23c, 0x6b4a2e],
  place: [150, 125, 105, 90, 78, 68, 60, 53, 47, 42], // points by finishing place, then 36 down to 20
  bestLap: 25,
};

// Solo modes (arcade-server/rift/modes.mjs).
export const BOMB = { arm: 3, fuse: 20, shrink: 2, minFuse: 11, grace: 3, immune: 1.5, chasePace: 1.06, waitPace: 0.78 };
export const ELIM = { first: 0.5, every: 0.5 }; // first gate after `first` laps of the leader, then every `every` laps
export const DRIFTX = { time: 60, curve: 0.009, minZone: 30, zone: 2, chainGap: 2.5, chainMax: 5 };
export const GETAWAY = { time: 90, pursuers: 3, start: 45, near: 9, heatSlow: 0.55, heatFast: 0.22, cool: 0.3, bump: 0.15, slowSpeed: 25, pace: 1.05, closePace: 0.99 };
// Getaway on a city track (traffic on): city streets cap you near the traffic's own speed, so "slow" means slower than
// the traffic, the cops start further back and close in a little more gently (they are stuck behind the same cars).
export const GETAWAY_CITY = { start: 70, slowSpeed: 12, heatSlow: 0.4, heatFast: 0.16, pace: 1.03, closePace: 0.99, lockOn: 30 };

// City traffic (arcade-server/rift/traffic.mjs): civilian cars along the route and across it at signalised junctions.
// Speeds in m/s, distances in m, times in s. The light cycle is the same everywhere, offset as a green wave.
export const TRAFFIC = {
  flow: 30, // civilian cars along the route
  ahead: 680, // recycle cars further ahead of the player than this...
  behind: 230, // ...or further behind
  laneW: 3.75,
  queueLook: 140, // civilians this close to a red light queue in their lane instead of changing lanes round a stopped car
  passLane: 0.06, // share of civilians that start in the leftmost (passing) lane on 3+ lane roads; they keep right after
  street: 13.5, // speed limits (each driver adds their own mood, 0.85-1.1)
  highway: 25,
  latAcc: 3.2, // comfortable cornering (m/s^2)
  accel: 2.4, // IDM: max acceleration, comfortable braking, hard limit
  decel: 3.6,
  maxDecel: 9,
  gapT: 1.2, // time headway
  gap0: 2.4, // standstill gap (bumper to bumper)
  laneMove: 1.9, // lateral speed of a lane change
  cycle: { green: 11, yellow: 2.5, allRed: 1.2, cross: 8, crossYellow: 2 },
  wave: 14, // the green wave runs at this speed (drive the limit, catch the greens)
  crossW: 7.5, // cross streets: half width (4 lanes), plus a pavement
  crossWalk: 3.5,
  crossSpeed: 12,
  crossEvery: [3.2, 8], // seconds between cross cars per lane
  crossReach: 115, // cross cars appear this far before the junction...
  crossGone: 95, // ...and vanish this far past it (round the next corner)
  crossNear: 320, // junctions further ahead of the player than this make no new cross traffic
  crossQueue: 3, // cars waiting per lane
  crossMax: 26, // cross cars in the whole town at once
  hitRacer: 0.33, // share of the closing speed a racer loses in a crash with a civilian car
  hitCar: 0.95, // and the share the civilian car is knocked away with
  hitWreck: 1.6, // closing speed (m/s) that turns a civilian car into a sliding wreck
  wreckDrag: 6.5, // m/s^2 while a wreck slides
  wreckTime: 5, // seconds a stopped wreck stays before it is towed (when the player is away)
};
// Civilian bodies: length and width (m) for contact, and how common each one is.
export const VEHICLES = [
  { id: "sedan", len: 4.7, wid: 1.85, w: 30 },
  { id: "hatch", len: 4.1, wid: 1.8, w: 20 },
  { id: "suv", len: 4.85, wid: 1.95, w: 20 },
  { id: "van", len: 5.3, wid: 2.0, w: 9 },
  { id: "pickup", len: 5.4, wid: 2.0, w: 8 },
  { id: "taxi", len: 4.7, wid: 1.85, w: 13 },
];

// Long Haul (haul.mjs): deliveries along a route's lay-bys with the RIG. Speeds m/s, distances m, times s.
export const HAUL = {
  track: "interstate",
  jobs: 3, // deliveries in a shift
  hitch: 1.75, // fifth wheel: this far behind the tractor's centre of mass
  trailerAxle: 10.2, // kingpin -> trailer axle group
  trailerFront: 0.95, // kingpin -> trailer front (clear of the cab and its stacks)
  trailerRear: 2.6, // trailer axle group -> rear doors
  trailerHalfW: 1.27,
  cargoMass: 400, // kg added to the rig per tonne of cargo (an arcade fraction: heavy loads feel heavy, not tedious)
  bayBack: 22, // the cab must stop between bay.s - bayBack and bay.s + bayFwd...
  bayFwd: 28,
  bayIn: 1.6, // ...with its centre this far past the lane edge onto the pad
  stopSpeed: 1, // "stopped" (m/s)
  dockTime: 5, // seconds parked in the bay: unload, then load the next job
  refSpeed: 20, // deadline = (open-road metres / refSpeed + town metres / refTown) * cargo.rush + grace
  refTown: 8, // town streets (lights, junctions, 90 degree corners)
  grace: 25,
  payKm: 220, // pay per km of a job, times the cargo's rate
  onTime: 0.15, // bonus share for an on-time delivery
  latePer: 0.01, // pay lost per second late...
  lateFloor: 0.4, // ...down to this share
  latOk: 3.4, // m/s^2 of cornering the cargo takes without shifting
  latDmg: 1.6, // condition % per second per m/s^2 beyond latOk (times the cargo's fragility)
  brakeOk: 5.6, // m/s^2 of braking before the load lurches
  brakeDmg: 1.2,
  wallDmg: 0.9, // condition % per m/s of a wall hit
  hitDmg: 1.1, // ...and of a crash into traffic
  theirFault: 0.25, // a civilian that drives into the trailer only jolts the load (share of the full hit damage)
  scrapeDmg: 7, // % per second while the trailer scrapes a wall
  jackknife: 1.15, // articulation angle (rad) that counts as a jackknife
  jackknifeDmg: 12,
  maxAngle: 1.45, // the cab can never fold further into the trailer than this
  camFine: 150,
  camTolerance: 5, // km/h over the limit before a camera flashes
  redFine: 100,
  limitTown: 50, // km/h on town streets...
  limitRoad: 90, // ...and everywhere else
  // Driving aids (haulAids; Settings > Steering help). "strong" holds the lane, "light" only follows the bends.
  assistLook: 8, // lane hold aims this far down the road (m)...
  assistLookV: 0.9, // ...plus this many seconds of travel
  assistLetGo: 0.12, // steering harder than this hands the wheel back to the driver...
  assistRest: 0.35, // ...and the lane hold picks a lane again this long (s) after they let go
  cruiseUnder: 0.8, // cruise holds this far (m/s) under the limit
  cruiseLat: 0.8, // and takes the bends ahead at this share of latOk
  cruiseLook: 200, // how far ahead (m) cruise looks for bends, lower limits and slower traffic
};
