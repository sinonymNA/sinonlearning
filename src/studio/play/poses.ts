// How a body does each thing: where every joint is, a number of seconds after
// it began. Angles in radians. Arms and legs swing forward for more than 0.
import type { Deed, Mood } from "./schema.ts";

export type Limb = [swing: number, out: number, bend: number];
export type Pose = { up: number; tip: number; roll: number; spin: number; waist: number; twist: number; head: [nod: number, turn: number, tilt: number]; l: Limb; r: Limb; legL: [number, number]; legR: [number, number]; mouth: number; on: number; mood?: Mood };
const { sin, cos, abs, min, max, PI } = Math;
const clamp = (n: number, a = 0, b = 1) => min(b, max(a, n)), ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const spring = (t: number, k = 9) => { const u = max(0, t); return 1 - Math.exp(-u * k) * cos(u * k * 1.35); }; // gets there quickly and a little too far
const mix = (a: number, b: number, u: number) => a + (b - a) * u, arm = (a: Limb, b: Limb, u: number): Limb => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
const REST: Limb = [0.06, 0.12, 0.28];
export const still = (t: number, seed = 0): Pose => ({ up: 0, tip: 0, roll: 0, spin: 0, waist: 0.02 + 0.015 * sin(t * 2.1 + seed), twist: 0.03 * sin(t * 0.9 + seed * 2), head: [0.02 * sin(t * 1.7 + seed), 0.07 * sin(t * 0.8 + seed * 3), 0.03 * sin(t * 1.1 + seed)], l: [0.06 + 0.03 * sin(t * 2.1 + seed), 0.12, 0.28], r: [0.06 - 0.03 * sin(t * 2.1 + seed), 0.12, 0.28], legL: [0, 0], legR: [0, 0], mouth: 0, on: 1 });
const talk = (t: number, seed: number) => (sin(t * 21 + seed) + sin(t * 13.3 + seed * 2) > 0.1 ? 1 : 0);
export const stride = (p: Pose, t: number, fast: number, big: number): Pose => { const w = t * fast, s = sin(w); return { ...p, up: abs(cos(w)) * 0.05 * big, legL: [s * 0.62 * big, max(0, -cos(w)) * 0.75 * big], legR: [-s * 0.62 * big, max(0, cos(w)) * 0.75 * big], l: [-s * 0.62 * big, 0.1, 0.35 + 0.65 * (big - 0.7)], r: [s * 0.62 * big, 0.1, 0.35 + 0.65 * (big - 0.7)], twist: s * 0.1 * big, roll: s * 0.03, waist: 0.05 * big }; };
export const seated: Deed[] = ["sit", "write", "weave", "count"];

