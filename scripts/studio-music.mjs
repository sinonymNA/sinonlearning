// Writes Movy's soundtrack (public/studio/music/*.mp3). Every note is
// written here and every instrument is synthesised here, so there is nothing
// to license. Needs ffmpeg. Run: node scripts/studio-music.mjs [name ...]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const RATE = 44100, TAU = Math.PI * 2
const names = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 }
const midi = (n) => { const m = /^([A-G][#b]?)(-?\d)$/.exec(n); return names[m[1]] + 12 * (Number(m[2]) + 1) }
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

function studio(bpm, bars, { room = 0.8, wet = 0.24 } = {}) {
  let seed = 11
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const beat = 60 / bpm, length = Math.ceil(bars * 4 * beat * RATE)
  const dry = [new Float32Array(length), new Float32Array(length)], send = new Float32Array(length)
  // Adds a sound at a beat, a few milliseconds early or late, as hands do.
  function put(at, seconds, sample, gain, pan = 0, space = 1, loose = 0.005) {
    const from = Math.max(0, Math.round((at * beat + (rnd() - 0.5) * 2 * loose) * RATE)), n = Math.min(length - from, Math.round(seconds * RATE))
    const l = gain * Math.cos((pan + 1) * Math.PI / 4), r = gain * Math.sin((pan + 1) * Math.PI / 4), fade = Math.min(400, n / 4)
    for (let i = 0; i < n; i++) {
      const v = sample(i / RATE, i) * Math.min(1, (n - i) / fade)
      dry[0][from + i] += v * l
      dry[1][from + i] += v * r
      send[from + i] += v * gain * space
    }
  }
  const lowpass = (cut) => { let y = 0; return (x, c = cut) => (y += (1 - Math.exp(-TAU * c / RATE)) * (x - y)) }
  // A plucked string: a burst of noise going round and round a short loop.
  function pluck(f, bright, sustain) {
    // The loop is a whole number of samples; the last fraction comes from an all-pass, or high notes would be flat.
    const long = RATE / f + 0.5, n = Math.max(2, Math.floor(long - 0.1)), part = long - n, c = (1 - part) / (1 + part), loop = new Float32Array(n), soft = lowpass(bright)
    let mean = 0
    for (let i = 0; i < n; i++) mean += loop[i] = soft(rnd() * 2 - 1)
    for (let i = 0; i < n; i++) loop[i] -= mean / n
    let peak = 0
    for (const v of loop) peak = Math.max(peak, Math.abs(v))
    let k = 0, x1 = 0, y1 = 0
    return () => { const a = loop[k], next = (k + 1) % n, x = sustain * 0.5 * (a + loop[next]); y1 = c * (x - y1) + x1; x1 = x; loop[k] = y1; k = next; return a / peak }
  }
  // A saw wave without the harshness of a naive one.
  function saw(f, phase = rnd()) {
    let p = phase; const d = f / RATE
    return (bend = 1) => { const dd = d * bend; p += dd; if (p >= 1) p -= 1; let v = 2 * p - 1; if (p < dd) { const t = p / dd; v -= t + t - t * t - 1 } else if (p > 1 - dd) { const t = (p - 1) / dd; v -= t * t + t + t + 1 } return v }
  }
  const noise = () => rnd() * 2 - 1
  const play = {
    pizz: (at, m, v = 1, pan = -0.2) => { const s = pluck(hz(m), 2600, 0.989); put(at, 0.8, (t) => s() * Math.exp(-t * 4.5), 0.42 * v, pan) },
    guitar: (at, m, v = 1, pan = 0.25) => { const s = pluck(hz(m), 5200, 0.996); put(at, 1.8, (t) => s() * Math.exp(-t * 1.6), 0.3 * v, pan, 0.7) },
    banjo: (at, m, v = 1, pan = 0.35) => { const s = pluck(hz(m), 9000, 0.988); put(at, 0.7, (t) => s() * Math.exp(-t * 5), 0.26 * v, pan, 0.5) },
    bass: (at, m, dur = 0.9, v = 1) => { const f = hz(m), s = pluck(f, 700, 0.993), soft = lowpass(900); put(at, dur * beat + 0.12, (t) => soft(s()) * 0.75 * Math.exp(-t * 2) + 0.55 * Math.sin(TAU * f * t) * Math.exp(-t * 2.4) * Math.min(1, t * 160), 0.5 * v, 0, 0.18) },
    marimba: (at, m, v = 1, pan = 0.15) => { const f = hz(m); put(at, 0.9, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 5.5) + 0.28 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 18) + 0.1 * Math.sin(TAU * f * 9.2 * t) * Math.exp(-t * 45)) * Math.min(1, t * 900), 0.42 * v, pan) },
    vibes: (at, m, v = 1, pan = 0.3) => { const f = hz(m); put(at, 2.2, (t) => (Math.sin(TAU * f * t) + 0.2 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 5)) * Math.exp(-t * 1.7) * (1 + 0.22 * Math.sin(TAU * 5 * t)) * Math.min(1, t * 700), 0.22 * v, pan) },
    bell: (at, m, v = 1, pan = 0.4) => { const f = hz(m); put(at, 1.6, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 3) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 6) + 0.12 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 12)) * Math.min(1, t * 1200), 0.16 * v, pan, 1.3) },
    piano: (at, m, dur = 2, v = 1, pan = (m - 60) / 60) => {
      const f = hz(m), low = Math.max(0.35, 1 - (m - 40) / 70), parts = [1, 2, 3, 4, 5, 6, 7].map((n) => [n * Math.sqrt(1 + 0.0004 * n * n), (n === 1 ? 1 : 0.62 / n ** (1.7 - v * 0.5)), 0.7 + n * 0.55 / low]), knock = lowpass(500)
      const held = dur * beat
      put(at, held + 0.5, (t) => { let s = 0; for (const [r, a, d] of parts) s += a * (Math.sin(TAU * f * r * t) + 0.6 * Math.sin(TAU * f * r * 1.0009 * t)) * Math.exp(-t * d); return (s * Math.min(1, t * 260) + knock(noise()) * 1.4 * Math.exp(-t * 60)) * (t > held ? Math.exp(-(t - held) * 9) : 1) }, 0.24 * v, pan, 0.9)
    },
    strings: (at, m, dur, v = 1, pan = 0, slow = 0.35) => {
      const f = hz(m), voices = [0.9965, 1, 1.0038].map((d) => saw(f * d)), a = lowpass(1800), b = lowpass(1800), held = dur * beat, cut = Math.min(4200, 900 + f * 1.5)
      put(at, held + 0.4, (t) => { const wave = 1 + 0.0035 * Math.sin(TAU * 5.4 * t + m) * Math.min(1, t * 1.6); let s = 0; for (const o of voices) s += o(wave); const e = Math.min(1, t / slow) * (t > held ? Math.exp(-(t - held) * 8) : 1); return b(a(s, cut * (0.6 + 0.4 * e)), cut) * e }, 0.085 * v, pan, 1.1)
    },
    spicc: (at, m, v = 1, pan = -0.3) => { const f = hz(m), x = saw(f * 0.998), y = saw(f * 1.003), a = lowpass(2400); put(at, 0.32, (t) => a(x() + y() + noise() * 0.25 * Math.exp(-t * 60), 700 + 2600 * Math.exp(-t * 14)) * Math.min(1, t * 220) * Math.exp(-t * 10), 0.26 * v, pan) },
    brass: (at, m, dur, v = 1, pan = 0.1) => {
      const f = hz(m), voices = [0.998, 1.0025].map((d) => saw(f * d)), a = lowpass(1000), b = lowpass(1000), held = dur * beat
      put(at, held + 0.25, (t) => { const e = Math.min(1, t / 0.05) * (0.78 + 0.22 * Math.exp(-t * 5)) * (t > held ? Math.exp(-(t - held) * 16) : 1), wave = 1 - 0.012 * Math.exp(-t * 40) + 0.003 * Math.sin(TAU * 5.2 * t) * Math.min(1, Math.max(0, t - 0.25) * 3), cut = 380 + (1300 + f * 1.8) * v * e; return b(a(voices[0](wave) + voices[1](wave), cut), cut) * e }, 0.2 * v, pan, 1)
    },
    reed: (at, m, dur, v = 1, pan = -0.15) => { const f = hz(m), held = dur * beat; let ph = 0; put(at, held + 0.12, (t) => { ph += TAU * f * (1 + 0.004 * Math.sin(TAU * 5 * t) * Math.min(1, t * 2) - 0.03 * Math.exp(-t * 45)) / RATE; return (Math.sin(ph) + 0.42 * Math.sin(3 * ph) + 0.2 * Math.sin(5 * ph) + 0.07 * Math.sin(7 * ph)) * Math.min(1, t * 26) * (t > held ? Math.exp(-(t - held) * 34) : 1) }, 0.15 * v, pan, 0.9) },
    fiddle: (at, m, dur, v = 1, pan = -0.2) => { const f = hz(m), o = saw(f), a = lowpass(3000), body = lowpass(420), held = dur * beat; put(at, held + 0.15, (t) => { const x = a(o(1 + 0.005 * Math.sin(TAU * 5.8 * t) * Math.min(1, t * 2.4) - 0.02 * Math.exp(-t * 35)) + noise() * 0.05, 2300 + f); return (x + body(x) * 0.8) * Math.min(1, t * 14) * (t > held ? Math.exp(-(t - held) * 26) : 1) }, 0.12 * v, pan, 1) },
    kick: (at, v = 1) => { let ph = 0; put(at, 0.4, (t) => { ph += TAU * (46 + 90 * Math.exp(-t * 34)) / RATE; return Math.sin(ph) * Math.exp(-t * 11) }, 0.75 * v, 0, 0.12, 0.002) },
    boom: (at, v = 1) => { let ph = 0; const a = lowpass(260); put(at, 1.6, (t) => { ph += TAU * (40 + 40 * Math.exp(-t * 16)) / RATE; return Math.sin(ph) * Math.exp(-t * 3.2) + a(noise()) * 1.6 * Math.exp(-t * 18) }, 0.7 * v, 0, 0.6, 0.002) },
    timp: (at, m, v = 1) => { const f = hz(m), a = lowpass(700); put(at, 1.3, (t) => (Math.sin(TAU * f * t * (1 + 0.02 * Math.exp(-t * 20))) + 0.5 * Math.sin(TAU * f * 1.5 * t) * Math.exp(-t * 3) + 0.3 * Math.sin(TAU * f * 1.98 * t) * Math.exp(-t * 4)) * Math.exp(-t * 3) + a(noise()) * 0.9 * Math.exp(-t * 40), 0.42 * v, -0.15, 0.9) },
    snare: (at, v = 1) => { const a = lowpass(900); put(at, 0.2, (t) => { const n = noise(); return (n - a(n)) * 0.7 * Math.exp(-t * 26) + Math.sin(TAU * 190 * t) * 0.5 * Math.exp(-t * 34) }, 0.3 * v, 0.1, 0.7, 0.003) },
    shaker: (at, v = 1) => { const a = lowpass(5200); put(at, 0.09, (t) => { const n = noise(); return (n - a(n)) * Math.min(1, t * 90) * Math.exp(-t * 48) }, 0.2 * v, 0.45, 0.3) },
    hat: (at, v = 1) => { const a = lowpass(7000); put(at, 0.06, (t) => { const n = noise(); return (n - a(n)) * Math.exp(-t * 85) }, 0.24 * v, 0.3, 0.2, 0.002) },
    clap: (at, v = 1, pan = 0) => { const a = lowpass(1900), b = lowpass(700); put(at, 0.22, (t) => { const n = a(noise()); return (n - b(n)) * (Math.exp(-t * 26) + (t < 0.03 ? Math.abs(Math.sin(t * 330)) : 0)) }, 0.75 * v, pan, 0.8, 0.006) },
    snap: (at, v = 1, pan = 0.25) => { const a = lowpass(3300), b = lowpass(1500); put(at, 0.13, (t) => { const n = a(noise()); return (n - b(n)) * Math.exp(-t * 60) * 1.4 + 0.3 * Math.sin(TAU * 1750 * t) * Math.exp(-t * 80) }, 0.6 * v, pan, 1.1, 0.004) },
    swell: (at, dur, v = 1) => { const a = lowpass(3500), long = dur * beat; put(at, long, (t) => { const n = noise(), p = t / long; return (n - a(n)) * p ** 3 }, 0.16 * v, 0, 0.6) },
    crash: (at, v = 1) => { const a = lowpass(3800); put(at, 2.4, (t) => { const n = noise(); return (n - a(n)) * Math.exp(-t * 2.2) }, 0.17 * v, 0.2, 0.5) },
  }
  // "D5/1 F5/.5 -/.5": notes and rests, one after another, in beats.
  const line = (at, text, f) => { for (const w of text.trim().split(/\s+/)) { const [n, d] = w.split('/'), dur = Number(d); if (n !== '-') for (const one of n.split('+')) f(at, midi(one), dur); at += dur } return at }
  function finish(name) {
    // A hall: eight echoes that blur into one another, then four that smear them.
    const wetOut = [0, 1].map((side) => {
      const out = new Float32Array(length)
      for (const [k, d] of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].entries()) {
        const n = d + side * 23, loop = new Float32Array(n), back = room + 0.004 * k; let i = 0, low = 0
        for (let x = 0; x < length; x++) { const v = loop[i]; low = v * 0.72 + low * 0.28; loop[i] = send[x] * 0.12 + low * back; out[x] += v; i = (i + 1) % n }
      }
      for (const d of [225, 341, 441, 556]) { const n = d + side * 23, loop = new Float32Array(n); let i = 0; for (let x = 0; x < length; x++) { const v = loop[i], y = v - out[x] * 0.5; loop[i] = out[x] + v * 0.5; out[x] = y; i = (i + 1) % n } }
      return out
    })
    const buf = Buffer.alloc(44 + length * 4)
    const mix = [0, 1].map((s) => { const hp = lowpass(32); return dry[s].map((v, i) => { const x = v + wetOut[s][i] * wet * 3; return x - hp(x) }) })
    let peak = 0
    for (const m of mix) for (const v of m) peak = Math.max(peak, Math.abs(v))
    // A gentle squeeze, so that one loud drum does not leave everything else faint.
    const drive = 1.9 / peak, top = Math.tanh(1.9)
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + length * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(RATE, 24)
    buf.writeUInt32LE(RATE * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(length * 4, 40)
    for (let i = 0; i < length; i++) for (const s of [0, 1]) buf.writeInt16LE(Math.round(Math.tanh(mix[s][i] * drive) / top * 0.9 * Math.min(1, i / 60, (length - i) / 6000) * 32767), 44 + i * 4 + s * 2)
    const wav = join(tmpdir(), `studio-${name}.wav`)
    writeFileSync(wav, buf)
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wav, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11:linear=true', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '112k', `public/studio/music/${name}.mp3`])
    rmSync(wav)
    console.log(name, (length / RATE).toFixed(1) + ' s')
  }
  return { ...play, line, finish, rnd }
}
const chord = (root, kind, low = 48) => { const r = names[root], up = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10], m7: [0, 3, 10], M7: [0, 4, 11], d: [0, 3, 6], 6: [0, 4, 9] }[kind]; return up.map((x) => { let m = r + x; while (m < low) m += 12; return m }).sort((a, b) => a - b) }
const rootAt = (root, low = 36) => { let m = names[root]; while (m < low) m += 12; return m }

