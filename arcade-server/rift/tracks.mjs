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

const flipBank = (p) => (p[5] ? [...p.slice(0, 5), -p[5]] : p);
/** A track definition by id. Variants: "<id>:m" mirrored, "<id>:r" reversed, "<id>:mr" both. */
export function trackDef(id = "canyon") {
  const [base, v = ""] = String(id).split(":");
  const d = TRACKS[base];
  if (!d) return null;
  if (!v) return d;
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
