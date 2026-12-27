// The people on a battlefield, drawn so that anybody can tell what they are:
// little soldiers, riders, cannons and ships, standing up. They march, fight,
// run away and fall. Every place comes from the frame and a fixed roll of the
// dice, so a still is always the same. In field pixels, feet at the bottom.
import { vesselOf, type Battle, type Now, type Vessel } from "../battle";
import { mix } from "../palette";
import { afloatAt, riverAt, seaAt, standAt, type Land } from "../terrain";
import { dice } from "./shared";

type P = [number, number];
type Dress = Battle["dress"];
const n1 = (v: number) => v.toFixed(1);
const dot = (x: number, y: number, r: number) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
const plane: P[] = [[0, -1], [0.16, -0.3], [1.15, 0.2], [1.15, 0.45], [0.15, 0.28], [0.1, 0.75], [0.4, 0.95], [0.4, 1.1], [-0.4, 1.1], [-0.4, 0.95], [-0.1, 0.75], [-0.15, 0.28], [-1.15, 0.45], [-1.15, 0.2], [-0.16, -0.3]];
const deep = 0.36, WOOD = "#8A5A3B", METAL = "#C9C3B4";
const rad = (deg: number) => (deg * Math.PI) / 180;
// The room it takes up round its middle: left, right, up and down.
export function roomOf(n: Now, grain: number): { l: number; r: number; t: number; b: number } {
  const w = n.unit.w * 1600, kind = n.unit.kind, c = Math.abs(Math.cos(rad(n.angle))), d = Math.abs(Math.sin(rad(n.angle)));
  if (kind === "ships") return { l: w * 0.54, r: w * 0.54, t: w * 0.52, b: w * 0.2 };
  if (kind === "planes") return { l: w * 0.62, r: w * 0.62, t: w * 0.5, b: w * 0.5 };
  if (kind === "command") return { l: 34 * grain, r: 62 * grain, t: 76 * grain, b: 30 * grain };
  const loose = n.status === "breaks" ? 1.3 : 1, x = ((c * w + d * w * deep) / 2) * loose + 16 * grain, y = ((d * w + c * w * deep) / 2) * loose;
  return { l: x, r: x, t: y + (kind === "horse" ? 40 : 28) * grain, b: y + 22 * grain };
}

function Smoke({ x, y, r, frame, ink, seed = 1, fire }: { x: number; y: number; r: number; frame: number; ink: string; seed?: number; fire?: string }) {
  const roll = dice(seed + 11), puffs = Array.from({ length: 7 }, (_, i) => { const u = (frame / 52 + i / 7) % 1, side = roll() - 0.5; return { u, x: x + side * r * 0.9 + u * r * 1.5, y: y - u * r * 2.5, r: r * (0.28 + u * 0.62) }; });
  return (
    <>
      {puffs.map((p, i) => <circle key={"s" + i} cx={p.x} cy={p.y} r={p.r} fill={fire ? ink : "#FFFFFF"} opacity={(fire ? 0.5 : 0.75) * (1 - p.u) * Math.min(1, p.u * 6)} />)}
      {fire && [0, 1, 2, 3].map((i) => { const h = r * (0.9 + 0.3 * Math.sin(frame / 2.6 + i * 2.1)), cx = x + (i - 1.5) * r * 0.46; return <path key={i} d={`M${n1(cx - r * 0.3)} ${n1(y + r * 0.2)}Q${n1(cx - r * 0.34)} ${n1(y - h * 0.4)} ${n1(cx)} ${n1(y - h)}Q${n1(cx + r * 0.34)} ${n1(y - h * 0.4)} ${n1(cx + r * 0.3)} ${n1(y + r * 0.2)}Z`} fill={i % 2 ? "#F6C244" : fire} />; })}
    </>
  );
}
function Clash({ x, y, r, frame, i, alert, dark }: { x: number; y: number; r: number; frame: number; i: number; alert: string; dark: string }) {
  const beat = frame / 5 + i * 1.9, on = Math.max(0, Math.sin(beat)) ** 0.6;
  return on < 0.08 ? null : <path transform={`translate(${n1(x)} ${n1(y)}) scale(${on.toFixed(3)}) rotate(${(i * 37 + Math.floor(beat / (2 * Math.PI)) * 23) % 90})`} d={"M" + Array.from({ length: 16 }, (_, k) => { const q = k % 2 ? r * 0.42 : r, a = (k / 16) * Math.PI * 2; return `${n1(Math.cos(a) * q)} ${n1(Math.sin(a) * q)}`; }).join("L") + "Z"} fill={alert} stroke={dark} strokeWidth={2.5} strokeLinejoin="round" />;
}

