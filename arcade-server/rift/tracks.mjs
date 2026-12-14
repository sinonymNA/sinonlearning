// Track layouts. points: [x, z, height, halfWidth, runoff, bank]; the first point is on the start/finish straight.
// canyon: 0..1 per point (how tall and close the rock walls stand); the renderer reads it to shape the terrain.
// world: which world the lap starts in ("mesa" = sunlit canyon, "neon" = night city). rifts: lap fractions of the two
// rift gates; passing one flips the world (gate 1 into the other world, gate 2 back home), so every lap starts at home.
export const TRACKS = {
  canyon: {
    id: "canyon",
    name: "Red Mesa Canyon",
    time: "Golden hour",
    width: 7.5,
    runoff: 7,
    scale: 1.3,
    points: [
      [0, 40, 0],
      [0, 260, 1],
      [0, 470, 3, 7.5, 9],
      [18, 560, 4, 7.5, 10],
      [80, 612, 5, 8, 10],
      [150, 590, 5.5, 8, 9],
      [168, 520, 6],
      [176, 440, 7.5],
      [220, 390, 9, 7.5, 6],
      [290, 410, 11, 7.5, 6],
      [345, 360, 12, 7.5, 6],
      [420, 372, 14],
      [500, 450, 19],
      [580, 570, 26],
      [680, 640, 31, 8, 8],
      [790, 600, 34, 8, 8],
      [850, 480, 30],
      [820, 330, 22, 8.5, 9],
      [720, 220, 14, 8.5, 9],
      [652, 120, 9],
      [664, 20, 7, 7.5, 6],
      [610, -70, 6, 7.5, 6],
      [500, -140, 4],
      [320, -185, 2],
      [150, -200, 1, 8, 8],
      [55, -160, 0.5, 8, 9],
      [8, -90, 0],
    ],
    world: "mesa",
    rifts: [0.3, 0.68],
    canyon: [0.2, 0.1, 0.3, 0.6, 0.7, 0.7, 0.9, 1, 1, 1, 0.9, 0.6, 0.4, 0.3, 0.5, 0.6, 0.4, 0.2, 0.3, 0.7, 1, 1, 0.8, 0.4, 0.3, 0.3, 0.2],
  },
  harbor: {
    id: "harbor",
    name: "Neon Harbor",
    time: "Midnight",
    width: 7,
    runoff: 4.5,
    scale: 1.15,
    world: "neon",
    rifts: [0.32, 0.7],
    points: [
      [0, 0, 0],
      [0, 220, 0],
      [0, 318, 0],
      [8, 344, 0, 7, 5],
      [34, 354, 0],
      [260, 354, 0],
      [330, 360, 0],
      [376, 396, 0.5],
      [392, 460, 1],
      [392, 610, 2.5],
      [404, 650, 3, 7, 5.5],
      [440, 666, 3],
      [476, 656, 3],
      [560, 600, 4],
      [640, 540, 6],
      [690, 470, 8.5, 7.5, 6],
      [700, 380, 10],
      [690, 260, 9],
      [676, 150, 6],
      [656, 126, 4],
      [620, 118, 3],
      [470, 120, 2],
      [420, 110, 1.5],
      [402, 84, 1],
      [398, -80, 0.5],
      [390, -116, 0, 7, 5.5],
      [362, -134, 0],
      [150, -134, 0],
      [36, -132, 0],
      [8, -116, 0, 7, 5],
      [0, -80, 0],
    ],
    // the city stays flat: low walls (0) are kerbside blocks, the renderer raises buildings instead of rock
    canyon: [0, 0, 0, 0.2, 0.2, 0, 0, 0.2, 0.2, 0, 0.3, 0.3, 0.3, 0, 0, 0.2, 0.2, 0, 0, 0.2, 0.2, 0, 0.2, 0.2, 0, 0.2, 0.2, 0, 0, 0.2, 0],
  },
  metro: {
    id: "metro",
    name: "Downtown",
    time: "Late afternoon",
    width: 7.5,
    runoff: 3.5,
    scale: 1,
    world: "metro",
    rifts: [],
    kerbs: false, // city corners have pavements, not racing kerbs
    offroad: "sidewalk",
    traffic: true, // civilian cars and signalised junctions (traffic.mjs)
    // The street grid (lines every 120 m) the city is built on; junctions are found where the route crosses a line.
    city: { xs: [-240, -120, 0, 120, 240, 360, 480, 600], zs: [-80, 40, 160, 280, 400, 520, 640], spacing: 120 },
    get points() {
      return METRO;
    },
    get canyon() {
      return METRO.map(() => 0);
    },
  },
};