// `u` goes from 0 to 1 while somebody is on the way somewhere, and stays at 1.
export function poseFor(does: Deed, t: number, seed: number, held: boolean, moving: boolean): Pose {
  const p = still(t, seed), go = spring(t), soft = ease(t / 0.45), L = (b: Limb, u = go) => { p.l = arm(REST, b, u); }, R = (b: Limb, u = go) => { p.r = arm(REST, b, u); };
  if (moving) {
    if (does === "run" || does === "chase" || does === "leave" && seed % 2 > 1) { Object.assign(p, stride(p, t, 13, 1.35)); p.waist = 0.24; }
    else if (does === "sneak") { Object.assign(p, stride(p, t, 5.5, 0.95)); p.waist = 0.42; p.l = [0.9 + 0.2 * sin(t * 5.5), 0.1, 1.5]; p.r = [0.9 - 0.2 * sin(t * 5.5), 0.1, 1.5]; p.head = [-0.3, 0.5 * sin(t * 2.6), 0]; }
    else if (does === "march") { Object.assign(p, stride(p, t, 8, 1.1)); p.waist = -0.04; }
    else Object.assign(p, stride(p, t, 9, does === "enter" ? 1.12 : 0.95));
    if (held) { p.l = [0.75, 0.02, 1.0]; p.r = [0.75, 0.02, 1.0]; }
    return p;
  }
  switch (does) {
    case "talk": p.mouth = talk(t, seed); R([0.55 + 0.25 * sin(t * 4.1), 0.22, 1.25 + 0.3 * sin(t * 5.3)]); L([0.35 + 0.15 * sin(t * 3.3 + 1), 0.18, 0.9]); p.head[0] += 0.07 * sin(t * 6); break;
    case "teach": p.mouth = talk(t, seed); R([1.25 + 0.18 * sin(t * 5), 0.2, 0.75 + 0.35 * sin(t * 5)]); L([0.75, 0.12, 1.2]); p.waist = 0.08; p.head[0] += 0.08 * sin(t * 5); break;
    case "shout": p.mouth = 1 + (sin(t * 12) > -0.6 ? 1 : 0); R([2.35 + 0.22 * sin(t * 12), 0.35, 0.35]); L([0.3, 0.5, 0.9]); p.waist = 0.16 + 0.04 * sin(t * 12); p.up = abs(sin(t * 6)) * 0.03; p.head[0] = -0.1; break;
    case "whisper": p.mouth = talk(t, seed); R([1.35, -0.12, 1.95]); p.waist = 0.24 * soft; p.head = [0.05, 0.35 + 0.08 * sin(t * 3), 0.08]; break;
    case "point": R([1.52 + 0.04 * sin(t * 9), 0.05, 0.04]); L([-0.1, 0.32, 0.9]); p.waist = 0.09 * go; p.mouth = talk(t, seed); break;
    case "show": R([1.95 + 0.05 * sin(t * 4), 0.1, 0.45]); L([0.25, 0.2, 0.6]); p.head[0] = -0.14; break;
    case "give": case "trade": { const reach = 0.35 + 0.65 * ease((t - 0.25) / 0.45); R([1.35 * reach, 0.02, 0.35]); L([0.5, 0.1, 0.9]); p.waist = 0.16 * reach; break; }
    case "take": { const reach = sin(clamp(t / 0.9) * PI), back = ease((t - 0.6) / 0.4); R([1.35 * reach + 0.85 * back, 0.05, 0.3 + 1.1 * back]); p.waist = 0.18 * reach; break; }
    case "read": R([0.95, -0.06, 1.05]); L([0.95, -0.06, 1.05]); p.head = [0.34 + 0.03 * sin(t * 2), 0.09 * sin(t * 2.4), 0]; break;
    case "write": p.waist = 0.24; R([0.92 + 0.05 * sin(t * 17), -0.05 + 0.1 * sin(t * 3), 0.9 + 0.05 * sin(t * 13)]); L([0.9, 0.12, 0.8]); p.head = [0.36, 0.06 * sin(t * 3), 0]; break;
    case "think": R([1.18, -0.22, 2.1]); L([0.72, -0.35, 1.45]); p.head = [-0.12 + 0.05 * sin(t * 1.4), 0.2 * sin(t * 1.1), 0.15]; break;
    case "shrug": { const s = 0.75 + 0.25 * sin(t * 4); L([0.35, 0.62 * s, 1.35]); R([0.35, 0.62 * s, 1.35]); p.head = [0, 0.1 * sin(t * 3), 0.2]; p.up = 0.02 * s; break; }
    case "wave": R([2.75, 0.35 + 0.35 * sin(t * 9), 0.4]); p.head[2] = 0.1 * sin(t * 4.5); break;
    case "bow": { const b = ease(t / 0.5) * (0.82 + 0.06 * sin(t * 2)); p.waist = 0.95 * b; p.head = [0.3 * b, 0, 0]; if (held) { R([1.35, 0, 0.3]); L([1.35, 0, 0.3]); } else { R([0.6, -0.2, 1.3]); L([0.6, -0.2, 1.3]); } break; }
    case "kneel": p.up = -0.31 * soft; p.legL = [0.02, 1.55 * soft]; p.legR = [0.02, 1.55 * soft]; p.waist = 0.24 * soft; p.head = [0.34 * soft, 0.04 * sin(t * 2), 0]; R([0.75, -0.2, 1.35]); L([0.75, -0.2, 1.35]); break;
    case "sit": p.head[1] += 0.12 * sin(t * 0.9); R([0.55, 0, 0.8]); L([0.55, 0, 0.8]); break;
    case "sleep": p.tip = -PI / 2; p.up = 0.16; p.waist = 0.03 * sin(t * 2.2); R([0.2, 0.2, 0.2]); L([0.2, 0.2, 0.2]); break;
    case "eat": R([0.95 + 0.3 * sin(t * 6), -0.1, 1.75 + 0.3 * sin(t * 6)]); L([0.75, 0, 1.2]); p.mouth = sin(t * 12) > 0 ? 1 : 0; break;
    case "drink": { const d = ease((t - 0.2) / 0.5); R([1.05 + 0.32 * d, -0.12, 1.55 + 0.3 * d]); p.head[0] = -0.26 * d; break; }
    case "count": { const n = sin(t * 9); p.waist = 0.14; R([0.95 + 0.12 * n, 0.02 + 0.12 * sin(t * 4.5), 0.85]); L([0.95 - 0.12 * n, 0.05, 0.85]); p.head = [0.32, 0.12 * sin(t * 4.5), 0]; p.mouth = sin(t * 9) > 0.4 ? 1 : 0; break; }
    case "hammer": { const c = (t * 1.7) % 1, a = c < 0.6 ? ease(c / 0.6) : 1 - ease((c - 0.6) / 0.14); R([0.7 + 1.9 * a, 0.1, 0.5 + 0.7 * a]); L([0.8, 0.05, 0.9]); p.waist = 0.22 - 0.18 * a; p.head[0] = 0.22; break; }
    case "weave": { const s = sin(t * 7); p.waist = 0.18; R([1.0 + 0.1 * s, 0.05 + 0.32 * max(0, s), 0.75]); L([1.0 - 0.1 * s, 0.05 + 0.32 * max(0, -s), 0.75]); p.head = [0.26, 0.18 * s, 0]; break; }
    case "dig": { const c = sin(t * 5.2); p.waist = 0.36 + 0.2 * c; R([0.95 - 0.45 * c, 0, 0.6]); L([1.2 - 0.45 * c, -0.05, 0.4]); p.legL = [0.3, 0.2]; p.legR = [-0.2, 0.1]; p.head[0] = 0.2; break; }
    case "sweep": { const c = sin(t * 4.4); p.waist = 0.24; p.twist = 0.32 * c; R([0.85, 0.05, 0.6]); L([1.1, -0.1, 0.5]); p.head[0] = 0.24; break; }
    case "carry": L([0.95, 0.02, 0.8]); R([0.95, 0.02, 0.8]); p.waist = -0.06; p.legL = [0.06, 0]; p.legR = [-0.06, 0]; break;
    case "push": { const c = abs(sin(t * 3.4)); L([1.35 + 0.15 * c, 0, 0.55 - 0.5 * c]); R([1.35 + 0.15 * c, 0, 0.55 - 0.5 * c]); p.waist = 0.2 + 0.12 * c; p.legL = [0.45, 0.35]; p.legR = [-0.4, 0]; break; }
    case "grab": { const pull = 0.12 * sin(t * 8); R([1.4, 0, 0.18 + pull]); L([1.3, 0.08, 0.28 - pull]); p.waist = 0.14 + pull * 0.6; p.legL = [0.3, 0.2]; p.legR = [-0.3, 0]; break; }
    case "shake": R([1.02 + 0.14 * sin(t * 11), -0.05, 0.42]); p.head[0] += 0.08 * sin(t * 5); p.waist = 0.08; break;
    case "refuse": p.head = [0.05, 0.42 * sin(t * 8.5), 0]; R([0.9, -0.42, 1.65]); L([0.82, -0.42, 1.65]); p.waist = -0.06; break;
    case "nod": p.head[0] = 0.16 + 0.2 * sin(t * 7); break;
    case "fall": { const f = ease(t / 0.55); p.tip = -1.5 * f; p.up = 0.16 * f; L([0.6 + sin(t * 14) * 0.6 * (1 - f), 1.1 * f, 0.2]); R([0.6 - sin(t * 14) * 0.6 * (1 - f), 1.1 * f, 0.2]); p.legL = [0.4 * (1 - f) + 0.15, 0.2]; break; }
    case "hide": p.up = -0.26 * soft; p.legL = [0.9 * soft, 1.7 * soft]; p.legR = [0.9 * soft, 1.7 * soft]; p.waist = 0.42 * soft; R([1.75, -0.1, 1.6]); L([1.75, -0.1, 1.6]); p.head = [0.1 - 0.2 * max(0, sin(t * 2)), 0.3 * sin(t * 1.6), 0]; break;
    case "look": p.head = [-0.04, 0.42 * sin(t * 1.9 + seed), 0]; p.twist = 0.1 * sin(t * 1.9 + seed); if (t > 0.2) R([1.72, 0.1, 1.72], soft); break;
    case "cry": p.waist = 0.24 + 0.04 * sin(t * 9); p.head = [0.38 + 0.05 * sin(t * 9), 0, 0]; R([1.3, -0.24, 2.05]); L([1.3, -0.24, 2.05]); p.up = 0.012 * sin(t * 18); break;
    case "laugh": p.waist = -0.13 + 0.08 * sin(t * 13); p.head = [-0.22 + 0.06 * sin(t * 13), 0, 0.07]; p.mouth = 2; R([0.7, -0.2, 1.5]); L([0.7, -0.2, 1.5]); p.up = 0.02 * abs(sin(t * 13)); break;
    case "cheer": { const h = abs(sin(t * 6 + seed)); p.up = 0.16 * h; L([2.8, 0.28 + 0.12 * h, 0.25]); R([2.8, 0.28 + 0.12 * h, 0.25]); p.mouth = 2; p.legL = [0.12 * h, 0.35 * h]; p.legR = [0.12 * h, 0.35 * h]; break; }
    case "jump": { const h = abs(sin(t * 4.4)); p.up = 0.38 * h; L([1.6 * h, 0.7, 0.3]); R([1.6 * h, 0.7, 0.3]); p.legL = [0.5 * h, 0.9 * h]; p.legR = [0.4 * h, 0.9 * h]; p.mouth = 2; break; }
    case "dance": { const c = sin(t * 7); p.roll = 0.09 * c; p.up = abs(c) * 0.06; p.twist = 0.3 * c; L([1.5 + 0.9 * c, 0.4, 1.0]); R([1.5 - 0.9 * c, 0.4, 1.0]); p.legL = [0.3 * max(0, c), 0.6 * max(0, c)]; p.legR = [0.3 * max(0, -c), 0.6 * max(0, -c)]; break; }
    case "gasp": { const g = spring(t, 14); p.waist = -0.16 * g; p.head = [-0.1 * g, 0, 0]; L([1.2, 0.5, 1.55], g); R([1.2, 0.5, 1.55], g); p.up = 0.07 * max(0, sin(clamp(t / 0.32) * PI)); p.mouth = 2; p.on = -1; break; }
    case "tremble": { const s = 0.02 * sin(t * 46); p.waist = 0.16; p.roll = s; p.head = [0.12, s * 2 + 0.2 * sin(t * 1.8), s * 2]; R([1.15, -0.28, 1.95]); L([1.15, -0.28, 1.95]); break; }
    case "stomp": { const c = (t * 2.3) % 1, k = c < 0.5 ? ease(c / 0.5) : 1 - ease((c - 0.5) / 0.14); p.legR = [0.85 * k, 1.1 * k]; L([0.2, 0.42, 1.2 + 0.1 * sin(t * 20)]); R([0.2, 0.42, 1.2 - 0.1 * sin(t * 20)]); p.waist = 0.15; p.head = [0.1, 0.05 * sin(t * 24), 0]; break; }
    case "open": case "shut": { const c = ease((t - 0.15) / 0.4); L([1.2 + 0.15 * c, 0.3, 0.35 + 0.5 * c]); R([0.2, 0.2, 0.5]); p.waist = 0.12 - 0.14 * c; p.legL = [0.2, 0.12]; p.legR = [-0.2, 0]; break; }
    case "tape": case "peel": { const w = sin(t * 7); L([1.18 + 0.05 * w, 0.08, 0.55]); R([1.1 - 0.05 * w, -0.12, 0.8]); p.waist = 0.24 * soft; p.head = [0.14, 0.05 * w, 0]; break; }
    case "phone": p.mouth = talk(t, seed); R([1.5, 0.34, 2.15]); L([0.4 + 0.2 * sin(t * 4), 0.25, 1.1]); p.head = [0.02, 0.12 * sin(t * 1.7), -0.1]; break;
    case "surrender": L([2.55 + 0.04 * sin(t * 17), 0.42, 0.55]); R([2.55 - 0.04 * sin(t * 17), 0.42, 0.55]); p.waist = -0.05; p.head = [0, 0.18 * sin(t * 2.2), 0]; break;
    case "salute": R([1.7, 0.55, 2.1], spring(t, 13)); p.waist = -0.06; break;
    case "throw": { const c = clamp(t / 0.75), a = c < 0.55 ? ease(c / 0.55) : 1 - ease((c - 0.55) / 0.2); R([0.9 + 1.9 * a, 0.18, 0.4 + 1.1 * a]); L([1.0 * a, 0.2, 0.4]); p.waist = -0.22 * a + 0.2 * (c > 0.55 ? 1 : 0); p.legL = [0.4, 0.2]; p.legR = [-0.3, 0]; break; }
    case "drop": L([0.8, 0.35, 0.8], spring(t, 12)); R([0.8, 0.35, 0.8], spring(t, 12)); p.head[0] = 0.3; p.mouth = 2; break;
    case "fight": { const c = sin(t * 9 + seed); R([1.35, 0, 1.4 - 1.3 * max(0, c)]); L([1.35, 0, 1.4 - 1.3 * max(0, -c)]); p.waist = 0.14; p.twist = 0.3 * c; p.legL = [0.35, 0.25]; p.legR = [-0.35, 0.05]; p.up = 0.03 * abs(c); break; }
    case "fly": { const u = max(0, t - 0.4); p.up = u > 0 ? min(14, 1.6 * u + 6 * u * u) : -0.2 * sin(clamp(t / 0.4) * PI); p.spin = u * 9; p.roll = 0.5 * sin(u * 8); L([2.6 + 0.4 * sin(t * 24), 0.6, 0.2]); R([2.6 - 0.4 * sin(t * 24), 0.6, 0.2]); p.legL = [0.6 * sin(t * 20), 0.5]; p.legR = [-0.6 * sin(t * 20), 0.5]; p.mouth = 2; break; }
    case "spin": p.spin = t * 11; L([0.3, 1.5, 0.1]); R([0.3, 1.5, 0.1]); p.up = abs(sin(t * 11)) * 0.05; p.mouth = 2; break;
    case "grow": L([0.5, 0.9, 1.5]); R([0.5, 0.9, 1.5]); p.waist = -0.1; p.mouth = 2; break;
    case "shrink": L([0.3, 0.2, 0.5]); R([0.3, 0.2, 0.5]); p.head = [-0.3 * go, 0.1 * sin(t * 5), 0]; break;
    case "flat": L([0.05, 0.16, 0.1], 1); R([0.05, 0.16, 0.1], 1); p.head = [-0.2, 0, 0.1 * sin(t * 3)]; p.mouth = 2; break;
    default: if (held) { R([0.95, -0.02, 1.05]); }
  }
  return p;
}
// A deed says how somebody feels, unless the script says it.
export const feels: Partial<Record<Deed, Mood>> = { surrender: "scared", tape: "sly", fly: "shocked", flat: "shocked", shrink: "scared", spin: "happy", grow: "sly", shout: "angry", stomp: "angry", refuse: "angry", grab: "angry", fight: "angry", push: "angry", gasp: "shocked", drop: "shocked", fall: "shocked", tremble: "scared", hide: "scared", cry: "sad", kneel: "sad", sneak: "sly", whisper: "sly", laugh: "happy", cheer: "happy", dance: "happy", jump: "happy", shake: "happy", wave: "happy", drink: "happy", eat: "happy", sleep: "tired" };
