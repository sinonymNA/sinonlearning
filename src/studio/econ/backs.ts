// What stands behind an economics scene, one pattern for each look. Only
// lines and shapes, drawn from the size of the picture. Pure.
export type Back = "press" | "ticker" | "banknote" | "model" | "evidence" | "chart" | "board" | "atomic" | "glass" | "sale";
export type Shape = { d: string; as: "line" | "fill"; tone: "ink" | "accent" | "sheet"; o: number; w?: number };

const f = (n: number) => n.toFixed(1), many = (n: number, make: (i: number) => string) => Array.from({ length: Math.max(0, Math.ceil(n)) }, (_, i) => make(i)).join("");
const crosses = (W: number, H: number, u: number) => { const m = 34 * u, c = 26 * u; return [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].map(([x, y]) => `M${f(x - c / 2)} ${f(y)}h${f(c)}M${f(x)} ${f(y - c / 2)}v${f(c)}`).join(""); };
const frame = (W: number, H: number, m: number) => `M${f(m)} ${f(m)}H${f(W - m)}V${f(H - m)}H${f(m)}Z`;
// The woven ring of a banknote: a circle that swings in and out.
const rosette = (cx: number, cy: number, r: number, swing: number, petals: number, turn: number) => many(181, (i) => { const a = (i / 180) * Math.PI * 2, q = r + swing * Math.sin(a * petals + turn); return `${i ? "L" : "M"}${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`; });
const wave = (W: number, y: number, h: number, long: number, turn: number) => many(W / 24 + 2, (i) => `${i ? "L" : "M"}${i * 24} ${f(y + h * Math.sin((i * 24 / long) * Math.PI * 2 + turn))}`);
const burst = (cx: number, cy: number, r: number, inner: number, points: number) => many(points * 2, (i) => { const a = (i / points) * Math.PI - Math.PI / 2, q = i % 2 ? inner : r; return `${i ? "L" : "M"}${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`; }) + "Z";