// Downtown: a street grid (blocks every 120 m) with signalised junctions, up a ramp onto an elevated highway that
// sweeps round the south side of town, and back down into the grid. Built from corners so the streets stay straight.
function downtown() {
  const ST = [7.5, 3.5], // street: half width (4 lanes), pavement
    HW = [9.4, 1.6]; // highway: 5 lanes, a hard shoulder
  const pts = [];
  const r1 = (v) => Math.round(v * 10) / 10;
  const add = (x, z, y = 0, k = ST) => pts.push([r1(x), r1(z), y, k[0], k[1]]);
  // A 90 degree corner at (cx, cz) from direction i to direction o, radius R: straight lead-in, arc, lead-out.
  const corner = (cx, cz, i, o, R, ys = [0, 0, 0, 0, 0], ks = [ST, ST, ST, ST, ST]) => {
    const ox = cx - i[0] * R + o[0] * R,
      oz = cz - i[1] * R + o[1] * R; // arc centre
    const at = [
      [cx - i[0] * (R + 14), cz - i[1] * (R + 14)],
      [cx - i[0] * R, cz - i[1] * R],
      [ox + ((i[0] - o[0]) / Math.SQRT2) * R, oz + ((i[1] - o[1]) / Math.SQRT2) * R],
      [cx + o[0] * R, cz + o[1] * R],
      [cx + o[0] * (R + 14), cz + o[1] * (R + 14)],
    ];
    at.forEach(([x, z], k) => add(x, z, ys[k], ks[k]));
  };
  const N = [0, 1],
    E = [1, 0],
    S = [0, -1],
    W = [-1, 0];
  add(0, 130);
  add(0, 300);
  add(0, 470);
  corner(0, 640, N, E, 24);
  add(240, 640);
  corner(480, 640, E, S, 24);
  add(480, 520);
  add(480, 430);
  add(480, 385, 0, HW); // the on-ramp
  add(480, 305, 6, HW);
  add(480, 230, 12, HW);
  add(480, 100, 12, HW);
  add(480, -30, 12, HW);
  corner(480, -260, S, W, 110, [12, 12, 12, 12, 12], [HW, HW, HW, HW, HW]);
  add(200, -260, 12, HW);
  add(40, -260, 12, HW);
  add(-60, -260, 11, HW);
  corner(-240, -260, W, N, 90, [9.5, 8.5, 4.6, 1.2, 0.5], [HW, HW, HW, HW, ST]); // the off-ramp, down into town
  add(-240, -130);
  corner(-240, -80, N, E, 24);
  add(-120, -80);
  corner(0, -80, E, N, 24);
  add(0, 40);
  return pts;
}
const METRO = downtown();

// Mesa Interstate (Long Haul only, see haul.mjs): a small desert town on a street grid, a depot road with a loading
// lay-by, then a long divided freeway out over a mountain pass and back. Lay-bys are stretches with a wide run-off on
// the right (a concrete pad beside the lanes); each one is a stop. Not in TRACKS: it is not a race track.
const DR = [8.6, 2.5], // depot / industrial road: 4 lanes, a hard shoulder
  ST2 = [7.5, 3.5], // town street
  FW = [9.4, 2.2], // freeway: 5 lanes, a hard shoulder
  BAY_R = 10; // lay-by: run-off this wide (m) along the stop
