// Writes Movy's sound effects (public/studio/sfx/*.wav). All of them
// are synthesised here, so there is nothing to license. Run: node scripts/studio-sfx.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
const RATE = 44100, TAU = Math.PI * 2
let seed = 1
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1
const make = (seconds, f) => { seed = 7; return Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE, i / RATE / seconds)) }
// Noise through a moving band-pass (state variable filter).
function sweep(seconds, freq, q, env) {
  let low = 0, band = 0
  return make(seconds, (t, p) => {
    const f = 2 * Math.sin(Math.PI * Math.min(freq(p), 9000) / RATE)
    low += f * band
    band += f * (rnd() - low - band / q)
    return band * env(p)
  })
}
const bell = (p) => Math.sin(Math.PI * p)
const mix = (...xs) => Float64Array.from({ length: Math.max(...xs.map((x) => x.length)) }, (_, i) => xs.reduce((n, x) => n + (x[i] ?? 0), 0))
const chirp = (seconds, from, to, decay) => { let ph = 0; return make(seconds, (t, p) => { ph += TAU * (to + (from - to) * Math.exp(-p * 6)) / RATE; return Math.sin(ph) * Math.exp(-t * decay) }) }
const sounds = {
  whoosh: sweep(0.5, (p) => 300 + 3200 * bell(p) ** 1.5, 1.6, (p) => bell(p) ** 2),
  pop: chirp(0.12, 1100, 380, 38),
  tick: mix(chirp(0.05, 2600, 1800, 110), sweep(0.05, () => 5000, 2, (p) => 0.4 * (1 - p) ** 4)),
  ding: make(1.1, (t) => [[1, 1], [2.01, 0.5], [3.02, 0.22], [5.4, 0.1]].reduce((n, [r, a]) => n + a * Math.sin(TAU * 1046.5 * r * t) * Math.exp(-t * (3 + r * 1.6)), 0) * Math.min(1, t * 400)),
  thud: mix(chirp(0.4, 170, 52, 11), sweep(0.12, () => 700, 1, (p) => 0.7 * (1 - p) ** 3)),
  scratch: sweep(0.45, (p) => 2600 + 900 * Math.sin(p * 22), 2.2, (p) => bell(p) ** 0.6 * (0.55 + 0.45 * Math.sin(p * 34) ** 2)),
  paper: sweep(0.32, (p) => 1500 + 3500 * p, 0.9, (p) => (1 - p) ** 1.5 * Math.min(1, p * 30) * (0.5 + 0.5 * Math.abs(Math.sin(p * 41)))),
  rise: mix(sweep(0.9, (p) => 200 + 2600 * p * p, 3, (p) => p * p * Math.min(1, (1 - p) * 14)), make(0.9, (t, p) => 0.25 * Math.sin(TAU * (140 + 200 * p) * t) * p * p * Math.min(1, (1 - p) * 14))),
  // Television snow, with the hum of the set under it.
  static: mix(sweep(1.8, (p) => 4200 + 900 * Math.sin(p * 40), 0.7, (p) => Math.min(1, p * 9) * Math.min(1, (1 - p) * 5) * (0.75 + 0.25 * Math.sin(p * 97) ** 2)), make(1.8, (t, p) => 0.16 * Math.sin(TAU * 120 * t) * Math.min(1, p * 9) * Math.min(1, (1 - p) * 5))),
  switch: mix(chirp(0.09, 900, 240, 60), sweep(0.05, () => 3200, 1.4, (p) => 0.9 * (1 - p) ** 5)),
  dive: mix(sweep(1.1, (p) => 160 + 2400 * p ** 3, 1.8, (p) => p ** 1.6 * Math.min(1, (1 - p) * 12)), make(1.1, (t, p) => 0.5 * Math.sin(TAU * (46 + 60 * p * p) * t) * p * Math.min(1, (1 - p) * 12))),
  beep: make(0.16, (t, p) => Math.sin(TAU * 1000 * t) * Math.min(1, p * 30) * Math.min(1, (1 - p) * 12)),
  crackle: (() => { const air = sweep(0.9, () => 1100, 0.8, (p) => 0.3 * bell(p)); let snap = 0; return make(0.9, (t, p) => { if (rnd() > 0.9985) snap = 1; snap *= 0.985; return air[Math.round(t * RATE)] + snap * rnd() * bell(p) }) })(),
  shutter: mix(sweep(0.05, () => 4200, 1.2, (p) => (1 - p) ** 3), Float64Array.from([...new Float64Array(Math.round(0.07 * RATE)), ...sweep(0.07, () => 2600, 1.2, (p) => 0.8 * (1 - p) ** 3)])),
  // For stories told loudly: a deep hit, a spring, a goose, a slide whistle, and a pan on a head.
  boom: mix(chirp(1.3, 120, 34, 3.2), sweep(0.3, () => 260, 1, (p) => 0.9 * (1 - p) ** 2)),
  boing: (() => { let ph = 0; return make(0.6, (t, p) => { ph += TAU * (170 + 150 * p + 70 * Math.sin(TAU * 13 * t) * (1 - p)) / RATE; return (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) * Math.exp(-t * 6) }) })(),
  honk: (() => { let ph = 0; const one = (t, p) => { ph += TAU * (330 - 60 * p + 14 * Math.sin(TAU * 38 * t)) / RATE; let v = 0; for (let n = 1; n < 9; n++) v += Math.sin(n * ph) * (n === 3 || n === 4 ? 1 : 0.4) / n; return v * bell(Math.min(1, p * 1.02)) ** 0.4 }; return make(0.42, (t) => (t < 0.17 ? one(t, t / 0.17) : t < 0.21 ? 0 : one(t, (t - 0.21) / 0.21))) })(),
  zip: (() => { let ph = 0; return make(0.5, (t, p) => { ph += TAU * (380 + 1500 * p * p + 12 * Math.sin(TAU * 9 * t)) / RATE; return Math.sin(ph) * Math.min(1, p * 20) * (1 - p) ** 0.6 }) })(),
  bonk: mix(make(0.5, (t) => [[1, 1], [2.76, 0.6], [5.4, 0.3]].reduce((n, [r, a]) => n + a * Math.sin(TAU * 420 * r * t) * Math.exp(-t * (9 + r * 4)), 0)), chirp(0.2, 210, 70, 20)),
  // Two unhurried steps on a wooden floor.
  steps: (() => { const heel = mix(chirp(0.16, 190, 70, 30), sweep(0.07, () => 900, 1.1, (p) => 0.55 * (1 - p) ** 4)), toe = mix(chirp(0.1, 260, 110, 46), sweep(0.05, () => 1500, 1.2, (p) => 0.35 * (1 - p) ** 4)); const at = (s, x, k) => Float64Array.from([...new Float64Array(Math.round(s * RATE)), ...x.map((v) => v * k)]); return mix(at(0.02, heel, 1), at(0.11, toe, 0.5), at(0.58, heel, 0.85), at(0.67, toe, 0.42), at(1.0, new Float64Array(900), 0)) })(),
}
mkdirSync('public/studio/sfx', { recursive: true })
for (const [name, x] of Object.entries(sounds)) {
  const peak = x.reduce((n, v) => Math.max(n, Math.abs(v)), 0)
  const buf = Buffer.alloc(44 + x.length * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + x.length * 2, 4); buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(RATE, 24)
  buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(x.length * 2, 40)
  x.forEach((v, i) => buf.writeInt16LE(Math.round((v / peak) * 0.8 * Math.min(1, (x.length - i) / 200) * 32767), 44 + i * 2))
  writeFileSync(`public/studio/sfx/${name}.wav`, buf)
}