// One layer of paint for a row of figures: everything of a kind in one path.
type Paint = { legs: string; mount: string; body: string; head: string; hat: string; shield: string; stick: string; wheel: string };
const bare = (): Paint => ({ legs: "", mount: "", body: "", head: "", hat: "", shield: "", stick: "", wheel: "" });
type Pose = { x: number; y: number; s: number; f: number; aim: P; swing: number; fights: boolean; flees: boolean; lies: number; dress: Dress; wet?: boolean };
// Where a point of a figure falls: its feet are at 0,0 and it looks right.
const putter = ({ x, y, s, f, lies }: Pose) => { const c = Math.cos(lies), n = Math.sin(lies); return (px: number, py: number): P => [x + (px * f * c - py * n) * s, y + (px * f * n + py * c) * s]; };
const poly = (at: (x: number, y: number) => P, pts: P[], closed = true) => "M" + pts.map(([x, y]) => { const q = at(x, y); return `${n1(q[0])} ${n1(q[1])}`; }).join("L") + (closed ? "Z" : "");
function person(out: Paint, p: Pose, up = 0) {
  const at = putter(p), l = (pts: P[]) => poly(at, pts, false), { s, dress } = p, k = p.swing;
  if (!up && !p.wet) out.legs += l([[-3, -14], [-4 - k * 7, 0]]) + l([[3, -14], [4 + k * 7, 0]]);
  const b = up || 0;
  out.body += poly(at, [[-9, -11 - b], [-7, -29 - b], [-3, -32 - b], [3, -32 - b], [7, -29 - b], [9, -11 - b]]);
  const h = at(0, -39 - b);
  out.head += dot(h[0], h[1], 7 * s);
  out.hat += dress === "shields" ? poly(at, [[-8, -39 - b], [-7, -45 - b], [-2, -49 - b], [3, -48.5 - b], [7, -45 - b], [8, -39 - b]]) : dress === "muskets" ? poly(at, [[-7, -41 - b], [-6, -49 - b], [6, -48 - b], [7, -42 - b], [12, -40 - b]]) : poly(at, [[-10, -39 - b], [-7, -46 - b], [0, -49 - b], [7, -46 - b], [10, -39 - b]]);
  // Whoever runs has thrown everything away.
  if (p.flees) { out.stick += l([[-7, -27 - b], [-14, -38 - b + k * 4]]) + l([[7, -27 - b], [14, -40 - b - k * 4]]); return; }
  if (dress === "shields") { out.stick += p.fights ? l([[-8, -20 - b], [30 + k * 5, -31 - b]]) : l([[11, -2 - b], [13, -60 - b]]); const q = at(6, -21 - b); out.shield += dot(q[0], q[1], 9 * s); }
  else out.stick += p.fights ? l([[-4, -25 - b], [27, -29 - b]]) : l([[5, -14 - b], [-7, -52 - b]]);
}
function rider(out: Paint, p: Pose) {
  const at = putter(p), k = p.swing, l = (pts: P[]) => poly(at, pts, false);
  if (!p.wet) out.legs += l([[-16, -17], [-18 - k * 8, 0]]) + l([[-10, -17], [-9 + k * 8, 0]]) + l([[9, -17], [8 - k * 8, 0]]) + l([[14, -17], [16 + k * 8, 0]]) + l([[-20, -28], [-29, -13]]);
  out.mount += poly(at, [[-21, -17], [-19, -31], [9, -32], [17, -46], [24, -48], [33, -38], [30, -34], [22, -36], [18, -19], [13, -14], [-16, -14]]);
  person(out, p, 17);
}
function cannon(out: Paint, p: Pose, kick: number) {
  const at = putter({ ...p, f: 1 }), [dx, dy] = p.aim, q: P = [-dy, dx], a = (t: number, side: number): P => [dx * t + q[0] * side, -18 + dy * t + q[1] * side], w = at(0, -11);
  if (p.lies || p.flees) return person(out, p);
  person(out, { ...p, x: p.x - dx * 34 * p.s - (dx ? 0 : 26 * p.s), y: p.y - dy * 20 * p.s, dress: p.dress, fights: false });
  out.stick += poly(at, [[0, -14], [-dx * 24, -dy * 18 - 1]], false);
  out.hat += poly(at, [a(-14 - kick, 6), a(34 - kick, 4), a(34 - kick, -4), a(-14 - kick, -6)]);
  out.wheel += dot(w[0], w[1], 12 * p.s) + poly(at, [[-11, -11], [11, -11]], false) + poly(at, [[0, -22], [0, 0]], false);
}
function tank(out: Paint, p: Pose) {
  const at = putter(p), g = putter({ ...p, f: 1 }), [dx, dy] = p.aim;
  out.stick += poly(g, [[0, -29], [dx * 40, -29 + dy * 34]], false);
  out.mount += poly(at, [[-29, -12], [-25, 0], [25, 0], [30, -12]]);
  out.body += poly(at, [[-24, -11], [-28, -21], [-11, -22], [-9, -35], [10, -35], [14, -22], [27, -21], [30, -11]]);
}

