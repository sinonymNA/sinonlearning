// Sound, synthesized with WebAudio (no audio files): a layered engine that follows RPM and throttle, turbo whistle on boost,
// tyre squeal from slip, wind with speed, the pack of rivals nearby, impacts, kerb rumble and countdown tones.
// Honours the arcade-wide mute (localStorage "arcade:prefs".muted) and the game's own sound setting.
const muted = () => {
  try {
    return !!JSON.parse(localStorage.getItem("arcade:prefs") || "{}").muted;
  } catch {
    return false;
  }
};

export function makeAudio() {
  let ctx = null,
    master = null,
    on = true,
    nodes = null;
  function noiseBuffer(c) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loopNoise(c, type, freq, q) {
    const src = c.createBufferSource();
    src.buffer = nodes.noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(master);
    src.start();
    return { f, g };
  }
  function build() {
    const c = ctx;
    master = c.createGain();
    master.gain.value = 0.55;
    const comp = c.createDynamicsCompressor();
    master.connect(comp).connect(c.destination);
    nodes = { noise: noiseBuffer(c) };
    // Engine: three detuned harmonics -> soft clip -> low-pass that opens with throttle.
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.4);
    }
    shaper.curve = curve;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 2.5;
    const eg = c.createGain();
    eg.gain.value = 0;
    const oscs = [
      ["sawtooth", 1, 0.5],
      ["square", 0.5, 0.35],
      ["sawtooth", 2.01, 0.18],
    ].map(([type, mul, gain]) => {
      const o = c.createOscillator();
      o.type = type;
      const g = c.createGain();
      g.gain.value = gain;
      o.connect(g).connect(shaper);
      o.start();
      return { o, mul };
    });
    shaper.connect(lp).connect(eg).connect(master);
    nodes.engine = { oscs, lp, eg };
    nodes.squeal = loopNoise(c, "bandpass", 1100, 9);
    nodes.wind = loopNoise(c, "lowpass", 500, 0.7);
    nodes.turbo = loopNoise(c, "bandpass", 3200, 14);
    nodes.rumble = loopNoise(c, "lowpass", 120, 1);
    // Rival pack: one detuned engine whose loudness follows the nearest rival.
    const po = c.createOscillator();
    po.type = "sawtooth";
    const pl = c.createBiquadFilter();
    pl.type = "lowpass";
    pl.frequency.value = 900;
    const pg = c.createGain();
    pg.gain.value = 0;
    po.connect(pl).connect(pg).connect(master);
    po.start();
    nodes.pack = { o: po, g: pg };
  }
  function ensure() {
    if (ctx) return ctx.state === "suspended" ? ctx.resume() : null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    build();
  }
  const ramp = (p, v, t = 0.06) => ctx && p.setTargetAtTime(v, ctx.currentTime, t);
  function blip(freq, dur, type = "sine", gain = 0.3) {
    if (!ctx || !on || muted()) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function thump(power) {
    if (!ctx || !on || muted()) return;
    const src = ctx.createBufferSource();
    src.buffer = nodes.noise;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 300 + power * 40;
    const g = ctx.createGain();
    const t = ctx.currentTime,
      v = Math.min(1, 0.15 + power / 25);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + 0.4);
  }
  // Short filtered noise crack: gear-shift pops and lift-off backfire (a few crackles in a row).
  function crack(at, gain, freq) {
    const src = ctx.createBufferSource();
    src.buffer = nodes.noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
    src.connect(f).connect(g).connect(master);
    src.start(at, Math.random());
    src.stop(at + 0.09);
  }
  function backfire(n = 3) {
    if (!ctx || !on || muted()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < n; i++) crack(t + i * (0.05 + Math.random() * 0.06), 0.35 + Math.random() * 0.25, 500 + Math.random() * 500);
  }
  return {
    unlock: ensure,
    shift() {
      if (!ctx || !on || muted()) return;
      crack(ctx.currentTime, 0.3, 900);
    },
    backfire,
    whoosh() {
      if (!ctx || !on || muted()) return;
      const src = ctx.createBufferSource();
      src.buffer = nodes.noise;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 2;
      const g = ctx.createGain(),
        t = ctx.currentTime;
      f.frequency.setValueAtTime(2400, t);
      f.frequency.exponentialRampToValueAtTime(500, t + 0.4);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.4, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      src.connect(f).connect(g).connect(master);
      src.start(t, Math.random());
      src.stop(t + 0.5);
    },
    /** Through a rift gate: a falling noise sweep under a rising, detuned chord. */
    rift(intoOther) {
      if (!ctx || !on || muted()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = nodes.noise;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 4;
      f.frequency.setValueAtTime(intoOther ? 300 : 3200, t);
      f.frequency.exponentialRampToValueAtTime(intoOther ? 3200 : 300, t + 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      src.connect(f).connect(g).connect(master);
      src.start(t, Math.random());
      src.stop(t + 0.85);
      for (const [mul, det] of [[1, 0], [1.5, 7], [2, -6]]) {
        const o = ctx.createOscillator(),
          og = ctx.createGain();
        o.type = "sawtooth";
        o.detune.value = det;
        o.frequency.setValueAtTime((intoOther ? 220 : 330) * mul, t);
        o.frequency.exponentialRampToValueAtTime((intoOther ? 440 : 165) * mul, t + 0.5);
        og.gain.setValueAtTime(0.001, t);
        og.gain.linearRampToValueAtTime(0.05, t + 0.05);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        o.connect(og).connect(master);
        o.start(t);
        o.stop(t + 0.75);
      }
    },
    set enabled(v) {
      on = v;
    },
    get enabled() {
      return on;
    },
    /** s: { rpm, throttle, slip, speed (m/s), boost, kerb, packDist, packRpm, live } */
    update(s) {
      if (!ctx || !nodes) return;
      const quiet = !on || muted() || !s.live;
      const e = nodes.engine,
        // firing frequency: a V6 at half order, or (diesel) a big straight six, low and growly
        f0 = (s.rpm / 60) * (s.diesel ? 3 : 1.5);
      for (const o of e.oscs) ramp(o.o.frequency, f0 * o.mul, 0.03);
      ramp(e.lp.frequency, s.diesel ? 180 + s.throttle * 700 + s.rpm * 0.12 : 350 + s.throttle * 2600 + s.rpm * 0.15, 0.05);
      ramp(e.eg.gain, quiet ? 0 : (s.diesel ? 0.22 : 0.16) + s.throttle * 0.16, 0.05);
      // Reverse beeper (trucks): 1 kHz, on half a second, off half a second.
      if (s.beeper && !quiet && performance.now() > (nodes.beepAt ?? 0)) {
        nodes.beepAt = performance.now() + 1000;
        blip(1040, 0.45, "square", 0.05);
      }
      ramp(nodes.squeal.g.gain, quiet ? 0 : Math.min(0.22, Math.max(0, s.slip - 0.35) * 0.4), 0.05);
      ramp(nodes.squeal.f.frequency, 950 + Math.sin(performance.now() / 90) * 120, 0.05);
      ramp(nodes.wind.g.gain, quiet ? 0 : Math.min(0.3, (s.speed / 80) ** 2 * 0.3), 0.2);
      ramp(nodes.turbo.g.gain, quiet ? 0 : s.boost ? 0.07 : 0, 0.1);
      ramp(nodes.rumble.g.gain, quiet ? 0 : s.kerb ? 0.5 : 0, 0.03);
      ramp(nodes.pack.g.gain, quiet ? 0 : Math.max(0, 1 - s.packDist / 40) * 0.08, 0.15);
      ramp(nodes.pack.o.frequency, (s.packRpm / 60) * 1.5, 0.1);
      // Police siren (Getaway): a wailing tone, louder the closer the nearest interceptor is.
      if (s.siren > 0 && !nodes.siren) {
        const o = ctx.createOscillator(),
          lfo = ctx.createOscillator(),
          depth = ctx.createGain(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.value = 900;
        lfo.frequency.value = 0.32;
        depth.gain.value = 330;
        lfo.connect(depth).connect(o.frequency);
        f.type = "bandpass";
        f.frequency.value = 1100;
        f.Q.value = 0.9;
        g.gain.value = 0;
        o.connect(f).connect(g).connect(master);
        o.start();
        lfo.start();
        nodes.siren = { g };
      }
      if (nodes.siren) ramp(nodes.siren.g.gain, quiet ? 0 : (s.siren ?? 0) * 0.07, 0.2);
    },
    /** The rig's air horn: a low, slightly sour chord with a quick swell. */
    airHorn() {
      if (!ctx || !on || muted()) return;
      const t = ctx.currentTime;
      for (const [fq, gn] of [[185, 0.09], [233, 0.08], [311, 0.05]]) {
        const o = ctx.createOscillator(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(fq * 0.94, t);
        o.frequency.linearRampToValueAtTime(fq, t + 0.08);
        f.type = "lowpass";
        f.frequency.value = 1400;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(gn, t + 0.06);
        g.gain.setValueAtTime(gn, t + 0.7);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
        o.connect(f).connect(g).connect(master);
        o.start(t);
        o.stop(t + 1);
      }
    },
    /** Air brakes letting go: a short high hiss. */
    hiss(k = 1) {
      if (!ctx || !on || muted()) return;
      const src = ctx.createBufferSource();
      src.buffer = nodes.noise;
      const f = ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 2600;
      const g = ctx.createGain(),
        t = ctx.currentTime;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22 * k, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      src.connect(f).connect(g).connect(master);
      src.start(t, Math.random());
      src.stop(t + 0.75);
    },
    /** Paid: a two-note register chime. */
    cash() {
      blip(988, 0.12, "triangle", 0.18);
      setTimeout(() => blip(1319, 0.35, "triangle", 0.18), 100);
    },
    /** A speed camera: a dry shutter click (and a low buzz if you were caught). */
    camera(caught) {
      if (!ctx || !on || muted()) return;
      crack(ctx.currentTime, 0.4, 3200);
      if (caught) blip(150, 0.4, "square", 0.08);
    },
    /** A civilian's horn (two-tone). */
    horn() {
      blip(392, 0.32, "square", 0.06);
      blip(494, 0.32, "square", 0.05);
    },
    beep(go) {
      blip(go ? 1046 : 523, go ? 0.6 : 0.28, "square", 0.18);
    },
    hit: thump,
    lap() {
      blip(784, 0.12, "triangle", 0.2);
      setTimeout(() => blip(1175, 0.2, "triangle", 0.2), 110);
    },
    drift(points) {
      blip(660 + Math.min(600, points), 0.14, "triangle", 0.12);
    },
    silence() {
      if (!ctx || !nodes) return;
      for (const n of [nodes.engine.eg, nodes.squeal.g, nodes.wind.g, nodes.turbo.g, nodes.rumble.g, nodes.pack.g, nodes.siren?.g].filter(Boolean)) ramp(n.gain, 0, 0.05);
    },
    dispose() {
      ctx?.close();
      ctx = null;
    },
  };
}
