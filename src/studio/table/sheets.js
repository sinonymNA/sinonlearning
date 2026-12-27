// The paper under the printed looks, drawn once for each shape of picture: the
// weave and border of a banknote, torn sheets, a page of a comic.
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TAU = Math.PI * 2;
export function sheetFor(kind, W, H) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), u = Math.min(W, H) / 1080, r = dice(kind.length * 97), w = W / u, h = H / u; g.scale(u, u); g.lineJoin = "round";
  ({ comic, banknote, collage })[kind](g, w, h, r);
  return c;
}
function comic(g, w, h) {
  g.fillStyle = "#FFD23C"; g.fillRect(0, 0, w, h);
  const [x, y, R] = [w * 0.5, h * 0.6, w + h]; g.fillStyle = "#FFB51F";
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(a + TAU / 44) * R, y + Math.sin(a + TAU / 44) * R); g.fill(); }
  g.fillStyle = "rgba(232,96,20,0.34)"; const s = 17; for (let j = 0; j * s * 0.5 < h; j++) for (let i = 0; i * s < w + s; i++) { const px = i * s + (j % 2 ? s / 2 : 0), py = j * s * 0.5, k = Math.hypot((px - x) / w, (py - y) / h) - 0.36; if (k > 0) { g.beginPath(); g.arc(px, py, Math.min(5.6, 1.2 + k * 11), 0, TAU); g.fill(); } }
  g.strokeStyle = "#FFFFFF"; g.lineWidth = 52; g.strokeRect(0, 0, w, h); g.strokeStyle = "#111"; g.lineWidth = 9; g.strokeRect(29, 29, w - 58, h - 58);
}
function banknote(g, w, h, r) {
  g.fillStyle = "#DFE8D3"; g.fillRect(0, 0, w, h);
  const ink = "#17483A", line = (a, k) => { g.strokeStyle = ink; g.globalAlpha = a; g.lineWidth = k; };
  // The weave: wheels turning on wheels, as an engraver's lathe draws them.
  const wheel = (x, y, R, n, m, d, a, k, sx = 1) => { line(a, k); g.beginPath(); for (let i = 0; i <= 4200; i++) { const t = (i / 4200) * TAU * m, q = R * (1 - d + d * Math.cos((n / m) * t)); const px = x + Math.cos(t) * q * sx, py = y + Math.sin(t) * q; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); };
  const wide = Math.max(1, (w / h) * 0.82); for (let k = 0; k < 5; k++) wheel(w / 2, h * 0.53, Math.min(w / wide, h) * (0.36 + k * 0.05), [71, 76, 79, 83, 86][k], 7, 0.2, 0.17, 1, wide);
  line(0.12, 1); for (let j = 0; j < h; j += 9) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = j + 6 * Math.sin(x / 46 + j / 60) + 3 * Math.sin(x / 19); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = "#DFE8D3"; g.beginPath(); g.rect(0, 0, w, h); g.rect(74, 74, w - 148, h - 148); g.fill("evenodd");
  // The border, a rope of waves between two rules.
  line(1, 5); g.strokeRect(22, 22, w - 44, h - 44); line(1, 2); g.strokeRect(32, 32, w - 64, h - 64); g.strokeRect(68, 68, w - 136, h - 136); line(1, 3.5); g.strokeRect(75, 75, w - 150, h - 150);
  const rope = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), [cx, cy] = [(x1 - x0) / l, (y1 - y0) / l], n = Math.max(2, Math.round(l / 40)); for (let k = 0; k < 7; k++) { line(0.85, 1.1); g.beginPath(); for (let i = 0; i <= l; i += 2.5) { const o = 13.5 * Math.sin((i / l) * n * TAU + (k / 7) * TAU) , px = x0 + cx * i - cy * o, py = y0 + cy * i + cx * o; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); } };
  rope(60, 50, w - 60, 50); rope(60, h - 50, w - 60, h - 50); rope(50, 60, 50, h - 60); rope(w - 50, 60, w - 50, h - 60);
  g.globalAlpha = 1; for (const [x, y] of [[74, 74], [w - 74, 74], [74, h - 74], [w - 74, h - 74]]) { g.fillStyle = "#DFE8D3"; g.beginPath(); g.arc(x, y, 62, 0, TAU); g.fill(); for (let k = 0; k < 3; k++) wheel(x, y, 60 - k * 7, 24, 1, 0.22, 0.9, 1.2); g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill(); line(1, 2); g.beginPath(); g.arc(x, y, 35, 0, TAU); g.stroke(); g.save(); g.translate(x, y); g.fillStyle = "#DFE8D3"; g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? 9 : 21, a = (i / 16) * TAU; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); }
  g.globalAlpha = 0.05; for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? "#17483A" : "#A3271F"; g.fillRect(r() * w, r() * h, 1 + r() * 9, 1); } g.globalAlpha = 1;
}
function collage(g, w, h, r) {
  g.fillStyle = "#D6C39C"; g.fillRect(0, 0, w, h);
  const fleck = (n, tones, a, x0 = 0, x1 = w) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * r(); g.fillStyle = tones[Math.floor(r() * tones.length)]; g.save(); g.translate(x0 + r() * (x1 - x0), r() * h); g.rotate(r() * TAU); g.fillRect(0, 0, 2 + r() * 14, 0.8 + r()); g.restore(); } g.globalAlpha = 1; };
  for (let y = 0; y < h; y += 6) { g.globalAlpha = 0.05 + 0.05 * r(); g.fillStyle = r() > 0.5 ? "#A98D5E" : "#F0E2BF"; g.fillRect(0, y, w, 3); } g.globalAlpha = 1; fleck(2600, ["#8C6F43", "#F4E8CB", "#6B5636"], 0.5);
  // Sheets torn by hand: a white, ragged edge where the colour came away.
  const torn = (pts, color, tones) => {
    const edge = (rough) => { g.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = pts[(i + 1) % pts.length], l = Math.hypot(X - x, Y - y), n = Math.max(1, Math.round(l / 9)); let d = 0; for (let k = 0; k < n; k++) { d = d * 0.82 + (r() - 0.5) * rough; const t = k / n, px = x + (X - x) * t - ((Y - y) / l) * d, py = y + (Y - y) * t + ((X - x) / l) * d; if (i || k) g.lineTo(px, py); else g.moveTo(px, py); } }); g.closePath(); };
    g.save(); g.shadowColor = "rgba(30,18,6,0.5)"; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = "#F7EFDD"; edge(12); g.fill(); g.restore();
    const [cx, cy] = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]; g.save(); const inner = pts.map(([x, y]) => { const l = Math.hypot(cx - x, cy - y); return [x + ((cx - x) / l) * 17, y + ((cy - y) / l) * 17]; }), was = pts; pts = inner; edge(13); pts = was; g.fillStyle = color; g.fill(); g.clip(); fleck(900, tones, 0.35); g.restore();
  };
  if (w > h * 1.2) { torn([[-60, -60], [w * 0.31, -60], [w * 0.27, h * 0.5], [w * 0.33, h + 60], [-60, h + 60]], "#C8322A", ["#8F1D17", "#E5594A"]); torn([[w * 0.72, h * 0.66], [w + 60, h * 0.6], [w + 60, h + 60], [w * 0.69, h + 60]], "#2C5C6B", ["#1C3F4B", "#4B8293"]); }
  else { torn([[-60, h * 0.72], [w * 0.5, h * 0.68], [w + 60, h * 0.735], [w + 60, h + 60], [-60, h + 60]], "#C8322A", ["#8F1D17", "#E5594A"]); torn([[w * 0.66, -60], [w + 60, -60], [w + 60, h * 0.2], [w * 0.74, h * 0.16]], "#2C5C6B", ["#1C3F4B", "#4B8293"]); }
}