function Ship({ w, vessel, color, dark, line, frame, f, going }: { w: number; vessel: Vessel; color: string; dark: string; line: string; frame: number; f: number; going: boolean }) {
  const pts = (p: P[]) => p.map(([x, y]) => `${n1(x * w)},${n1(y * w)}`).join(" "), wave = Math.sin(frame / 9) * 0.012, s = { stroke: line, strokeWidth: 4.5, strokeLinejoin: "round" } as const;
  return (
    <g transform={`scale(${f} 1)`}>
      {vessel === "steamer" ? (
        <>
          {[0, 1, 2, 3].map((i) => { const u = ((frame / 34 + i / 4) % 1), r = w * (0.03 + u * 0.075); return <circle key={i} cx={n1(-w * (0.02 + u * 0.3))} cy={n1(-w * (0.42 + u * 0.12))} r={n1(r)} fill={mix(dark, "#8A8A8A", 0.5)} opacity={0.6 * (1 - u)} />; })}
          <path d={`M${n1(-w * 0.28)} ${n1(-w * 0.06)}V${n1(-w * 0.4)}M${n1(w * 0.27)} ${n1(-w * 0.06)}V${n1(-w * 0.43)}`} stroke={line} strokeWidth={6} strokeLinecap="round" />
          <polygon points={pts([[0.25, -0.41], [0.25, -0.13], [0.09 + wave, -0.13]])} fill={mix(color, "#FFFFFF", 0.75)} {...s} />
          <polygon points={pts([[-0.05, -0.06], [-0.045, -0.4], [0.02, -0.4], [0.025, -0.06]])} fill={dark} {...s} />
          <polygon points={pts([[-0.48, -0.09], [0.52, -0.1], [0.42, 0.1], [-0.42, 0.1]])} fill={mix(dark, "#30343A", 0.5)} {...s} />
          <path d={`M${n1(-w * 0.15)} ${n1(w * 0.03)}A${n1(w * 0.14)} ${n1(w * 0.14)} 0 0 1 ${n1(w * 0.13)} ${n1(w * 0.03)}Z`} fill={color} {...s} />
        </>
      ) : vessel === "junk" ? (
        <>
          <path d={[[-0.28, 0.3], [0.02, 0.52], [0.3, 0.34]].map(([x, h]) => `M${n1(x * w)} ${n1(-w * 0.06)}V${n1(-h * w)}`).join("")} stroke={line} strokeWidth={6} strokeLinecap="round" />
          {[[-0.28, 0.29, 0.13], [0.02, 0.5, 0.22], [0.3, 0.33, 0.14]].map(([x, h, b]) => (
            <g key={x}>
              <polygon points={pts([[x - b * 0.35, -h], [x + b * 0.45, -h + 0.03], [x + b * 0.75 + wave, -0.13], [x - b * 0.45, -0.12]])} fill={mix(color, "#F1DFB4", 0.45)} {...s} />
              <path d={[0.25, 0.5, 0.75].map((q) => `M${n1((x - b * (0.35 + q * 0.1)) * w)} ${n1((-h + (h - 0.12) * q) * w)}L${n1((x + b * (0.45 + q * 0.3)) * w)} ${n1((-h + 0.03 + (h - 0.16) * q) * w)}`).join("")} stroke={line} strokeWidth={3} />
            </g>
          ))}
          <polygon points={pts([[-0.5, -0.24], [-0.32, -0.22], [-0.28, -0.08], [0.38, -0.08], [0.52, -0.17], [0.4, 0.1], [-0.36, 0.1]])} fill={mix(WOOD, dark, 0.1)} {...s} />
          <polygon points={pts([[-0.33, -0.055], [0.41, -0.055], [0.4, -0.01], [-0.35, -0.01]])} fill={color} {...s} strokeWidth={3} />
        </>
      ) : vessel === "warship" ? (
        <>
          <path d={[-0.28, 0, 0.27].map((x, i) => `M${n1(x * w)} ${n1(-w * 0.08)}V${n1(-w * [0.44, 0.54, 0.42][i])}`).join("")} stroke={line} strokeWidth={6} strokeLinecap="round" />
          {[[-0.28, 0.42], [0, 0.52], [0.27, 0.4]].flatMap(([x, h]) => [[h * 0.42, 0.1, 0.115], [h * 0.42 + 0.005, h * 0.5, 0.085]].map(([tall, up, b], i) => <polygon key={`${x} ${i}`} points={pts([[x - b, -up - tall], [x + b, -up - tall], [x + b + 0.035 + wave, -up - tall * 0.45], [x + b, -up], [x - b, -up]])} fill={mix(color, "#FFFFFF", 0.7)} {...s} strokeWidth={3.5} />))}
          <polygon points={pts([[-0.5, -0.15], [-0.4, -0.09], [0.4, -0.09], [0.6, -0.17], [0.42, 0.1], [-0.42, 0.1]])} fill={mix(WOOD, dark, 0.35)} {...s} />
          <polygon points={pts([[-0.44, -0.045], [0.45, -0.045], [0.44, 0.005], [-0.43, 0.005]])} fill={color} {...s} strokeWidth={3} />
        </>
      ) : vessel === "destroyer" ? (
        <>
          <path d={`M${n1(w * 0.06)} ${n1(-w * 0.2)}V${n1(-w * 0.42)}M${n1(w * 0.02)} ${n1(-w * 0.36)}H${n1(w * 0.1)}`} stroke={line} strokeWidth={4.5} strokeLinecap="round" />
          <polygon points={pts([[0.06, -0.42], [-0.07 + wave, -0.405], [0.06, -0.35]])} fill={color} {...s} strokeWidth={3} />
          {[-0.1, -0.22].map((x) => <polygon key={x} points={pts([[x - 0.035, -0.12], [x - 0.045, -0.29], [x + 0.025, -0.29], [x + 0.035, -0.12]])} fill={mix(color, dark, 0.45)} {...s} />)}
          <polygon points={pts([[-0.02, -0.08], [0, -0.24], [0.13, -0.24], [0.17, -0.08]])} fill={mix(color, "#FFFFFF", 0.55)} {...s} />
          {[[0.28, 1], [-0.36, -1]].map(([x, way]) => <g key={x}><path d={`M${n1(x * w)} ${n1(-w * 0.13)}l${n1(way * w * 0.13)} ${n1(-w * 0.045)}`} stroke={line} strokeWidth={8} strokeLinecap="round" /><polygon points={pts([[x - 0.055, -0.08], [x - 0.04, -0.165], [x + 0.04, -0.165], [x + 0.055, -0.08]])} fill={mix(color, "#FFFFFF", 0.35)} {...s} /></g>)}
          <polygon points={pts([[-0.52, -0.09], [0.4, -0.09], [0.6, -0.15], [0.46, 0.1], [-0.46, 0.1]])} fill={mix(color, "#8A939A", 0.4)} {...s} />
        </>
      ) : vessel === "carrier" ? (
        <>
          <path d={`M${n1(w * 0.19)} ${n1(-w * 0.18)}V${n1(-w * 0.34)}`} stroke={line} strokeWidth={4.5} strokeLinecap="round" />
          <polygon points={pts([[0.19, -0.34], [0.06 + wave, -0.325], [0.19, -0.26]])} fill={color} {...s} strokeWidth={3} />
          <polygon points={pts([[0.12, -0.07], [0.13, -0.19], [0.25, -0.19], [0.28, -0.07]])} fill={mix(color, "#FFFFFF", 0.35)} {...s} />
          {/* Planes waiting on the flat deck: this is a carrier. */}
          {[-0.4, -0.24, -0.08].map((x) => <polygon key={x} points={pts([[x - 0.055, -0.135], [x - 0.04, -0.1], [x + 0.045, -0.095], [x + 0.06, -0.115], [x + 0.03, -0.13], [x - 0.02, -0.118]])} fill={mix(color, "#FFFFFF", 0.75)} {...s} strokeWidth={2.6} />)}
          <polygon points={pts([[-0.52, -0.08], [0.54, -0.08], [0.45, 0.1], [-0.44, 0.1]])} fill={color} {...s} />
          <polygon points={pts([[-0.52, -0.08], [0.54, -0.08], [0.53, -0.035], [-0.5, -0.035]])} fill={mix(color, "#FFFFFF", 0.6)} {...s} strokeWidth={3} />
        </>
      ) : (
        <>
          <path d={`M0 ${n1(-w * 0.08)}V${n1(-w * 0.5)}`} stroke={line} strokeWidth={7} strokeLinecap="round" />
          <path d={`M${n1(-w * 0.2)} ${n1(-w * 0.44)}H${n1(w * 0.2)}Q${n1(w * (0.31 + wave))} ${n1(-w * 0.28)} ${n1(w * 0.2)} ${n1(-w * 0.13)}H${n1(-w * 0.2)}Q${n1(w * (-0.1 + wave))} ${n1(-w * 0.28)} ${n1(-w * 0.2)} ${n1(-w * 0.44)}Z`} fill={color} {...s} />
          <path d={`M0 ${n1(-w * 0.5)}L${n1(w * 0.14)} ${n1(-w * (0.475 + wave))}L0 ${n1(-w * 0.45)}Z`} fill={color} {...s} strokeWidth={3} />
          <path d={[-0.26, -0.13, 0, 0.13, 0.26].map((x, i) => `M${n1(x * w)} ${n1(w * 0.02)}l${n1(w * (-0.05 + (going ? 0.05 * Math.sin(frame / 6 + i * 0.3) : 0)))} ${n1(w * 0.14)}`).join("")} stroke={line} strokeWidth={4} strokeLinecap="round" />
          <polygon points={pts([[-0.5, -0.17], [-0.4, -0.08], [0.38, -0.08], [0.54, -0.18], [0.4, 0.1], [-0.38, 0.1]])} fill={mix(WOOD, dark, 0.1)} {...s} />
        </>
      )}
      <path d={[-0.5, -0.17, 0.16].map((x, i) => `M${n1(x * w)} ${n1(w * (0.13 + wave * (i % 2 ? 1 : -1)))}q${n1(w * 0.08)} ${n1(-w * 0.07)} ${n1(w * 0.17)} 0t${n1(w * 0.16)} 0`).join("")} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" fill="none" />
    </g>
  );
}