function interstate() {
  const pts = [],
    stops = [],
    cams = [];
  const r1 = (v) => Math.round(v * 10) / 10;
  const add = (x, z, y = 0, k = FW, c = 0) => pts.push([r1(x), r1(z), y, k[0], k[1], 0, c]);
  // A straight stretch with a lay-by in the middle: lead-in, pad start, pad end, lead-out (all on one line).
  const bay = (id, name, kind, x0, z0, x1, z1, y0, y1, k = FW, c = 0) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / L,
      uz = (z1 - z0) / L,
      mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2,
      at = (d) => [mx + ux * d, mz + uz * d, y0 + ((y1 - y0) * (d + L / 2)) / L];
    for (const [d, r] of [[-L / 2, k[1]], [-75, k[1]], [-48, BAY_R * 0.6], [-30, BAY_R], [30, BAY_R], [48, BAY_R * 0.6], [75, k[1]], [L / 2, k[1]]]) {
      const [x, z, y] = at(d);
      add(x, z, r1(y), [k[0], r], c);
    }
    stops.push({ id, name, kind, x: mx, z: mz });
  };
  const corner = (cx, cz, i, o, R, k = ST2) => {
    const ox = cx - i[0] * R + o[0] * R,
      oz = cz - i[1] * R + o[1] * R;
    for (const [x, z] of [
      [cx - i[0] * (R + 14), cz - i[1] * (R + 14)],
      [cx - i[0] * R, cz - i[1] * R],
      [ox + ((i[0] - o[0]) / Math.SQRT2) * R, oz + ((i[1] - o[1]) / Math.SQRT2) * R],
      [cx + o[0] * R, cz + o[1] * R],
      [cx + o[0] * (R + 14), cz + o[1] * (R + 14)],
    ])
      add(x, z, 0, k);
  };
  const N = [0, 1],
    E = [1, 0];
  // The depot road into town (start line here) with the depot's loading lay-by.
  bay("depot", "Mesa Freight Depot", "depot", 0, -440, 0, -200, 0, 0, DR);
  add(0, -110, 0, ST2);
  add(0, 60, 0, ST2);
  add(0, 180, 0, ST2);
  add(0, 290, 0, ST2);
  corner(0, 360, N, E, 30);
  add(120, 360, 0, ST2);
  corner(240, 360, E, N, 30);
  add(240, 470, 0, ST2);
  // On-ramp, then the freeway climbs north-east.
  add(240, 560, 0.5, FW);
  add(240, 700, 2.5, FW, 0.05);
  add(250, 880, 5, FW, 0.1);
  add(330, 1080, 8, FW, 0.15);
  bay("dustdevil", "Dust Devil Truck Stop", "stop", 430, 1210, 1000, 1550, 10, 17, FW, 0.15);
  add(1180, 1650, 21, FW, 0.3);
  add(1400, 1720, 27, FW, 0.6);
  add(1620, 1720, 34, FW, 0.85); // the pass: a cut between canyon walls
  add(1830, 1630, 39, FW, 0.9);
  add(2010, 1460, 36, FW, 0.7);
  add(2120, 1250, 31, FW, 0.4);
  bay("juniper", "Juniper Ranch Supply", "ranch", 2150, 1120, 2150, 520, 28, 15, FW, 0.2);
  add(2140, 330, 12, FW, 0.2);
  add(2070, 70, 9, FW, 0.3);
  bay("redrock", "Red Rock Quarry", "quarry", 1960, -110, 1530, -560, 8, 6, FW, 0.55);
  add(1350, -720, 5.5, FW, 0.4);
  add(1130, -810, 4.5, FW, 0.25);
  bay("diner", "Canyon View Diner", "diner", 980, -830, 450, -830, 4, 2, FW, 0.2);
  add(260, -800, 1.2, FW, 0.1);
  add(110, -720, 0.4, DR, 0.05);
  add(18, -600, 0, DR);
  add(0, -510, 0, DR);
  cams.push({ x: 2145, z: 250, limit: 90 }, { x: 1240, z: -770, limit: 90 }, { x: 75, z: 360, limit: 50 });
  return { pts, stops, cams };
}
const ROUTE = interstate();
/** Long Haul routes (not race tracks; see haul.mjs). Same shape as a TRACKS entry, plus stops and speed cameras. */
export const ROUTES = {
  interstate: {
    id: "interstate",
    name: "Mesa Interstate",
    time: "Golden hour",
    width: 8.6,
    runoff: 2.5,
    scale: 1,
    world: "mesa",
    rifts: [],
    kerbs: false,
    offroad: "sidewalk", // paved shoulders and lay-bys
    traffic: true,
    desert: true, // the renderer builds the desert (terrain, rocks) round the town and freeway
    city: { xs: [-120, 0, 120, 240], zs: [0, 120, 240, 360], spacing: 120, lowrise: true },
    stops: ROUTE.stops,
    cams: ROUTE.cams,
    points: ROUTE.pts.map((p) => p.slice(0, 6)),
    canyon: ROUTE.pts.map((p) => p[6]),
  },
};

const flipBank = (p) => (p[5] ? [...p.slice(0, 5), -p[5]] : p);
/** A track definition by id. Variants: "<id>:m" mirrored, "<id>:r" reversed, "<id>:mr" both. */
export function trackDef(id = "canyon") {
  const [base, v = ""] = String(id).split(":");
  const d = TRACKS[base] ?? ROUTES[base];
  if (!d) return null;
  if (!v || ROUTES[base]) return d; // routes have no mirrored / reversed layouts
  const m = v.includes("m"),
    r = v.includes("r");
  let points = d.points.map((p) => [...p]),
    canyon = [...d.canyon],
    rifts = [...(d.rifts ?? [])];
  if (m) points = points.map((p) => flipBank([-p[0], ...p.slice(1)]));
  if (r) {
    // keep the start point; drive the rest of the loop the other way round
    points = [points[0], ...points.slice(1).reverse()].map(flipBank);
    canyon = [canyon[0], ...canyon.slice(1).reverse()];
    rifts = rifts.map((f) => 1 - f).sort((a, b) => a - b);
  }
  const tag = [m && "Mirror", r && "Reverse"].filter(Boolean).join(" ");
  const city = d.city && m ? { ...d.city, xs: d.city.xs.map((x) => -x).sort((a, b) => a - b) } : d.city;
  return { ...d, city, id: base + ":" + (m ? "m" : "") + (r ? "r" : ""), base, name: `${d.name} ${tag}`, variant: tag, points, canyon, rifts };
}
/** Every playable layout: each base track, mirrored, reversed and both. */
export const LAYOUTS = Object.keys(TRACKS).flatMap((id) => [id, id + ":m", id + ":r", id + ":mr"]);
