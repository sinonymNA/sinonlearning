// Dice Merge sounds, synthesized with WebAudio (no files). Honours the arcade mute through setMuted().
let ctx: AudioContext | null = null, noise: AudioBuffer | null = null, muted = false, master: GainNode | null = null;
export function setMuted(m: boolean) { muted = m; }

function ac(): AudioContext | null {
  if (typeof window === "undefined" || muted) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    if (!master) { master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); }
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return ctx;
  } catch { return null; }
}
function env(c: AudioContext, g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function osc(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, attack = 0.004) {
  const c = ac(); if (!c || !master) return; const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(c, g, t, peak, attack, dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + attack + dur + 0.03);
}
function hiss(t: number, dur: number, peak: number, type: BiquadFilterType, f0: number, f1 = f0, q = 1) {
  const c = ac(); if (!c || !master || !noise) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(c, g, t, peak, 0.003, dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
}
const now = () => (ac()?.currentTime ?? 0);
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

export const snd = {
  /** picking a piece up */
  lift() { const t = now(); if (!t) return; osc("sine", 520, 760, t, 0.07, 0.08); },
  /** a quarter turn */
  turn() { const t = now(); if (!t) return; hiss(t, 0.035, 0.18, "bandpass", 3200, 3200, 4); osc("square", 1400, 900, t, 0.03, 0.03); },
  /** dice landing on the board: a woody clack */
  land(n = 1) { const t = now(); if (!t) return; for (let k = 0; k < n; k++) { const u = t + k * 0.045; hiss(u, 0.05, 0.35, "bandpass", 2400, 1400, 3); osc("sine", 210, 95, u, 0.06, 0.18); } },
  /** a merge; wave climbs the scale */
  merge(wave: number) { const t = now(); if (!t) return; const f = PENTA[Math.min(PENTA.length - 1, wave + 1)]; osc("triangle", f, f, t, 0.28, 0.13); osc("sine", f * 2, f * 2, t + 0.01, 0.18, 0.05); hiss(t, 0.04, 0.12, "highpass", 5000); },
  gem() { const t = now(); if (!t) return; [1318.5, 1567.98, 2093, 2637].forEach((f, k) => { osc("sine", f, f, t + k * 0.06, 0.3, 0.07); osc("triangle", f * 1.01, f * 1.01, t + k * 0.06, 0.2, 0.025); }); },
  boom() { const t = now(); if (!t) return; hiss(t, 0.7, 0.6, "lowpass", 2400, 120, 0.7); osc("sine", 90, 38, t, 0.55, 0.45, 0.002); osc("square", 60, 30, t, 0.2, 0.08); },
  smash() { const t = now(); if (!t) return; osc("square", 620, 600, t, 0.12, 0.06); osc("square", 913, 880, t, 0.1, 0.05); hiss(t, 0.18, 0.4, "bandpass", 1800, 600, 1.5); osc("sine", 140, 60, t, 0.2, 0.25); },
  hold() { const t = now(); if (!t) return; hiss(t, 0.22, 0.2, "bandpass", 600, 2600, 2); },
  deal() { const t = now(); if (!t) return; hiss(t, 0.09, 0.08, "bandpass", 1800, 3000, 2); },
  bad() { const t = now(); if (!t) return; osc("square", 160, 120, t, 0.12, 0.05); },
  best() { const t = now(); if (!t) return; [783.99, 1046.5, 1318.51, 1567.98].forEach((f, k) => osc("triangle", f, f, t + k * 0.08, 0.22, 0.09)); },
  over() { const t = now(); if (!t) return; [523.25, 440, 349.23, 261.63].forEach((f, k) => osc("triangle", f, f * 0.98, t + k * 0.14, 0.3, 0.09)); },
  start() { const t = now(); if (!t) return; [523.25, 659.25, 783.99].forEach((f, k) => osc("triangle", f, f, t + k * 0.07, 0.16, 0.07)); },
};