export function behind(back: Back, W: number, H: number, u: number): Shape[] {
  const tall = H > W;
  switch (back) {
    case "press": return [{ d: `M${f(W / 2)} 0V${H}M0 ${f(H / 2)}H${W}`, as: "line", tone: "ink", o: 0.05 }, { d: crosses(W, H, u), as: "line", tone: "ink", o: 0.28 }];
    // Rows of a price board, with a strip of ticks along the foot.
    case "ticker": return [
      { d: many(H / (90 * u), (i) => `M0 ${f(i * 90 * u)}H${W}`), as: "line", tone: "ink", o: 0.06 },
      { d: many(W / (22 * u), (i) => { const h = [8, 16, 11, 22, 9, 19, 13, 24, 15, 8][i % 10] * u; return `M${f(i * 22 * u)} ${f(H - h)}h${f(9 * u)}V${H}h${f(-9 * u)}Z`; }), as: "fill", tone: "accent", o: 0.2 },
    ];
    case "banknote": return [
      { d: [0, 1, 2, 3, 4].map((k) => rosette(tall ? W / 2 : W * 0.86, tall ? H * 0.88 : H * 0.5, (150 + k * 46) * u, 26 * u, 14, k * 0.7)).join(""), as: "line", tone: "ink", o: 0.09 },
      { d: [0, 1, 2, 3].map((k) => wave(W, H - (30 + k * 7) * u, 12 * u, 150 * u, k * 0.8) + wave(W, (30 + k * 7) * u, 12 * u, 150 * u, k * 0.8)).join(""), as: "line", tone: "ink", o: 0.16 },
    ];
    // Low hills behind a table-top world.
    case "model": return [
      { d: `M0 ${f(H * 0.8)}Q${f(W * 0.22)} ${f(H * 0.68)} ${f(W * 0.5)} ${f(H * 0.79)}T${W} ${f(H * 0.76)}V${H}H0Z`, as: "fill", tone: "accent", o: 0.08 },
      { d: `M0 ${f(H * 0.9)}Q${f(W * 0.3)} ${f(H * 0.8)} ${f(W * 0.62)} ${f(H * 0.9)}T${W} ${f(H * 0.88)}V${H}H0Z`, as: "fill", tone: "accent", o: 0.1 },
    ];
    // Ruled paper from a file, two holes punched, a margin line.
    case "evidence": return [
      { d: many(H / (54 * u), (i) => `M0 ${f((i + 1) * 54 * u)}H${W}`), as: "line", tone: "ink", o: 0.07 },
      { d: `M${f(26 * u)} 0V${H}`, as: "line", tone: "accent", o: 0.5 },
    ];
    // The lines of a sea chart.
    case "chart": return [
      { d: [0.18, 0.42, 0.66, 0.9].map((p) => `M0 ${f(H * p + 40 * u)}Q${f(W / 2)} ${f(H * p - 50 * u)} ${W} ${f(H * p + 40 * u)}`).join("") + [0.1, 0.3, 0.5, 0.7, 0.9].map((p) => `M${f(W * (0.5 + (p - 0.5) * 0.86))} 0Q${f(W * (0.5 + (p - 0.5) * 1.08))} ${f(H / 2)} ${f(W * (0.5 + (p - 0.5) * 0.94))} ${H}`).join(""), as: "line", tone: "ink", o: 0.1 },
      { d: frame(W, H, 16 * u) + frame(W, H, 24 * u), as: "line", tone: "ink", o: 0.35 },
    ];
    case "board": return [
      { d: many(W / (60 * u), (i) => many(H / (60 * u), (j) => `M${f((i + 0.5) * 60 * u - 2 * u)} ${f((j + 0.5) * 60 * u)}h${f(4 * u)}`)), as: "line", tone: "ink", o: 0.13, w: 4 },
      { d: frame(W, H, 9 * u), as: "line", tone: "ink", o: 0.22, w: 18 },
    ];
    // Boomerangs and stars from a diner table.
    case "atomic": return [
      { d: [[0.06, 0.9, 1], [0.95, 0.08, -1], [0.93, 0.93, 1]].map(([x, y, s]) => { const X = x * W, Y = y * H, q = 90 * u * s; return `M${f(X - q)} ${f(Y + q * 0.6)}Q${f(X)} ${f(Y - q * 1.1)} ${f(X + q)} ${f(Y + q * 0.6)}Q${f(X)} ${f(Y - q * 0.25)} ${f(X - q)} ${f(Y + q * 0.6)}Z`; }).join(""), as: "fill", tone: "accent", o: 0.16 },
      { d: [[0.03, 0.2], [0.97, 0.6], [0.36, 0.965], [0.7, 0.035]].map(([x, y]) => burst(x * W, y * H, 30 * u, 7 * u, 4)).join(""), as: "fill", tone: "ink", o: 0.2 },
    ];
    // Window frames, and light across them.
    case "glass": return [
      { d: tall ? `M${f(W * 0.1)} ${H}L${f(W * 0.9)} 0H${W}V${f(H * 0.1)}L${f(W * 0.42)} ${H}Z` : `M${f(W * 0.36)} ${H}L${f(W * 0.66)} 0H${f(W * 0.8)}L${f(W * 0.5)} ${H}ZM${f(W * 0.54)} ${H}L${f(W * 0.84)} 0h${f(40 * u)}L${f(W * 0.54 + 40 * u)} ${H}Z`, as: "fill", tone: "sheet", o: 0.5 },
      { d: many(tall ? 3 : 5, (i) => `M${f((i + 1) * W / (tall ? 4 : 6))} 0V${H}`) + many(tall ? 5 : 2, (i) => `M0 ${f((i + 1) * H / (tall ? 6 : 3))}H${W}`), as: "line", tone: "ink", o: 0.08, w: 5 },
    ];
    case "sale": return [
      { d: burst(tall ? W * 0.5 : W * 0.9, tall ? H * 0.95 : H * 0.9, 330 * u, 270 * u, 22), as: "fill", tone: "accent", o: 0.13 },
      { d: many(W / (52 * u) + 1, (i) => `M${f(i * 52 * u)} 0h${f(26 * u)}v${f(14 * u)}h${f(-26 * u)}Z`) + many(W / (52 * u) + 1, (i) => `M${f(i * 52 * u)} ${f(H - 14 * u)}h${f(26 * u)}V${H}h${f(-26 * u)}Z`), as: "fill", tone: "ink", o: 0.85 },
    ];
  }
}
