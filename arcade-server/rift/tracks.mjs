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
};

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
  return { ...d, id: base + ":" + (m ? "m" : "") + (r ? "r" : ""), base, name: `${d.name} ${tag}`, variant: tag, points, canyon, rifts };
}
/** Every playable layout: each base track, mirrored, reversed and both. */
export const LAYOUTS = Object.keys(TRACKS).flatMap((id) => [id, id + ":m", id + ":r", id + ":mr"]);
