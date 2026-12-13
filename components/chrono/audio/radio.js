export function radio() {
  let ctx,
    engine,
    gain,
    wind,
    drone,
    surf,
    slip,
    market,
    pan,
    lastStep = 0,
    lastBird = 0,
    lastGear = 0;
  const level = { effects: 0.48, music: 0.2, ambience: 0.35, dialogue: 0.5 };
  function voice(type, hz, vol) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.value = vol;
    o.connect(g).connect(ctx.destination);
    o.start();
    return [o, g];
  }
  function noise(freq) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.65;
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return gain;
  }
  function wake() {
    if (ctx) {
      ctx.resume();
      return;
    }
    ctx = new AudioContext();
    [engine, gain] = voice("triangle", 43, 0);
    drone = voice("sine", 73.42, 0.007);
    slip = noise(1600);
    surf = noise(640);
    market = noise(360);
    pan = ctx.createStereoPanner();
    market.disconnect();
    market.connect(pan).connect(ctx.destination);
    wind = voice("sine", 109.99, 0.006);
  }
  function cue(hz, end, seconds, kind = "effects") {
    if (!ctx) return;
    const [o, g] = voice("sine", hz, Math.max(0.0002, level[kind] * 0.12));
    o.frequency.exponentialRampToValueAtTime(end, ctx.currentTime + seconds);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    o.stop(ctx.currentTime + seconds);
  }
  return {
    level,
    wake,
    cue,
    update(speed, driving, t, city, body, hand, walking) {
      if (!ctx) return;
      const v = Math.abs(speed);
      engine.frequency.setTargetAtTime(
        35 + (v % 12) * 5 + v * 1.5,
        ctx.currentTime,
        0.06,
      );
      gain.gain.value = driving ? level.effects * 0.06 : 0;
      drone[1].gain.value = level.music * 0.025;
      wind[1].gain.value = level.ambience * (0.018 + 0.006 * Math.sin(t * 0.6));
      surf.gain.value = city
        ? level.ambience * (0.027 + 0.014 * Math.sin(t * 0.7))
        : 0;
      slip.gain.value =
        hand && driving ? Math.min(0.12, v * 0.005) * level.effects : 0;
      const dx = 28 - body.x,
        dz = 10 - body.z;
      market.gain.value = city
        ? ((level.ambience * 0.09) / (1 + Math.hypot(dx, dz) * 0.12)) *
          (1 + 0.23 * Math.sin(t * 7))
        : 0;
      pan.pan.value = Math.tanh(
        (dx * Math.cos(body.yaw) - dz * Math.sin(body.yaw)) * 0.12,
      );
      if (city && t - lastBird > 7) {
        cue(1540, 2310, 0.12, "ambience");
        lastBird = t;
      }
      if (
        walking &&
        body.speed &&
        t - lastStep > (body.speed > 4 ? 0.29 : 0.43)
      ) {
        cue(119, 48, 0.07);
        lastStep = t;
      }
      const gear = Math.floor(v / 10);
      if (driving && gear !== lastGear) {
        cue(140, 72, 0.09);
        lastGear = gear;
      }
    },
    dispose() {
      ctx?.close();
    },
  };
}
