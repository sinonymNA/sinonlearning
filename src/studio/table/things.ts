// What can stand on the table: every thing is a few turned or sawn pieces of
// wood, written down as outlines. Pure data and sums; world.js gives it depth
// and light. A round thing is cut like a pie, a flat one into upright strips,
// and a share of it is always its true share.
import { isOwn, thingFrom, type Own, type OwnId } from "./own.ts";
export { thingFrom };

export type Pt = [number, number];
export type Part =
  | { kind: "turn"; line: Pt[]; color: string; inside?: string; ruffle?: number; corners?: number; rough?: number; seeds?: boolean; at?: Pt } // [distance from the middle, height] from the bottom up
  | { kind: "flat"; line: Pt[]; z: number; deep: number; color: string; inside?: string };
export type Thing = { name: string; words: string; cut: "pie" | "strips"; parts: Part[] };

const turn = (color: string, line: Pt[], more: object = {}): Part => ({ kind: "turn", color, line, ...more }) as Part;
const flat = (color: string, line: Pt[], z = 0, deep = 0.5, inside?: string): Part => ({ kind: "flat", color, line, z, deep, inside });
const box = (x: number, y: number, w: number, h: number, r = 0.05): Pt[] => {
  const q = Math.min(r, w / 2, h / 2), out: Pt[] = [];
  for (const [cx, cy, a] of [[x + w - q, y + q, -90], [x + w - q, y + h - q, 0], [x + q, y + h - q, 90], [x + q, y + q, 180]] as const) for (let i = 0; i <= 4; i++) out.push([cx + Math.cos(((a + i * 22.5) * Math.PI) / 180) * q, cy + Math.sin(((a + i * 22.5) * Math.PI) / 180) * q]);
  return out;
};
const disc = (x: number, y: number, r: number, ry = r, n = 36): Pt[] => Array.from({ length: n }, (_, i): Pt => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * ry]);
// Through the points, softly.
export function soft(q: Pt[], steps = 4, closed = false): Pt[] {
  const at = (i: number) => (closed ? q[(i + q.length) % q.length] : q[Math.max(0, Math.min(q.length - 1, i))]), out: Pt[] = [], last = closed ? q.length : q.length - 1;
  for (let i = 0; i < last; i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as Pt);
  }
  return closed ? out : [...out, q[q.length - 1]];
}
// A dollar sign, in three strokes that a saw could follow.
const dollar = (x: number, y: number, s: number, z: number, color: string): Part[] => {
  const w = 0.16 * s, mid: Pt[] = soft([[0.34, 0.36], [0.05, 0.52], [-0.32, 0.34], [-0.2, 0.08], [0.2, -0.08], [0.32, -0.34], [-0.05, -0.52], [-0.34, -0.36]], 5), side = (k: number) => mid.map(([px, py], i): Pt => { const [a, b] = [mid[Math.max(0, i - 1)], mid[Math.min(mid.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + px * s - ((b[1] - a[1]) / l) * w * k * 0.5, y + py * s + ((b[0] - a[0]) / l) * w * k * 0.5]; });
  return [flat(color, [...side(1), ...side(-1).reverse()], z, 0.05), flat(color, box(x - w * 0.3, y - 0.7 * s, w * 0.6, 1.4 * s, 0.01), z, 0.04)];
};
const wheels = (xs: number[], r = 0.27, z = 0.36): Part[] => xs.flatMap((x) => [flat("#262A33", disc(x, r, r), z, 0.2), flat("#D9DDE3", disc(x, r, r * 0.45), z + 0.1, 0.05)]);
const pane = "#BFE3EE";

const make = {
  burger: { name: "Burger", words: "hamburger cheeseburger sandwich lunch fast food meal", cut: "pie", parts: [
    turn("#CF9550", soft([[0, 0], [0.7, 0], [0.93, 0.05], [1, 0.17], [0.96, 0.27], [0.85, 0.3], [0, 0.3]]), { inside: "#F6E3BA" }),
    turn("#63A52B", [[0, 0.33], [0.4, 0.36], [0.8, 0.42], [1.06, 0.38], [1.08, 0.4], [0.8, 0.47], [0.4, 0.46], [0, 0.46]], { ruffle: 1 }),
    turn("#D6301F", soft([[0, 0.47], [0.86, 0.47], [0.95, 0.51], [0.86, 0.57], [0, 0.57]]), { inside: "#EE6A50" }),
    turn("#5B2F1D", soft([[0, 0.58], [0.75, 0.58], [0.97, 0.62], [1.04, 0.74], [0.98, 0.86], [0.8, 0.9], [0, 0.9]]), { inside: "#7F4630", rough: 1 }),
    turn("#FBB11E", [[0, 0.92], [0.98, 0.92], [1.0, 0.94], [0.98, 0.965], [0, 0.965]], { corners: 1 }),
    turn("#CB8740", soft([[0, 0.97], [0.8, 0.97], [0.95, 1], [1.03, 1.11], [1, 1.29], [0.84, 1.48], [0.55, 1.63], [0.25, 1.7], [0, 1.72]]), { inside: "#F6E3BA", seeds: true }),
  ] },
  pizza: { name: "Pizza", words: "pie slice", cut: "pie", parts: [
    turn("#D9974A", soft([[0, 0], [1.15, 0], [1.3, 0.05], [1.32, 0.16], [1.22, 0.24], [1.1, 0.2], [1.06, 0.13], [0, 0.13]]), { inside: "#F3DDAE" }),
    turn("#F8C64B", [[0, 0.13], [1.08, 0.13], [1.06, 0.18], [0, 0.18]], { rough: 0.4 }),
    ...[[0, 0], [0.62, 0.2], [0.1, 0.68], [-0.55, 0.42], [-0.6, -0.3], [-0.05, -0.66], [0.58, -0.45], [0.92, -0.08], [-0.2, 0.98], [-0.98, 0.05]].map(([x, z]) => turn("#C93A26", soft([[0, 0.17], [0.15, 0.17], [0.17, 0.2], [0.14, 0.22], [0, 0.215]], 3), { at: [x, z] })),
  ] },
  cake: { name: "Cake", words: "pie dessert birthday economy", cut: "pie", parts: [
    turn("#F7D7DF", [[0, 0], [0.98, 0], [1, 0.02], [1, 0.5], [0, 0.5]], { inside: "#E8B574" }), turn("#FFF6EE", [[0, 0.5], [1.02, 0.5], [1.02, 0.6], [0, 0.6]]), turn("#F7D7DF", [[0, 0.6], [1, 0.6], [1, 1.04], [0, 1.04]], { inside: "#E8B574" }), turn("#FFF6EE", soft([[0, 1.04], [1.04, 1.02], [1.07, 1.1], [1.02, 1.18], [0, 1.2]])),
    ...Array.from({ length: 8 }, (_, i) => turn("#D6263C", soft([[0, 1.18], [0.1, 1.2], [0.12, 1.28], [0.06, 1.38], [0, 1.4]], 3), { at: [Math.cos((i / 8) * 6.283) * 0.78, Math.sin((i / 8) * 6.283) * 0.78] })),
  ] },
  coin: { name: "Coin", words: "money cash dollar cents quarter penny denarius silver currency", cut: "pie", parts: [turn("#E7B33C", [[0, 0], [1.05, 0], [1.1, 0.04], [1.1, 0.2], [1.05, 0.24], [0.95, 0.24], [0.92, 0.2], [0, 0.2]], { inside: "#F5D27A" })] },
  coffee: { name: "Coffee", words: "latte cup drink tea mug", cut: "pie", parts: [turn("#FBF7EE", [[0, 0], [0.5, 0], [0.53, 0.03], [0.74, 1.5], [0, 1.5]], { inside: "#6B4027" }), turn("#B9794A", [[0.555, 0.35], [0.6, 0.35], [0.71, 1.1], [0.665, 1.1]].map(([x, y]): Pt => [x + 0.02, y])), turn("#3A2A22", soft([[0, 1.5], [0.78, 1.5], [0.82, 1.55], [0.78, 1.62], [0.66, 1.66], [0.62, 1.76], [0, 1.76]], 3))] },
  barrel: { name: "Barrel", words: "oil wine crude petroleum keg cask", cut: "pie", parts: [turn("#9A6236", soft([[0, 0], [0.62, 0], [0.8, 0.5], [0.84, 0.85], [0.8, 1.2], [0.62, 1.7], [0, 1.7]]), { inside: "#5B3416" }), ...[0.3, 0.62, 1.02, 1.36].map((y) => { const r = 0.62 + 0.225 * Math.sin((y / 1.7) * Math.PI); return turn("#5D6470", [[r - 0.03, y], [r + 0.03, y], [r + 0.035, y + 0.1], [r - 0.03, y + 0.1]]); })] },
  sack: { name: "Sack", words: "grain rice wheat flour cotton sugar bag of food crop harvest corn seeds", cut: "pie", parts: [turn("#D8BC87", soft([[0, 0], [0.6, 0], [0.82, 0.18], [0.86, 0.6], [0.7, 1.05], [0.34, 1.28], [0.3, 1.36], [0.46, 1.6], [0, 1.52]]), { inside: "#F4E4B4", rough: 0.8 }), turn("#A5502F", soft([[0.3, 1.26], [0.39, 1.28], [0.39, 1.36], [0.3, 1.38]], 3))] },
  bill: { name: "Dollar bill", words: "note banknote cash paper money dollar bills", cut: "strips", parts: [flat("#7FB08A", box(-1.45, 0, 2.9, 1.3, 0.04), 0, 0.14, "#D5E6D2"), flat("#E3EFDB", box(-1.33, 0.12, 2.66, 1.06, 0.03), 0.08, 0.04), flat("#4F8A62", disc(0, 0.65, 0.42, 0.42), 0.11, 0.04), ...dollar(0, 0.65, 0.52, 0.15, "#EAF4E3"), ...[-1.05, 1.05].map((x) => flat("#4F8A62", disc(x, 0.65, 0.17), 0.11, 0.04))] },
  paycheck: { name: "Paycheck", words: "salary wages wage income pay check cheque tax taxes", cut: "strips", parts: [flat("#F7F3E6", box(-1.45, 0, 2.9, 1.35, 0.04), 0, 0.14, "#D9D2BB"), flat("#2F6FB5", box(-1.45, 1.1, 2.9, 0.25, 0.04), 0.03, 0.12), ...[[-1.25, 0.82, 1.5], [-1.25, 0.6, 1.1], [-1.25, 0.2, 0.9]].map(([x, y, w]) => flat("#8FA0B5", box(x, y, w, 0.08, 0.02), 0.08, 0.03)), flat("#CFE7D3", box(0.55, 0.52, 0.72, 0.42, 0.05), 0.08, 0.04), ...dollar(0.91, 0.73, 0.25, 0.12, "#2E7D4F"), flat("#33415C", soft([[0.45, 0.2], [0.62, 0.34], [0.72, 0.18], [0.86, 0.32], [1, 0.18], [1.24, 0.27], [1, 0.14], [0.86, 0.26], [0.72, 0.13], [0.6, 0.28]], 3, true), 0.08, 0.03)] },
  card: { name: "Credit card", words: "debit debt credit loan interest", cut: "strips", parts: [flat("#3E4DB8", box(-1.2, 0, 2.4, 1.5, 0.14), 0, 0.16, "#C7CCF2"), flat("#262C5E", box(-1.2, 1.02, 2.4, 0.24, 0.01), 0.07, 0.05), flat("#F0C24E", box(-0.95, 0.5, 0.42, 0.32, 0.06), 0.09, 0.05), ...[0, 1, 2, 3].map((i) => flat("#DCE0FB", box(-0.95 + i * 0.5, 0.2, 0.38, 0.1, 0.03), 0.09, 0.04))] },
  house: { name: "House", words: "home rent mortgage apartment housing property building", cut: "strips", parts: [flat("#F3E2C2", box(-0.95, 0, 1.9, 1.15, 0.02), 0, 0.9, "#E7B98C"), flat("#C2442F", [[-1.18, 1.1], [1.18, 1.1], [0, 1.98]], 0, 1.06, "#8E2D1E"), flat("#8E5A34", box(0.5, 1.45, 0.26, 0.55, 0.02), -0.1, 0.26), flat("#2F6E7C", box(-0.2, 0, 0.44, 0.76, 0.03), 0.46, 0.08), ...[-0.58, 0.6].map((x) => flat(pane, box(x - 0.2, 0.42, 0.4, 0.4, 0.02), 0.46, 0.07)), flat("#F5D26B", disc(0, 1.45, 0.15), 0.54, 0.05)] },
  shop: { name: "Shop", words: "store restaurant business small business market corner shop company", cut: "strips", parts: [flat("#F2E3C6", box(-1.1, 0, 2.2, 1.6, 0.03), 0, 0.8, "#D8B98C"), flat("#2B4C8C", box(-1.15, 1.38, 2.3, 0.34, 0.04), 0.06, 0.85), ...Array.from({ length: 8 }, (_, i) => flat(i % 2 ? "#FBF6EA" : "#D8432F", box(-1.2 + i * 0.3, 0.98, 0.3, 0.36, 0.04), 0.52, 0.36)), flat(pane, box(-0.92, 0.28, 1, 0.62, 0.02), 0.4, 0.07), flat("#2F6E7C", box(0.36, 0, 0.5, 0.86, 0.03), 0.4, 0.09)] },
  factory: { name: "Factory", words: "plant industry manufacturing maker production mill", cut: "strips", parts: [flat("#B7654A", [[-1.2, 0], [1.2, 0], [1.2, 0.9], [0.8, 1.25], [0.8, 0.9], [0.4, 1.25], [0.4, 0.9], [0, 1.25], [0, 0.9], [-0.4, 1.25], [-0.4, 0.9], [-1.2, 0.9]], 0, 0.9, "#8B4532"), ...[-1, -0.66].map((x) => flat("#7C8794", box(x - 0.12, 0.8, 0.24, 1.15, 0.02), -0.1, 0.26)), ...[-0.85, -0.3, 0.25, 0.8].map((x) => flat("#FBE3A2", box(x - 0.17, 0.36, 0.34, 0.26, 0.02), 0.46, 0.06))] },
  bank: { name: "Bank", words: "government treasury tax office congress court fed federal reserve capitol senate parliament temple", cut: "strips", parts: [flat("#E9E4D6", box(-1.25, 0, 2.5, 0.2, 0.02), 0.05, 1.05), ...[-0.95, -0.48, 0, 0.48, 0.95].map((x) => flat("#F7F3E9", box(x - 0.12, 0.2, 0.24, 0.9, 0.05), 0.3, 0.24)), flat("#C9C2AE", box(-1.1, 0.2, 2.2, 0.9, 0.01), -0.1, 0.5), flat("#E9E4D6", box(-1.25, 1.1, 2.5, 0.18, 0.02), 0.05, 0.95), flat("#F7F3E9", [[-1.3, 1.28], [1.3, 1.28], [0, 1.85]], 0.05, 0.95, "#D2CAB4"), ...dollar(0, 1.49, 0.22, 0.55, "#C79A2C")] },
  car: { name: "Car", words: "vehicle auto automobile suv used car driving insurance", cut: "strips", parts: [flat("#D8402F", soft([[-1.45, 0.3], [-1.45, 0.68], [-1.15, 0.8], [-0.72, 0.86], [-0.42, 1.27], [0.4, 1.28], [0.78, 0.86], [1.32, 0.76], [1.46, 0.6], [1.45, 0.3]], 5), 0, 0.72, "#8F261B"), flat(pane, [[-0.6, 0.88], [-0.36, 1.18], [-0.04, 1.18], [-0.04, 0.88]], 0.34, 0.1), flat(pane, [[0.05, 0.88], [0.05, 1.18], [0.36, 1.18], [0.63, 0.88]], 0.34, 0.1), flat("#FFE08A", disc(1.32, 0.6, 0.09), 0.34, 0.1), ...wheels([-0.86, 0.86])] },
  truck: { name: "Truck", words: "delivery lorry shipping transport trucking semi freight van", cut: "strips", parts: [flat("#F4EFE2", box(-1.5, 0.36, 1.95, 1.2, 0.04), 0, 0.8, "#CDBFA0"), flat("#2F6FB5", box(-1.5, 0.78, 1.95, 0.22, 0.01), 0.02, 0.8), flat("#D8402F", [[0.52, 0.34], [1.45, 0.34], [1.45, 0.82], [1.2, 1.24], [0.52, 1.24]], 0, 0.76, "#8F261B"), flat(pane, [[0.82, 0.82], [0.82, 1.12], [1.12, 1.12], [1.3, 0.82]], 0.36, 0.08), flat("#3A404C", box(-1.5, 0.24, 2.95, 0.14, 0.02), 0, 0.6), ...wheels([-1.05, -0.45, 1.02], 0.25)] },
  ship: { name: "Ship", words: "boat container cargo trade port import export vessel", cut: "strips", parts: [flat("#2E3B55", [[-1.5, 0.52], [-1.25, 0], [1.12, 0], [1.58, 0.62], [1.2, 0.52]], 0, 0.8, "#18202F"), flat("#C2442F", [[-1.32, 0.14], [-1.25, 0], [1.12, 0], [1.22, 0.14]], 0.02, 0.8), ...[[-1.0, 0.52, "#E2A02E"], [-0.55, 0.52, "#3E8C6B"], [-0.1, 0.52, "#D8402F"], [0.35, 0.52, "#2F6FB5"], [-1.0, 0.82, "#2F6FB5"], [-0.55, 0.82, "#D8402F"], [-0.1, 0.82, "#E2A02E"]].map(([x, y, c]) => flat(c as string, box(x as number, y as number, 0.43, 0.29, 0.02), 0, 0.66)), flat("#F7F3E9", box(0.84, 0.52, 0.42, 0.8, 0.03), 0, 0.6), flat(pane, box(0.9, 1.06, 0.3, 0.14, 0.02), 0.3, 0.05)] },
  sailship: { name: "Sailing ship", words: "sailing sail caravel galleon frigate fleet navy voyage explorer columbus armada pirate", cut: "strips", parts: [flat("#8A5530", soft([[-1.32, 0.86], [-1.3, 0.42], [-1.05, 0.06], [-0.7, 0], [0.72, 0], [1.02, 0.12], [1.32, 0.6], [0.86, 0.5], [-0.5, 0.48], [-0.72, 0.8]], 3, true), 0, 0.62, "#C98F58"), flat("#E8B03A", [[-1.28, 0.44], [-1.2, 0.34], [1.12, 0.34], [1.2, 0.44]], 0.02, 0.64), ...[[-0.74, 1.75], [0.02, 2.2], [0.66, 1.8]].map(([x, h]) => flat("#6B4226", box(x - 0.035, 0.45, 0.07, h - 0.45, 0.02), 0, 0.08)), ...([[-0.74, 0.86, 0.34, 0.62], [0.02, 0.74, 0.44, 0.66], [0.02, 1.46, 0.34, 0.46], [0.66, 0.84, 0.36, 0.66]] as const).map(([x, y, w, h]) => flat("#FBF3DF", soft([[x - w, y], [x - w * 0.9, y + h / 2], [x - w * 0.86, y + h], [x + w * 0.86, y + h], [x + w * 1.12, y + h / 2], [x + w, y]], 3, true), 0.1, 0.07)), flat("#D8402F", [[0.05, 2.06], [0.5, 2.14], [0.05, 2.24]], 0, 0.05)] },
  junk: { name: "Chinese junk", words: "junk dhow treasure zheng he ming chinese ship", cut: "strips", parts: [flat("#7A4428", soft([[-1.36, 1.0], [-1.28, 0.4], [-0.95, 0.02], [0.8, 0], [1.16, 0.22], [1.36, 0.72], [0.98, 0.52], [-0.66, 0.48], [-0.82, 0.9]], 3, true), 0, 0.66, "#C98F58"), flat("#D8402F", [[-1.27, 0.38], [-1.2, 0.26], [1.12, 0.26], [1.22, 0.38]], 0.02, 0.68), ...[-0.62, 0.16, 0.82].map((x) => flat("#5B3A28", box(x - 0.035, 0.45, 0.07, 1.3, 0.02), 0, 0.08)), ...([[-0.62, 0.72, 0.3, 0.86], [0.16, 0.66, 0.42, 1.24], [0.82, 0.74, 0.28, 0.74]] as const).flatMap(([x, y, w, h]) => [flat("#C9702F", [[x - w, y], [x + w, y + 0.06], [x + w * 1.05, y + h * 0.72], [x + w * 0.3, y + h], [x - w * 0.7, y + h * 0.9]], 0.1, 0.06), ...[0.16, 0.36, 0.56, 0.76].map((k) => flat("#7A3A1C", box(x - w * 0.94, y + h * k, w * 1.9, 0.035, 0.01), 0.14, 0.05))])] },
  steamship: { name: "Steamship", words: "steamer steamboat steam ocean liner battleship warship gunboat immigrants", cut: "strips", parts: [flat("#20262F", [[-1.5, 0.62], [-1.3, 0], [1.16, 0], [1.5, 0.74], [1.1, 0.62]], 0, 0.64, "#4B5563"), flat("#C2342C", [[-1.36, 0.16], [-1.3, 0], [1.16, 0], [1.24, 0.16]], 0.02, 0.66), flat("#F7F3E9", box(-1.02, 0.62, 1.86, 0.3, 0.03), 0, 0.5), flat("#F7F3E9", box(0.3, 0.9, 0.44, 0.3, 0.03), 0, 0.42), ...[-0.72, -0.16].flatMap((x) => [flat("#D8402F", box(x - 0.14, 0.9, 0.28, 0.66, 0.02), 0, 0.28), flat("#20262F", box(x - 0.15, 1.5, 0.3, 0.16, 0.02), 0, 0.3)]), flat("#5B3A28", box(1.0, 0.62, 0.06, 1.02, 0.02), 0, 0.07), ...[-0.8, -0.5, -0.2, 0.1, 0.4].map((x) => flat("#33485F", disc(x, 0.77, 0.06, 0.06, 14), 0.25, 0.03))] },
  camel: { name: "Camel", words: "caravan silk road desert nomad oasis sahara merchant", cut: "strips", parts: [flat("#D9A45B", soft([[-0.98, 0], [-0.78, 0], [-0.7, 0.62], [-0.32, 0.7], [0.22, 0.68], [0.36, 0], [0.56, 0], [0.62, 0.72], [0.86, 0.92], [1.0, 1.36], [1.34, 1.36], [1.42, 1.52], [1.22, 1.7], [0.98, 1.68], [0.8, 1.44], [0.64, 1.18], [0.42, 1.12], [0.3, 1.44], [0.1, 1.46], [-0.04, 1.16], [-0.3, 1.14], [-0.44, 1.46], [-0.66, 1.42], [-0.8, 1.1], [-1.02, 0.9]], 3, true), 0, 0.3, "#E9C48A"), flat("#B8823E", [[-0.62, 0.02], [-0.48, 0.02], [-0.42, 0.66], [-0.66, 0.66]], -0.14, 0.12), flat("#B8823E", [[0.62, 0.02], [0.78, 0.02], [0.72, 0.72], [0.5, 0.7]], -0.14, 0.12), flat("#C2342C", soft([[-0.5, 1.2], [0.24, 1.2], [0.2, 0.74], [-0.12, 0.66], [-0.46, 0.74]], 3, true), 0, 0.42), flat("#EDB92E", box(-0.48, 0.84, 0.7, 0.07, 0.01), 0.2, 0.05), flat("#1D1713", disc(1.2, 1.56, 0.035, 0.035, 10), 0.15, 0.03)] },
  wagon: { name: "Covered wagon", words: "cart wagon westward pioneer pioneers oregon trail ox carriage", cut: "strips", parts: [flat("#9A6236", [[-1.05, 0.44], [0.95, 0.44], [1.06, 0.84], [-1.16, 0.84]], 0, 0.68, "#C98F58"), flat("#FBF3DF", soft([[-1.22, 0.84], [-1.36, 1.36], [-1.12, 1.66], [-0.5, 1.72], [0.3, 1.72], [0.96, 1.68], [1.24, 1.4], [1.1, 0.84]], 3, true), 0, 0.74, "#E3D5B4"), ...[-0.62, 0.02, 0.66].map((x) => flat("#D9C79C", box(x, 0.86, 0.05, 0.82, 0.02), 0.36, 0.05)), ...[-0.72, 0.68].flatMap((x) => [flat("#6B4226", disc(x, 0.38, 0.38), 0.38, 0.1), flat("#C98F58", disc(x, 0.38, 0.29), 0.42, 0.06), flat("#6B4226", box(x - 0.03, 0.08, 0.06, 0.6, 0.01), 0.45, 0.05), flat("#6B4226", box(x - 0.3, 0.35, 0.6, 0.06, 0.01), 0.45, 0.05)])] },
  horse: { name: "Horse", words: "pony stallion cavalry rider horseback courier", cut: "strips", parts: [flat("#8A5530", soft([[-0.92, 0], [-0.74, 0], [-0.66, 0.6], [-0.2, 0.62], [0.3, 0.6], [0.4, 0], [0.58, 0], [0.62, 0.66], [0.78, 0.98], [0.9, 1.22], [1.2, 1.14], [1.28, 1.3], [1.04, 1.52], [0.86, 1.68], [0.8, 1.54], [0.56, 1.34], [0.36, 1.08], [-0.2, 1.02], [-0.6, 1.08], [-0.86, 0.92]], 3, true), 0, 0.32, "#C98F58"), flat("#6B4226", [[-0.62, 0.02], [-0.46, 0.02], [-0.42, 0.62], [-0.64, 0.62]], -0.15, 0.12), flat("#6B4226", [[0.62, 0.02], [0.78, 0.02], [0.7, 0.68], [0.48, 0.64]], -0.15, 0.12), flat("#33241C", soft([[0.36, 1.1], [0.58, 1.38], [0.8, 1.58], [0.7, 1.24], [0.5, 1.0]], 3, true), 0, 0.36), flat("#33241C", soft([[-0.86, 1.02], [-1.12, 0.86], [-1.16, 0.36], [-1.0, 0.4], [-0.92, 0.74]], 3, true), 0, 0.16), flat("#1D1713", disc(1.02, 1.36, 0.035, 0.035, 10), 0.16, 0.03)] },
  train: { name: "Steam train", words: "railroad railway locomotive rail tracks transcontinental engine", cut: "strips", parts: [flat("#C2342C", box(-1.36, 0.36, 2.6, 0.18, 0.02), 0, 0.72), flat("#2B4C8C", box(-1.36, 0.54, 0.84, 1.0, 0.03), 0, 0.72, "#18305C"), flat("#20262F", box(-1.46, 1.52, 1.04, 0.13, 0.03), 0, 0.84), flat(pane, box(-1.16, 1.02, 0.44, 0.34, 0.03), 0.35, 0.06), flat("#2B4C8C", box(-0.54, 0.54, 1.72, 0.66, 0.16), 0, 0.62, "#18305C"), flat("#EDB92E", box(-0.1, 0.54, 0.08, 0.68, 0.01), 0.02, 0.64), flat("#EDB92E", box(0.52, 0.54, 0.08, 0.68, 0.01), 0.02, 0.64), flat("#20262F", [[0.72, 1.18], [0.96, 1.18], [1.04, 1.74], [0.64, 1.74]], 0, 0.3), flat("#EDB92E", box(0.12, 1.18, 0.24, 0.22, 0.09), 0, 0.3), flat("#20262F", [[1.22, 0.5], [1.58, 0.08], [1.22, 0.08]], 0, 0.6), ...wheels([-0.98, -0.32, 0.3], 0.31, 0.38), ...wheels([0.94], 0.21, 0.38)] },
  cannon: { name: "Cannon", words: "gun artillery gunpowder siege weapon weapons arms", cut: "strips", parts: [flat("#3A404C", soft([[-0.86, 0.6], [-0.92, 0.82], [-0.72, 0.98], [0.9, 1.22], [1.22, 1.3], [1.28, 1.02], [0.96, 0.96], [-0.6, 0.58]], 3, true), 0, 0.42, "#6B7280"), flat("#EDB92E", [[0.0, 1.08], [0.1, 1.1], [0.15, 0.78], [0.05, 0.76]], 0.02, 0.45), flat("#9A6236", [[-1.4, 0.06], [-1.2, 0.02], [0.3, 0.6], [0.2, 0.78], [-0.3, 0.74]], 0, 0.3), flat("#8A5530", disc(0.02, 0.46, 0.46), 0.3, 0.12), flat("#C98F58", disc(0.02, 0.46, 0.33), 0.35, 0.08), flat("#8A5530", box(-0.02, 0.06, 0.08, 0.8, 0.01), 0.39, 0.05), flat("#8A5530", box(-0.38, 0.42, 0.8, 0.08, 0.01), 0.39, 0.05), flat("#20262F", disc(0.02, 0.46, 0.09), 0.42, 0.06)] },
  castle: { name: "Castle", words: "fort fortress wall city medieval palace feudal manor tower", cut: "strips", parts: [flat("#B9B3A4", [[-0.9, 0], [0.9, 0], [0.9, 1.1], ...[0.62, 0.22, -0.18, -0.58].flatMap((x): Pt[] => [[x + 0.1, 1.1], [x + 0.1, 0.94], [x - 0.1, 0.94], [x - 0.1, 1.1]]), [-0.9, 1.1]], 0, 0.6, "#8F897B"), ...[-1.05, 1.05].flatMap((x) => [flat("#CBC5B6", box(x - 0.32, 0, 0.64, 1.5, 0.02), 0, 0.8, "#8F897B"), flat("#D8D2C3", [[x - 0.4, 1.46], [x + 0.4, 1.46], [x + 0.4, 1.78], [x + 0.2, 1.78], [x + 0.2, 1.62], [x + 0.1, 1.62], [x + 0.1, 1.78], [x - 0.1, 1.78], [x - 0.1, 1.62], [x - 0.2, 1.62], [x - 0.2, 1.78], [x - 0.4, 1.78]], 0, 0.9, "#8F897B"), flat("#33302A", box(x - 0.06, 0.84, 0.12, 0.34, 0.06), 0.4, 0.04)]), flat("#6B4226", [[-0.3, 0], [0.3, 0], [0.3, 0.44], [0.2, 0.64], [0, 0.72], [-0.2, 0.64], [-0.3, 0.44]], 0.29, 0.06), flat("#5B3A28", box(1.03, 1.74, 0.05, 0.66, 0.01), 0, 0.06), flat("#D8402F", [[1.08, 2.14], [1.56, 2.26], [1.08, 2.4]], 0, 0.05)] },
  chest: { name: "Treasure chest", words: "opium tea silver treasure chest tribute loot plunder riches", cut: "strips", parts: [flat("#8A5530", box(-0.95, 0, 1.9, 0.72, 0.04), 0, 0.95, "#5B3A28"), flat("#9A6236", soft([[-0.98, 0.74], [-0.94, 1.04], [-0.72, 1.24], [0.72, 1.24], [0.94, 1.04], [0.98, 0.74]], 3, true), 0, 0.99, "#5B3A28"), ...[-0.72, 0.6].map((x) => flat("#EDB92E", box(x, 0, 0.12, 1.24, 0.02), 0.03, 0.99)), flat("#EDB92E", box(-0.98, 0.68, 1.96, 0.1, 0.02), 0.03, 0.99), flat("#C9921D", box(-0.14, 0.5, 0.28, 0.34, 0.05), 0.5, 0.1), flat("#33241C", box(-0.03, 0.56, 0.06, 0.14, 0.02), 0.56, 0.03)] },
  scroll: { name: "Scroll", words: "treaty law constitution declaration document edict decree contract religion", cut: "strips", parts: [flat("#F4E6C2", box(-0.72, 0.16, 1.44, 1.5, 0.02), 0, 0.1, "#E3CF9C"), ...[0.02, 1.58].flatMap((y) => [flat("#E3CF9C", box(-0.8, y, 1.6, 0.24, 0.11), 0.04, 0.26), flat("#8A5530", box(-1.02, y + 0.05, 2.04, 0.14, 0.06), 0.04, 0.14)]), ...[1.34, 1.16, 0.98, 0.8].map((y, i) => flat("#5B4630", box(-0.52, y, i === 3 ? 0.6 : 1.04, 0.05, 0.01), 0.06, 0.03)), flat("#C2342C", disc(0.38, 0.5, 0.16), 0.07, 0.06), flat("#8F1F1A", disc(0.38, 0.5, 0.09), 0.11, 0.03)] },
  silk: { name: "Rolls of silk", words: "silk cloth textile textiles fabric wool", cut: "strips", parts: ([[-0.62, 0, "#C2342C"], [0.62, 0, "#2F6FB5"], [0, 0.98, "#8A5BB0"]] as const).flatMap(([x, y, c]) => [flat(c, disc(x, y + 0.56, 0.56), 0, 1.0), flat("#F7F3E9", disc(x, y + 0.56, 0.36), 0.48, 0.05), flat(c, disc(x, y + 0.56, 0.24), 0.5, 0.05), flat("#5B3A28", disc(x, y + 0.56, 0.09), 0.52, 0.06)]) },
  phone: { name: "Phone", words: "smartphone iphone cell mobile app tech screen", cut: "strips", parts: [flat("#262B38", box(-0.62, 0, 1.24, 2.1, 0.16), 0, 0.2, "#8892A6"), flat("#7CC8F2", box(-0.54, 0.1, 1.08, 1.9, 0.1), 0.1, 0.04), ...Array.from({ length: 12 }, (_, i) => flat(["#F5A623", "#E8503A", "#5DB85B", "#F7F7F7", "#8C5BD6", "#2F6FB5"][(i * 5) % 6], box(-0.43 + (i % 3) * 0.31, 1.52 - Math.floor(i / 3) * 0.38, 0.24, 0.24, 0.06), 0.13, 0.04))] },
  shirt: { name: "T-shirt", words: "tshirt clothes clothing fashion cotton hoodie jeans dress", cut: "strips", parts: [flat("#3E8CC7", [[-0.62, 0], [0.62, 0], [0.62, 1.05], [0.86, 0.86], [1.18, 1.22], [0.66, 1.74], [0.3, 1.82], [0.16, 1.68], [-0.16, 1.68], [-0.3, 1.82], [-0.66, 1.74], [-1.18, 1.22], [-0.86, 0.86], [-0.62, 1.05]], 0, 0.3, "#CFE4F3"), flat("#F7F3E9", soft([[0, 0.72], [0.12, 0.98], [0.36, 1.0], [0.18, 1.16], [0.24, 1.4], [0, 1.27], [-0.24, 1.4], [-0.18, 1.16], [-0.36, 1.0], [-0.12, 0.98]], 1, true), 0.16, 0.05)] },
  sneaker: { name: "Sneaker", words: "sneakers shoe shoes trainers boot kicks", cut: "strips", parts: [flat("#E5472F", soft([[-1.25, 0.24], [-1.22, 1.12], [-0.92, 1.2], [-0.62, 1.05], [-0.2, 1.02], [0.15, 0.78], [0.72, 0.62], [1.22, 0.5], [1.34, 0.24]], 5), 0, 0.62, "#F8D9C9"), flat("#FBF7EE", box(-1.34, 0, 2.74, 0.27, 0.12), 0, 0.72), flat("#FBF7EE", soft([[-0.95, 0.42], [-0.1, 0.36], [0.75, 0.52], [-0.05, 0.5], [-0.72, 0.62]], 4, true), 0.3, 0.08), ...[0, 1, 2].map((i) => flat("#FBF7EE", box(-0.26 + i * 0.22, 0.84 - i * 0.09, 0.2, 0.07, 0.03), 0.3, 0.09))] },
  gas: { name: "Gas pump", words: "gasoline fuel petrol energy gallon oil station pump", cut: "strips", parts: [flat("#D8402F", box(-0.62, 0.12, 1.24, 1.75, 0.1), 0, 0.62, "#8F261B"), flat("#3A404C", box(-0.75, 0, 1.5, 0.16, 0.03), 0, 0.8), flat("#F7F3E9", box(-0.45, 1.12, 0.9, 0.52, 0.05), 0.31, 0.06), flat("#26314A", box(-0.35, 1.36, 0.7, 0.2, 0.02), 0.34, 0.05), flat("#F2B632", soft([[0, 0.92], [0.17, 0.62], [0.14, 0.42], [0, 0.34], [-0.14, 0.42], [-0.17, 0.62]], 4, true), 0.31, 0.06), flat("#26292F", [[0.62, 1.38], [0.95, 1.45], [1.02, 1.3], [1.0, 0.5], [0.9, 0.5], [0.9, 1.25], [0.62, 1.2]], 0.05, 0.14)] },
  bread: { name: "Bread", words: "loaf groceries bakery food wheat bagel", cut: "strips", parts: [flat("#C9822F", soft([[-1.2, 0], [-1.28, 0.55], [-1.1, 0.95], [-0.6, 1.12], [0, 1.16], [0.6, 1.12], [1.1, 0.95], [1.28, 0.55], [1.2, 0]], 5), 0, 0.85, "#F6E3BA"), ...[-0.7, -0.1, 0.5].map((x) => flat("#F0C888", [[x, 0.72], [x + 0.12, 0.7], [x + 0.32, 1.02], [x + 0.18, 1.04]], 0.42, 0.06))] },
  groceries: { name: "Groceries", words: "grocery bag shopping basket supermarket inflation prices food", cut: "strips", parts: [flat("#C99A62", box(-0.72, 0, 1.44, 1.25, 0.03), 0, 0.7, "#A67A45"), flat("#4F9A3A", soft([[-0.5, 1.1], [-0.72, 1.62], [-0.45, 1.85], [-0.22, 1.7], [-0.05, 1.82], [0.02, 1.1]], 4, true), -0.08, 0.36), flat("#D98B3A", box(0.12, 1.05, 0.26, 1, 0.12), 0.02, 0.26), flat("#E5472F", disc(0.52, 1.28, 0.2), 0.02, 0.34), flat("#E9C28F", box(-0.72, 1.12, 1.44, 0.13, 0.02), 0.02, 0.72)] },
  eggs: { name: "Eggs", words: "egg carton chicken dozen", cut: "strips", parts: [flat("#A9B7C6", [[-1.4, 0], [1.4, 0], [1.5, 0.45], [-1.5, 0.45]], 0, 0.8, "#8696A8"), ...Array.from({ length: 6 }, (_, i) => flat(i % 2 ? "#F7EDDC" : "#EBC79C", soft([[0, -0.2], [0.2, 0], [0.16, 0.26], [0, 0.4], [-0.16, 0.26], [-0.2, 0]], 4, true).map(([x, y]): Pt => [x - 1.15 + i * 0.46, y + 0.55]), 0.04, 0.4))] },
  milk: { name: "Milk", words: "carton gallon dairy drink", cut: "strips", parts: [flat("#F8F6EF", box(-0.6, 0, 1.2, 1.4, 0.03), 0, 0.8, "#D9E6EF"), flat("#3E8CC7", box(-0.6, 0.35, 1.2, 0.5, 0.01), 0.02, 0.8), flat("#F8F6EF", [[-0.6, 1.38], [0.6, 1.38], [0.42, 1.78], [-0.42, 1.78]], 0, 0.5, "#D9E6EF"), flat("#3E8CC7", box(-0.45, 1.76, 0.9, 0.18, 0.02), 0, 0.14)] },
  box: { name: "Package", words: "parcel product goods stuff amazon delivery crate chest tea cargo", cut: "strips", parts: [flat("#C99A62", box(-0.95, 0, 1.9, 1.4, 0.03), 0, 1.1, "#8F6A3C"), flat("#EBD3A6", box(-0.16, 0, 0.32, 1.41, 0.01), 0.02, 1.1), flat("#FBF7EE", box(0.32, 0.2, 0.48, 0.34, 0.02), 0.55, 0.05)] },
  book: { name: "Book", words: "textbook college school education tuition university knowledge", cut: "strips", parts: [flat("#7A3E9D", box(-0.75, 0, 1.5, 1.95, 0.05), 0, 0.42, "#F6F0DF"), flat("#5A2A78", box(-0.75, 0, 0.2, 1.95, 0.05), 0.02, 0.44), flat("#F5D26B", box(-0.32, 1.2, 0.86, 0.36, 0.03), 0.21, 0.05), flat("#F5D26B", box(-0.32, 0.95, 0.6, 0.1, 0.03), 0.21, 0.05)] },
  gift: { name: "Gift", words: "present holiday bonus free", cut: "strips", parts: [flat("#3E8C6B", box(-0.85, 0, 1.7, 1.15, 0.04), 0, 1.1, "#26614A"), flat("#48A07B", box(-0.93, 1.05, 1.86, 0.3, 0.04), 0, 1.2), flat("#F2C230", box(-0.14, 0, 0.28, 1.36, 0.01), 0.02, 1.22), ...[-1, 1].map((k) => flat("#F2C230", soft([[0, 1.35], [k * 0.42, 1.34], [k * 0.5, 1.62], [k * 0.22, 1.7]], 4, true), 0, 0.2))] },
  gold: { name: "Gold bars", words: "gold silver bar bullion treasure wealth riches", cut: "strips", parts: [...[[-0.74, 0], [0.74, 0], [0, 0.52]].map(([x, y]) => flat("#EDB92E", [[x - 0.7, y], [x + 0.7, y], [x + 0.52, y + 0.5], [x - 0.52, y + 0.5]], 0, 0.8, "#F7D980"))] },
  crown: { name: "Crown", words: "king queen emperor empire royal monarch throne ruler", cut: "strips", parts: [flat("#EDB92E", [[-0.85, 0.2], [0.85, 0.2], [1.05, 1.35], [0.55, 0.85], [0, 1.6], [-0.55, 0.85], [-1.05, 1.35]], 0, 0.6, "#F7D980"), flat("#C9921D", box(-0.9, 0, 1.8, 0.3, 0.05), 0, 0.68), ...[[-1.05, 1.4], [0, 1.66], [1.05, 1.4]].map(([x, y]) => flat("#D6263C", disc(x, y, 0.12), 0, 0.26)), ...[-0.5, 0, 0.5].map((x, i) => flat(i === 1 ? "#2F6FB5" : "#D6263C", disc(x, 0.15, 0.09), 0.34, 0.06))] },
  ticket: { name: "Ticket", words: "concert movie cinema admission sports event show tour resale", cut: "strips", parts: [flat("#E8503A", [...box(-1.4, 0, 2.8, 1.2, 0.05).slice(0, 5), [1.4, 0.45], [1.28, 0.5], [1.24, 0.6], [1.28, 0.7], [1.4, 0.75], ...box(-1.4, 0, 2.8, 1.2, 0.05).slice(5, 15), [-1.4, 0.75], [-1.28, 0.7], [-1.24, 0.6], [-1.28, 0.5], [-1.4, 0.45], ...box(-1.4, 0, 2.8, 1.2, 0.05).slice(15)], 0, 0.14, "#F8D9C9"), flat("#FBF3DC", box(-1.08, 0.16, 1.55, 0.88, 0.03), 0.08, 0.04), flat("#E8503A", soft([[-0.3, 0.28], [-0.24, 0.52], [0.0, 0.54], [-0.18, 0.68], [-0.12, 0.92], [-0.3, 0.78], [-0.48, 0.92], [-0.42, 0.68], [-0.6, 0.54], [-0.36, 0.52]], 1, true), 0.11, 0.04), ...[0, 1, 2, 3].map((i) => flat("#FBF3DC", box(0.72, 0.18 + i * 0.23, 0.36, 0.13, 0.02), 0.08, 0.04))] },
  game: { name: "Game controller", words: "video game console gaming entertainment xbox playstation toy", cut: "strips", parts: [flat("#4A56C9", soft([[-1.25, 0.1], [-1.3, 0.85], [-0.8, 1.2], [0, 1.12], [0.8, 1.2], [1.3, 0.85], [1.25, 0.1], [0.92, 0.04], [0.55, 0.42], [-0.55, 0.42], [-0.92, 0.04]], 5, true), 0, 0.42, "#C7CCF2"), flat("#22284A", box(-0.98, 0.7, 0.42, 0.13, 0.02), 0.22, 0.07), flat("#22284A", box(-0.835, 0.555, 0.13, 0.42, 0.02), 0.22, 0.07), ...[[0.76, 0.93, "#F2B632"], [0.94, 0.76, "#E5472F"], [0.58, 0.76, "#5DB85B"], [0.76, 0.59, "#7CC8F2"]].map(([x, y, c]) => flat(c as string, disc(x as number, y as number, 0.085), 0.22, 0.08))] },
  piggy: { name: "Piggy bank", words: "savings saving save bank account pig invest investing retirement", cut: "strips", parts: [flat("#F29BB0", soft([[-1.0, 0.75], [-0.75, 1.25], [0, 1.45], [0.7, 1.28], [1.02, 0.8], [0.72, 0.3], [0, 0.18], [-0.75, 0.32]], 6, true), 0, 0.85, "#FBD5DE"), ...[-0.55, 0.45].map((x) => flat("#E07F98", box(x - 0.14, 0, 0.28, 0.42, 0.04), 0.12, 0.6)), flat("#E07F98", box(0.94, 0.62, 0.28, 0.4, 0.1), 0, 0.4), flat("#E07F98", [[0.42, 1.22], [0.82, 1.18], [0.72, 1.6]], 0.16, 0.16), flat("#2A2230", disc(0.62, 0.98, 0.06), 0.42, 0.05), flat("#8A4558", box(-0.24, 1.38, 0.44, 0.08, 0.02), 0, 0.5)] },
  tulip: { name: "Tulip", words: "flower bulb tulips flowers garden bouquet", cut: "strips", parts: [
    flat("#3F8F4F", box(-0.05, 0, 0.1, 1.1, 0.04), 0, 0.1), flat("#4FA35C", soft([[0, 0.04], [-0.22, 0.2], [-0.62, 0.78], [-0.66, 0.98], [-0.46, 0.8], [-0.12, 0.42]], 4, true), 0.02, 0.07), flat("#4FA35C", soft([[0, 0.04], [0.2, 0.16], [0.56, 0.62], [0.66, 0.86], [0.42, 0.7], [0.12, 0.36]], 4, true), -0.04, 0.07),
    flat("#D8325E", soft([[0, 1.0], [-0.34, 1.1], [-0.44, 1.42], [-0.4, 1.8], [-0.2, 1.62], [0, 1.86], [0.2, 1.62], [0.4, 1.8], [0.44, 1.42], [0.34, 1.1]], 4, true), -0.08, 0.3, "#F7B7C8"),
    flat("#F0557F", soft([[0, 1.0], [-0.24, 1.14], [-0.29, 1.44], [0, 1.78], [0.29, 1.44], [0.24, 1.14]], 4, true), 0.24, 0.12), ...[-0.1, 0.02, 0.13].map((x, i) => flat("#FFF1F4", soft([[x, 1.12 + i * 0.03], [x - 0.035, 1.34], [x, 1.6 - i * 0.05], [x + 0.035, 1.34]], 4, true), 0.36, 0.02))] },
  apple: { name: "Apple", words: "fruit orchard food vegetable", cut: "pie", parts: [turn("#D6301F", soft([[0, 0.12], [0.3, 0], [0.62, 0.12], [0.86, 0.62], [0.84, 1.05], [0.6, 1.38], [0.3, 1.4], [0, 1.22]]), { inside: "#FBF0CF" }), turn("#6B4327", [[0, 1.2], [0.05, 1.2], [0.07, 1.66], [0, 1.66]])] },
  clock: { name: "Clock", words: "time hours hour minutes overtime schedule", cut: "strips", parts: [flat("#2B4C8C", disc(0, 0.98, 0.98), 0, 0.34, "#C9D5EC"), flat("#FBF7EE", disc(0, 0.98, 0.82), 0.16, 0.05), flat("#22252E", box(-0.045, 0.94, 0.09, 0.62, 0.03), 0.2, 0.05), flat("#D8402F", box(-0.04, 0.93, 0.48, 0.08, 0.03), 0.22, 0.05), ...Array.from({ length: 12 }, (_, i) => flat("#22252E", disc(Math.sin((i / 12) * 6.283) * 0.68, 0.98 + Math.cos((i / 12) * 6.283) * 0.68, i % 3 ? 0.03 : 0.055, undefined, 12), 0.2, 0.04))] },
} satisfies Record<string, Thing>;
export type MadeId = keyof typeof make; // those that come with the studio
export type ThingId = MadeId | OwnId; // and those the author made from a photo
export const things: Record<MadeId, Thing> = make;
export const thingIds = Object.keys(make) as [MadeId, ...MadeId[]];
const parcel: Thing = { name: "Something", words: "", cut: "strips", parts: [flat("#C99A63", box(-0.8, 0, 1.6, 1.2, 0.05), 0, 0.9, "#E9CFA0")] }; // where a thing of the author's has gone missing
export function thingOf(s: { own?: Own[] }, id: ThingId): Thing {
  if (!isOwn(id)) return make[id];
  const o = s.own?.find((x) => x.id === id);
  return o ? thingFrom(o) : parcel;
}

// A chatbot or a person calls it what they like.
export function thingFor(said: string): MadeId | null {
  const s = said.toLowerCase().replace(/[^a-z ]/g, " ").trim(), one = (w: string) => w.replace(/(?<=..)s$/, "");
  if (!s) return null;
  if (s in things) return s as MadeId;
  const all = s.split(/\s+/).map(one), known = thingIds.map((id) => ({ id, name: things[id].name.toLowerCase(), words: things[id].words.split(" ").map(one) }));
  const hit = known.map((k) => ({ id: k.id, n: (k.name === s ? 9 : 0) + all.reduce((n, w, i) => n + (one(k.id) === w || k.name.split(/[ -]/).map(one).includes(w) ? 3 : k.words.includes(w) ? 1 : 0) * (i === all.length - 1 ? 1.2 : 1), 0) })).sort((a, b) => b.n - a.n)[0];
  return hit.n > 0 ? hit.id : null;
}

export const boundsOf = (t: Thing) => {
  let [w, h, d] = [0, 0, 0];
  for (const p of t.parts) for (const [x, y] of p.line) {
    w = Math.max(w, Math.abs(x) + (p.kind === "turn" && p.at ? Math.hypot(...p.at) : 0)); h = Math.max(h, y);
    d = Math.max(d, p.kind === "turn" ? Math.abs(x) + (p.at ? Math.hypot(...p.at) : 0) : Math.abs(p.z) + p.deep / 2);
  }
  return { w, h, d };
};

// The outline that lies between two uprights.
export function between(line: Pt[], a: number, b: number): Pt[] {
  const clip = (q: Pt[], x: number, side: 1 | -1) => q.flatMap((p, i): Pt[] => {
    const n = q[(i + 1) % q.length], [pi, ni] = [(p[0] - x) * side >= 0, (n[0] - x) * side >= 0], cross: Pt = [x, p[1] + ((n[1] - p[1]) * (x - p[0])) / (n[0] - p[0] || 1)];
    return pi ? (ni ? [n] : [cross]) : ni ? [cross, n] : [];
  });
  return clip(clip(line, a, 1), b, -1);
}
// How much of the front of a flat thing lies left of each upright.
const COLUMNS = 480, fronts = new WeakMap<Thing, { w: number; sum: number[] }>();
export function frontOf(t: Thing) {
  const had = fronts.get(t);
  if (had) return had;
  const { w } = boundsOf(t), sum = [0];
  for (let i = 0; i < COLUMNS; i++) {
    const x = -w + ((i + 0.5) / COLUMNS) * 2 * w, spans: Pt[] = [];
    for (const p of t.parts) {
      if (p.kind !== "flat") continue;
      const ys: number[] = [];
      p.line.forEach((a, k) => { const b = p.line[(k + 1) % p.line.length]; if (a[0] > x !== b[0] > x) ys.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); });
      ys.sort((m, n) => m - n);
      for (let k = 0; k + 1 < ys.length; k += 2) spans.push([ys[k], ys[k + 1]]);
    }
    let top = -Infinity, tall = 0;
    for (const [lo, hi] of spans.sort((m, n) => m[0] - n[0])) { tall += Math.max(0, hi - Math.max(lo, top)); top = Math.max(top, hi); }
    sum.push(sum[i] + tall);
  }
  const got = { w, sum };
  fronts.set(t, got);
  return got;
}
// Where to saw so that a share `u` of the front lies to the left.
export function sawAt(t: Thing, u: number): number {
  const { w, sum } = frontOf(t), want = Math.max(0, Math.min(1, u)) * sum[COLUMNS];
  let i = 0;
  while (i < COLUMNS - 1 && sum[i + 1] < want) i++;
  const part = sum[i + 1] > sum[i] ? (want - sum[i]) / (sum[i + 1] - sum[i]) : 0;
  return -w + ((i + Math.max(0, Math.min(1, part))) / COLUMNS) * 2 * w;
}

// Who stands round the table: turned wooden figures, told apart by their hats.
export const folk = {
  person: { hat: "none", coat: "#5B8DB8", top: "#4A2E1E", words: "people anyone somebody family parent citizen" }, cook: { hat: "chef", coat: "#EDF1EC", top: "#FFFFFF", words: "chef restaurant kitchen baker food business owner" }, farmer: { hat: "straw", coat: "#4E7FC4", top: "#E8C15A", words: "ingredients farm grower peasant supplier food" },
  worker: { hat: "cap", coat: "#F0B429", top: "#D9402F", words: "labor labour staff employee employees wages workers crew cashier" }, builder: { hat: "hard", coat: "#EE7A2B", top: "#FFC21A", words: "utilities construction electric power factory maker engineer repair" }, landlord: { hat: "top", coat: "#2A3042", top: "#1C2230", words: "rent owner rich mortgage wealthy investor shareholders tycoon" },
  banker: { hat: "bowler", coat: "#4B5563", top: "#30353F", words: "bank interest loan lender fees money insurance" }, official: { hat: "top", coat: "#2B4C8C", top: "#C2342C", words: "government tax taxes irs state federal president politician social security" }, driver: { hat: "cap", coat: "#8A5BB0", top: "#5B3A86", words: "delivery shipping ship boat trucker transport freight packaging courier" },
  shopper: { hat: "none", coat: "#D65A7A", top: "#6A3B22", words: "customer buyer consumer you shopper client buyers" }, student: { hat: "grad", coat: "#3E8C6B", top: "#1F2733", words: "graduate college school teacher kid teen class" }, seller: { hat: "cap", coat: "#3E8C6B", top: "#2C6B50", words: "store shop retailer merchant trader company brand dealer marketing profit" },
  king: { hat: "crown", coat: "#8E2440", top: "#EDB92E", words: "queen emperor ruler royal monarch lord prince pharaoh sultan shogun" }, soldier: { hat: "helmet", coat: "#6B7A4E", top: "#7D8693", words: "army military war guard legion warrior roman romans greek greeks spartan spartans athenian persian persians hoplite aztec aztecs zulu egyptian macedonian", arm: "spear", shield: true },
  knight: { hat: "helm", coat: "#5E6C80", top: "#C2342C", words: "crusader crusaders norman normans medieval templar feudal saxon viking vikings english", arm: "sword", shield: true }, archer: { hat: "hood", coat: "#4E7F4A", top: "#3B6338", words: "longbow bowmen bow", arm: "bow" }, samurai: { hat: "horns", coat: "#8E2440", top: "#2A3042", words: "japanese japan ashikaga tokugawa oda daimyo", arm: "sword" },
  musketeer: { hat: "tricorn", coat: "#2B4C8C", top: "#1F2733", words: "colonial colonist colonists continental patriot patriots minuteman minutemen revolutionary rebel american americans janissary ottoman ottomans spanish", arm: "musket" }, redcoat: { hat: "shako", coat: "#C2342C", top: "#20262F", words: "british redcoats napoleon french prussian prussians infantry qing", arm: "musket" },
  trooper: { hat: "steel", coat: "#6B7A4E", top: "#56643D", words: "modern marine marines troops trench gi allied allies german germans soviet soviets union confederate", arm: "musket" }, rider: { hat: "fur", coat: "#8A5530", top: "#5B3A28", words: "cavalry horseman horsemen mongol mongols hun huns nomad steppe scythian khan", arm: "spear" },
} as const;
export type FolkId = keyof typeof folk;
export const folkIds = Object.keys(folk) as [FolkId, ...FolkId[]];
export function folkFor(...said: string[]): FolkId | null {
  for (const text of said) {
    const all = text.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean).map((w) => w.replace(/(?<=..)s$/, ""));
    const hit = folkIds.map((id) => ({ id, n: all.reduce((n, w) => n + (id === w ? 3 : folk[id].words.split(" ").some((k) => k.replace(/(?<=..)s$/, "") === w) ? 1 : 0), 0) })).sort((a, b) => b.n - a.n)[0];
    if (hit.n > 0) return hit.id;
  }
  return null;
}