const songs = {
  // One eyebrow up: plucked strings trading a small question back and forth.
  curious() {
    const s = studio(108, 28), A = [['D', 'm'], ['G', 'M'], ['D', 'm'], ['A', '7'], ['D', 'm'], ['G', 'M'], ['Bb', 'M'], ['A', '7']], B = [['Bb', 'M'], ['C', 'M'], ['A', 'm'], ['D', 'm'], ['G', 'm'], ['C', 'M'], ['F', 'M'], ['A', '7']]
    const form = [...A, ...A, ...B, ['D', 'm'], ['G', 'M'], ['A', '7'], ['D', 'm']]
    form.forEach(([r, k], bar) => {
      const at = bar * 4, c = chord(r, k, 57), root = rootAt(r, 38)
      if (bar === 27) { for (const m of [38, 50, 62, 74]) s.pizz(at, m, 1.1); s.marimba(at, 74, 1); s.bell(at, 86, 0.8); return }
      s.pizz(at, root, 1, -0.05); s.pizz(at + 2, root + 7 > 50 ? root - 5 : root + 7, 0.85, -0.05)
      for (const b of [1, 3]) c.forEach((m, i) => s.pizz(at + b + i * 0.012, m, 0.55, -0.4))
      if (bar % 4 === 3) c.forEach((m, i) => s.pizz(at + 3.5 + i * 0.012, m + 12, 0.45, -0.4))
      if (bar >= 8) for (let i = 0; i < 8; i++) s.shaker(at + i / 2, i % 2 ? 0.9 : 0.45)
      if (bar >= 16 && bar < 24) c.forEach((m, i) => s.strings(at, m, 4, 0.55, i * 0.4 - 0.4, 0.5))
      if (bar >= 12) s.kick(at, 0.35)
    })
    const tune = 'D5/.5 -/.5 F5/.5 A5/.5 -/1 G#5/.5 A5/.5 B5/.5 A5/.5 G5/.5 -/.5 D5/1 -/1 F5/.5 -/.5 E5/.5 D5/.5 -/1 A4/.5 D5/.5 E5/.5 G5/.5 C#5/.5 -/2.5'
    const second = 'D5/.5 -/.5 F5/.5 A5/.5 -/1 D6/.5 C6/.5 B5/.5 A5/.5 G5/.5 -/.5 B5/1 -/1 Bb5/.5 A5/.5 G5/.5 F5/.5 D5/1 F5/1 E5/.5 G5/.5 C#5/.5 -/2.5'
    const mid = 'D5/1 F5/1 Bb5/1.5 A5/.5 G5/1 E5/1 C5/2 E5/1 A5/1 C6/1.5 B5/.5 A5/3 -/1 Bb5/1 A5/.5 G5/.5 D5/2 E5/1 G5/.5 F5/.5 E5/2 F5/.5 A5/.5 C6/1 A5/1 F5/1 E5/.5 -/.5 C#5/.5 -/.5 A4/2'
    s.line(16, second, (a, m) => s.marimba(a, m, 0.9))
    s.line(0, tune, (a, m) => s.pizz(a, m, 0.9, 0.3))
    s.line(32, tune, (a, m) => { s.marimba(a, m, 0.9); s.pizz(a, m, 0.6, 0.35) }); s.line(48, second, (a, m) => { s.marimba(a, m, 0.95); s.bell(a, m + 12, 0.5) })
    s.line(64, mid, (a, m, d) => { s.reed(a, m, d * 0.85, 0.8); s.marimba(a, m, 0.35) })
    s.line(96, 'D5/.5 -/.5 F5/.5 A5/.5 -/1 G#5/.5 A5/.5 B5/.5 A5/.5 G5/.5 -/.5 D5/1 F5/1 E5/.5 G5/.5 C#5/.5 -/.5 E5/1 C#5/1', (a, m) => { s.marimba(a, m, 1); s.pizz(a, m, 0.7, 0.35); s.bell(a, m + 12, 0.4) })
    s.finish('curious')
  },
  // Walking bass and finger snaps, somebody up to no good.
  sneaky() {
    const s = studio(112, 28), swing = (b) => Math.floor(b) + (b % 1 >= 0.5 ? 0.66 : 0)
    const form = 'Em Em Am Em B7 B7 Em B7 Em Em Am Em C7 B7 Em Em Am Am Em Em C7 C7 B7 B7 Em Am B7 Em'.split(' ')
    const walk = { Em: [40, 43, 45, 46, 47, 45, 43, 42], Am: [45, 48, 50, 51, 52, 50, 48, 47], B7: [47, 51, 54, 53, 52, 51, 49, 42], C7: [48, 52, 55, 53, 52, 50, 48, 47] }
    form.forEach((c, bar) => {
      const at = bar * 4, w = walk[c].slice(bar % 2 ? 4 : 0).concat(walk[c])
      if (bar === 27) { s.bass(at, 40, 2, 1.1); s.snap(at, 1); [55, 59, 64, 66].forEach((m) => s.vibes(at, m, 0.9)); return }
      for (let b = 0; b < 4; b++) s.bass(at + b, w[b], 0.85, b % 2 ? 0.85 : 1)
      if (bar % 4 === 3) s.bass(at + 3.66, w[3] - 1, 0.3, 0.6)
      for (const b of [1, 3]) { s.snap(at + b, 0.9); if (bar >= 16) s.clap(at + b, 0.12, -0.3) }
      if (bar >= 8) for (let b = 0; b < 4; b++) { s.hat(at + b, 0.4); s.hat(at + b + 0.66, 0.24) }
      if (bar >= 4) chord(c.replace(/m|7/, ''), c.endsWith('7') ? '7' : 'm7', 59).forEach((m) => { s.vibes(at + 0.66 + (bar % 2) * 2, m, 0.5) })
      if (bar >= 16 && bar < 24) chord(c.replace(/m|7/, ''), c.endsWith('7') ? '7' : 'm', 52).forEach((m, i) => s.strings(at, m, 4, 0.4, i * 0.5 - 0.5, 0.6))
    })
    const theme = 'E4/.5 -/.5 G4/.5 A4/.5 A#4/1 B4/1 -/1 B4/.5 A#4/.5 A4/.5 G4/.5 E4/1 A4/.5 -/.5 C5/.5 D5/.5 D#5/1 E5/1 -/2 B4/.5 G4/.5 E4/1 D#4/.5 -/.5 F#4/.5 A4/.5 C5/1 B4/1 -/1 A4/.5 F#4/.5 D#4/1 F#4/1 E4/2 -/2 D#4/.5 E4/.5 F#4/1 -/2'
    const high = 'C5/1.5 B4/.5 A4/1 E5/1 -/1 D5/.5 C5/.5 A4/2 B4/1.5 A4/.5 G4/1 E4/1 -/1 F#4/.5 G4/.5 B4/2 C5/1 E5/1 G5/1 F#5/.5 E5/.5 C5/2 A#4/2 B4/1 D#5/1 F#5/1 A5/1 F#5/.5 -/.5 D#5/.5 -/.5 B4/2'
    const reed = (v) => (a, m, d) => s.reed(swing(a), m, d * 0.78, v)
    s.line(32, theme, (a, m, d) => { s.reed(swing(a), m + 12, d * 0.7, 0.75); s.pizz(swing(a), m + 12, 0.35, 0.4) })
    s.line(0, theme, (a, m) => s.pizz(swing(a), m + 12, 0.85, 0.3)); s.line(64, high, reed(1))
    s.line(96, 'E4/.5 -/.5 G4/.5 A4/.5 A#4/1 B4/1 A4/.5 -/.5 C5/.5 D5/.5 D#5/1 E5/1 D#5/.5 F#5/.5 A5/.5 F#5/.5 D#5/.5 -/.5 B4/1 E5/2', (a, m, d) => { s.reed(swing(a), m, d * 0.75, 1); s.pizz(swing(a), m + 12, 0.5, 0.4) })
    s.finish('sneaky')
  },
  // Something is about to go wrong: low strings that will not sit still.
  tense() {
    const s = studio(88, 24, { room: 0.86, wet: 0.3 })
    const form = 'C C Ab Ab F F G G C C Ab Ab F F G G Ab Bb C C F Db G C'.split(' '), kinds = { C: 'm', Ab: 'M', F: 'm', G: 'M', Bb: 'M', Db: 'M' }
    form.forEach((r, bar) => {
      const at = bar * 4, low = rootAt(r, 31), up = [0, 0, 12, 0, kinds[r] === 'm' ? 3 : 4, 0, 7, 0]
      if (bar === 23) { s.boom(at, 1.1); s.spicc(at, 36, 1.2); s.spicc(at, 48, 1); s.strings(at, 36, 2, 1.2, 0, 0.05); s.piano(at, 24, 3, 1); return }
      for (let i = 0; i < 8; i++) { s.spicc(at + i / 2, low + up[i] + (low < 36 ? 12 : 0), i % 4 === 0 ? 1.1 : 0.72); if (bar >= 16) { s.spicc(at + i / 2 + 0.25, low + 12, 0.45, 0.2) } }
      s.kick(at, 0.75); s.kick(at + 0.42, 0.45); if (bar >= 8) { s.kick(at + 2, 0.7); s.kick(at + 2.42, 0.4) }
      if (bar % 4 === 0) s.boom(at, bar ? 0.75 : 0.5)
      if (bar % 8 === 7) s.swell(at, 4, 1.2)
      chord(r, kinds[r], 55).forEach((m, i) => s.strings(at, m, 4, bar < 8 ? 0.5 : 0.8, i * 0.5 - 0.5, 0.9))
      if (bar >= 4) s.strings(at, 79 + (r === 'Ab' || r === 'F' ? 1 : 0), 4, 0.32, 0.6, 1.2)
      if (bar >= 16) s.brass(at, low + (low < 36 ? 12 : 0), 3.4, 0.55, -0.3)
    })
    const sparse = 'G5/3 Eb5/1 D5/4 C5/3 Eb5/1 C5/4 Ab4/3 C5/1 F5/4 D5/3 Eb5/1 B4/4'
    s.line(16, sparse.split(' ').slice(6).join(' '), (a, m, d) => s.piano(a, m, d, 0.7)); s.line(32, sparse, (a, m, d) => { s.piano(a, m, d, 0.8); s.piano(a, m + 12, d, 0.4) })
    s.line(64, 'C5/2 Eb5/1 C5/1 D5/2 F5/1 D5/1 G5/3 F5/1 Eb5/4 Ab5/2 G5/1 F5/1 F5/2 Ab5/1 F5/1 G5/2 B5/2', (a, m, d) => { s.strings(a, m, d, 1.5, 0.1, 0.12); s.piano(a, m, d, 0.6) })
    s.finish('tense')
  },
  // Everybody running for the same door.
  rush() {
    const s = studio(132, 32), form = 'A A F F C C G E A A F F C C G E D D A A F F E E A F C G A F E A'.split(' '), kinds = { A: 'm', F: 'M', C: 'M', G: 'M', E: '7', D: 'm' }
    form.forEach((r, bar) => {
      const at = bar * 4, low = rootAt(r, 33), c = chord(r, kinds[r], 57), run = [c[0], c[1], c[2], c[1], c[0] + 12, c[2], c[1], c[2]]
      if (bar === 31) { s.kick(at, 1); s.clap(at, 0.7); [45, 57, 60, 64, 69].forEach((m) => { s.piano(at, m, 1, 1); s.spicc(at, m, 1) }); return }
      run.forEach((m, i) => s.piano(at + i / 2, m, 0.45, i % 4 ? 0.55 : 0.8, 0.2))
      s.bass(at, low, 0.6); s.bass(at + 1.5, low, 0.4, 0.8); s.bass(at + 2.5, low + 7, 0.4, 0.85); s.bass(at + 3.5, low + 12, 0.4, 0.7)
      if (bar >= 4) for (let b = 0; b < 4; b++) s.kick(at + b, b ? 0.6 : 0.8)
      if (bar >= 8) { for (let i = 0; i < 16; i++) s.hat(at + i / 4, i % 4 === 2 ? 0.8 : 0.32); s.clap(at + 1, 0.45); s.clap(at + 3, 0.45) }
      if (bar % 8 === 7) for (let i = 0; i < 6; i++) s.snare(at + 2.5 + i / 4, 0.35 + i * 0.1)
      if (bar % 8 === 0 && bar) s.crash(at, 0.8)
      if (bar >= 16) [0, 0.75, 1.5, 2.5, 3.25].forEach((b) => c.forEach((m, i) => s.spicc(at + b, m + 12, 0.55, i * 0.4 - 0.4)))
      if (bar >= 8 && bar < 16) c.forEach((m, i) => s.strings(at, m, 4, 0.55, i * 0.5 - 0.5, 0.3))
    })
    const tune = 'A5/1 C6/.5 B5/.5 A5/1 E5/1 A5/.5 B5/.5 C6/.5 D6/.5 E6/2 F6/1 E6/.5 C6/.5 A5/1 F5/1 A5/.5 C6/.5 F6/1 C6/2 G6/1 E6/.5 D6/.5 C6/1 G5/1 E6/.5 D6/.5 C6/.5 D6/.5 E6/2 D6/1 B5/.5 G5/.5 D6/1 B5/1 E6/.5 D6/.5 B5/.5 G#5/.5 E5/2'
    s.line(32, tune, (a, m, d) => s.fiddle(a, m - 12, d * 0.8, 0.9))
    s.line(64, 'D5/1.5 E5/.5 F5/1 A5/1 D6/1.5 C6/.5 A5/2 C6/1.5 B5/.5 A5/1 E5/1 A5/2 C6/2 A5/1.5 G5/.5 F5/1 C6/1 F6/2 E6/1 C6/1 B5/1 G#5/1 E5/1 G#5/1 B5/.5 C6/.5 D6/.5 C6/.5 B5/.5 A5/.5 G#5/1', (a, m, d) => s.brass(a, m - 12, d * 0.8, 0.8))
    s.line(96, 'A5/1 C6/.5 B5/.5 A5/1 E5/1 A5/.5 C6/.5 F6/1 C6/2 G6/1 E6/.5 D6/.5 C6/1 G5/1 B5/.5 C6/.5 D6/1 G5/2 A5/1 C6/.5 B5/.5 A5/1 E5/1 F5/.5 A5/.5 C6/1 F6/1 A5/1 E6/.5 D6/.5 B5/.5 G#5/.5 E5/2', (a, m, d) => { s.fiddle(a, m - 12, d * 0.8, 0.9); s.brass(a, m - 12, d * 0.7, 0.5) })
    s.finish('rush')
  },
  // Stomps, strings and a lot of open land.
  frontier() {
    const s = studio(100, 28), form = 'G G C G Em C D D G G C G Em D G G C G D Em C G D D G C D G'.split(' ')
    form.forEach((name, bar) => {
      const minor = name.endsWith('m'), r = minor ? name.slice(0, -1) : name, at = bar * 4, c = chord(r, minor ? 'm' : 'M', 55), low = rootAt(r, 38)
      if (bar === 27) { s.boom(at, 0.6); s.clap(at, 0.5); [43, 55, 59, 62, 67].forEach((m, i) => s.guitar(at + i * 0.03, m, 1.1)); s.fiddle(at, 67, 2, 0.9); return }
      const roll = [c[0], c[2], c[1] + 12, c[0], c[2], c[0] + 12, c[1], c[2]]
      if (bar >= 4) roll.forEach((m, i) => s.banjo(at + i / 2, m + (m < 62 ? 12 : 0), i % 4 ? 0.6 : 0.95))
      s.guitar(at, low + 5 > 48 ? low : low, 1, 0); s.guitar(at + 2, low + 7, 0.8, 0)
      for (const b of [1, 3]) c.forEach((m, i) => s.guitar(at + b + i * 0.018, m, 0.55, -0.35)); c.forEach((m, i) => s.guitar(at + 3.5 - i * 0.014, m, 0.35, -0.35))
      if (bar >= 8) { s.boom(at, 0.42); s.boom(at + 2, 0.34); s.clap(at + 1, 0.4, 0.15); s.clap(at + 3, 0.4, -0.15); s.bass(at, low - (low > 43 ? 12 : 0), 1.6, 0.8); s.bass(at + 2, low - (low > 43 ? 5 : -7), 1.4, 0.7) }
      if (bar >= 16 && bar < 24) c.forEach((m, i) => s.strings(at, m, 4, 0.6, i * 0.5 - 0.5, 0.5))
    })
    const tune = 'D5/1 G5/1 A5/.5 B5/1.5 A5/.5 G5/.5 E5/1 D5/2 E5/1 G5/1 C6/1 B5/.5 A5/.5 B5/1 G5/1 D5/2 B5/1 G5/1 E5/1 G5/1 A5/1 F#5/.5 E5/.5 D5/2 D5/1 E5/.5 G5/.5 B5/2 A5/1 G5/3'
    s.line(32, tune, (a, m, d) => s.fiddle(a, m, d * 0.92, 1))
    s.line(64, 'E5/1 G5/1 C6/1.5 B5/.5 B5/2 G5/2 A5/1 F#5/1 D5/1 A5/1 G5/3 B5/1 C6/1 B5/.5 A5/.5 G5/1 E5/1 D5/1 G5/1 B5/2 A5/1.5 G5/.5 F#5/1 E5/1 D5/4', (a, m, d) => { s.fiddle(a, m, d * 0.94, 1); s.fiddle(a, m - 5, d * 0.94, 0.4, 0.3) })
    s.line(96, 'D5/1 G5/1 A5/.5 B5/1.5 E6/1 D6/.5 C6/.5 G5/1 E5/1 A5/1.5 B5/.5 A5/1 F#5/1', (a, m, d) => s.fiddle(a, m, d * 0.92, 1.05))
    s.finish('frontier')
  },
  // A letter found in a drawer.
  wistful() {
    const s = studio(72, 20, { room: 0.88, wet: 0.36 }), form = 'F Dm Bb C F Am Bb C Dm Am Bb F Gm Bb C C F Dm Bb F'.split(' ')
    form.forEach((name, bar) => {
      const minor = name.endsWith('m'), r = minor ? name.slice(0, -1) : name, at = bar * 4, c = chord(r, minor ? 'm' : 'M', 53), low = rootAt(r, 34)
      if (bar === 19) { [29, 41, 53, 57, 60].forEach((m, i) => s.piano(at + i * 0.12, m, 3.2, 0.6)); s.piano(at + 1, 77, 2.4, 0.45); return }
      ;[low, c[0], c[1], c[2], c[1] + 12, c[2], c[1], c[0]].forEach((m, i) => s.piano(at + i / 2, m, i ? 1.4 : 3.8, i ? 0.42 : 0.6))
      if (bar >= 4) c.forEach((m, i) => s.strings(at, m, 4, bar < 8 ? 0.4 : 0.7, i * 0.6 - 0.6, 1))
      if (bar >= 8) s.strings(at, low < 36 ? low + 12 : low, 4, 0.8, 0, 0.8)
    })
    const tune = 'A5/2 G5/1 F5/1 F5/3 E5/1 D5/2 F5/1 Bb5/1 G5/4 A5/2 C6/1 A5/1 E5/3 G5/1 F5/2 D5/1 F5/1 E5/2 G5/2'
    s.line(0, tune, (a, m, d) => s.piano(a, m, d + 0.6, 0.85, 0.25))
    s.line(32, 'A5/1.5 G5/.5 F5/1 A5/1 C6/2 A5/1 E5/1 D5/1.5 F5/.5 Bb5/1 A5/1 A5/2 C5/2 Bb4/1 D5/1 G5/1 F5/1 F5/2 D5/2 E5/2 F5/1 G5/1 G5/4', (a, m, d) => { s.fiddle(a, m, d * 0.96, 0.75); s.piano(a, m, d, 0.4, 0.25) })
    s.line(64, 'A5/2 G5/1 F5/1 F5/3 E5/1 D5/2 E5/1 G5/1', (a, m, d) => s.piano(a, m, d + 0.6, 0.8, 0.25))
    s.finish('wistful')
  },
  // Everything at once: a slapped bass, a mallet tune that trips over itself, and claps.
  bonkers() {
    const s = studio(150, 28, { room: 0.62, wet: 0.14 }), form = 'D D F G D D C A D D F G Bb C D D G G D D Bb Bb A A D F G A'.split(' ')
    form.forEach((name, bar) => {
      const at = bar * 4, low = rootAt(name, 36), c = chord(name, name === 'D' ? 'm' : 'M', 57)
      if (bar === 27) { s.boom(at, 0.9); s.crash(at, 0.8); s.line(at, 'A4/.5 C#5/.5 E5/.5 G5/.5 A5/.5 G5/.5 E5/.5 C#5/.5', (a, m) => { s.marimba(a, m, 1); s.brass(a, m, 0.35, 0.5) }); return }
      const stop = bar % 8 === 7
      for (const b of stop ? [0, 1] : [0, 1, 2, 3]) s.kick(at + b, 0.85)
      for (const b of stop ? [1] : [1, 3]) { s.clap(at + b, 0.9); s.snare(at + b, 0.45) }
      for (let i = 0; i < (stop ? 4 : 8); i++) { s.hat(at + i / 2 + 0.25, 0.5); s.shaker(at + i / 2, i % 2 ? 0.8 : 0.4) }
      ;[[0, 0], [0.75, 12], [1.5, 0], [2, 7], [2.75, 12], [3.5, 10]].forEach(([b, up]) => { if (!stop || b < 2) s.bass(at + b, low + up, 0.4, 1) })
      if (stop) { s.line(at + 2, 'D6/.25 C6/.25 A5/.25 G5/.25 F5/.25 D5/.25 C5/.25 A4/.25', (a, m) => s.banjo(a, m, 1)); s.swell(at + 2, 2, 1) }
      if (bar >= 8) for (const b of [0.5, 1.5, 2.5, 3.5]) if (!stop || b < 2) c.forEach((m, i) => s.brass(at + b, m, 0.22, 0.36, i * 0.5 - 0.5))
      if (bar % 8 === 0) s.crash(at, 0.7)
    })
    const tune = 'D5/.5 D5/.5 F5/.5 D5/.5 A5/1 G#5/.5 A5/.5 -/.5 F5/.5 D5/.5 F5/.5 C5/1 -/1 F5/.5 F5/.5 A5/.5 F5/.5 C6/1 B5/.5 C6/.5 B5/.5 G5/.5 D5/.5 G5/.5 B5/1 -/1', wrong = 'D5/.5 D5/.5 F5/.5 D5/.5 A5/1 G#5/.5 A5/.5 D6/.5 A5/.5 F5/.5 A5/.5 D5/1 -/1 E5/.5 G5/.5 C6/.5 G5/.5 E5/1 Eb5/.5 E5/.5'
    for (const at of [0, 32]) s.line(at, `${tune} ${wrong}`, (a, m) => { s.marimba(a, m, 1); if (at) s.reed(a, m, 0.35, 0.8) })
    s.line(64, 'G5/.5 B5/.5 D6/.5 B5/.5 G5/1 D5/1 B5/.5 A5/.5 G5/.5 A5/.5 B5/1 -/1 A5/.5 F5/.5 D5/.5 F5/.5 A5/1 D6/1 C6/.5 A5/.5 F5/.5 A5/.5 D5/1 -/1 Bb5/.5 Bb5/.5 D6/.5 Bb5/.5 F5/1 D5/1 Bb5/.5 A5/.5 G5/.5 F5/.5 D5/1 -/1 E5/.5 G5/.5 A5/.5 C#6/.5 E6/1 C#6/1', (a, m) => { s.reed(a, m, 0.4, 0.9); s.marimba(a, m, 0.7) })
    s.line(96, 'D5/.5 F5/.5 A5/.5 D6/.5 A5/1 F5/1 F5/.5 A5/.5 C6/.5 F6/.5 C6/1 A5/1 G5/.5 B5/.5 D6/.5 G6/.5 D6/1 B5/1', (a, m) => { s.marimba(a, m, 1); s.reed(a, m, 0.4, 0.9); s.bell(a, m, 0.4) })
    s.finish('bonkers')
  },
  // Drums, brass, and the crowd on its feet.
  triumph() {
    const s = studio(100, 28, { room: 0.86, wet: 0.3 }), form = 'D D G D Bm G A A D D G D Bm G A D G A F#m Bm G A D A D G A D'.split(' ')
    form.forEach((name, bar) => {
      const minor = name.endsWith('m'), r = minor ? name.slice(0, -1) : name, at = bar * 4, c = chord(r, minor ? 'm' : 'M', 54), low = rootAt(r, 35)
      if (bar === 27) { s.boom(at, 1); s.crash(at, 1); s.timp(at, 38, 1.2); [38, 50, 54, 57, 62, 66].forEach((m, i) => s.brass(at, m, 2.2, 0.75, i * 0.25 - 0.6)); s.strings(at, 74, 2.2, 1, 0.3, 0.05); return }
      const snare = [[0, 0.7], [0.75, 0.35], [1, 0.6], [2, 0.7], [2.5, 0.35], [2.75, 0.35], [3, 0.6], [3.5, 0.4], [3.75, 0.45]]
      if (bar >= 4) snare.forEach(([b, v]) => s.snare(at + b, v * (bar < 8 ? 0.6 : 0.9)))
      s.timp(at, low < 38 ? low + 12 : low, 0.8); if (bar % 2) { s.timp(at + 3, 45, 0.6); s.timp(at + 3.5, 45, 0.7) }
      if (bar >= 8) { s.kick(at, 0.7); s.kick(at + 2, 0.5) }
      if (bar % 8 === 0 && bar) { s.crash(at, 0.9); s.boom(at, 0.7) }
      if (bar % 8 === 7) s.swell(at, 4, 1.2)
      for (let i = 0; i < 8; i++) s.spicc(at + i / 2, c[[0, 1, 2, 1][i % 4]] + (i > 3 ? 12 : 0), i % 4 ? 0.4 : 0.6, 0.35)
      if (bar >= 8) [[0, 1.4], [1.5, 0.4], [2, 1.7]].forEach(([b, d]) => c.forEach((m, i) => s.brass(at + b, m, d, 0.38, i * 0.5 - 0.5)))
      if (bar >= 16) c.forEach((m, i) => s.strings(at, m + 12, 4, 0.7, i * 0.5 - 0.5, 0.3))
      s.brass(at, low, 3.5, 0.4, -0.2)
    })
    const tune = 'D5/1.5 A4/.5 D5/1 E5/1 F#5/2 D5/1 F#5/1 G5/1.5 F#5/.5 E5/1 G5/1 F#5/3 A4/1 B4/1.5 C#5/.5 D5/1 F#5/1 E5/1 D5/1 B4/2 C#5/1 D5/1 E5/1 F#5/1 E5/3 A4/1'
    s.line(0, tune, (a, m, d) => s.brass(a, m, d * 0.88, 0.62)); s.line(32, tune.replace('E5/3 A4/1', 'D5/4'), (a, m, d) => { s.brass(a, m, d * 0.88, 0.95); s.strings(a, m + 12, d, 0.7, 0.4, 0.08) })
    s.line(64, 'B4/1 D5/1 G5/2 A5/1.5 G5/.5 E5/2 F#5/1 A5/1 C#6/1 A5/1 B5/3 A5/1 G5/1 F#5/.5 E5/.5 D5/2 E5/1 F#5/1 G5/1 E5/1 F#5/2 D5/2 E5/2 A5/2', (a, m, d) => { s.brass(a, m, d * 0.9, 0.95); s.strings(a, m + 12, d, 0.8, 0.4, 0.08) })
    s.line(96, 'D5/1.5 A4/.5 D5/1 F#5/1 B5/1.5 A5/.5 G5/1 B5/1 A5/1 G5/1 F#5/1 E5/1', (a, m, d) => { s.brass(a, m, d * 0.88, 1); s.strings(a, m + 12, d, 0.9, 0.4, 0.08) })
    s.finish('triumph')
  },
}
mkdirSync('public/studio/music', { recursive: true })
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(songs)) songs[name]()