// A boat, seen from the side, from one end of its people to the other.
const hull = (l: number, r: number, y: number, g: number) => `M${n1(l - 17 * g)} ${n1(y - 17 * g)}L${n1(l - 6 * g)} ${n1(y - 11 * g)}H${n1(r + 6 * g)}L${n1(r + 17 * g)} ${n1(y - 17 * g)}L${n1(r + 6 * g)} ${n1(y + 5 * g)}H${n1(l - 6 * g)}Z`;
const ripple = (x: number, y: number, w: number) => `M${n1(x - w)} ${n1(y)}q${n1(w / 2)} ${n1(-w * 0.34)} ${n1(w)} 0t${n1(w)} 0`;

export function Troop({ n, at, k, grain, dress, color, dark, land, alert, frame, seen, field }: { field: Land; n: Now; at: P; k: number; grain: number; dress: Dress; color: string; dark: string; land: string; alert: string; frame: number; seen: number }) {
  const { unit, status, was, turn, show } = n, kind = unit.kind, w = unit.w * 1600;
  if (show <= 0) return null;
  // The fallen leave gaps in the ranks.
  const left = unit.men && n.men !== undefined && status !== "gone" ? Math.min(1, Math.max(0.2, n.men / unit.men)) : 1;
  const is = (s: Now["status"]) => (status === s ? turn : was === s ? 1 - turn : 0), broken = is("breaks"), gone = is("gone"), fights = is("fights");
  const seed = Number(unit.id.replace(/\D/g, "")) || unit.id.length, going = !!n.trail && n.trail.u > 0.01 && n.trail.u < 0.99;
  const grey = (c: string) => mix(unit.sure ? c : mix(land, c, 0.4), "#A39B8C", gone * 0.6), fill = grey(color), line = dark, outer = `translate(${n1(at[0])} ${n1(at[1])}) scale(${k.toFixed(4)})`, whole = { opacity: show * seen * (1 - gone * 0.35) * (unit.sure ? 1 : 0.75) };
  const aim: P = [Math.sin(rad(n.angle)), -Math.cos(rad(n.angle))], look = Math.abs(aim[0]) > 0.2 ? Math.sign(aim[0]) : seed % 2 ? 1 : -1, face = "#F6E6C6";
  // It runs the way it goes, not the way it was facing.
  const run = n.trail && broken > 0 ? n.trail.to[0] - n.trail.from[0] : 0, flee = Math.abs(run) > 0.01 ? Math.sign(run) : -look;
  const skin = (p: Paint, key: number, width = 2.6 * grain) => (
    <g key={key} stroke={line} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
      {p.legs && <path d={p.legs} fill="none" strokeWidth={width * 1.9} />}
      {p.mount && <path d={p.mount} fill={grey(kind === "tanks" ? mix(dark, "#777777", 0.35) : WOOD)} />}
      {p.body && <path d={p.body} fill={fill} />}
      {p.head && <path d={p.head} fill={grey(face)} />}
      {p.wheel && <path d={p.wheel} fill="none" strokeWidth={width * 1.4} />}
      {p.stick && <path d={p.stick} fill="none" strokeWidth={width * (kind === "tanks" ? 2.6 : 1.5)} />}
      {p.hat && <path d={p.hat} fill={grey(kind === "guns" ? mix(dark, "#777777", 0.3) : dress === "shields" ? METAL : mix(color, dark, 0.45))} />}
      {p.shield && <path d={p.shield} fill={grey(mix(color, "#FFFFFF", 0.45))} />}
    </g>
  );
  // Nobody walks on water: boats at sea, wading in a river, and whoever would
  // only just be in the sea stays on the shore. The same rules as the model.
  const cx = n.x * 1600, cy = n.y * 900, afloat = kind === "ships" || kind === "planes" ? 0 : afloatAt(field, cx, cy);
  const stand = (x: number, y: number, room: number): { x: number; y: number; wet: boolean } => {
    const [p, q] = standAt(field, cx + x, cy + y, afloat, room);
    x = p - cx; y = q - cy;
    return { x, y, wet: afloat < 0.5 && riverAt(field, cx + x, cy + y) < 15 };
  };
  const boat = (d: string, key: string) => d && <path key={key} d={d} fill={mix(WOOD, dark, 0.1)} stroke={line} strokeWidth={3 * grain} strokeLinejoin="round" opacity={Math.min(1, afloat * 2)} />;
  const foam = (d: string, key: string) => d && <path key={key} d={d} fill="none" stroke="#FFFFFF" strokeWidth={3.4 * grain} strokeLinecap="round" />;
  if (kind === "command") {
    const on = stand(0, 26 * grain, 16), low = on.wet ? 14 * grain : 0;
    const p = bare(), wave = Math.sin(frame / 7) * 3;
    person(p, { x: 0, y: 26 * grain + low, wet: on.wet, s: 1.65 * grain, f: look, aim, swing: going ? Math.sin(frame / 3) : 0, fights: false, flees: broken > 0.5, lies: gone * 1.5, dress });
    if (dress === "shields") p.stick = "";
    return (
      <g transform={`${outer} translate(${n1(on.x)} ${n1(on.y - 26 * grain)})`} {...whole}>
        <g transform={`scale(${grain}) rotate(${(gone * 80).toFixed(1)} 26 26)`} stroke={line} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
          <path d="M26 28V-70" strokeWidth={5} />
          <path d={`M26 -68Q40 ${-74 + wave} 60 ${-66 - wave}L52 -52L60 ${-38 - wave}Q40 ${-46 + wave} 26 -40Z`} fill={fill} />
        </g>
        {skin(p, 0, 3.4 * grain)}
        {afloat > 0 && boat(hull(-14 * grain, 30 * grain, 28 * grain, grain * 1.3), "boat")}
        {(on.wet || afloat > 0.5) && foam(ripple(6 * grain, 30 * grain, (on.wet ? 20 : 44) * grain), "foam")}
      </g>
    );
  }
  if (kind === "ships") {
    const rock = Math.sin(frame / 19 + seed) * 1.6 + broken * 11 + gone * 24;
    return (
      <g transform={outer} {...whole}>
        <g transform={`translate(0 ${n1(gone * w * 0.08)}) rotate(${(rock * look).toFixed(2)})`}><Ship w={w} vessel={vesselOf({ dress }, n.unit)} color={mix(fill, dark, broken * 0.3)} dark={dark} line={line} frame={frame} f={look} going={going} /></g>
        {broken > 0 && <g opacity={broken}><Smoke x={0} y={-w * 0.12} r={w * 0.17} frame={frame} ink={dark} seed={seed} fire={alert} /></g>}
        {fights > 0 && <Smoke x={look * w * 0.3} y={-w * 0.16} r={w * 0.13} frame={frame} ink={dark} seed={seed} />}
      </g>
    );
  }
  if (kind === "planes") {
    const gap = w / 2.6, size = gap * 0.46, a = rad(n.angle), c = Math.cos(a), d = Math.sin(a), roll = dice(seed);
    const fly = (down: number) => [0, 1, 2].map((i) => { const x = (i - 1) * gap, y = Math.abs(i - 1) * gap * 0.6 - gap * 0.3 + Math.sin(frame / 8 + i * 2) * 2, fall = gone * (20 + roll() * 40), s = size * (1 - gone * 0.4); return "M" + plane.map(([px, py]) => { const [u, v] = [x + px * s, y + py * s + fall]; return `${n1(u * c - v * d + down)} ${n1(u * d + v * c + down * 1.3)}`; }).join("L") + "Z"; }).join("");
    return (
      <g transform={outer} opacity={whole.opacity * (gone && n.trail ? n.trail.fade : 1)}>
        <path d={fly(16 * (1 - gone))} fill={dark} opacity={0.2} />
        <path d={fly(0)} fill={fill} stroke={line} strokeWidth={3.5} strokeLinejoin="round" />
        {(gone > 0 || broken > 0) && <g opacity={Math.max(gone, broken)}><Smoke x={0} y={0} r={w * 0.16} frame={frame} ink={dark} seed={seed} fire={alert} /></g>}
        {fights > 0 && <g opacity={fights}><Clash i={seed} x={aim[0] * w * 0.6} y={aim[1] * w * 0.6} r={24} frame={frame} alert={alert} dark={dark} /></g>}
      </g>
    );
  }
  // The ranks, each where the formation has it, then everybody standing up.
  const [across, back] = kind === "foot" ? [27 * grain, 25 * grain] : kind === "horse" ? [54 * grain, 40 * grain] : kind === "tanks" ? [78 * grain, 50 * grain] : [92 * grain, 76 * grain], side = Math.abs(aim[0]) > 0.7;
  // Side by side, people need more room across the picture than up it.
  const cols = Math.max(kind === "guns" ? 1 : 2, Math.round(w / (side ? back : across))), rows = kind === "guns" ? 1 : Math.max(2, Math.round((w * deep) / (side ? across : back))), gapX = w / cols, gapY = kind === "guns" ? 0 : Math.max(side ? across : back, (w * deep) / rows);
  const roll = dice(seed * 7 + 3), a = rad(n.angle), c = Math.cos(a), d = Math.sin(a), folk: { x: number; y: number; wet: boolean; draw: (p: Paint) => void }[] = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const [q, b, e, stays] = [roll(), roll(), roll(), roll() <= left], phase = q * 6.3, front = r === 0 ? 1 : 0.35;
    if (!stays) continue;
    const u = (i - (cols - 1) / 2) * gapX + (q - 0.5) * 5, v = (r - (rows - 1) / 2) * gapY + (b - 0.5) * 4 - fights * front * (5 + Math.sin(frame / 2.3 + phase * 2) * 6);
    let x = u * c - v * d, y = u * d + v * c;
    const runs = broken > 0.02;
    if (runs) { x += ((e - 0.5) * w * 0.55 + flee * b * 26) * broken; y += (q - 0.5) * (w * 0.34 + 50) * broken; }
    const moves = going || runs, swing = moves ? Math.sin(frame / (runs ? 1.9 : 2.8) + phase) : fights > 0.3 ? Math.sin(frame / 4 + phase) * 0.5 : 0, lies = gone * (0.95 + b * 0.5) * (q > 0.5 ? 1 : -1) * 1.15;
    const spot = stand(x, y + 20 * grain, 16 + q * 30); x = spot.x; y = spot.y - 20 * grain;
    const pose: Pose = { x, wet: spot.wet, y: y + (spot.wet ? (kind === "horse" ? 14 : 10) * grain : 0) + 20 * grain - (moves ? Math.abs(swing) * 2.5 : 0), s: grain * (0.96 + e * 0.08) * (kind === "guns" ? 1.45 : 1), f: runs ? flee : look, aim, swing, fights: fights > 0.3 && r < 2, flees: broken > 0.4, lies, dress };
    folk.push({ x, y, wet: spot.wet, draw: (p) => (kind === "foot" ? person(p, pose) : kind === "horse" ? rider(p, pose) : kind === "tanks" ? tank(p, pose) : cannon(p, pose, fights * Math.max(0, Math.sin(frame / 6 + i * 2)) * 6)) });
  }
  // Whoever is nearer stands in front.
  folk.sort((p, q) => p.y - q.y);
  const layers: { y: number; p: Paint; xs: number[]; foam: string }[] = [];
  for (const x of folk) { let l = layers[layers.length - 1]; if (!l || x.y - l.y > 11 * grain) layers.push((l = { y: x.y, p: bare(), xs: [], foam: "" })); x.draw(l.p); l.xs.push(x.x); if (x.wet) l.foam += ripple(x.x, x.y + 20 * grain, (kind === "foot" ? 13 : 25) * grain); }
  // Each row at sea sits in its own boats, four or so to a boat.
  const reach = (kind === "foot" ? 9 : 24) * grain, most = kind === "foot" ? 4 : 2;
  const boats = (l: (typeof layers)[number]) => {
    if (!afloat) return { wood: "", foam: "" };
    const xs = [...l.xs].sort((p, q) => p - q), y = l.y + 22 * grain; let wood = "", white = "";
    for (let i = 0; i < xs.length; i += most) { const [p, q] = [xs[i] - reach, xs[Math.min(xs.length, i + most) - 1] + reach]; wood += hull(p, q, y, grain * 0.8); white += ripple((p + q) / 2, y + 5 * grain, (q - p) * 0.42); }
    return { wood, foam: white };
  };
  const beach = [-0.5, 0, 0.5].flatMap((i) => [-0.5, 0.5].map((j) => seaAt(field, cx + i * (w + 28) * c - j * (rows * gapY + 16) * d, cy + i * (w + 28) * d + j * (rows * gapY + 16) * c + 14 * grain))).some((v) => v < 4); // its colour never lies on the sea
  const edge = (w * (kind === "guns" ? 0.2 : deep)) / 2 + 22, ways = Math.max(1, Math.round(w / 95)), shoots = kind === "guns" || kind === "tanks" || dress !== "shields";
  return (
    <g transform={outer} {...whole}>
      {kind !== "guns" && <rect transform={`translate(0 ${n1(14 * grain)}) rotate(${n.angle.toFixed(1)})`} x={-w / 2 - 14} y={-(rows * gapY) / 2 - 8} width={w + 28} height={rows * gapY + 16} rx={26} fill={color} fillOpacity={(beach ? 0 : 0.24) * (1 - broken) * (1 - gone)} />}
      {layers.map((l, i) => { const b = boats(l); return <g key={i}>{skin(l.p, i)}{boat(b.wood, "boat")}{foam(l.foam + b.foam, "foam")}</g>; })}
      {fights > 0 && broken < 0.05 && <g opacity={fights}>{Array.from({ length: ways }, (_, i) => {
        const u = (i - (ways - 1) / 2) * (w / ways), x = u * c + edge * d, y = u * d - edge * c;
        if (!shoots) return <Clash key={i} i={i + seed} x={x} y={y} r={22 * grain} frame={frame} alert={alert} dark={dark} />;
        const t = (frame / 34 + i * 0.37 + seed * 0.21) % 1, far = kind === "guns" ? 34 : 6;
        return <circle key={i} cx={x + aim[0] * (far + t * 34)} cy={y - 12 * grain + aim[1] * (far + t * 34) - t * 12} r={(5 + t * (kind === "guns" ? 26 : 16)) * grain} fill={t < 0.12 ? "#F6C244" : "#FFFFFF"} stroke={dark} strokeOpacity={0.3} strokeWidth={2} opacity={(1 - t) * 0.95} />;
      })}</g>}
    </g>
  );
}
