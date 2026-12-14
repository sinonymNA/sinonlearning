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
  gt: { id: "gt", name: "Rift GT", blurb: "Balanced. Fast and planted." },
  rally: {
    id: "rally",
    name: "Dust Hatch",
    blurb: "Light and nimble. Keeps its speed on dirt.",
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
export const bodySpec = (id) => ({ ...CAR, ...(BODIES[id] ?? BODIES.gt), id: BODIES[id] ? id : "gt" });

// Surface by lateral band. grip multiplies tyre friction, drag adds rolling resistance (N per m/s).
export const SURFACES = {
  asphalt: { grip: 1, drag: 0, id: 0 },
  kerb: { grip: 0.94, drag: 6, id: 1 },
  dirt: { grip: 0.7, drag: 260, id: 2 },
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
