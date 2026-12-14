// Long Haul's dash phone: a sat-nav screen in a cradle. The next direction (from haulNav), a heading-up map of the road
// ahead with the route to the stop, the speed against the limit, time left and cargo, plus small notifications for
// what used to be big centre-screen messages. Directions can be spoken with the browser's own speech (no cloud).
// Rendering only: it reads the race, never changes it.
const ICONS = {
  left: '<path d="M17 21v-7a4 4 0 0 0-4-4H6" /><path d="M10 5 5 10l5 5" />',
  right: '<path d="M7 21v-7a4 4 0 0 1 4-4h7" /><path d="m14 5 5 5-5 5" />',
  bendleft: '<path d="M14 21c0-6 0-9-6-13" /><path d="M5 9V4h5" />',
  bendright: '<path d="M10 21c0-6 0-9 6-13" /><path d="M19 9V4h-5" />',
  straight: '<path d="M12 21V4" /><path d="m6 10 6-6 6 6" />',
  light: '<rect x="8" y="2" width="8" height="20" rx="3" /><circle cx="12" cy="7" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="17" r="1.6" />',
  cam: '<rect x="3" y="7" width="14" height="10" rx="2" /><path d="m17 10 4-2v8l-4-2" /><circle cx="10" cy="12" r="2.4" />',
  town: '<path d="M3 21V10l5-3v14M8 21V5l6-3v19M14 21V9l7 3v9" />',
  stop: '<path d="M12 22s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z" /><circle cx="12" cy="10" r="2.6" />',
  dock: '<rect x="3" y="6" width="12" height="10" rx="1" /><path d="M15 9h4l2 3v4h-6" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" />',
  done: '<path d="m5 12 5 5 9-10" />',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] ?? ICONS.straight}</svg>`;
const iconFor = (n) => (n.kind === "turn" ? n.side : n.kind === "bend" ? "bend" + n.side : n.kind === "road" ? "straight" : n.kind === "near" ? "stop" : n.kind);

/**
 * hud: the HUD element to live in. opts: { units: () => "mph" | "kmh", voice: () => boolean, onVoice(on) }.
 */
export function makeGps(hud, opts) {
  const root = document.createElement("div");
  root.className = "rr-gps";
  root.hidden = true;
  root.innerHTML = `<div class="rr-gps-screen">
      <div class="rr-gps-turn"><i></i><div><b class="g-dist"></b><span class="g-text"></span></div></div>
      <div class="rr-gps-mapbox"><canvas></canvas>
        <div class="rr-gps-spd"><b>0</b><small>mph</small></div>
        <div class="rr-gps-lim"><small>LIMIT</small><b>55</b></div>
        <button class="rr-gps-voice" aria-label="Voice directions"></button></div>
      <div class="rr-gps-foot"><span class="g-to"></span><span class="g-eta"></span><span class="g-cargo"><i></i></span></div>
      <div class="rr-gps-note"></div>
    </div>`;
  hud.append(root);
  const q = (s) => root.querySelector(s);
  const E = {
    turn: q(".rr-gps-turn"),
    icon: q(".rr-gps-turn i"),
    dist: q(".g-dist"),
    text: q(".g-text"),
    canvas: q("canvas"),
    spd: q(".rr-gps-spd b"),
    unit: q(".rr-gps-spd small"),
    lim: q(".rr-gps-lim"),
    limN: q(".rr-gps-lim b"),
    to: q(".g-to"),
    eta: q(".g-eta"),
    cargo: q(".g-cargo"),
    cargoBar: q(".g-cargo i"),
    note: q(".rr-gps-note"),
    voice: q(".rr-gps-voice"),
  };
  const g = E.canvas.getContext("2d");
  let lastIcon = "",
    lastText = "",
    noteUntil = 0,
    mapNext = 0,
    w = 0,
    h = 0,
    said = new Set(),
    sayAt = 0;
  const voiceIcon = () => {
    const on = opts.voice();
    E.voice.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" />${on ? '<path d="M16 9c1.3 1.3 1.3 4.7 0 6M18.5 6.5c2.6 2.6 2.6 8.4 0 11" />' : '<path d="m16 9 5 6M21 9l-5 6" />'}</svg>`;
    E.voice.classList.toggle("off", !on);
  };
  voiceIcon();
  E.voice.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const on = !opts.voice();
    opts.onVoice(on);
    voiceIcon();
    if (on) speak("Voice directions on", true);
    else synth()?.cancel();
  });

  const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
  let voicePick = null;
  function pickVoice() {
    const s = synth();
    if (!s || voicePick) return voicePick;
    const all = s.getVoices().filter((v) => /^en/i.test(v.lang));
    voicePick = all.find((v) => /samantha|google us english|aria|jenny|zira/i.test(v.name)) ?? all.find((v) => v.localService) ?? all[0] ?? null;
    return voicePick;
  }
  function speak(text, force = false) {
    const s = synth();
    if (!s || (!opts.voice() && !force)) return;
    try {
      s.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice();
      if (v) u.voice = v;
      u.rate = 1.04;
      u.volume = 0.9;
      s.speak(u);
    } catch {
      /* speech is optional */
    }
  }

  const imperial = () => opts.units() !== "kmh";
  function distText(m) {
    if (m == null) return "";
    if (imperial()) {
      const ft = m * 3.281;
      if (ft < 1000) return Math.max(50, Math.round(ft / 50) * 50) + " ft";
      return (m / 1609).toFixed(m < 16090 ? 1 : 0) + " mi";
    }
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + " m";
    return (m / 1000).toFixed(1) + " km";
  }
  function distSay(m) {
    if (imperial()) {
      const ft = m * 3.281;
      if (ft < 1000) return Math.max(100, Math.round(ft / 100) * 100) + " feet";
      const mi = m / 1609;
      return mi < 0.35 ? "a quarter mile" : mi < 0.65 ? "half a mile" : mi.toFixed(1) + " miles";
    }
    return m < 1000 ? Math.max(50, Math.round(m / 50) * 50) + " meters" : (m / 1000).toFixed(1) + " kilometers";
  }
  const limitShown = (kmh) => (imperial() ? Math.round((kmh * 0.621) / 5) * 5 : kmh);

  // Spoken directions: once per instruction, when it comes into range.
  const RANGE = { turn: 280, bend: 220, light: 150, cam: 320, town: 320, stop: 900, near: 900 };
  function maybeSay(n, info) {
    if (!opts.voice() || !n.key || said.has(n.key)) return;
    const range = RANGE[n.kind];
    if (range == null && n.kind !== "dock") return;
    if (n.dist != null && n.dist > (range ?? 0)) return;
    if (n.kind === "bend" && !/Sharp/.test(n.text)) return; // gentle bends: the screen is enough
    if (n.kind === "light" && n.light === "g") return;
    if (performance.now() < sayAt) return;
    said.add(n.key);
    sayAt = performance.now() + 2500;
    const inD = n.dist > 25 ? `In ${distSay(n.dist)}, ` : "";
    let line = n.text.replace(" · ", ". ");
    if (n.kind === "turn" || n.kind === "bend") line = inD ? `${inD}${n.text.toLowerCase()}.` : `${n.text}.`;
    else if (n.kind === "cam") line = `Speed camera ahead. Limit ${limitShown(n.limit)}.`;
    else if (n.kind === "town") line = `Entering town. Slow to ${limitShown(n.limit)}.`;
    else if (n.kind === "light") line = n.light === "r" ? "Red light ahead. Stop at the line." : "Light changing ahead.";
    else if (n.kind === "stop" && n.key.startsWith("near:")) line = `${inD}${info.to} on the right.`;
    else if (n.kind === "stop") line = n.dist === 0 ? "Pull onto the pad and stop." : `${info.to} on the right. Slow down.`;
    else if (n.kind === "dock") line = "Hold still. Unloading.";
    speak(line);
  }

  // Heading-up map: the road around the truck, the route to the stop in blue, lights and the stop pin.
  function drawMap(race, info) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = E.canvas.clientWidth,
      ch = E.canvas.clientHeight;
    if (!cw || !ch) return;
    if (cw * dpr !== w || ch * dpr !== h) {
      w = E.canvas.width = Math.round(cw * dpr);
      h = E.canvas.height = Math.round(ch * dpr);
    }
    const T = race.track,
      c = race.player.car,
      p = c.track;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#131c26";
    g.fillRect(0, 0, w, h);
    if (!p) return;
    const speed = Math.hypot(c.u, c.v);
    const range = 170 + Math.min(200, speed * 8); // metres from the truck to the top of the screen
    const k = (h * 0.72) / range;
    const sy = Math.sin(c.yaw),
      cy = Math.cos(c.yaw);
    const ox = w * 0.5,
      oy = h * 0.78;
    const P = (x, z) => {
      const dx = x - c.x,
        dz = z - c.z;
      // heading up: forward -> screen up, the truck's left -> screen left
      const f = dx * sy + dz * cy,
        l = dx * cy - dz * sy;
      return [ox - l * k, oy - f * k];
    };
    const L = T.length,
      step = T.step,
      n = T.count;
    const from = Math.floor((p.s - range * 0.6) / step),
      to = Math.ceil((p.s + range * 1.4) / step);
    const stroke = (a, b, color, width) => {
      g.strokeStyle = color;
      g.lineWidth = width * dpr;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      for (let i = a; i <= b; i += 2) {
        const o = T.samples[((i % n) + n) % n];
        const [x, y] = P(o.x, o.z);
        if (i === a) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    };
    // a faint grid of town blocks for context
    stroke(from, to, "#2a3a4c", 13);
    stroke(from, to, "#3a4d63", 9);
    const bayI = Math.round(info.bayS / step);
    let toBay = Math.round(((info.bayS - p.s) % L + L) % L / step);
    const end = Math.min(to, Math.floor(p.s / step) + toBay);
    stroke(Math.floor(p.s / step), end, "#3b8cff", 6);
    // traffic lights ahead
    if (race.traffic)
      for (const jn of race.traffic.j) {
        const o = T.samples[Math.round(jn.s / step) % n],
          [x, y] = P(o.x, o.z);
        if (x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;
        const li = info.lightAt(jn);
        g.fillStyle = li === "r" ? "#ff4b3a" : li === "y" ? "#ffcc33" : "#33e07a";
        g.beginPath();
        g.arc(x, y, 3.5 * dpr, 0, Math.PI * 2);
        g.fill();
      }
    // the stop
    {
      const o = T.samples[((bayI % n) + n) % n];
      let [x, y] = P(o.x, o.z);
      const off = x < 8 * dpr || x > w - 8 * dpr || y < 8 * dpr || y > h - 8 * dpr;
      x = Math.max(10 * dpr, Math.min(w - 10 * dpr, x));
      y = Math.max(14 * dpr, Math.min(h - 6 * dpr, y));
      g.fillStyle = "#ffcc33";
      g.globalAlpha = off ? 0.6 : 1;
      g.beginPath();
      g.arc(x, y - 6 * dpr, 6 * dpr, Math.PI, 0);
      g.lineTo(x, y + 3 * dpr);
      g.closePath();
      g.fill();
      g.fillStyle = "#131c26";
      g.beginPath();
      g.arc(x, y - 6 * dpr, 2.4 * dpr, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    // the truck: a chevron at the bottom centre
    g.fillStyle = "#ffffff";
    g.strokeStyle = "#3b8cff";
    g.lineWidth = 2 * dpr;
    g.beginPath();
    g.moveTo(ox, oy - 9 * dpr);
    g.lineTo(ox + 7 * dpr, oy + 7 * dpr);
    g.lineTo(ox, oy + 3 * dpr);
    g.lineTo(ox - 7 * dpr, oy + 7 * dpr);
    g.closePath();
    g.fill();
    g.stroke();
  }

  return {
    el: root,
    set shown(on) {
      root.hidden = !on;
    },
    get shown() {
      return !root.hidden;
    },
    /** A short notification on the phone (instead of a big message across the windscreen). tone: "" | "warn" | "bad" | "good" */
    note(text, tone = "", ms = 2200) {
      E.note.innerHTML = text;
      E.note.className = "rr-gps-note on " + tone;
      noteUntil = performance.now() + ms;
    },
    speak,
    /** Call inside a tap (Start shift) so iOS lets the page speak later. */
    prime(text) {
      said = new Set();
      pickVoice();
      if (opts.voice() && text) speak(text);
      else if (synth()) {
        try {
          const u = new SpeechSynthesisUtterance(" ");
          u.volume = 0;
          synth().speak(u);
        } catch {
          /* optional */
        }
      }
    },
    reset() {
      said = new Set();
      synth()?.cancel();
    },
    /**
     * nav: haulNav(race); info: { to, bayS, speed (m/s), limit (km/h), timeLeft (s), late, cond, lightAt(jn) -> "r"|"y"|"g" }.
     */
    update(race, nav, info, now) {
      if (root.hidden) return;
      const icon = iconFor(nav);
      if (icon !== lastIcon) {
        E.icon.innerHTML = svg(icon);
        lastIcon = icon;
      }
      const text = nav.text;
      if (text !== lastText) {
        E.text.textContent = text;
        lastText = text;
      }
      E.dist.textContent = nav.dist == null || nav.dist === 0 ? "" : distText(nav.dist);
      E.turn.className = "rr-gps-turn " + (nav.kind === "light" && nav.light === "r" ? "red" : nav.kind === "stop" || nav.kind === "dock" ? "go" : "");
      const spd = imperial() ? info.speed * 2.237 : info.speed * 3.6;
      E.spd.textContent = Math.round(spd);
      E.unit.textContent = imperial() ? "mph" : "km/h";
      E.limN.textContent = limitShown(info.limit);
      E.lim.classList.toggle("over", info.speed * 3.6 > info.limit + 2);
      E.to.textContent = info.to;
      const t = Math.max(0, Math.round(info.timeLeft));
      E.eta.textContent = info.late ? "LATE" : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} left`;
      E.eta.classList.toggle("late", !!info.late || t < 30);
      E.cargoBar.style.width = Math.max(0, Math.min(100, info.cond)) + "%";
      E.cargo.className = "g-cargo " + (info.cond > 70 ? "" : info.cond > 40 ? "warm" : "hot");
      E.cargo.title = `Cargo ${Math.round(info.cond)}%`;
      if (now >= mapNext) {
        mapNext = now + 0.1;
        drawMap(race, info);
      }
      if (noteUntil && performance.now() > noteUntil) {
        E.note.classList.remove("on");
        noteUntil = 0;
      }
      maybeSay(nav, info);
    },
    dispose() {
      synth()?.cancel();
      root.remove();
    },
  };
}
