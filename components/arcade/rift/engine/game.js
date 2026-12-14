// RIFT RUNNER: race loop, cameras, HUD, menus, ghost, saves. Rendering only; the race itself is arcade-server/rift (pure).
import * as T from "three";
import { makeRace, stepRace, placeOf, ghostAt, lapClock } from "../../../../arcade-server/rift/race.mjs";
import { project, pointAt } from "../../../../arcade-server/rift/track.mjs";
import { resetCar } from "../../../../arcade-server/rift/car.mjs";
import { makeDriver, drive } from "../../../../arcade-server/rift/ai.mjs";
import { trackDef, LAYOUTS, TRACKS } from "../../../../arcade-server/rift/tracks.mjs";
import { buildTrack } from "../../../../arcade-server/rift/track.mjs";
import { CUPS, EVENTS, MAX_STARS, goalText, goalMet, totalStars, cupOpen, eventOpen, recordRun, nextEvent, eventById } from "../../../../arcade-server/rift/career.mjs";
import { RACE, RIVALS, BOOST, BODIES, GP, GETAWAY } from "../../../../arcade-server/rift/config.mjs";
import { UNLOCKS, LIVERIES, emptyStats, addRun, isOpen, newlyOpen, layoutOpen, nextUp, progressOf, howTo } from "../../../../arcade-server/rift/unlocks.mjs";
import { buildWorld } from "./world.js";
import { makeCarMesh, makeWheels, WHEELS, applyCarTemplate, repaint, FINISHES } from "./car.js";
import { loadCarTemplate } from "./carModel.js";
import { makeFx } from "./fx.js";
import { makeAudio } from "./audio.js";
import { makeInput } from "./input.js";
import { makePost } from "./post.js";
import { makeGhosts } from "./gp.js";
import { makeCivilians } from "./civilians.js";
import { MODES, dailyRun, modePlace, inZone } from "../../../../arcade-server/rift/modes.mjs";
import { CARGO, timeLeft, haulSummary, haulPilot, limitAt, rehitch, haulAids, haulNav } from "../../../../arcade-server/rift/haul.mjs";
import { lightAt } from "../../../../arcade-server/rift/traffic.mjs";
import { HAUL } from "../../../../arcade-server/rift/config.mjs";
import { makeRig } from "./truck.js";
import { makeBeacon } from "./haulScenery.js";
import { makeCockpit } from "./cockpit.js";
import { makeGps } from "./gps.js";

const STORE = "riftrunner:v1";
export const PAINTS = [
  { name: "Rosso", color: 0xd8261c, stripe: 0xf3f0ea },
  { name: "Cobalt", color: 0x1f5fd6, stripe: 0xf3f0ea },
  { name: "Solar", color: 0xf0ae16, stripe: 0x111214 },
  { name: "Glacier", color: 0xe9ebec, stripe: 0xd8261c },
  { name: "Venom", color: 0x38b24a, stripe: 0x111214 },
  { name: "Midnight", color: 0x15171c, stripe: 0xff6a1a },
  { name: "Ember", color: 0xff5a1f, stripe: 0x15171c },
  { name: "Orchid", color: 0x8e3fd0, stripe: 0xf3f0ea },
];
const TIERS = ["Low", "Medium", "High", "Ultra"];
const fmt = (t) => {
  if (t == null || !isFinite(t)) return "--:--.---";
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
};
const ordinal = (n) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}");
  } catch {
    return {};
  }
}
function save(data) {
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch {}
}

/** opts.gp: Class Grand Prix inside an arcade room: { send(action) -> Promise }. The room feeds server views in
 *  through the returned dispose function's .update(gameView). Picking another track rebuilds the game in place. */
export function start(root, opts = {}) {
  let cur = null;
  // extra: { track (a layout to load instead of the saved one), then: { kind, daily } (offer this right after loading) }
  const reboot = (extra = {}) => {
    cur?.();
    cur = boot(root, { ...opts, ...extra }, reboot);
  };
  const link = opts.gp ? null : new URLSearchParams(location.search).get("track"); // e.g. /arcade/rift?track=metro
  reboot(link ? { track: link } : {});
  const dispose = () => cur?.();
  dispose.update = (view) => cur?.update(view);
  return dispose;
}

// Every paint: the eight starters, then the ones earned in the garage (unlocks.mjs).
const ALL_PAINTS = [...PAINTS.map((p) => ({ ...p, finish: "gloss" })), ...UNLOCKS.filter((u) => u.kind === "paint").map((u) => ({ name: u.name, ...u.paint, unlock: u.id }))];
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
// Small inline icons (no emoji, crisp at any size).
const ICON = {
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.7l-6.3 3.7 1.6-7.1L1.9 9.5l7.2-.7z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"/></svg>',
  bomb: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="14" r="7"/><path d="M14 8l3-3m0 0l2 2m-2-2l1.5-1.5" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
  elimination: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h3l4 6 4-6h3l-5.5 9 5.5 9h-3l-4-6-4 6H5l5.5-9z"/></svg>',
  drift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c0-8 5-13 13-13h-3l4-4 4 4h-3c-6 0-10 4-10 13z"/></svg>',
  getaway: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18v-6a6 6 0 0 1 12 0v6h2v3H4v-3zM11 2h2v3h-2zM3.5 5l1.4-1.4 2 2L5.5 7zm17 0l-2 2-1.4-1.4 2-2z"/></svg>',
  daily: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v16H4zM4 9h16M8 3v4m8-4v4" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 12h3v3H8z"/></svg>',
  race: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v18h2v-7h12l-2.5-3.5L19 7H7V3z"/></svg>',
  trial: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v2H9zM12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm1 3v5l3.5 2-1 1.7L11 15V9z"/></svg>',
  haul: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 5h13v10H1zM15 8h4.5l3.5 4v3h-8z"/><circle cx="5" cy="17.5" r="2.2"/><circle cx="18" cy="17.5" r="2.2"/></svg>',
};
const stars = (n, of = 3, cls = "") => `<i class="rr-stars ${cls}">${Array.from({ length: of }, (_, i) => `<b class="${i < n ? "on" : ""}" style="--i:${i}">${ICON.star}</b>`).join("")}</i>`;
const KIND_NAME = { race: "Race", trial: "Time Trial", bomb: "Bomb Tag", elimination: "Elimination", drift: "Drift Attack", getaway: "Getaway", haul: "Long Haul" };
// Track outlines for the menus (built once per base track, mirrored layouts flip x).
const outlines = new Map();
function trackOutline(id, w = 100, h = 64) {
  const [base, v = ""] = String(id).split(":");
  if (!outlines.has(base)) {
    const t = buildTrack(trackDef(base));
    const step = Math.max(1, Math.floor(t.count / 160));
    const pts = [];
    for (let i = 0; i < t.count; i += step) pts.push([t.samples[i].x, t.samples[i].z]);
    outlines.set(base, pts);
  }
  const m = v.includes("m") ? -1 : 1;
  const pts = outlines.get(base).map(([x, z]) => [x * m, z]);
  const xs = pts.map((p) => p[0]),
    zs = pts.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min((w - 8) / (x1 - x0 || 1), (h - 8) / (z1 - z0 || 1)),
    ox = (w - (x1 - x0) * k) / 2,
    oz = (h - (z1 - z0) * k) / 2;
  const P = pts.map(([x, z]) => [(ox + (x - x0) * k).toFixed(1), (oz + (z - z0) * k).toFixed(1)]);
  const d = "M" + P.map((q) => q.join(" ")).join("L") + "Z";
  const s0 = P[0],
    s1 = P[v.includes("r") ? P.length - 3 : 3];
  return `<svg class="rr-tmap" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="rr-tmap-under" d="${d}"/><path class="rr-tmap-line" d="${d}"/><circle cx="${s0[0]}" cy="${s0[1]}" r="2.6"/><path class="rr-tmap-dir" d="M${s0[0]} ${s0[1]}L${s1[0]} ${s1[1]}"/></svg>`;
}
const TRACK_TAG = { canyon: "Golden-hour canyon · 2 rift gates", harbor: "Night city · 2 rift gates", metro: "Traffic · red lights · highway" };
const money = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
const clockText = (t) => {
  const a = Math.max(0, Math.round(Math.abs(t)));
  return `${t < 0 ? "−" : ""}${Math.floor(a / 60)}:${String(a % 60).padStart(2, "0")}`;
};

/** Starting graphics tier from the device: phones, Chromebooks and software GL get Low; laptops with integrated
 *  graphics (most school machines) get Medium; only a known discrete or Apple-silicon GPU starts on High. */
function guessTier(touchFirst) {
  if (touchFirst || /CrOS/.test(navigator.userAgent)) return 0;
  let gpu = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    gpu = String((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) ?? "");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return 1;
  }
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 0;
  if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|apple m\d|apple gpu/i.test(gpu)) return 2;
  return 1;
}

function boot(root, opts, reboot) {
  const gpNet = opts.gp ?? null;
  const data = load();
  data.prefs ??= {};
  data.best ??= {};
  data.stats = { ...emptyStats(), ...data.stats };
  const prefs = data.prefs;
  // v2 of the graphics default: older builds saved the auto-picked tier as if the player had chosen it (just by opening
  // Settings), which pinned many school laptops on High. Re-detect once.
  if (prefs.qv !== 2) {
    delete prefs.quality;
    delete prefs.autoTier;
    prefs.qv = 2;
    save(data);
  }
  const touchFirst = matchMedia("(pointer: coarse)").matches; // a phone or tablet (a touchscreen laptop is not)
  const url = new URLSearchParams(location.search);
  const forced = url.has("q") ? Math.max(0, Math.min(3, Number(url.get("q")) | 0)) : -1;
  // Graphics: a ?q= override, then the player's choice in Settings, then what an earlier slow race taught us
  // (prefs.autoTier), then a guess from the GPU's name.
  const tier = forced >= 0 ? forced : prefs.quality ?? prefs.autoTier ?? guessTier(touchFirst);
  prefs.units ??= "mph";
  prefs.sound ??= true;
  prefs.paint ??= 0;
  prefs.cam ??= 0;
  prefs.autoGas ??= true;
  prefs.steer ??= "tilt"; // touch steering: "tilt" (hold the phone like a wheel) or "pad" (drag)
  prefs.tiltSens ??= 1;
  prefs.haptics ??= true;
  prefs.body ??= "gt";
  prefs.livery ??= 0;
  prefs.track ??= "canyon";
  const own = (id) => isOpen(id, data.stats);
  data.tour ??= {}; // Career: best stars per event id
  prefs.mirror ??= "auto"; // rear-view mirror: auto (Getaway, Medium graphics and up) | on | off
  prefs.haulCam ??= 2; // Long Haul view: 2 = the driver's seat, 0 = chase, 1 = far chase
  prefs.steerHelp ??= "strong"; // Long Haul steering help: strong (holds the lane) | light (follows the bends) | off
  prefs.cruise ??= true; // Long Haul cruise control (touch auto-gas holds the limit instead of flooring it)
  prefs.voice ??= true; // the dash phone speaks its directions
  const ask = opts.track; // a layout to load (Getaway's city switch, or a ?track= link on first load); only if open
  // A Career event loads its own layout even when the Track menu has not opened it yet (the tour is its own ladder).
  const tourLoad = !!(ask && opts.then?.career && trackDef(ask));
  const free = (id) => !!trackDef(id)?.desert; // Long Haul's freight route is open to everyone (it is not a race track)
  const wanted = ask && trackDef(ask) && (tourLoad || free(ask) || layoutOpen(ask, data.stats)) ? ask : prefs.track;
  const trackId = gpNet ? GP.track : trackDef(wanted) && ((tourLoad && wanted === ask) || free(wanted) || layoutOpen(wanted, data.stats)) ? trackDef(wanted).id : "canyon",
    def = trackDef(trackId);
  const desert = !!def.desert; // the Interstate: only Long Haul runs here
  const body = () => (gpNet || !own("body:" + prefs.body) ? "gt" : BODIES[prefs.body] ? prefs.body : "gt");
  const paintNow = () => {
    const p = ALL_PAINTS[prefs.paint] ?? ALL_PAINTS[0];
    return p.unlock && !own(p.unlock) ? ALL_PAINTS[0] : p;
  };
  const liveryNow = () => {
    const l = LIVERIES.find((x) => x.livery === prefs.livery) ?? LIVERIES[0];
    return own(l.id) ? l.livery : 0;
  };

  root.innerHTML = "";
  const renderer = new T.WebGLRenderer({ antialias: tier < 2, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.info.autoReset = false; // post passes render several times a frame; count the whole frame
  renderer.shadowMap.enabled = tier >= 1;
  renderer.shadowMap.type = tier >= 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
  root.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 4000);
  let post = tier >= 2 ? makePost(renderer, camera, tier) : null;

  // ---- DOM: loading, HUD, centre messages, menus ----
  const el = (cls, html = "", tag = "div") => {
    const e = document.createElement(tag);
    e.className = cls;
    e.innerHTML = html;
    return e;
  };
  const loading = el("rr-load", `<div class="rr-logo">RIFT<b>RUNNER</b></div><div class="rr-bar"><i></i></div><p>Loading ${desert ? "Long Haul · " : ""}${def.name}…</p>`);
  const hud = el(
    "rr-hud",
    `<div class="rr-tl"><div class="rr-pos"><b>-</b><small>/6</small></div><div class="rr-lap">LAP <b>1</b>/<span>2</span></div></div>
     <div class="rr-tc"><div class="rr-time">0:00.000</div><div class="rr-best">BEST <span>--:--.---</span></div><div class="rr-delta"></div></div>
     <canvas class="rr-map" width="200" height="200"></canvas>
     <div class="rr-speedo"><svg viewBox="0 0 200 120"><path class="rr-arc-bg" d="M20 110 A90 90 0 0 1 180 110"/><path class="rr-arc" d="M20 110 A90 90 0 0 1 180 110"/></svg>
       <div class="rr-spd"><b>0</b><small>MPH</small></div><div class="rr-gear">N</div>
       <div class="rr-boost"><i></i><span>NITRO</span></div></div>
     <div class="rr-combo"><b>0</b><small>DRIFT</small></div>
     <div class="rr-tow">SLIPSTREAM</div>
     <div class="rr-mode" hidden></div>
     <button class="rr-pausebtn" aria-label="Pause">II</button>
     <button class="rr-lookbtn" aria-label="Look back" title="Look back (hold B)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h13M8 7l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>LOOK BACK</span></button>
     <div class="rr-mirror" hidden><span>REAR</span></div>
     <div class="rr-rearview" hidden>REAR VIEW</div>
     <button class="rr-hornbtn" aria-label="Air horn" title="Air horn (H)" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l9-5v16l-9-5H3z"/><path d="M19 8c1.5 1.2 1.5 6.8 0 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>HORN</span></button>
     <div class="rr-limit" hidden><small>SPEED<br>LIMIT</small><b>90</b></div>
     <div class="rr-cabmir l" hidden></div><div class="rr-cabmir r" hidden></div>
     <button class="rr-viewbtn" aria-label="Change view" title="Change view (C)" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg><span>VIEW</span></button>`,
  );
  hud.hidden = true;
  const center = el("rr-center");
  const riftFlash = el("rr-riftflash");
  let riftPulse = 0;
  const menu = el("rr-menu");
  const perfBox = el("rr-perf");
  const rotate = el("rr-rotate", `<b>⟳</b><p>Turn your phone sideways to race</p>`);
  perfBox.hidden = !url.has("perf");
  root.append(loading, hud, riftFlash, center, menu, perfBox, rotate);
  const $ = (s) => hud.querySelector(s);
  const H = {
    pos: $(".rr-pos b"),
    of: $(".rr-pos small"),
    lap: $(".rr-lap b"),
    laps: $(".rr-lap span"),
    time: $(".rr-time"),
    best: $(".rr-best span"),
    delta: $(".rr-delta"),
    spd: $(".rr-spd b"),
    unit: $(".rr-spd small"),
    gear: $(".rr-gear"),
    arc: $(".rr-arc"),
    boost: $(".rr-boost i"),
    boostBox: $(".rr-boost"),
    drift: $(".rr-combo"),
    driftN: $(".rr-combo b"),
    map: $(".rr-map"),
    tow: $(".rr-tow"),
    mode: $(".rr-mode"),
    look: $(".rr-lookbtn"),
    mirror: $(".rr-mirror"),
    rear: $(".rr-rearview"),
    horn: $(".rr-hornbtn"),
    limit: $(".rr-limit"),
    limitN: $(".rr-limit b"),
    cabL: $(".rr-cabmir.l"),
    cabR: $(".rr-cabmir.r"),
    view: $(".rr-viewbtn"),
  };
  // Long Haul's dash phone (sat-nav, speed, notifications, spoken directions).
  const gps = makeGps(hud, {
    units: () => (prefs.units === "kmh" ? "kmh" : "mph"),
    voice: () => !!prefs.voice,
    onVoice: (on) => {
      prefs.voice = on;
      save(data);
    },
  });
  const arcLen = 283;
  H.arc.style.strokeDasharray = `${arcLen}`;
  function flash(text, cls = "", ms = 1400) {
    const m = el("rr-msg " + cls, text);
    center.append(m);
    setTimeout(() => m.remove(), ms);
  }

  const audio = makeAudio();
  audio.enabled = prefs.sound;
  let paused = false,
    mode = "menu", // menu | race | trial | results
    race = null,
    camMode = prefs.cam,
    alive = true;
  const input = makeInput(root, {
    onKey(code) {
      audio.unlock();
      if (code === "KeyP") perfBox.hidden = !perfBox.hidden;
      if (!race || mode === "menu" || mode === "results" || mode === "replay" || photo.on) return;
      if (code === "Escape" && !gpNet) togglePause();
      if (paused) return;
      if (code === "KeyC") cycleView();
      if (code === "KeyR") {
        resetCar(race.player.car, race.track);
        rehitch(race);
      }
      if (code === "KeyH" && modeKind === "haul") honk();
    },
  });
  input.setAutoGas(prefs.autoGas);
  input.setHaptics(prefs.haptics);
  input.setTiltSensitivity(prefs.tiltSens);
  input.setSteerMode(prefs.steer);
  root.addEventListener("pointerdown", () => audio.unlock());
  $(".rr-pausebtn").addEventListener("click", () => togglePause());
  const aids = () => ({ steer: prefs.steerHelp, cruise: !!prefs.cruise });
  // C / the VIEW button. Long Haul: driver's seat -> chase -> far chase (remembered apart from the cars' camera).
  function cycleView() {
    if (modeKind === "haul") camMode = prefs.haulCam = camMode === 2 ? 0 : camMode === 0 ? 1 : 2;
    else camMode = prefs.cam = (camMode + 1) % 3;
    save(data);
  }
  H.view.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!race || paused || mode !== "race") return;
    cycleView();
    input.buzz(10);
  });
  let hornAt = 0;
  function honk() {
    if (performance.now() < hornAt) return;
    hornAt = performance.now() + 900;
    audio.airHorn();
    input.buzz(30);
  }
  H.horn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    honk();
  });
  // Look back: a click toggles it, holding the button (or B) looks back only while held.
  let lookToggle = false,
    lookHeld = false,
    lookDownAt = 0;
  H.look.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    lookDownAt = performance.now();
    lookHeld = true;
    input.buzz(10);
  });
  const lookUp = () => {
    if (!lookHeld) return;
    lookHeld = false;
    if (performance.now() - lookDownAt < 300) lookToggle = !lookToggle;
  };
  H.look.addEventListener("pointerup", lookUp);
  H.look.addEventListener("pointercancel", () => (lookHeld = false));
  H.look.addEventListener("pointerleave", () => lookHeld && performance.now() - lookDownAt >= 300 && (lookHeld = false));
  H.look.addEventListener("contextmenu", (e) => e.preventDefault());
  const lookingBack = () => !!race && !paused && (mode === "race" || mode === "trial" || mode === "gp") && (lookToggle || (lookHeld && performance.now() - lookDownAt >= 120) || input.held("KeyB"));

  // ---- World and cars ----
  let world = null,
    track = null,
    carTpl = null;
  const meshes = [],
    MAXCARS = RIVALS.length + 1;
  let wheels = null,
    ghosts = null,
    fx = null,
    ghostMesh = null,
    flames = null;
  let bombMark = null;
  let civ = null; // civilian traffic renderer (city tracks)
  const bars = []; // police light bars on the rival cars (Getaway)
  let mirror = null; // rear-view mirror: render target + overlay quad
  let rig = null, // Long Haul: the tractor-trailer (stands in for the player's car on the Interstate)
    beacon = null, // the light column over the next delivery pad
    cockpit = null, // the cab interior (driver's seat view)
    cabMirrors = null; // the two door mirrors in the driver's seat view
  let aidMem = {}, // Long Haul driving aids: the lane being held
    lastAid = null,
    nav = null, // the dash phone's current direction
    navNext = 0;
  const bombMat = new T.MeshBasicMaterial({ color: new T.Color(4, 0.25, 0.1), toneMapped: false });
  const ghostMat = new T.MeshBasicMaterial({ color: new T.Color(0.35, 0.9, 1.4), transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });

  const rivalPaint = RIVALS.map((r) => r.color);
  function paintSlot(i, p) {
    const m = meshes[i];
    repaint(m.body.children[0].material, { color: p.color, stripe: p.stripe }, tier);
    m.setRoof?.(p.stripe);
  }
  /** The player's car: body style, paint, finish and livery (override = Grand Prix colour). */
  function paintPlayer(override) {
    const m = meshes[MAXCARS - 1];
    if (!m) return;
    const p = override ?? paintNow();
    repaint(m.body.children[0].material, { color: p.color, stripe: p.stripe, livery: override ? 0 : liveryNow(), finish: p.finish ?? "gloss" }, tier);
    m.setRoof?.(p.stripe);
    m.setBody(body());
  }

  // Night: the player's headlights light the road (a spot light on Medium and up, a light pool on every tier).
  let headSpot = null,
    headPool = null;
  function headlights() {
    const m = meshes[MAXCARS - 1];
    if (tier >= 1) {
      headSpot = new T.SpotLight(0xfff0d8, 0, 80, 0.48, 0.6, 1.3);
      headSpot.position.set(0, 0.7, 1.9);
      headSpot.target.position.set(0, 0, 20);
      m.root.add(headSpot, headSpot.target);
    }
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"),
      grd = g.createRadialGradient(32, 40, 2, 32, 36, 32);
    grd.addColorStop(0, "rgba(255,255,255,0.9)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const geo = new T.PlaneGeometry(5, 16).rotateX(-Math.PI / 2);
    geo.translate(0, 0.1, 10);
    headPool = new T.Mesh(geo, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: new T.Color(0.3, 0.27, 0.23), transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6 }));
    headPool.renderOrder = 2;
    m.root.add(headPool);
    lightsFor(0);
  }
  function lightsFor(night) {
    if (headSpot) headSpot.intensity = night ? 55 : 0;
    if (headPool) headPool.visible = !!night;
  }
  function setWorld(name) {
    world.setWorld(name);
    lightsFor(world.night);
  }

  async function init() {
    const bar = loading.querySelector("i");
    track = makeRace({ track: trackId, laps: 1, rivals: 0, traffic: false }).track;
    const [w, car] = await Promise.all([buildWorld(scene, renderer, track, def, tier, (p) => (bar.style.width = Math.round(p * 100) + "%")), loadCarTemplate(tier)]);
    world = w;
    applyCarTemplate(car); // null -> procedural cars
    carTpl = car;
    if (!alive) return;
    for (let k = 0; k < MAXCARS; k++) {
      const isPlayer = k === MAXCARS - 1;
      const p = paintNow();
      const spec = isPlayer ? { color: p.color, stripe: p.stripe, livery: liveryNow(), finish: p.finish } : { color: RIVALS[k].color, stripe: k % 2 ? 0x111214 : 0xf3f0ea };
      const m = makeCarMesh({ ...spec, tier });
      scene.add(m.root);
      meshes.push(m);
    }
    meshes[MAXCARS - 1].setBody(body());
    headlights();
    if (desert) {
      rig = makeRig(scene, { tier, color: paintNow().color });
      cockpit = makeCockpit(rig, { tier });
      beacon = makeBeacon(scene);
      meshes[MAXCARS - 1].root.visible = false;
    }
    wheels = makeWheels(MAXCARS, tier);
    for (const m of wheels.meshes) scene.add(m);
    fx = makeFx(scene, tier);
    flames = fx.flames(meshes[MAXCARS - 1].body);
    if (carTpl) flames.position.set(0, -0.08, carTpl.box.min.z + 2.25); // exhaust at the real body's tail
    ghostMesh = new T.Mesh(meshes[0].body.children[0].geometry, ghostMat);
    if (gpNet) ghosts = makeGhosts(scene, meshes[0].body.children[0].geometry, root, track);
    if (world.city) civ = makeCivilians(scene, tier, world.city.parked);
    // Police light bars (shown on the interceptors in Getaway): red and blue halves that flash in turn.
    const roof = carTpl ? carTpl.box.max.y : 1.3;
    for (let k = 0; k < MAXCARS - 1; k++) {
      const g = new T.Group();
      const base = new T.Mesh(new T.BoxGeometry(1.1, 0.1, 0.28), new T.MeshStandardMaterial({ color: 0x111214, roughness: 0.4 }));
      const red = new T.Mesh(new T.BoxGeometry(0.48, 0.13, 0.24), new T.MeshBasicMaterial({ color: new T.Color(5, 0.2, 0.15), toneMapped: false }));
      const blue = new T.Mesh(new T.BoxGeometry(0.48, 0.13, 0.24), new T.MeshBasicMaterial({ color: new T.Color(0.2, 0.6, 6), toneMapped: false }));
      red.position.set(-0.27, 0.1, 0);
      blue.position.set(0.27, 0.1, 0);
      g.add(base, red, blue);
      g.position.set(0, roof + 0.02, -0.25);
      g.visible = false;
      meshes[k].body.add(g);
      bars.push({ g, red, blue });
    }
    bombMark = new T.Mesh(new T.IcosahedronGeometry(0.32, 1), bombMat);
    bombMark.visible = false;
    scene.add(bombMark);
    ghostMesh.visible = false;
    scene.add(ghostMesh);
    // Compile shaders up front so the first seconds of racing do not stutter.
    showroom();
    resize();
    renderer.compile(scene, camera);
    loading.classList.add("done");
    setTimeout(() => loading.remove(), 600);
    if (gpNet) gpInit();
    else if (opts.then) offer(opts.then);
    else showMenu();
  }
  // After loading Downtown for a mode: a start card (a tap, so phones can grant tilt steering again).
  function offer(then) {
    showMenu();
    if (then.career && eventById(then.career)) return tourBrief(then.career);
    if (then.kind === "haul") return showMenu();
    const name = then.kind === "getaway" ? "GETAWAY" : MODES[then.kind]?.name.toUpperCase() ?? "RACE";
    menuPanel(`${name} · ${def.name.toUpperCase()}`, [
      ["Start", () => begin(then.kind, { daily: then.daily ? dailyRun(today()) : null })],
      ["Menu", showMenu],
    ], `<p class="rr-sub">${then.kind === "getaway" ? "Police interceptors, city traffic and red lights. Run a red for +100. Hit LOOK BACK (or hold B) to check your six." : ""}</p>`);
  }
  /** Getaway (and its Daily Run) happens in the city: load Downtown first if we're elsewhere. */
  function cityGo(kind, opt = {}) {
    if (def.traffic && !desert) return begin(kind, opt);
    const p = trackDef(prefs.track);
    const id = p?.traffic && layoutOpen(prefs.track, data.stats) ? p.id : "metro";
    reboot({ track: id, then: { kind, daily: !!opt.daily } });
  }
  /** Long Haul runs on the Interstate: load it first if we're elsewhere (the shift menu comes up after loading). */
  function haulGo() {
    if (desert) return begin("haul");
    reboot({ track: "interstate", then: { kind: "haul" } });
  }
  /** Back from the Interstate to the race track picked in the Track menu. */
  const leaveHaul = () => reboot({});

  // ---- Race control ----
  let stats = null,
    countdownShown = 0;
  let tiltCheck = 0; // race clock at which to confirm tilt readings are arriving
  let modeKind = null, // solo mode (bomb | elimination | drift | getaway) while mode === "race"
    daily = null, // today's Daily Run spec when playing it
    tourEv = null; // the Career event being driven
  function begin(kind, opt = {}) {
    audio.unlock();
    daily = opt.daily ?? null;
    tourEv = opt.career ? eventById(opt.career) : null;
    stopFinishCine();
    if (desert && kind !== "haul") kind = "haul"; // nothing else runs on the freight route
    if (!desert && kind === "haul") return haulGo();
    modeKind = MODES[kind] && kind !== "race" ? kind : null;
    if (modeKind) kind = "race";
    if (input.touch && prefs.steer === "tilt") {
      // Called straight from the Race tap: iOS only grants motion sensors inside a user gesture.
      input.setSteerMode("tilt");
      input.enableTilt().then((r) => {
        if (r === "on") return;
        tiltCheck = 0; // already explained; don't stack a second "no readings" message
        fallbackToPad(r === "denied" ? "Motion access was not allowed" : "This device has no tilt sensor");
      });
      tiltCheck = 1.5;
    } else tiltCheck = 0;
    mode = kind;
    setWorld(world.home);
    replay.frames.length = 0;
    const best = data.best[trackId];
    race =
      kind === "gp"
        ? makeRace({ track: trackId, laps: gv.laps, rivals: 0, lane: gv.you?.lane ?? 0, color: gv.you?.color })
        : modeKind === "haul"
          ? makeRace({ track: trackId, laps: 99, rivals: 0, mode: "haul", seed: opt.seed ?? 1 + Math.floor(Math.random() * 1e6) })
          : modeKind
          ? makeRace({ track: trackId, laps: 99, rivals: MODES[modeKind].rivals, mode: modeKind, rivalPace: tourEv?.pace ?? daily?.rivalPace ?? 1, body: body() })
          : makeRace({ track: trackId, laps: kind === "trial" ? 3 : tourEv?.laps ?? RACE.laps, rivals: kind === "trial" ? 0 : RIVALS.length, ghost: kind === "trial" ? best?.ghost ?? null : null, rivalPace: tourEv?.pace ?? daily?.rivalPace ?? 1, body: body() });
    stats = { drift: 0, top: 0, walls: 0, near: 0, best: best?.lap ?? null, newBest: false, career: { ...data.stats } };
    damage.fill(0);
    H.tow.classList.remove("on");
    meshes.forEach((m) => m.setDamage(0));
    lastGear = 1;
    lastThrottle = 0;
    fx.clear();
    menu.innerHTML = "";
    menu.hidden = true;
    hud.hidden = false;
    H.laps.textContent = race.laps;
    H.of.textContent = "/" + (kind === "gp" ? gv.cars.length : race.racers.length);
    H.unit.textContent = prefs.units === "kmh" ? "KM/H" : "MPH";
    hud.querySelector(".rr-tl .rr-pos").style.display = kind === "trial" || modeKind === "drift" || modeKind === "getaway" || modeKind === "haul" ? "none" : "";
    H.boostBox.style.display = modeKind === "haul" ? "none" : "";
    const haul = modeKind === "haul";
    H.horn.hidden = H.view.hidden = !haul;
    H.limit.hidden = true; // the dash phone shows the limit
    camMode = haul ? prefs.haulCam : prefs.cam;
    input.setTiltSmoothing(haul ? 0.2 : 0.45); // a heavy rig wants a calmer wheel
    aidMem = {};
    lastAid = nav = null;
    navNext = 0;
    gps.shown = haul;
    if (haul) {
      const j0 = race.mode.jobs[0];
      // inside the Start tap, so iOS lets the phone speak for the rest of the shift
      gps.prime(`Head out to ${race.mode.stops[j0.to].name}. ${CARGO[j0.cargo].name} on board.`);
    } else gps.reset();
    hud.classList.toggle("haul", modeKind === "haul");
    root.classList.toggle("rr-haul", modeKind === "haul"); // no nitro or drift buttons on a truck
    haulCue.dock = haulCue.stopped = false;
    hud.querySelector(".rr-tl .rr-lap").style.display = modeKind ? "none" : "";
    hud.querySelector(".rr-best").style.display = modeKind ? "none" : "";
    H.mode.hidden = !modeKind || modeKind === "haul"; // Long Haul's job card lives on the dash phone
    H.mode.className = "rr-mode " + (modeKind ?? "");
    if (bombMark) bombMark.visible = false;
    bars.forEach((b) => (b.g.visible = modeKind === "getaway"));
    lookToggle = lookHeld = false;
    // Rivals in Getaway are interceptors (black with a blue roof); everywhere else they wear their team colours.
    race.racers.forEach((r, i) => {
      if (r.player) return;
      const want = modeKind === "getaway" ? [0x14161a, 0x2a6dff] : [RIVALS[i].color, i % 2 ? 0x111214 : 0xf3f0ea];
      if (rivalPaint[i] === want[0]) return;
      rivalPaint[i] = want[0];
      paintSlot(i, { color: want[0], stripe: want[1] });
    });
    H.best.textContent = fmt(stats.best);
    if (kind !== "gp") {
      // Lower-third title card for the countdown (what this race is, where, how long).
      const what = tourEv ? `${CUPS.find((c) => c.id === tourEv.cup).name} · ${tourEv.name}` : daily ? `Daily Run · ${daily.day}` : KIND_NAME[modeKind ?? kind];
      const len = modeKind === "haul" ? `${race.mode.jobs.length} deliveries · first: ${CARGO[race.mode.jobs[0].cargo].name} to ${race.mode.stops[race.mode.jobs[0].to].name}` : modeKind ? MODES[modeKind].name : kind === "trial" ? "3 laps · best lap counts" : `${race.laps} laps · ${race.racers.length - 1} rivals`;
      const card = el("rr-lower", `<small>${what}</small><b>${def.name}</b><span>${len}</span>`);
      center.append(card);
      setTimeout(() => card.remove(), 3200);
    }
    input.showTouch(true);
    paused = false;
    for (let k = 0; k < MAXCARS; k++) meshes[k].root.visible = false;
    race.racers.forEach((r, i) => (meshes[r.player ? MAXCARS - 1 : i].root.visible = true));
    if (rig) meshes[MAXCARS - 1].root.visible = false; // the rig stands in for the player's car
    for (let k = 0; k < MAXCARS; k++) if (!meshes[k].root.visible) wheels.hide(k);
    if (beacon) beacon.set(track, race.mode?.jobs ? race.mode.stops[race.mode.jobs[0].to].s : null);
    countdownShown = 0;
    if (kind === "gp") {
      if (gv.you?.color != null) paintPlayer({ color: gv.you.color, stripe: 0xf3f0ea }); // the colour classmates see you in
      gpSync(true);
      hud.querySelector(".rr-pausebtn").hidden = true;
    }
    drawMapBase();
    snapCamera();
  }
  function fallbackToPad(why) {
    if (prefs.steer !== "tilt") return;
    input.setSteerMode("pad");
    flash(`${why} · switched to drag steering`, "warn", 3200);
  }
  // Scuffs build up per car from wall hits and contact.
  const damage = new Array(MAXCARS).fill(0);
  function scuff(slot, speed) {
    damage[slot] = Math.min(1, damage[slot] + Math.max(0, speed - 3) * 0.012);
    meshes[slot].setDamage(damage[slot]);
  }
  let lastGear = 1,
    lastThrottle = 0,
    kerbBuzz = 0,
    backfireFlash = 0;
  const meshOf = (r) => meshes[r.player ? MAXCARS - 1 : r.id];
  const slotOf = (r) => (r.player ? MAXCARS - 1 : r.id);

  function togglePause(force) {
    if (!race || mode === "results" || mode === "menu" || gpNet) return; // a class race never pauses for one player
    paused = force ?? !paused;
    if (paused) {
      audio.silence();
      input.showTouch(false);
      menuPanel("PAUSED", [
        ["Resume", () => togglePause(false)],
        ["Restart", () => begin(modeKind ?? mode, { daily })],
        ["Settings", () => settings(() => togglePause(true))],
        [
          "Photo mode",
          () =>
            photoMode(() => {
              hud.hidden = false;
              togglePause(true);
            }),
        ],
        ["Quit to menu", () => showMenu()],
      ]);
    } else {
      menu.hidden = true;
      input.showTouch(true);
    }
  }

  function handle(events) {
    for (const e of events) {
      if (e.type === "beep") {
        audio.beep(false);
        const lit = { 3: 2, 2: 4, 1: 5 }[e.n] ?? 0;
        world.startLights.forEach((m, i) => (m.emissiveIntensity = i < lit ? 6 : 0));
        flash(String(e.n), "big", 900);
      } else if (e.type === "go") {
        audio.beep(true);
        input.recenter(); // tilt: "straight" is however the phone is held at GO
        world.startLights.forEach((m) => (m.emissiveIntensity = 0));
        flash("GO!", "big go", 900);
      } else if (e.type === "wall" && e.player) {
        fx.sparks(e.x, e.y, e.z, e.speed, race.player.car.vx, race.player.car.vz);
        shake = Math.min(1, shake + e.speed / 20);
        audio.hit(e.speed);
        input.buzz(Math.min(80, 20 + e.speed * 3));
        scuff(MAXCARS - 1, e.speed);
        stats.walls++;
      } else if (e.type === "wall") {
        scuff(e.racer, e.speed);
        if (Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < 80) fx.sparks(e.x, e.y, e.z, e.speed * 0.6);
      } else if (e.type === "bump") {
        fx.sparks(e.x, e.y, e.z, e.speed);
        if (e.player) {
          shake = Math.min(1, shake + e.speed / 15);
          audio.hit(e.speed);
          input.buzz(40);
          scuff(MAXCARS - 1, e.speed * 0.7);
        }
      } else if (e.type === "rift") {
        // Through a gate: white-violet flash, the world swaps at its peak.
        const into = e.world === 1 ? world.other : world.home;
        riftFlash.classList.remove("on");
        void riftFlash.offsetWidth;
        riftFlash.classList.add("on");
        setTimeout(() => alive && world && race && setWorld(into), 110);
        if (!e.back) {
          audio.rift(e.world === 1);
          shake = Math.min(1, shake + 0.35);
          input.buzz(30);
          riftPulse = 0.5;
          flash(e.world === 1 ? `RIFT · ${into === "neon" ? "NEON CITY" : "RED MESA"}` : "BACK THROUGH THE RIFT", "rift", 1300);
        }
      } else if (e.type === "nearMiss") {
        stats.near++;
        stats.drift += e.points;
        flash(`${e.traffic ? "CLOSE CALL" : "NEAR MISS"} +${e.points}`, "near", 1100);
        audio.whoosh();
        if (e.traffic && Math.random() < 0.35) setTimeout(() => audio.horn(), 140);
        input.buzz(15);
      } else if (e.type === "redLight") {
        stats.reds = (stats.reds ?? 0) + 1;
        if (modeKind !== "haul") flash(modeKind === "getaway" ? "RAN A RED · +100" : "RAN A RED LIGHT", "warn", 1300);
      } else if (e.type in HAUL_EVENTS) {
        HAUL_EVENTS[e.type](e);
      } else if (e.type === "crash") {
        stats.crashes = (stats.crashes ?? 0) + 1;
        shake = 1;
        input.buzz(90);
        flash("CRASH", "lost", 900);
      } else if (e.type === "draft") {
        H.tow.classList.toggle("on", e.on);
      } else if (e.type === "launch") {
        if (e.grade === "perfect") {
          flash("PERFECT START!", "launch", 1500);
          backfireFlash = 0.25;
          audio.backfire(2);
          input.buzz(60);
        } else if (e.grade === "bogged") flash("TOO EARLY · BOGGED START", "bogged", 1500);
      } else if (e.type === "driftScore") {
        flash(`+${e.points}${e.mult > 1 ? ` <em>×${e.mult}</em>` : ""}${e.zone ? " ZONE" : ""}`, "drift", 1200);
        audio.drift(e.points);
      } else if (e.type === "bomb") {
        if (race.racers[e.racer].player) {
          flash("YOU HAVE THE BOMB · bump someone!", "warn", 1800);
          input.buzz(80);
        } else if (e.from !== undefined && race.racers[e.from].player) flash("PASSED IT ON!", "near", 1200);
        audio.beep(false);
      } else if (e.type === "boom") {
        fx.sparks(e.x, e.y + 0.6, e.z, 40);
        fx.sparks(e.x, e.y + 0.6, e.z, 30);
        audio.hit(30);
        audio.backfire(4);
        if (Math.hypot(e.x - race.player.car.x, e.z - race.player.car.z) < 60) shake = 1;
        if (!e.player) flash(`${race.racers[e.racer].name} BLEW UP`, "lost", 1500);
      } else if (e.type === "out") {
        const r = race.racers[e.racer];
        meshes[slotOf(r)].root.visible = false;
        wheels.hide(slotOf(r));
        if (!e.player && e.why === "last") flash(`${r.name} IS OUT · ${e.left} left`, "lost", 1500);
      } else if (e.type === "busted") {
        flash("BUSTED", "big finish", 2400);
        input.buzz(120);
      } else if (e.type === "escaped") flash("ESCAPED!", "big finish", 2400);
      else if (e.type === "modeEnd") {
        if (e.win && (modeKind === "bomb" || modeKind === "elimination")) flash("WINNER", "big finish", 2400);
        if (modeKind === "drift") flash(`TIME · ${race.mode.score}`, "big finish", 2400);
        if (!e.win && modeKind === "bomb") flash("BOOM", "big finish", 2400);
        if (!e.win && modeKind === "elimination") flash("ELIMINATED", "big finish", 2400);
      } else if (e.type === "driftEnd" && e.player && modeKind === "drift") {
        stats.drift += e.points; // the scored version is flashed by driftScore
      } else if (e.type === "driftEnd" && e.player) {
        stats.drift += e.points;
        flash(`+${e.points} DRIFT`, "drift", 1200);
        audio.drift(e.points);
      } else if (e.type === "driftLost" && e.player) flash("DRIFT LOST", "lost", 900);
      else if (e.type === "wrongWay") flash("WRONG WAY · press R to reset", "warn", 2200);
      else if (e.type === "lap" && e.player && !modeKind) {
        audio.lap();
        const prev = stats.best;
        const isBest = prev === null || e.time < prev;
        if (isBest) {
          stats.best = e.time;
          stats.newBest = true;
        }
        H.best.textContent = fmt(stats.best);
        const d = prev === null ? "" : `<span class="${e.time <= prev ? "good" : "bad"}">${e.time <= prev ? "−" : "+"}${Math.abs(e.time - prev).toFixed(3)}</span>`;
        flash(`LAP ${fmt(e.time)} ${d}${isBest && prev !== null ? "<em>NEW BEST</em>" : ""}`, "lap", 2400);
        if (e.lap === race.laps - 1) setTimeout(() => flash("FINAL LAP", "final", 1600), 1200);
      } else if (e.type === "finish" && e.player) {
        const pl = mode === "gp" ? gpPlace() : e.place;
        if (mode === "trial") flash("FINISH", "big finish", 2600);
        else flash(`<b>${pl}</b><sup>${ordinal(pl).replace(/\d+/, "")}</sup><small>${pl === 1 ? "WINNER" : "FINISH"}</small>`, `big finish place p${pl}`, 2600);
        if (!gpNet) startFinishCine();
      } else if (e.type === "done") {
        if (gpNet) setTimeout(gpDone, 2200);
        else setTimeout(results, 2600);
      }
    }
  }

  // ---- Long Haul: what each shift event looks and sounds like ----
  const haulCue = { dock: false, stopped: false };
  const HAUL_EVENTS = {
    haulShift: () => gps.note("Load shifting · ease off", "warn", 1600),
    jackknife: () => {
      shake = 1;
      input.buzz(90);
      audio.hit(18);
      flash("JACKKNIFE!", "lost", 1600);
    },
    trailerScrape: (e) => {
      fx.sparks(e.x, e.y + 0.6, e.z, 12);
      audio.hit(8);
      input.buzz(30);
      gps.note("Trailer scraping the wall", "bad", 1500);
    },
    speedCam: (e) => {
      audio.camera(!e.ok);
      camFlash = 0.35;
      if (e.ok) gps.note(`Speed camera · ${speedText(e.kmh / 3.6)} OK`, "good", 1600);
      else {
        gps.note(`Speeding fine −${money(e.amount)} · ${speedText(e.kmh / 3.6)} in a ${speedText(e.limit / 3.6)}`, "bad", 3000);
        flash(`FINED −${money(e.amount)}`, "lost", 1400);
      }
    },
    haulFine: (e) => {
      gps.note(`Red light fine −${money(e.amount)}`, "bad", 3000);
      flash(`FINED −${money(e.amount)}`, "lost", 1400);
    },
    haulRuined: () => flash("CARGO RUINED<small>finish the run anyway</small>", "lost", 2400),
    haulDock: () => {
      audio.hiss(1);
      gps.note("Unloading · hold still", "good", 2000);
    },
    haulUndock: () => gps.note("Still unloading · back onto the pad", "warn", 2200),
    haulDelivered: (e) => {
      audio.cash();
      input.buzz(40);
      const late = e.late > 0 ? `<small>${e.late} s late · ${e.cond}% condition</small>` : `<small>ON TIME · ${e.cond}% condition</small>`;
      flash(`DELIVERED +${money(e.pay)}${late}`, "paid", 2600);
    },
    haulLoaded: (e) => {
      const m = race.mode,
        j = m.jobs[e.job];
      beacon?.set(track, m.stops[j.to].s);
      drawMapBase();
      setTimeout(() => {
        if (!alive || race?.mode !== m) return;
        gps.note(`New load · ${CARGO[j.cargo].name} to ${m.stops[j.to].name} · ${clockText(j.time)}`, "good", 4000);
        gps.speak(`New load. ${CARGO[j.cargo].name} to ${m.stops[j.to].name}.`);
      }, 2200);
    },
  };

  function results() {
    if (!race || !alive) return;
    if (modeKind) return modeResults();
    const kind = race.racers.length > 1 ? "race" : "trial";
    lastKind = kind;
    mode = "results";
    stopFinishCine();
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    const p = race.player;
    // Save the best lap and its ghost, the record and career stats (once, even if the screen is shown again).
    const place = placeOf(race, p);
    if (!race.saved) {
      race.saved = { prev: data.best[trackId] };
      const prev = race.saved.prev;
      if (race.newBest && (!prev || race.newBest.time < prev.lap)) data.best[trackId] = { lap: race.newBest.time, ghost: race.newBest };
      if (kind === "race") {
        const r = (data.best.races ??= { count: 0, wins: 0, podiums: 0 });
        r.count++;
        if (place === 1) r.wins++;
        if (place <= 3) r.podiums++;
      }
      race.saved.fresh = career({ kind, place: kind === "race" ? place : 0, laps: p.lap });
      if (daily) saveDaily(kind === "trial" ? -(p.finished ?? 9999) : 4 - place, kind === "trial" ? fmt(p.finished) : ordinal(place));
    }
    if (tourEv && !race.saved.tour) race.saved.tour = tourRecord({ place: kind === "race" ? place : 0, lap: p.best });
    const { prev, fresh } = race.saved;
    const rows = race.order
      .map((id, i) => {
        const r = race.racers[id];
        return `<tr class="${r.player ? "me" : ""}"><td class="pl${i < 3 ? " p" + (i + 1) : ""}">${i + 1}</td><td>${r.name}</td><td>${r.finished !== null ? fmt(r.finished) : "+" + (race.laps - r.lap) + " lap"}</td><td>${fmt(r.best)}</td></tr>`;
      })
      .join("");
    const multi = race.racers.length > 1;
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-results">
      <h2 class="rr-place ${multi && place <= 3 ? "p" + place : ""}">${multi ? `<b>${place}</b><sup>${ordinal(place).replace(/\d+/, "")}</sup> PLACE` : "TIME TRIAL"}</h2>
      ${tourHtml(race.saved.tour)}
      ${multi ? `<table><tr><th>#</th><th>Driver</th><th>Time</th><th>Best lap</th></tr>${rows}</table>` : ""}
      <div class="rr-stats">
        <div><small>${multi ? "Race time" : "Total"}</small><b>${fmt(p.finished)}</b></div>
        <div><small>Best lap</small><b>${fmt(p.best)}</b></div>
        <div><small>Top speed</small><b>${speedText(stats.top)}</b></div>
        <div><small>${stats.drift > 0 ? "Drift points" : "Near misses"}</small><b>${(stats.drift > 0 ? stats.drift : stats.near).toLocaleString("en-US")}</b></div>
      </div>
      ${race.newBest && (!prev || race.newBest.time < prev.lap) ? `<p class="rr-record">NEW TRACK RECORD · your ghost is saved for Time Trial</p>` : ""}
      ${unlockHtml(fresh)}
      <div class="rr-buttons"></div></div>`;
    const b = menu.querySelector(".rr-buttons");
    if (tourEv) tourButtons(b, () => results());
    else addButton(b, kind === "race" ? "Race again" : "Go again", () => begin(kind, { daily }), true);
    if (bestLapWindow()) addButton(b, "Replay", () => startReplay());
    addButton(b, "Photo", () => photoMode(results));
    addButton(b, "Menu", showMenu);
  }
  // ---- Career and garage unlocks (earned by playing only) ----
  function career(run) {
    const before = data.stats;
    data.stats = addRun(before, { ...run, drift: stats.drift, near: stats.near, rifts: race.riftCount });
    save(data);
    return newlyOpen(before, data.stats);
  }
  function unlockHtml(fresh) {
    if (!fresh.length) {
      const next = nextUp(data.stats, 1)[0];
      if (!next) return "";
      const pr = progressOf(next, data.stats);
      return `<div class="rr-next"><span>Next unlock <b>${next.name}</b></span><small>${howTo(next)} · ${pr.have.toLocaleString("en-US")}/${pr.need.toLocaleString("en-US")}</small><i class="rr-prog"><u style="width:${Math.round((100 * pr.have) / pr.need)}%"></u></i></div>`;
    }
    return `<div class="rr-unlocked"><b>UNLOCKED</b>${fresh.map((u) => `<span>${u.name}</span>`).join("")}<small>Find it in the ${u0(fresh[0].kind)}.</small></div>`;
  }
  const u0 = (k) => (k === "track" || k === "layout" ? "Track menu" : "Garage");

  // ---- Career tour: four cups of hand-made events, three star goals each (career.mjs) ----
  function tourRecord(result) {
    const r = recordRun(data.tour, tourEv.id, result);
    data.tour = r.tour;
    save(data);
    return { ...r, result };
  }
  function tourHtml(t) {
    if (!tourEv || !t) return "";
    const cup = CUPS.find((c) => c.id === tourEv.cup);
    const goals = tourEv.goals.map((g) => `<li class="${goalMet(g, t.result) ? "got" : ""}">${ICON.star}<span>${goalText(g)}</span></li>`).join("");
    const opened = t.opened.map((id) => CUPS.find((c) => c.id === id).name);
    return `<div class="rr-tourres"><small>CAREER · ${cup.name} · ${tourEv.name}</small>${stars(t.stars, 3, "big pop")}<ul class="rr-goals">${goals}</ul>
      <p>${t.gained ? `+${t.gained} star${t.gained === 1 ? "" : "s"} · ` : ""}${totalStars(data.tour)}/${MAX_STARS} stars${opened.length ? ` · <b>NEW CUP OPEN: ${opened.join(", ").toUpperCase()}</b>` : ""}</p></div>`;
  }
  function tourButtons(b, back) {
    const id = tourEv.id;
    const next = nextEvent(data.tour);
    addButton(b, (data.tour[id] ?? 0) >= 3 && next && next.id !== id ? "Next event" : "Retry", () => ((data.tour[id] ?? 0) >= 3 && next && next.id !== id ? tourBrief(next.id) : tourGo(id)), true);
    if ((data.tour[id] ?? 0) >= 3 && next && next.id !== id) addButton(b, "Retry", () => tourGo(id));
    addButton(b, "Career", () => tourMenu());
  }
  /** Start an event: load its track first if it is not the one in memory (then the briefing comes back with Start). */
  function tourGo(id) {
    const e = eventById(id);
    if (!e || !eventOpen(id, data.tour)) return tourMenu();
    if (trackDef(e.track).id !== trackId) return reboot({ track: e.track, then: { kind: e.kind, career: e.id } });
    begin(e.kind, { career: e.id });
  }
  function tourMenu() {
    mode = "menu";
    menu.hidden = false;
    const have = totalStars(data.tour);
    menu.innerHTML = `<div class="rr-panel rr-wide rr-tour"><h2>CAREER</h2>
      <p class="rr-sub">${stars(1, 1)} <b>${have}</b> / ${MAX_STARS} · stars open the next cup</p>
      <div class="rr-cups">${CUPS.map((c) => {
        const open = cupOpen(c.id, data.tour),
          evs = EVENTS.filter((e) => e.cup === c.id),
          got = evs.reduce((n, e) => n + (data.tour[e.id] ?? 0), 0);
        return `<section class="rr-cup${open ? "" : " locked"}"><header><b>${c.name.toUpperCase()}</b><small>${open ? `${got}/${evs.length * 3}` : `${ICON.lock} ${c.need} stars`}</small></header>
          ${evs.map((e) => `<button class="rr-event" data-event="${e.id}" ${open ? "" : "disabled"}><i class="rr-kind">${ICON[e.kind] ?? ICON.race}</i><b>${e.name}</b><span>${trackDef(e.track).name} · ${KIND_NAME[e.kind]}</span>${stars(data.tour[e.id] ?? 0)}</button>`).join("")}</section>`;
      }).join("")}</div><div class="rr-buttons"></div></div>`;
    menu.querySelectorAll(".rr-event").forEach((b) => b.addEventListener("click", () => tourBrief(b.dataset.event)));
    addButton(menu.querySelector(".rr-buttons"), "Back", showMenu, true);
    const nx = nextEvent(data.tour);
    (nx && menu.querySelector(`.rr-event[data-event="${nx.id}"]`))?.classList.add("next");
  }
  function tourBrief(id) {
    const e = eventById(id);
    if (!e) return tourMenu();
    const d = trackDef(e.track),
      best = data.tour[id] ?? 0;
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-brief"><small class="rr-kicker">${CUPS.find((c) => c.id === e.cup).name.toUpperCase()} · EVENT ${EVENTS.filter((x) => x.cup === e.cup).indexOf(e) + 1}</small><h2>${e.name.toUpperCase()}</h2>
      <div class="rr-briefrow">${trackOutline(e.track)}<div><b>${d.name}</b><span>${KIND_NAME[e.kind]}${e.kind === "race" ? ` · ${e.laps} laps · ${RIVALS.length} rivals` : e.kind === "trial" ? " · 3 laps, best lap counts" : ""}</span>${e.pace > 1 ? `<span class="hot">Fast rivals</span>` : ""}</div></div>
      <ul class="rr-goals">${e.goals.map((g, i) => `<li class="${i < best ? "got" : ""}">${ICON.star}<span>${goalText(g)}</span></li>`).join("")}</ul>
      <div class="rr-buttons"></div></div>`;
    const b = menu.querySelector(".rr-buttons");
    addButton(b, "Start", () => tourGo(id), true).focus();
    addButton(b, "Back", tourMenu);
  }

  // ---- Modes ----
  const today = () => new Date().toISOString().slice(0, 10);
  function saveDaily(value, label) {
    const d = (data.daily ??= {});
    const prev = d[daily.day];
    if (!prev || value > prev.value) d[daily.day] = { value, label, kind: daily.kind };
    for (const k of Object.keys(d).sort().slice(0, -14)) delete d[k]; // keep two weeks
    save(data);
  }
  function haulResults() {
    lastKind = "race";
    mode = "results";
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    const m = race.mode,
      sum = haulSummary(m);
    const bests = (data.best.modes ??= {});
    if (!race.saved) {
      race.saved = { prev: bests.haul ?? null, prevStars: data.best.haulStars ?? 0 };
      if (m.delivered && (race.saved.prev === null || sum.score > race.saved.prev)) bests.haul = sum.score;
      const h = (data.best.haul ??= { shifts: 0, delivered: 0, km: 0, earned: 0 });
      h.shifts++;
      h.delivered += sum.delivered;
      h.km = +(h.km + sum.km).toFixed(1);
      h.earned += sum.score;
      if (m.over) data.best.haulStars = Math.max(data.best.haulStars ?? 0, sum.stars);
      race.saved.fresh = career({ kind: "haul", win: !!m.win, laps: 0 });
    }
    const { prev, fresh } = race.saved;
    const done = !!m.over;
    const rows = sum.log
      .map((l) => `<tr><td>${CARGO[l.cargo].name}</td><td>${l.to}</td><td>${l.late > 0 ? `<span class="bad">${l.late} s late</span>` : `<span class="good">on time</span>`}</td><td>${l.cond}%</td><td>${money(l.pay)}</td></tr>`)
      .join("");
    const lostTop = Object.entries(sum.lost)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    const LOST = { driving: "hard corners and braking", wall: "hitting the barriers", hit: "hitting traffic", scrape: "trailer scrapes", jackknife: "jackknifes" };
    const tip = lostTop.length ? `Most damage came from ${LOST[lostTop[0][0]]} (−${lostTop[0][1]}%).` : "Not a scratch on the cargo.";
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-results rr-haulres"><h2>${done ? "SHIFT COMPLETE" : "SHIFT ENDED"}</h2><p class="rr-sub">Long Haul · ${def.name}</p>
      ${done ? stars(sum.stars, 3, "big pop") : ""}
      ${rows ? `<table><tr><th>Load</th><th>To</th><th>Time</th><th>Cond.</th><th>Pay</th></tr>${rows}</table>` : `<p class="rr-sub">No deliveries made.</p>`}
      <div class="rr-stats"><div><small>Take-home</small><b>${money(sum.score)}</b></div><div><small>Delivered</small><b>${sum.delivered}/${sum.jobs}</b></div><div><small>Fines</small><b>${sum.fined ? "−" + money(sum.fined) : "none"}</b></div><div><small>Driven</small><b>${prefs.units === "kmh" ? sum.km + " km" : (sum.km * 0.621).toFixed(1) + " mi"}</b></div></div>
      <p class="rr-sub">${tip}${sum.jackknifes ? ` Jackknifes: ${sum.jackknifes}.` : ""}${done ? ` Stars: 1 for the whole run, 2 at ${money(sum.best * 0.6)}, 3 at ${money(sum.best * 0.85)}.` : ""}</p>
      ${done && prev !== null && sum.score > prev ? `<p class="rr-record">BEST SHIFT YET</p>` : ""}
      ${unlockHtml(fresh)}
      <div class="rr-buttons"></div></div>`;
    const b = menu.querySelector(".rr-buttons");
    addButton(b, "New shift", () => begin("haul"), true);
    addButton(b, "Photo", () => photoMode(haulResults));
    addButton(b, "Menu", showMenu);
  }
  function modeResults() {
    if (modeKind === "haul") return haulResults();
    lastKind = "race";
    mode = "results";
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    const m = race.mode,
      k = modeKind,
      place = modePlace(race);
    const bests = (data.best.modes ??= {});
    if (!race.saved) {
      race.saved = { prev: bests[k] ?? null };
      if (race.saved.prev === null || m.score > race.saved.prev) bests[k] = m.score;
      if (daily) saveDaily(k === "bomb" || k === "elimination" ? (m.win ? 1000 : 0) + m.score - place : m.score, k === "bomb" || k === "elimination" ? ordinal(place) : String(m.score));
      race.saved.fresh = career({ kind: k, win: !!m.win, laps: Math.max(0, Math.floor(race.player.progress / race.track.length)) });
      if (tourEv) race.saved.tour = tourRecord({ place, score: m.score, win: !!m.win, clock: Math.min(GETAWAY.time, race.clock) });
    }
    const { prev, fresh } = race.saved;
    const isBest = prev === null || m.score > prev;
    const title = { bomb: m.win ? "LAST CAR RUNNING" : "BOOM · " + ordinal(place), elimination: m.win ? "LAST ONE STANDING" : "ELIMINATED · " + ordinal(place), drift: "TIME!", getaway: m.win ? "ESCAPED" : "BUSTED" }[k];
    const extra = {
      bomb: `<div><small>Bomb passes</small><b>${m.passes}</b></div><div><small>Place</small><b>${ordinal(place)}</b></div>`,
      elimination: `<div><small>Knocked out</small><b>${m.knocked}</b></div><div><small>Place</small><b>${ordinal(place)}</b></div>`,
      drift: `<div><small>Drifts</small><b>${m.drifts}</b></div><div><small>Best drift</small><b>${m.best}</b></div>`,
      getaway: `<div><small>Survived</small><b>${Math.min(90, race.clock).toFixed(1)} s</b></div><div><small>Distance</small><b>${(Math.max(0, race.player.progress) / 1000).toFixed(2)} km</b></div>${race.traffic ? `<div><small>Red lights run</small><b>${race.traffic.redRuns}</b></div><div><small>Crashes</small><b>${race.traffic.crashes}</b></div>` : ""}`,
    }[k];
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-results"><h2>${title}</h2><p class="rr-sub">${daily ? `Daily Run · ${daily.day}` : MODES[k].name}</p>${tourHtml(race.saved.tour)}
      <div class="rr-stats"><div><small>Score</small><b>${m.score}</b></div>${extra}<div><small>Best</small><b>${bests[k]}</b></div></div>
      ${isBest && prev !== null ? `<p class="rr-record">NEW BEST ${MODES[k].name.toUpperCase()} SCORE</p>` : ""}
      ${daily && daily.goal > 1 ? `<p class="rr-sub">Today's goal: ${daily.goal}${m.score >= daily.goal ? " · REACHED" : ""}</p>` : ""}
      ${unlockHtml(fresh)}
      <div class="rr-buttons"></div></div>`;
    const b = menu.querySelector(".rr-buttons");
    if (tourEv) tourButtons(b, () => modeResults());
    else addButton(b, "Again", () => begin(k, { daily }), true);
    addButton(b, "Photo", () => photoMode(modeResults));
    if (!tourEv) addButton(b, "Modes", modesMenu);
    addButton(b, "Menu", showMenu);
  }
  function modesMenu() {
    const d = dailyRun(today());
    const dname = d.kind === "trial" ? "Time Trial" : MODES[d.kind].name;
    const mine = data.daily?.[d.day];
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-modes"><h2>MODES</h2>
      <div class="rr-modelist"></div><div class="rr-buttons"></div></div>`;
    const list = menu.querySelector(".rr-modelist");
    const card = (id, title, blurb, meta, fn, cls = "") => {
      const c = el("rr-modecard " + cls, `<i class="rr-kind">${ICON[id] ?? ICON.race}</i><b>${title}</b><span>${blurb}</span><small>${meta}</small>`, "button");
      c.dataset.mode = id;
      c.addEventListener("click", () => {
        audio.unlock();
        fn();
      });
      list.append(c);
    };
    const SHORT = { bomb: "Bump a car to pass the ticking bomb. Last car running wins.", elimination: "Last place is knocked out every half lap.", drift: "60 seconds. Chain drifts; marked corners score double.", getaway: "Lose three interceptors in Downtown traffic. Every red light +100. The pavement is fair game." };
    card("daily", `DAILY RUN · ${dname}`, `Same challenge for everyone today.${d.rivalPace > 1 ? " The pack is quick." : ""}${d.goal > 1 ? ` Goal: ${d.goal}.` : ""}`, mine ? `Your best today: ${mine.label}` : "Not played yet today", () => (d.kind === "getaway" ? cityGo("getaway", { daily: d }) : begin(d.kind === "trial" ? "trial" : d.kind, { daily: d })), "daily");
    card("haul", "LONG HAUL · INTERSTATE", "Drive a big rig between desert towns. Deliver on time, keep the cargo in one piece, mind the speed cameras.", data.best.modes?.haul != null ? `Best shift ${money(data.best.modes.haul)}` : "No shift yet", haulGo, "haul");
    for (const k of ["bomb", "elimination", "drift", "getaway"]) card(k, MODES[k].name.toUpperCase() + (k === "getaway" ? " · DOWNTOWN" : ""), SHORT[k], data.best.modes?.[k] != null ? `Best ${data.best.modes[k]}` : "No score yet", () => (k === "getaway" ? cityGo(k) : begin(k)));
    addButton(menu.querySelector(".rr-buttons"), "Back", showMenu, true);
  }
  function modeHud() {
    const m = race.mode;
    if (!m) return;
    let html = "";
    if (modeKind === "bomb") {
      const h = m.holder === null ? null : race.racers[m.holder];
      const live = race.racers.filter((r) => r.out === null).length;
      html = h === null ? `<b>BOMB ARMING…</b><small>${live} cars left</small>` : h.player ? `<b class="hot">YOU HAVE THE BOMB ${m.fuse.toFixed(1)}</b><small>Bump a car to pass it on</small>` : `<b>BOMB: ${h.name} ${m.fuse.toFixed(1)}</b><small>${live} cars left · keep away</small>`;
    } else if (modeKind === "elimination") {
      const live = race.racers.filter((r) => r.out === null);
      const lead = Math.max(...live.map((r) => r.progress));
      const last = live.slice().sort((a, b) => a.progress - b.progress)[0];
      const gateIn = Math.max(0, m.gate * race.track.length - lead);
      html = `<b class="${last?.player ? "hot" : ""}">${last?.player ? "YOU'RE LAST" : "LAST: " + (last?.name ?? "-")}</b><small>Knockout in ${Math.round(gateIn)} m · ${live.length} left</small>`;
    } else if (modeKind === "drift") {
      const zone = inZone(m.zones, race.player.car.track?.s ?? -1);
      html = `<b>${m.score.toLocaleString()}</b><small>${m.left.toFixed(1)} s · chain ×${m.chain}${zone ? ' · <em>ZONE ×2</em>' : ""}</small>`;
    } else if (modeKind === "haul" && H.mode.hidden) {
      return; // the dash phone carries the job (see gps.update)
    } else if (modeKind === "haul") {
      const j = m.jobs[m.job];
      if (!j) html = `<b>SHIFT DONE</b><small>${money(m.score)}</small>`;
      else {
        const left = timeLeft(race),
          cargo = CARGO[j.cargo],
          to = m.stops[j.to];
        const dist = prefs.units === "kmh" ? (m.near >= 1000 ? (m.near / 1000).toFixed(1) + " km" : Math.round(m.near / 10) * 10 + " m") : m.near >= 400 ? (m.near / 1609).toFixed(1) + " mi" : Math.round(m.near * 1.094 / 10) * 10 + " yd";
        const cond = Math.round(m.cond);
        const status = m.phase === "dock" ? `<em class="go">UNLOADING ${Math.max(0, HAUL.dockTime - m.dock).toFixed(1)} s</em>` : m.near < 160 ? `<em>PULL ONTO THE PAD ON THE RIGHT AND STOP</em>` : m.shifting ? `<em class="hot">LOAD SHIFTING</em>` : m.scraping ? `<em class="hot">TRAILER SCRAPING</em>` : "";
        html = `<small class="rr-job">LOAD ${m.job + 1}/${m.jobs.length} · ${cargo.name.toUpperCase()}${cargo.frag >= 1.5 ? " · FRAGILE" : ""}</small><b>${to.name}</b>
          <small>${dist} · <span class="${left < 0 ? "hot" : left < 30 ? "warm" : ""}">${left < 0 ? "LATE " + clockText(-left) : clockText(left)}</span> · ${money(m.score)}</small>
          <i class="rr-heat rr-cond ${cond < 40 ? "low" : cond < 75 ? "mid" : ""}"><u style="width:${cond}%"></u></i><small>CARGO ${cond}%</small>${status}`;
      }
    } else if (modeKind === "getaway") {
      html = `<b>${m.left.toFixed(1)} s</b><small>HEAT</small><i class="rr-heat"><u style="width:${Math.round(m.heat * 100)}%"></u></i>${race.traffic ? `<small class="rr-reds">REDS ${race.traffic.redRuns} · +100 EACH</small>` : ""}`;
    }
    if (H.mode.innerHTML !== html) H.mode.innerHTML = html;
  }


  let lastKind = "race";
  const speedText = (ms) => (prefs.units === "kmh" ? Math.round(ms * 3.6) + " km/h" : Math.round(ms * 2.237) + " mph");

  // ---- Class Grand Prix ----
  let gv = null, // latest server view of the race
    gvAt = 0, // performance.now() when it arrived
    gpBusy = false,
    gpNext = 0,
    gpCall = 0;
  function gpInit() {
    mode = "gpwait";
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-gpwait"><h2>CLASS GRAND PRIX</h2>
      <p class="rr-sub">Red Mesa Canyon · ${gv?.laps ?? 2} laps · everyone at once. Classmates are ghosts: drive through them.</p>
      <p class="rr-gpstat">Waiting for the class…</p><div class="rr-buttons"></div>
      <p class="rr-keys">${input.touch ? "Tilt the phone like a wheel · GAS / BRAKE / DRIFT / NITRO buttons" : "W/↑ gas · S/↓ brake · A D steer · Space drift · Shift nitro · C camera · R reset"}</p></div>`;
    const b = addButton(menu.querySelector(".rr-buttons"), input.touch ? "Start engines" : "Ready", () => {
      // A tap: unlock sound and (iOS) ask for motion sensors now, while we have a user gesture.
      audio.unlock();
      if (input.touch && prefs.steer === "tilt") {
        input.setSteerMode("tilt");
        input.enableTilt().then((r) => r !== "on" && fallbackToPad(r === "denied" ? "Motion access was not allowed" : "This device has no tilt sensor"));
      }
      b.textContent = "Engines on ✓";
      b.disabled = true;
    }, true);
    gpNet.send({ type: "ready" }).catch(() => {});
    gpSync();
  }
  function gpSync(starting = false) {
    if (!gv) return;
    const left = gv.startIn === null ? null : gv.startIn / 1000 - (performance.now() - gvAt) / 1000;
    if (mode === "gpwait") {
      const st = menu.querySelector(".rr-gpstat");
      const ready = gv.cars.filter((c) => c.ready).length;
      if (st) st.textContent = gv.phase === "grid" ? `${ready} of ${gv.cars.length} ready · starting in ${Math.ceil(gv.gridLeft / 1000)} s at the latest` : "Lining up…";
      if (gv.phase === "race" && left !== null) {
        menu.hidden = true;
        menu.innerHTML = "";
        begin("gp");
        return;
      }
    }
    // Hold the countdown on the server's clock (only before GO: never yank a moving car's timeline).
    if (race && mode === "gp" && race.phase === "countdown" && left !== null && (starting || Math.abs(race.clock + left) > 0.12)) race.clock = -Math.max(0, left);
    for (const c of gv.calls ?? [])
      if (c.n > gpCall) {
        gpCall = c.n;
        if (mode === "gp" && !starting) flash(c.text, "call", 1800);
      }
    if (mode === "gpdone") gpBoard();
  }
  function gpUpload() {
    if (mode !== "gp" && mode !== "gpdone") return;
    if (gpBusy || clock < gpNext || (gv?.you?.fin ?? null) !== null) return;
    gpNext = clock + 1 / (gv?.sendHz ?? 5);
    gpBusy = true;
    const c = race.player.car;
    gpNet
      .send({ type: "pos", t: +race.clock.toFixed(3), p: +race.player.progress.toFixed(2), x: +c.x.toFixed(2), z: +c.z.toFixed(2), yaw: +c.yaw.toFixed(3), v: +Math.hypot(c.u, c.v).toFixed(2) })
      .catch(() => {})
      .finally(() => (gpBusy = false));
  }
  function gpPlace() {
    if (!race || !gv) return 1;
    const p = race.player,
      myFin = p.finished;
    let ahead = 0;
    for (const o of ghosts.field) {
      if (o.fin !== null) ahead += myFin === null || o.fin < myFin ? 1 : 0;
      else if (myFin === null && o.p > p.progress) ahead++;
    }
    return ahead + 1;
  }
  function gpDone() {
    if (!alive || mode !== "gp") return;
    mode = "gpdone";
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    gpBoard();
  }
  function gpBoard() {
    const p = race.player;
    const rows = [...gv.cars]
      .sort((a, b) => a.place - b.place)
      .slice(0, 12)
      .map((c) => `<tr class="${c.id === gv.you?.id ? "me" : ""}"><td>${c.place}</td><td><i class="rr-dot" style="background:#${c.color.toString(16).padStart(6, "0")}"></i>${c.name.replace(/[<>&]/g, "")}</td><td>${c.fin !== null ? fmt(c.fin) : `lap ${Math.min(gv.laps, c.lap + 1)}`}</td><td>${fmt(c.best)}</td></tr>`)
      .join("");
    const waiting = gv.cars.filter((c) => c.fin === null).length;
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-results"><h2>${ordinal(gv.you?.place ?? gpPlace())} PLACE</h2>
      <table><tr><th>#</th><th>Driver</th><th>Time</th><th>Best lap</th></tr>${rows}</table>
      <div class="rr-stats"><div><small>Race time</small><b>${fmt(p.finished)}</b></div><div><small>Best lap</small><b>${fmt(p.best)}</b></div><div><small>Style points</small><b>${stats.drift}</b></div><div><small>Top speed</small><b>${speedText(stats.top)}</b></div></div>
      <p class="rr-sub">${waiting ? `Waiting for ${waiting} more driver${waiting === 1 ? "" : "s"}…` : "Everyone is home!"}</p></div>`;
  }

  // ---- Menus ----
  function addButton(parent, label, fn, primary = false) {
    const b = el("rr-btn" + (primary ? " primary" : ""), label, "button");
    b.addEventListener("click", () => {
      audio.unlock();
      fn();
    });
    parent.append(b);
    return b;
  }
  function menuPanel(title, items, extra = "") {
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel"><h2>${title}</h2>${extra}<div class="rr-buttons"></div></div>`;
    const b = menu.querySelector(".rr-buttons");
    items.forEach(([label, fn], i) => addButton(b, label, fn, i === 0));
    b.querySelector("button")?.focus();
  }
  function showMenu() {
    stopFinishCine();
    mode = "menu";
    paused = false;
    race = null;
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    center.innerHTML = "";
    world.startLights.forEach((m) => (m.emissiveIntensity = 0));
    ghostMesh.visible = false;
    if (bombMark) bombMark.visible = false;
    modeKind = daily = tourEv = null;
    bars.forEach((b) => (b.g.visible = false));
    for (let k = 0; k < MAXCARS; k++) {
      meshes[k].root.visible = k === MAXCARS - 1 && !rig;
      if (!meshes[k].root.visible) wheels.hide(k);
    }
    showroom();
    setWorld(world.home);
    beacon?.set(track, null);
    if (desert) return haulMenu();
    const best = data.best[trackId];
    const rec = data.best.races;
    const nx = nextEvent(data.tour),
      have = totalStars(data.tour);
    const up = nextUp(data.stats, 1)[0],
      upPr = up && progressOf(up, data.stats);
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-title"><div class="rr-logo">RIFT<b>RUNNER</b></div>
      <p class="rr-sub">${def.name} · ${(track.length / 1000).toFixed(1)} km · ${BODIES[body()].name} · ${TIERS[tier]} graphics</p>
      <div class="rr-buttons"></div>
      <a class="rr-back" href="/arcade">← Arcade</a></div>
      <aside class="rr-side">
        <button class="rr-card rr-tourcard"><small>CAREER ${stars(1, 1)} ${have}/${MAX_STARS}</small><b>${nx ? nx.name : "Tour complete"}</b><span>${nx ? `${CUPS.find((c) => c.id === nx.cup).name} · ${goalText(nx.goals[Math.min(2, data.tour[nx.id] ?? 0)])}` : "Every star earned. Legend."}</span><i class="rr-prog"><u style="width:${Math.round((100 * have) / MAX_STARS)}%"></u></i></button>
        <button class="rr-card rr-trackcard">${trackOutline(trackId)}<div><small>TRACK</small><b>${def.name}</b><span>${best ? `Best lap ${fmt(best.lap)}` : "No lap set yet"}${rec ? ` · ${rec.wins} win${rec.wins === 1 ? "" : "s"}` : ""}</span></div></button>
        ${up ? `<div class="rr-card rr-upcard"><small>NEXT UNLOCK</small><b>${up.name}</b><span>${howTo(up)} · ${upPr.have.toLocaleString("en-US")}/${upPr.need.toLocaleString("en-US")}</span><i class="rr-prog"><u style="width:${Math.round((100 * upPr.have) / upPr.need)}%"></u></i></div>` : ""}
      </aside>
      <p class="rr-keys">${input.touch ? "Tilt or drag to steer · GAS / BRAKE / DRIFT / NITRO on screen" : "<kbd>W</kbd> gas <kbd>S</kbd> brake <kbd>A</kbd><kbd>D</kbd> steer <kbd>Space</kbd> drift <kbd>Shift</kbd> nitro <kbd>C</kbd> camera <kbd>B</kbd> look back <kbd>Esc</kbd> pause"}</p>`;
    menu.querySelector(".rr-tourcard").addEventListener("click", () => (nx ? tourBrief(nx.id) : tourMenu()));
    menu.querySelector(".rr-trackcard").addEventListener("click", trackMenu);
    const b = menu.querySelector(".rr-buttons");
    addButton(b, "Career", tourMenu, true);
    addButton(b, "Race", () => begin("race"));
    addButton(b, "Time Trial", () => begin("trial"));
    addButton(b, "Modes", modesMenu);
    addButton(b, "Track", trackMenu);
    addButton(b, "Garage", () => garage());
    addButton(b, "Settings", () => settings(showMenu));
    if (best?.ghost) addButton(b, "Watch record lap", () => startReplay(best.ghost));
  }
  /** The title screen on the Interstate: Long Haul only. */
  function haulMenu() {
    const h = data.best.haul,
      best = data.best.modes?.haul;
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-title"><div class="rr-logo">LONG<b>HAUL</b></div>
      <p class="rr-sub">${def.name} · ${(track.length / 1000).toFixed(1)} km loop · 5 stops · ${TIERS[tier]} graphics</p>
      <div class="rr-buttons"></div>
      <a class="rr-back" href="/arcade">← Arcade</a></div>
      <aside class="rr-side">
        <div class="rr-card rr-haulcard"><small>HOW A SHIFT WORKS</small><b>Three loads, one big rig</b><span>The phone on the dash gives directions to each stop. Pull onto the pad on the right and stop for ${HAUL.dockTime} seconds to unload. Late, rough or fined runs pay less. VIEW (or C) swaps the driver's seat for a chase camera.</span></div>
        <div class="rr-card"><small>YOUR LOGBOOK</small><b>${best != null ? `Best shift ${money(best)}` : "No shift yet"}</b><span>${h ? `${h.shifts} shift${h.shifts === 1 ? "" : "s"} · ${h.delivered} loads · ${prefs.units === "kmh" ? h.km + " km" : (h.km * 0.621).toFixed(0) + " mi"}` : "Fragile loads pay more. Steel barely notices a bump."}</span>${stars(data.best.haulStars ?? 0)}</div>
      </aside>
      <p class="rr-keys">${input.touch ? "Tilt or drag to steer · GAS / BRAKE on screen · HORN button" : "<kbd>W</kbd> gas <kbd>S</kbd> brake / reverse <kbd>A</kbd><kbd>D</kbd> steer <kbd>H</kbd> air horn <kbd>C</kbd> camera <kbd>B</kbd> look back <kbd>R</kbd> reset <kbd>Esc</kbd> pause"}</p>`;
    const b = menu.querySelector(".rr-buttons");
    addButton(b, "Start shift", () => begin("haul"), true).focus();
    addButton(b, "Back to racing", leaveHaul);
    addButton(b, "Settings", () => settings(showMenu));
  }
  function lockNote(id) {
    const u = UNLOCKS.find((x) => x.id === id);
    if (!u) return "";
    const pr = progressOf(u, data.stats);
    return `${ICON.lock} ${howTo(u)} · ${pr.have.toLocaleString("en-US")}/${pr.need.toLocaleString("en-US")}`;
  }
  function trackMenu() {
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-wide rr-tracks"><h2>TRACK</h2><div class="rr-trackgrid"></div><p class="rr-locknote">Pick a layout. Mirror and reverse layouts are earned by racing.</p><div class="rr-buttons"></div></div>`;
    const grid = menu.querySelector(".rr-trackgrid"),
      note = menu.querySelector(".rr-locknote");
    const V = { "": "Normal", m: "Mirror", r: "Reverse", mr: "Mirror Rev" };
    for (const base of Object.keys(TRACKS)) {
      const d = trackDef(base),
        cur = trackId.split(":")[0] === base,
        best = data.best[base];
      const card = el("rr-trackpick" + (cur ? " on" : "") + (layoutOpen(base, data.stats) ? "" : " locked"), `<div class="rr-tmapbox">${trackOutline(cur ? trackId : base, 120, 76)}</div><b>${d.name}</b><span>${TRACK_TAG[base] ?? ""}</span><small>${best ? `Best ${fmt(best.lap)}` : layoutOpen(base, data.stats) ? "No lap yet" : lockNote("track:" + base).replace(/<svg.*?<\/svg>/, "")}</small><div class="rr-variants"></div>`);
      const vs = card.querySelector(".rr-variants");
      for (const id of LAYOUTS.filter((l) => l.split(":")[0] === base)) {
        const dv = trackDef(id),
          open = layoutOpen(id, data.stats),
          v = id.split(":")[1] ?? "";
        const lock = !open ? (base !== "canyon" && !own("track:" + base) ? lockNote("track:" + base) : lockNote("layout:" + v)) : "";
        const c = el("rr-variant" + (dv.id === trackId ? " on" : "") + (open ? "" : " locked"), `${open ? "" : ICON.lock}${V[v]}`, "button");
        c.dataset.track = dv.id;
        const tell = () => {
          note.innerHTML = open ? `<b>${dv.name}</b> · ${data.best[dv.id] ? `best lap ${fmt(data.best[dv.id].lap)}` : "no lap yet"}` : `<b>${dv.name}</b> · ${lock}`;
          card.querySelector(".rr-tmapbox").innerHTML = trackOutline(dv.id, 120, 76);
        };
        c.addEventListener("pointerenter", tell);
        c.addEventListener("focus", tell);
        c.addEventListener("click", () => {
          tell();
          if (!open) {
            c.classList.remove("nope");
            void c.offsetWidth;
            c.classList.add("nope");
            return;
          }
          prefs.track = dv.id;
          save(data);
          if (dv.id !== trackId) reboot();
          else showMenu();
        });
        vs.append(c);
      }
      grid.append(card);
    }
    addButton(menu.querySelector(".rr-buttons"), "Back", showMenu, true);
  }
  function garage(tab = "body") {
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-garage"><h2>GARAGE</h2>
      <div class="rr-tabs">${[["body", "Car"], ["paint", "Paint"], ["livery", "Livery"]].map(([k, t]) => `<button class="rr-tab${k === tab ? " on" : ""}" data-tab="${k}">${t}</button>`).join("")}</div>
      <div class="rr-swatches ${tab}"></div><p class="rr-sub rr-earn">Earned by racing. No shop, no random boxes.</p><div class="rr-buttons"></div></div>`;
    menu.querySelectorAll(".rr-tab").forEach((t) => t.addEventListener("click", () => garage(t.dataset.tab)));
    const sw = menu.querySelector(".rr-swatches");
    const item = (html, on, open, lock, pick) => {
      const s = el("rr-swatch" + (on ? " on" : "") + (open ? "" : " locked"), html + (open ? "" : `<small>${lock}</small>`), "button");
      s.disabled = !open;
      s.addEventListener("click", () => {
        if (!open) return;
        pick();
        save(data);
        paintPlayer();
        garage(tab);
      });
      sw.append(s);
    };
    if (tab === "body")
      for (const b of Object.values(BODIES)) {
        const id = "body:" + b.id;
        const R = b.rating ?? {};
        const bars = [["Speed", R.speed], ["Accel", R.accel], ["Grip", R.grip], ["Drift", R.drift]].map(([n, v]) => `<label>${n}<i><u style="width:${(v ?? 5) * 10}%"></u></i></label>`).join("");
        item(`<span>${b.name}</span><em>${b.blurb}</em><div class="rr-bars">${bars}</div>`, body() === b.id, own(id), lockNote(id), () => (prefs.body = b.id));
      }
    if (tab === "paint")
      ALL_PAINTS.forEach((p, i) => {
        const open = !p.unlock || own(p.unlock);
        item(`<i class="fin-${p.finish}" style="background:${hex(p.color)};box-shadow:inset 0 0 0 6px ${hex(p.color)}, inset 0 0 0 9px ${hex(p.stripe)}"></i><span>${p.name}</span>${p.finish !== "gloss" ? `<em>${FINISHES[p.finish]}</em>` : ""}`, paintNow() === p, open, p.unlock ? lockNote(p.unlock) : "", () => (prefs.paint = i));
      });
    if (tab === "livery")
      for (const l of LIVERIES) {
        const open = own(l.id);
        item(`<i class="rr-liv liv-${l.livery}" style="--c:${hex(paintNow().color)};--s:${hex(paintNow().stripe)}"></i><span>${l.name}</span>`, liveryNow() === l.livery, open, lockNote(l.id), () => (prefs.livery = l.livery));
      }
    addButton(menu.querySelector(".rr-buttons"), "Done", showMenu, true);
  }
  function settings(back) {
    // (Graphics shows the tier in use; it is only saved as a choice when the player changes it.)
    const now = (k) => (k === "quality" ? prefs.quality ?? tier : prefs[k]);
    const opt = (name, value, options) =>
      `<label><span>${name}</span><select data-k="${value}">${options.map(([v, t]) => `<option value="${v}" ${String(now(value) ?? "") === String(v) ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
    menu.hidden = false;
    menu.innerHTML = `<div class="rr-panel rr-settings"><h2>SETTINGS</h2>
      ${opt("Graphics", "quality", TIERS.map((t, i) => [i, t]))}
      ${opt("Speed units", "units", [["mph", "MPH"], ["kmh", "km/h"]])}
      ${opt("Sound", "sound", [["true", "On"], ["false", "Off"]])}
      ${opt("Camera", "cam", [[0, "Chase"], [1, "Far chase"], [2, "Hood"]])}
      ${opt("Steering (touch)", "steer", [["tilt", "Tilt phone"], ["pad", "Drag pad"]])}
      ${opt("Tilt sensitivity", "tiltSens", [[0.75, "Low"], [1, "Normal"], [1.35, "High"]])}
      ${opt("Auto gas (touch)", "autoGas", [["true", "On"], ["false", "Off"]])}
      ${opt("Vibration (Android)", "haptics", [["true", "On"], ["false", "Off"]])}
      ${opt("Rear mirror", "mirror", [["auto", "Getaway (Medium+)"], ["on", "Always"], ["off", "Off"]])}
      ${opt("Truck view", "haulCam", [[2, "Driver's seat"], [0, "Chase"], [1, "Far chase"]])}
      ${opt("Truck steering help", "steerHelp", [["strong", "Strong · holds the lane"], ["light", "Light · follows bends"], ["off", "Off"]])}
      ${opt("Truck cruise control", "cruise", [["true", "On (auto gas)"], ["false", "Off"]])}
      ${opt("Voice directions", "voice", [["true", "On"], ["false", "Off"]])}
      <p class="rr-sub">Graphics changes reload the game. Chromebooks and phones: Low.</p><div class="rr-buttons"></div></div>`;
    for (const s of menu.querySelectorAll("select"))
      s.addEventListener("change", () => {
        const k = s.dataset.k;
        const v = s.value;
        prefs[k] = k === "quality" || k === "cam" || k === "tiltSens" || k === "haulCam" ? Number(v) : v === "true" ? true : v === "false" ? false : v;
        save(data);
        if (k === "quality") {
          delete prefs.autoTier;
          save(data);
          location.reload();
        }
        if (k === "sound") audio.enabled = prefs.sound;
        if (k === "cam" && modeKind !== "haul") camMode = prefs.cam;
        if (k === "haulCam" && modeKind === "haul") camMode = prefs.haulCam;
        if (k === "autoGas") input.setAutoGas(prefs.autoGas);
        if (k === "haptics") input.setHaptics(prefs.haptics);
        if (k === "tiltSens") input.setTiltSensitivity(prefs.tiltSens);
        if (k === "steer") {
          input.setSteerMode(prefs.steer);
          if (prefs.steer === "tilt") input.enableTilt(); // the select change is a user gesture: ask for motion access now
        }
        if (k === "units") H.unit.textContent = prefs.units === "kmh" ? "KM/H" : "MPH";
      });
    addButton(menu.querySelector(".rr-buttons"), "Back", back, true);
  }

  // ---- Showroom (menu backdrop): the player's car on the grid with rivals, slow orbit ----
  let orbit = 0;
  const showRace = makeRace({ track: trackId, laps: 1, rivals: 0, traffic: false, ...(desert ? { mode: "haul", seed: 1 } : {}) });
  const groundAt = (x, z) => project(track, x, z).y;
  function showroom() {
    if (rig) {
      const c = showRace.player.car;
      rig.update({ ...c, steer: 0.2, spin: 0, pitch: 0, roll: 0 }, showRace.mode.trailer, groundAt);
      rig.setBrake(false);
      return;
    }
    const cars = showRace.racers;
    cars.forEach((r, i) => {
      const m = r.player ? meshes[MAXCARS - 1] : meshes[i];
      if (!m) return;
      m.root.position.set(r.car.x, r.car.y, r.car.z);
      m.root.rotation.set(0, r.car.yaw, 0);
      m.body.rotation.set(0, 0, 0);
      m.root.updateMatrixWorld(true);
      wheels?.set(r.player ? MAXCARS - 1 : i, { ...r.car, steer: r.player ? 0.3 : 0, spin: 0 }, m.root);
    });
    wheels?.commit();
  }

  // ---- Replay: every car recorded at 30 Hz while racing; the best lap plays back with cinematic cuts ----
  const REC = 11; // x y z yaw pitch roll steer spin slipR brake boost
  const replay = { frames: [], next: 0, on: false, t: 0, t0: 0, t1: 0, ghost: null, shot: -1, shotEnd: 0, cam: new T.Vector3(), label: "", spin: 0, prev: null };
  function recordFrame() {
    if (race.clock < replay.next || race.phase === "countdown") return;
    replay.next = race.clock + 1 / 30;
    const a = new Float32Array(race.racers.length * REC);
    race.racers.forEach((r, i) => {
      const c = r.car;
      a.set([r.out === null ? c.x : NaN, c.y, c.z, c.yaw, c.pitch, c.roll, c.steer, c.spin, c.slipR, c.braking ? 1 : 0, c.boosting ? 1 : 0], i * REC);
    });
    // Civilian traffic near the player, for the replay: [id, type, paint, x, y, z, yaw, brake|wreck] per car.
    let tr = null;
    if (race.traffic) {
      const p = race.player.car,
        near = race.traffic.cars.filter((c) => !c.gone && (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 300 * 300);
      tr = new Float32Array(near.length * 8);
      near.forEach((c, i) => tr.set([c.id, c.type, c.paint, c.x, c.y, c.z, c.yaw, c.wreck ? 2 : c.brake ? 1 : 0], i * 8));
    }
    replay.frames.push({ t: race.clock, a, w: race.world, tr });
  }
  /** A stand-in traffic state for the civilian renderer during a replay (interpolated between recorded frames). */
  const ghostTraffic = { cars: [] };
  function replayTraffic(t) {
    const F = replay.frames;
    if (replay.ghost || !F.length || !F[0].tr) return null;
    let lo = 0,
      hi = F.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (F[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const A = F[lo].tr,
      B = F[hi].tr,
      f = Math.max(0, Math.min(1, (t - F[lo].t) / Math.max(1e-6, F[hi].t - F[lo].t)));
    const next = new Map();
    for (let i = 0; i < B.length; i += 8) next.set(B[i], i);
    const cars = ghostTraffic.cars;
    cars.length = 0;
    for (let i = 0; i < A.length; i += 8) {
      const j = next.get(A[i]);
      const L = (k) => (j === undefined ? A[i + k] : A[i + k] + (B[j + k] - A[i + k]) * f);
      cars.push({ id: A[i], type: A[i + 1], paint: A[i + 2], x: L(3), y: L(4), z: L(5), yaw: j === undefined ? A[i + 6] : A[i + 6] + angDiff(A[i + 6], B[j + 6]) * f, brake: A[i + 7] === 1, wreck: A[i + 7] === 2 ? {} : null });
    }
    return ghostTraffic;
  }
  function bestLapWindow() {
    const laps = race?.player.laps ?? [];
    if (!laps.length || !replay.frames.length) return null;
    let k = 0;
    laps.forEach((t, i) => t < laps[k] && (k = i));
    const start = laps.slice(0, k).reduce((x, y) => x + y, 0);
    return { t0: Math.max(replay.frames[0].t, start - 1), t1: Math.min(replay.frames[replay.frames.length - 1].t, start + laps[k] + 1.5), time: laps[k], lap: k + 1 };
  }
  const replayBar = el("rr-replaybar");
  replayBar.hidden = true;
  root.append(replayBar);
  /** ghost: a saved record lap (player car only); otherwise this race's best lap with every car. */
  function startReplay(ghost = null) {
    let w = null;
    if (ghost) {
      replay.ghost = ghost;
      replay.t0 = 0;
      replay.t1 = ghost.t[ghost.t.length - 1];
      replay.label = `RECORD LAP · ${fmt(ghost.time)}`;
    } else {
      w = bestLapWindow();
      if (!w) return;
      replay.ghost = null;
      replay.t0 = w.t0;
      replay.t1 = w.t1;
      replay.label = `REPLAY · LAP ${w.lap} · ${fmt(w.time)}`;
    }
    replay.prev ??= mode;
    replay.on = true;
    replay.t = replay.t0;
    replay.shot = -1;
    replay.spin = 0;
    mode = "replay";
    menu.hidden = true;
    hud.hidden = true;
    input.showTouch(false);
    audio.silence();
    center.innerHTML = "";
    ghostMesh.visible = false;
    if (ghost) {
      setWorld(world.home);
      for (let k = 0; k < MAXCARS - 1; k++) (meshes[k].root.visible = false), wheels.hide(k);
      meshes[MAXCARS - 1].root.visible = true;
    }
    replayBar.hidden = false;
    replayBar.innerHTML = `<b>${replay.label}</b>`;
    const bb = el("rr-buttons");
    replayBar.append(bb);
    addButton(bb, "Photo", () => photoMode(() => startReplay(ghost)));
    addButton(bb, "Exit", stopReplay, true);
  }
  function stopReplay() {
    replay.on = false;
    replayBar.hidden = true;
    const prev = replay.prev;
    replay.prev = null;
    if (replay.ghost || !race) return showMenu();
    mode = prev === "replay" || !prev ? "results" : prev;
    setWorld(race.world ? world.other : world.home);
    results();
  }
  const rs = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, steer: 0, spin: 0, slipR: 0, braking: false, boosting: false };
  function replayStates(t) {
    const out = [];
    if (replay.ghost) {
      const g = ghostAt(replay.ghost, t),
        g2 = ghostAt(replay.ghost, Math.min(replay.t1, t + 0.05));
      if (!g) return out;
      const q = project(track, g.x, g.z);
      const v = g2 ? Math.hypot(g2.x - g.x, g2.z - g.z) / 0.05 : 0;
      replay.spin += (v / 0.34) * (1 / 60);
      const yr = g2 ? angDiff(g.yaw, g2.yaw) / 0.05 : 0;
      out.push({ slot: MAXCARS - 1, s: { ...rs, x: g.x, y: q.y, z: g.z, yaw: g.yaw, steer: Math.max(-0.5, Math.min(0.5, yr * 0.35)), spin: replay.spin }, v });
      return out;
    }
    const F = replay.frames;
    let lo = 0,
      hi = F.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (F[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const A = F[lo],
      B = F[hi];
    const want = A.w ? world.other : world.home;
    if (world.world !== want) setWorld(want);
    const
f = Math.max(0, Math.min(1, (t - A.t) / Math.max(1e-6, B.t - A.t)));
    race.racers.forEach((r, i) => {
      const a = A.a,
        b = B.a,
        o = i * REC;
      if (Number.isNaN(a[o])) return out.push({ slot: slotOf(r), s: null });
      const L = (k) => a[o + k] + (b[o + k] - a[o + k]) * f;
      out.push({
        slot: slotOf(r),
        player: r.player,
        v: Math.hypot(b[o] - a[o], b[o + 2] - a[o + 2]) / Math.max(1e-6, B.t - A.t),
        s: { x: L(0), y: L(1), z: L(2), yaw: a[o + 3] + angDiff(a[o + 3], b[o + 3]) * f, pitch: L(4), roll: L(5), steer: L(6), spin: L(7), slipR: L(8), braking: a[o + 9] > 0.5, boosting: a[o + 10] > 0.5 },
      });
    });
    return out;
  }
  function replayFrame(dt) {
    replay.t += dt;
    if (replay.t > replay.t1) (replay.t = replay.t0), (replay.shot = -1);
    let focus = null,
      speed = 0;
    for (const { slot, s, player, v } of replayStates(replay.t)) {
      const m = meshes[slot];
      m.root.visible = !!s;
      if (!s) {
        wheels.hide(slot);
        continue;
      }
      m.root.position.set(s.x, s.y, s.z);
      m.root.rotation.set(0, s.yaw, 0);
      m.body.rotation.set(s.pitch, 0, s.roll);
      m.root.updateMatrixWorld(true);
      wheels.set(slot, s, m.root);
      m.setBrake(s.braking);
      if (slot === MAXCARS - 1 || player) (focus = s), (speed = v);
    }
    wheels.commit();
    if (!focus) return;
    flames.visible = focus.boosting;
    // Cuts every few seconds: chase, trackside, low front, helicopter.
    const fx_ = Math.sin(focus.yaw),
      fz = Math.cos(focus.yaw);
    if (replay.t > replay.shotEnd || replay.shot < 0) {
      replay.shot = (replay.shot + 1) % 4;
      replay.shotEnd = replay.t + (replay.shot === 1 ? 3.2 : 4);
      if (replay.shot === 1) {
        const q = project(track, focus.x, focus.z);
        const ahead = Math.min(110, 30 + speed * 1.6);
        const side = Math.sign(q.d || 1);
        const p = pointAt(track, q.s + ahead, side * (track.samples[q.i].w + track.samples[q.i].r - 0.5));
        replay.cam.set(p.x, p.y + 1.4, p.z);
      }
    }
    const v = new T.Vector3();
    if (replay.shot === 0) v.set(focus.x - fx_ * 7.5, focus.y + 2.2, focus.z - fz * 7.5);
    else if (replay.shot === 1) v.copy(replay.cam);
    else if (replay.shot === 2) v.set(focus.x + fx_ * 4.6 + fz * 1.4, focus.y + 0.45, focus.z + fz * 4.6 - fx_ * 1.4);
    else v.set(focus.x - fx_ * 16, focus.y + 10, focus.z - fz * 16);
    if (replay.shot === 1 || replay.shotEnd - replay.t > (replay.shot === 1 ? 3.15 : 3.95)) camera.position.copy(v);
    else camera.position.lerp(v, 1 - Math.exp(-dt * 8));
    camera.fov = replay.shot === 1 ? 32 : replay.shot === 3 ? 50 : 55;
    camera.updateProjectionMatrix();
    camera.lookAt(focus.x, focus.y + 0.7, focus.z);
    return focus;
  }

  // ---- Photo mode: freeze, orbit, snap a PNG ----
  const photo = { on: false, yaw: 0.6, pitch: 0.28, dist: 7, back: null, drag: null };
  const photoBar = el("rr-photobar");
  photoBar.hidden = true;
  root.append(photoBar);
  function photoMode(back) {
    photo.on = true;
    photo.back = back;
    photo.dist = rig ? 16 : 7;
    photo.yaw = (race ? race.player.car.yaw : 0) + 2.4;
    replayBar.hidden = true;
    menu.hidden = true;
    hud.hidden = true;
    center.innerHTML = "";
    input.showTouch(false);
    audio.silence();
    photoBar.hidden = false;
    photoBar.innerHTML = `<span>Drag to orbit · wheel or −/+ to zoom</span>`;
    const bb = el("rr-buttons");
    photoBar.append(bb);
    addButton(bb, "−", () => (photo.dist = Math.min(30, photo.dist * 1.2)));
    addButton(bb, "+", () => (photo.dist = Math.max(3, photo.dist / 1.2)));
    addButton(bb, "Snap", snap, true);
    addButton(bb, "Exit", () => {
      photo.on = false;
      photoBar.hidden = true;
      (photo.back ?? showMenu)();
    });
  }
  const canvasEl = renderer.domElement;
  canvasEl.addEventListener("pointerdown", (e) => photo.on && (photo.drag = [e.clientX, e.clientY]));
  window.addEventListener("pointerup", () => (photo.drag = null));
  const onPhotoMove = (e) => {
    if (!photo.on || !photo.drag) return;
    photo.yaw -= (e.clientX - photo.drag[0]) * 0.008;
    photo.pitch = Math.max(-0.05, Math.min(1.3, photo.pitch + (e.clientY - photo.drag[1]) * 0.006));
    photo.drag = [e.clientX, e.clientY];
  };
  window.addEventListener("pointermove", onPhotoMove);
  canvasEl.addEventListener("wheel", (e) => photo.on && (photo.dist = Math.max(3, Math.min(30, photo.dist * (e.deltaY > 0 ? 1.1 : 0.9)))), { passive: true });
  const hero = () => (rig ? rig.root.position : meshes[MAXCARS - 1].root.position);
  function photoCam() {
    const t = hero();
    camera.position.set(t.x + Math.sin(photo.yaw) * Math.cos(photo.pitch) * photo.dist, t.y + 0.6 + Math.sin(photo.pitch) * photo.dist, t.z + Math.cos(photo.yaw) * Math.cos(photo.pitch) * photo.dist);
    camera.fov = 40;
    camera.updateProjectionMatrix();
    camera.lookAt(t.x, t.y + 0.6, t.z);
  }
  function snap() {
    photoCam();
    if (post) post.render(scene, { speed: 0, fringe: 0 });
    else renderer.render(scene, camera);
    const a = document.createElement("a");
    a.href = renderer.domElement.toDataURL("image/png");
    a.download = `rift-runner-${trackId.replace(":", "-")}.png`;
    a.click();
    flash("SAVED", "lap", 1000);
    lastSnap = a.href.length;
  }
  let lastSnap = 0;

  // ---- Rear-view mirror ----
  // A second, small render of what is behind the car, drawn into the HUD frame (.rr-mirror) and flipped like a real mirror.
  // HDR target + a tone-mapped quad, so it matches the main picture. Medium and up (or forced on in Settings).
  function makeMirror(frame = H.mirror, opt = {}) {
    const cam = new T.PerspectiveCamera(opt.fov ?? 52, 4, 0.5, opt.far ?? 600);
    const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true });
    const map = target.texture;
    map.repeat.x = -1;
    map.offset.x = 1;
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map, depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    const over = new T.Scene();
    over.add(quad);
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const rect = { x: 0, y: 0, w: 0, h: 0 };
    const inset = opt.inset ?? 3;
    let n = 0;
    return {
      cam,
      measure() {
        const r = frame.getBoundingClientRect(),
          o = root.getBoundingClientRect();
        rect.x = r.left - o.left + inset;
        rect.w = Math.max(0, r.width - inset * 2);
        rect.h = Math.max(0, r.height - inset * 2);
        rect.y = o.height - (r.top - o.top) - r.height + inset; // WebGL viewport y is from the bottom
        const k = opt.scale ?? Math.min(ratio, 1.5);
        target.setSize(Math.max(4, Math.round(rect.w * k)), Math.max(4, Math.round(rect.h * k)));
        cam.aspect = rect.w / Math.max(1, rect.h);
        cam.updateProjectionMatrix();
      },
      /** The rear-view mirror on the HUD: refreshed every few frames, shown every frame. */
      draw(c) {
        if (rect.w < 8) this.measure();
        if (rect.w < 8) return;
        // The mirror is a second render of the scene: Medium refreshes it every third frame, High and Ultra every other.
        if (n++ % (tier < 2 ? 3 : 2)) return this.blit();
        const fx = Math.sin(c.yaw),
          fz = Math.cos(c.yaw);
        // Clear of the tail (the real car body runs past 2.7 m behind its centre), so the mirror shows the road and
        // whoever is chasing, not the inside of the bodywork.
        if (rig) {
          // a truck's west-coast mirror: off the cab's left door, looking back down the side of the trailer
          const nx = fz,
            nz = -fx,
            tr = race.mode?.trailer,
            ty = tr ? tr.yaw : c.yaw;
          cam.position.set(c.x + fx * 0.6 + nx * 1.75, c.y + 2.7, c.z + fz * 0.6 + nz * 1.75);
          cam.lookAt(c.x - Math.sin(ty) * 40 + nx * 3.2, c.y + 1.2, c.z - Math.cos(ty) * 40 + nz * 3.2);
        } else {
          cam.position.set(c.x - fx * 4.2, c.y + 1.5, c.z - fz * 4.2);
          cam.lookAt(c.x - fx * 40, c.y + 1.0, c.z - fz * 40);
        }
        this.render();
        this.blit();
      },
      /** Render the scene from `cam` into the mirror (reusing this frame's shadow map). */
      render() {
        if (rect.w < 8) this.measure();
        if (rect.w < 8) return;
        const auto = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, cam);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = auto;
      },
      blit() {
        if (rect.w < 8) return;
        const clear = renderer.autoClear;
        renderer.autoClear = false;
        renderer.setViewport(rect.x, rect.y, rect.w, rect.h);
        renderer.render(over, ortho);
        const sz = renderer.getSize(new T.Vector2());
        renderer.setViewport(0, 0, sz.x, sz.y);
        renderer.autoClear = clear;
      },
      dispose() {
        target.dispose();
        quad.geometry.dispose();
        quad.material.dispose();
      },
    };
  }
  // Long Haul's door mirrors in the driver's seat view: two small renders from the real mirror positions, looking back
  // down the trailer's sides. Only one of the two is refreshed on any frame (Low: one every third frame, at a low
  // resolution and a short view distance), so Low adds about a third of a small render per frame.
  let cabTick = 0;
  function drawCabMirrors(c) {
    if (!cabMirrors) {
      cabMirrors = [1, -1].map((side) => {
        const mm = makeMirror(side > 0 ? H.cabL : H.cabR, { fov: 46, far: tier < 1 ? 260 : 700, scale: tier < 1 ? 0.75 : Math.min(ratio, 1.25), inset: 4 });
        mm.side = side;
        mm.measure();
        return mm;
      });
    }
    const every = (tier < 1 ? 3 : tier < 2 ? 2 : 1) * (slow.noMirror ? 2 : 1);
    if (cabTick++ % every === 0) {
      const mm = cabMirrors[Math.floor(cabTick / every) % 2],
        fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw),
        out = mm.side * 6.5; // aimed ~9 degrees outboard, so the trailer's side runs down the inner edge
      cockpit.mirror(mm.side, mm.cam.position);
      mm.cam.lookAt(mm.cam.position.x - fx * 40 + fz * out, c.y + 1.1, mm.cam.position.z - fz * 40 - fx * out);
      mm.render();
    }
    for (const mm of cabMirrors) mm.blit();
  }
  const mirrorWanted = () =>
    !!race &&
    !photo.on &&
    (mode === "race" || mode === "trial") &&
    race.phase !== "countdown" &&
    !lookingBack() &&
    (prefs.mirror === "on" || (prefs.mirror === "auto" && modeKind === "getaway" && tier >= 1 && !slow.noMirror));

  // ---- Camera ----
  let camYaw = 0,
    fov = 60,
    shake = 0;
  const look = new T.Vector3();
  function snapCamera() {
    const c = race.player.car;
    camYaw = c.yaw;
    const k = rig ? 2.3 : 1;
    camera.position.set(c.x - Math.sin(c.yaw) * 7 * k, c.y + 2.4 * k, c.z - Math.cos(c.yaw) * 7 * k);
    look.set(c.x, c.y + 1 * k, c.z);
  }
  let wasBack = false;
  // ---- Presentation: a sweep around the car during the countdown, a trackside shot in slow motion at the finish.
  // Camera and real-time pacing only: the race itself is stepped exactly the same (finish times are race clock).
  const cine = { on: false, t: 0, pos: new T.Vector3(), drv: null };
  function startFinishCine() {
    const c = race.player.car,
      fx = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);
    const side = (race.player.car.track?.d ?? 0) > 0 ? -1 : 1; // stand on the roomier side of the road
    cine.on = true;
    cine.t = 0;
    cine.pos.set(c.x + fx * 26 + fz * side * 7.5, c.y + 1.3, c.z + fz * 26 - fx * side * 7.5);
    cine.drv ??= makeDriver({ pace: 0.7, lane: 0 });
    root.classList.add("rr-cine");
  }
  function stopFinishCine() {
    if (!cine.on) return;
    cine.on = false;
    root.classList.remove("rr-cine");
  }
  /** Real-time multiplier for the race step (slow motion right after the finish line, back to full speed in ~2 s). */
  const timeScale = () => (cine.on ? 0.28 + 0.72 * Math.min(1, Math.max(0, (cine.t - 0.9) / 1.4)) : 1);
  function introCam(dt, c) {
    // Countdown runs from -RACE.countdown to 0: swing from a low front three-quarter to the chase position.
    const k = Math.min(1, Math.max(0, (race.clock + RACE.countdown) / RACE.countdown));
    if (k >= 0.97) return false;
    const e = k * k * (3 - 2 * k);
    const big = rig ? 2.6 : 1;
    const a = c.yaw + Math.PI * (0.8 - 0.8 * e) + Math.sin(k * 3) * 0.05,
      dist = (6.8 - 0.9 * e) * big,
      h = (0.7 + 1.25 * e) * big;
    camera.position.set(c.x - Math.sin(a) * dist, c.y + h, c.z - Math.cos(a) * dist);
    look.set(c.x, c.y + 0.75 * big, c.z);
    camYaw = c.yaw;
    fov = 46 + 12 * e;
    camera.fov = fov;
    camera.lookAt(look);
    if (camera.view?.enabled) (viewShift = 0), camera.clearViewOffset();
    camera.updateProjectionMatrix();
    return true;
  }
  function finishCam(dt, c) {
    camera.position.copy(cine.pos);
    look.lerp(new T.Vector3(c.x, c.y + 0.7, c.z), 1 - Math.exp(-dt * 12));
    fov += (34 - fov) * (1 - Math.exp(-dt * 3));
    camera.fov = fov;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }
  function chase(dt) {
    const c = race.player.car,
      speed = Math.hypot(c.u, c.v);
    if (race.phase === "countdown" && !gpNet && !(rig && camMode === 2) && introCam(dt, c)) return;
    if (cine.on) {
      cine.t += dt;
      if (cine.t > 2.5) {
        stopFinishCine();
        snapCamera();
      } else return finishCam(dt, c);
    }
    const back = lookingBack();
    H.rear.hidden = !back;
    H.look.classList.toggle("on", back);
    if (back) {
      // Look back: the camera sits ahead of the car looking over it at whatever is behind (an instant cut).
      const fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw);
      const hood = camMode === 2 && !rig;
      const ahead = rig ? 9 : hood ? -0.6 : 6.4,
        up = rig ? 5.2 : hood ? 1.15 : 2.2;
      const p = new T.Vector3(c.x + fx * ahead, c.y + up, c.z + fz * ahead);
      const t = new T.Vector3(c.x - fx * (rig ? 34 : 22), c.y + (hood ? 0.9 : 0.6), c.z - fz * (rig ? 34 : 22));
      if (!wasBack) camera.position.copy(p);
      else camera.position.lerp(p, 1 - Math.exp(-dt * 20));
      look.copy(t);
      const ground = project(race.track, camera.position.x, camera.position.z, c.hint).y;
      camera.position.y = Math.max(camera.position.y, ground + 0.9);
      fov += (62 - fov) * (1 - Math.exp(-dt * 6));
      camera.fov = fov;
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      wasBack = true;
      return;
    }
    if (wasBack) {
      wasBack = false;
      snapCamera();
    }
    const vh = speed > 4 ? Math.atan2(c.vx, c.vz) : c.yaw;
    const want = c.yaw + angDiff(c.yaw, vh) * 0.45;
    camYaw += angDiff(camYaw, want) * (1 - Math.exp(-dt * (rig ? 3 : 5.5)));
    const sy = Math.sin(camYaw),
      cy = Math.cos(camYaw);
    let p, t;
    if (camMode === 2 && rig) {
      // The driver's seat: fixed to the cab (it pitches and rolls with it), over the long hood.
      cockpit.eye(camera.position);
      cockpit.lookAt(look);
      fov = camera.aspect > 1.9 ? 60 : 64;
      camera.fov = fov;
      camera.lookAt(look);
      if (camera.view?.enabled) (viewShift = 0), camera.clearViewOffset();
      camera.updateProjectionMatrix();
      return;
    } else if (rig) {
      // Rig chase: high and far enough back to see the whole trailer swing through a bend.
      const far = camMode === 1;
      const dist = (far ? 31 : 24) + speed * 0.06,
        h = (far ? 10.5 : 7.8) + speed * 0.012;
      p = new T.Vector3(c.x - sy * dist, c.y + h, c.z - cy * dist);
      t = new T.Vector3(c.x + sy * 9, c.y + 2.6, c.z + cy * 9);
      camera.position.lerp(p, 1 - Math.exp(-dt * 6));
      look.lerp(t, 1 - Math.exp(-dt * 10));
      const ground = project(race.track, camera.position.x, camera.position.z, c.hint).y;
      camera.position.y = Math.max(camera.position.y, ground + 1.5);
    } else if (camMode === 2) {
      // Hood camera.
      const fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw);
      p = new T.Vector3(c.x + fx * 0.35, c.y + 1.08, c.z + fz * 0.35);
      t = new T.Vector3(c.x + fx * 30, c.y + 0.8, c.z + fz * 30);
      camera.position.copy(p);
      look.copy(t);
    } else {
      const far = camMode === 1;
      const dist = (far ? 8.6 : 5.9) + speed * 0.028,
        h = (far ? 3.1 : 1.95) + speed * 0.005;
      p = new T.Vector3(c.x - sy * dist, c.y + h, c.z - cy * dist);
      t = new T.Vector3(c.x + sy * 3.5, c.y + 0.95, c.z + cy * 3.5);
      camera.position.lerp(p, 1 - Math.exp(-dt * 14));
      look.lerp(t, 1 - Math.exp(-dt * 18));
      const ground = project(race.track, camera.position.x, camera.position.z, c.hint).y;
      camera.position.y = Math.max(camera.position.y, ground + 0.9);
    }
    const boostK = c.boosting ? 1 : 0;
    fov += ((rig ? 56 + Math.min(10, speed * 0.12) : 58 + Math.min(22, speed * 0.24)) + boostK * 9 - fov) * (1 - Math.exp(-dt * 4));
    camera.fov = fov;
    shake *= Math.exp(-dt * 6);
    const k = c.surface === "kerb" && speed > 8 ? 0.15 : 0;
    const s = (shake + k) * 0.12 + (c.boosting ? 0.02 : 0);
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camera.lookAt(look);
    if (camera.view?.enabled) (viewShift = 0), camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  // Menu framing: the garage docks on the right, so the car slides left of centre (a projection offset, so the
  // orbit itself is unchanged); everywhere else the car stays centred.
  let viewShift = 0;
  function orbitCam(dt, target) {
    orbit += dt * 0.12;
    const panel = menu.hidden ? null : menu.firstElementChild;
    const docked = !!panel?.classList.contains("rr-garage") && innerWidth >= 760;
    const r = rig ? 17 : 6.4,
      lift = rig ? 3.4 : 1.25;
    camera.position.set(target.x + Math.sin(orbit) * r, target.y + lift + Math.sin(orbit * 0.7) * 0.35 * (rig ? 3 : 1), target.z + Math.cos(orbit) * r);
    camera.fov = 38;
    viewShift += ((docked ? 0.15 : 0) - viewShift) * Math.min(1, dt * 6);
    const w = root.clientWidth || innerWidth,
      h = root.clientHeight || innerHeight;
    if (Math.abs(viewShift) > 0.002) camera.setViewOffset(w, h, viewShift * w, 0, w, h);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (rig) camera.lookAt(target.x - Math.sin(rig.root.rotation.y) * 4, target.y + 1.6, target.z - Math.cos(rig.root.rotation.y) * 4);
    else camera.lookAt(target.x, target.y + 0.6, target.z);
  }

  // ---- Minimap ----
  const mapBase = document.createElement("canvas");
  mapBase.width = mapBase.height = 200;
  let mapXf = null;
  function drawMapBase() {
    const S = track.samples;
    let a = Infinity,
      b = -Infinity,
      c = Infinity,
      d = -Infinity;
    for (const o of S) (a = Math.min(a, o.x)), (b = Math.max(b, o.x)), (c = Math.min(c, o.z)), (d = Math.max(d, o.z));
    const sc = 176 / Math.max(b - a, d - c);
    mapXf = (x, z) => [100 + (x - (a + b) / 2) * sc * -1, 100 - (z - (c + d) / 2) * sc];
    const g = mapBase.getContext("2d");
    g.clearRect(0, 0, 200, 200);
    g.lineJoin = "round";
    for (const [w, col] of [[9, "rgba(0,0,0,.55)"], [4.5, "rgba(255,255,255,.92)"]]) {
      g.beginPath();
      S.forEach((o, i) => {
        if (i % 4) return;
        const [x, y] = mapXf(o.x, o.z);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.closePath();
      g.lineWidth = w;
      g.strokeStyle = col;
      g.stroke();
    }
    if (race?.mode?.zones) {
      g.lineWidth = 5;
      g.strokeStyle = "#ffd23d";
      for (const z of race.mode.zones) {
        g.beginPath();
        for (let s = z.s0; s <= z.s1; s += track.step * 2) {
          const o = S[Math.floor(s / track.step) % S.length];
          const [x, y] = mapXf(o.x, o.z);
          s === z.s0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    if (race?.mode?.kind === "haul") {
      const m = race.mode,
        target = m.jobs[m.job]?.to ?? -1;
      m.stops.forEach((st, k) => {
        const o = S[Math.round(st.s / track.step) % S.length];
        const [x, y] = mapXf(o.x, o.z);
        g.beginPath();
        g.arc(x, y, k === target ? 7 : 4.5, 0, Math.PI * 2);
        g.fillStyle = k === target ? "#ffc21a" : "#6fb3ff";
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "#000";
        g.stroke();
      });
      return;
    }
    const [sx, sy] = mapXf(S[0].x, S[0].z);
    g.fillStyle = "#ff3b1f";
    g.fillRect(sx - 6, sy - 2, 12, 4);
  }
  function drawMap() {
    const g = H.map.getContext("2d");
    g.clearRect(0, 0, 200, 200);
    g.drawImage(mapBase, 0, 0);
    if (gpNet)
      for (const o of ghosts.field) {
        const [x, y] = mapXf(o.x, o.z);
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fillStyle = "#" + o.color.toString(16).padStart(6, "0");
        g.globalAlpha = 0.8;
        g.fill();
        g.globalAlpha = 1;
      }
    for (const r of race.racers) {
      if (r.out !== null) continue;
      const [x, y] = mapXf(r.car.x, r.car.z);
      g.beginPath();
      g.arc(x, y, r.player ? 6 : 4.5, 0, Math.PI * 2);
      g.fillStyle = r.player ? "#ff3b1f" : "#" + r.color.toString(16).padStart(6, "0");
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "#000";
      g.stroke();
    }
  }

  // ---- Frame ----
  const contacts = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const RIG_WHEELS = [[1.03, 1.7], [-1.03, 1.7], [0.92, -2.1], [-0.92, -2.1]];
  function placeCar(r, dt) {
    if (rig && r.player) {
      const c = r.car;
      rig.update(c, race.mode?.trailer, groundAt);
      rig.setBrake(c.braking || (c.u < 0.3 && c.u > -0.3 && race.phase !== "countdown"));
      RIG_WHEELS.forEach(([x, z], i) => contacts[i].set(x, 0, z).applyMatrix4(rig.root.matrixWorld));
      fx.car(MAXCARS - 1, c, contacts, dt, true);
      return;
    }
    const m = meshOf(r),
      c = r.car;
    m.root.position.set(c.x, c.y, c.z);
    m.root.rotation.set(0, c.yaw, 0);
    m.body.rotation.set(c.pitch, 0, c.roll);
    m.root.updateMatrixWorld(true);
    wheels.set(slotOf(r), c, m.root);
    m.setBrake(c.braking);
    WHEELS.forEach((w, i) => contacts[i].set(w.x, 0, w.z).applyMatrix4(m.root.matrixWorld));
    const near = (c.x - camera.position.x) ** 2 + (c.z - camera.position.z) ** 2 < 120 * 120;
    fx.car(slotOf(r), c, contacts, dt, near);
  }
  let autopilot = null; // dev/test only: the AI drives the player's car in real time
  let lastSpeed = 0,
    camFlash = 0; // a speed camera's white flash (seconds left)
  let hudNext = 0,
    clock = 0,
    previous = 0,
    avg = 1 / 60,
    ratio = 1;
  const RATIOS = touchFirst ? [1, 1.2, 1.5, 2] : [1, 1.25, 1.5, 2];
  const maxRatio = () => Math.min(window.devicePixelRatio || 1, RATIOS[tier]);
  function resize() {
    const w = root.clientWidth || innerWidth,
      h = root.clientHeight || innerHeight;
    ratio = Math.min(ratio, maxRatio()) || maxRatio();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    post?.resize(w, h, ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fx?.resize(h * ratio);
    mirror?.measure();
    cabMirrors?.forEach((mm) => mm.measure());
  }
  ratio = maxRatio();
  const onResize = () => resize();
  window.addEventListener("resize", onResize);

  // ---- Running slow: lighten the load mid-race, one step at a time, and remember it for next time ----
  const slow = { t: 0, step: 0, noMirror: false, civFar: 420, told: false };
  const racing = () => !!race && (mode === "race" || mode === "trial" || mode === "gp") && race.phase !== "countdown";
  function lighten() {
    slow.t = 0;
    avg = 1 / 60;
    const steps = [
      () => mirrorWanted() && (slow.noMirror = true), // the rear mirror (a second render of the scene)
      () => !!post && (post.dispose(), (post = null), true), // bloom, speed blur, grade
      () => {
        if (!renderer.shadowMap.enabled) return false; // shadows (materials rebuild once)
        renderer.shadowMap.enabled = false;
        scene.traverse((o) => {
          if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true;
        });
        return true;
      },
      () => slow.civFar > 220 && !!(slow.civFar = 220), // fewer far-away traffic cars
    ];
    let did = false;
    while (!did && slow.step < steps.length) did = steps[slow.step++]();
    if (!did) return;
    if (!slow.told) flash("GRAPHICS LOWERED TO KEEP IT SMOOTH", "warn", 1800);
    slow.told = true;
    // Start the next session one tier lower (only when the player has not picked a quality in Settings).
    if (prefs.quality === undefined && prefs.autoTier === undefined && tier > 0 && slow.step >= 2) {
      prefs.autoTier = tier - 1;
      save(data);
    }
  }

  function frame(ms) {
    if (!alive) return;
    requestAnimationFrame(frame);
    const real = previous ? (ms - previous) / 1000 : 1 / 60;
    previous = ms;
    const dt = Math.min(0.1, real);
    clock += dt;
    if (!world) return;
    renderer.info.reset();
    let speedFx = 0,
      fringe = 0;
    world.update(dt);
    riftPulse = Math.max(0, riftPulse - dt);
    if (photo.on) photoCam();
    else if (mode === "replay") {
      const f = replayFrame(dt);
      if (f) speedFx = f.boosting ? 0.5 : 0;
    } else if (race && (mode === "race" || mode === "trial" || mode === "results" || mode === "gp" || mode === "gpdone")) {
      if (!paused) {
        const coast = mode === "results" || mode === "gpdone";
        const p = race.player;
        let inp = coast
          ? { throttle: 0, brake: p.car.u > 0.5 ? 0.3 : 0, steer: 0, handbrake: false, boost: false }
          : autopilot && race.phase !== "countdown"
            ? modeKind === "haul"
              ? haulPilot(race, autopilot)
              : { ...drive(autopilot, p.car, p.progress, race.track, [], 0), boost: p.car.boost > 0.9 }
            : cine.on
              ? { ...drive(cine.drv, p.car, p.progress, race.track, [], 0), boost: false }
              : input.read();
        if (modeKind === "haul" && !coast && !autopilot && !cine.on) inp = lastAid = haulAids(race, inp, aids(), aidMem);
        handle(stepRace(race, inp, dt * timeScale()));
        if (mode !== "results" && mode !== "gpdone") recordFrame();
      }
      for (const r of race.racers) if (r.out === null) placeCar(r, dt);
      if (modeKind === "bomb") {
        const h = race.mode.holder === null ? null : race.racers[race.mode.holder];
        bombMark.visible = !!h;
        if (h) {
          bombMark.position.set(h.car.x, h.car.y + 1.9 + Math.sin(clock * 6) * 0.08, h.car.z);
          const blink = race.mode.fuse < 5 ? (Math.sin(clock * (30 - race.mode.fuse * 4)) > 0 ? 1 : 0.2) : 1;
          bombMat.color.setRGB(4 * blink, 0.25 * blink, 0.1 * blink);
        }
      }
      wheels.commit();
      const pc = race.player.car,
        speed = Math.hypot(pc.u, pc.v);
      if (gpNet) {
        ghosts.render(race.clock - (gv?.ghostDelay ?? 0.35), camera, pc);
        gpUpload();
      }
      stats.top = Math.max(stats.top, speed);
      if (rig) haulFrame(pc, speed);
      if (!paused && mode !== "results" && mode !== "gpdone" && race.phase !== "countdown") {
        if (pc.gear > lastGear && pc.throttle > 0.5) rig ? audio.hiss(0.25) : audio.shift();
        if (rig) {
          // Air brakes sigh once the rig comes to a stop after braking.
          const stopped = speed < 0.4;
          if (stopped && !haulCue.stopped && lastSpeed > 3) audio.hiss(0.8);
          haulCue.stopped = stopped;
        }
        const lift = !rig && lastThrottle > 0.8 && pc.throttle < 0.1 && pc.rpm > 5200;
        if (lift && Math.random() < 0.7) {
          audio.backfire(2 + ((Math.random() * 3) | 0));
          backfireFlash = 0.12;
        }
        if (pc.surface === "kerb" && speed > 8 && clock > kerbBuzz) {
          input.buzz(10);
          kerbBuzz = clock + 0.12;
        }
        if (tiltCheck && race.clock > tiltCheck) {
          tiltCheck = 0;
          if (prefs.steer === "tilt" && input.touch && !input.tiltState().seen) fallbackToPad("No tilt readings");
        }
      }
      lastGear = pc.gear;
      lastThrottle = pc.throttle;
      lastSpeed = speed;
      if (beacon && race.mode?.kind === "haul") {
        beacon.update(dt, race.mode.near);
        if (race.mode.over) beacon.set(track, null);
      }
      if (camFlash > 0) {
        camFlash = Math.max(0, camFlash - dt);
        root.style.setProperty("--camflash", (camFlash / 0.35).toFixed(2));
        root.classList.toggle("rr-camflash", camFlash > 0);
      }
      backfireFlash = Math.max(0, backfireFlash - dt);
      flames.visible = pc.boosting || backfireFlash > 0;
      if (pc.boosting) flames.children.forEach((f, i) => (f.scale.z = (i % 2 ? 0.6 : 1) * (0.8 + Math.random() * 0.5)));
      // Ghost car.
      const gp = race.ghost && race.phase !== "countdown" ? ghostAt(race.ghost, lapClock(race)) : null;
      ghostMesh.visible = !!gp && mode === "trial";
      if (gp) {
        const q = project(race.track, gp.x, gp.z);
        ghostMesh.position.set(gp.x, q.y, gp.z);
        ghostMesh.rotation.set(0, gp.yaw, 0);
      }
      if (mode === "results" || mode === "gpdone") orbitCam(dt, rig ? rig.root.position : meshOf(race.player).root.position);
      else chase(dt);
      speedFx = Math.max(0, (speed - 30) / 45) * 0.9 + (pc.boosting ? 0.6 : 0);
      fringe = pc.boosting ? 1 : 0;
      // Audio: nearest rival for the pack sound.
      let nd = 999,
        nr = 0;
      for (const r of race.racers)
        if (!r.player) {
          const d = Math.hypot(r.car.x - pc.x, r.car.z - pc.z);
          if (d < nd) (nd = d), (nr = r.car.rpm);
        }
      if (gpNet) for (const g of ghosts.field) if (g.d < nd * nd) (nd = Math.sqrt(g.d)), (nr = 5200);
      audio.update({ diesel: !!rig, beeper: !!rig && pc.u < -0.4 && !paused && mode === "race", rpm: pc.rpm, throttle: race.phase === "countdown" ? input.read().throttle : pc.throttle, slip: Math.max(pc.slipR, pc.slipF), speed, boost: pc.boosting, kerb: pc.surface === "kerb" && speed > 6, packDist: nd, packRpm: nr, siren: modeKind === "getaway" && race.phase !== "countdown" ? Math.max(0, Math.min(1, 1.25 - nd / 160)) : 0, live: !paused && mode !== "results" && mode !== "gpdone" });
      if (!paused && mode !== "results" && mode !== "gpdone" && clock >= hudNext && modeKind) modeHud();
      if (!paused && mode !== "results" && mode !== "gpdone" && clock >= hudNext) {
        hudNext = clock + 0.05;
        hudUpdate(pc, speed);
      }
      // Live drift meter.
      H.drift.classList.toggle("on", pc.drift.on && pc.drift.combo > 2);
      if (pc.drift.on) H.driftN.textContent = Math.round(pc.drift.combo);
    } else {
      orbitCam(dt, hero());
      if (gpNet && ghosts) ghosts.hide();
    }
    // City: civilian cars and traffic lights (replays play back the recorded traffic).
    if (civ) civ.update(mode === "replay" ? replayTraffic(replay.t) : race && mode !== "menu" ? race.traffic : null, camera, slow.civFar);
    world.city?.update(race && mode !== "replay" && mode !== "menu" ? race.clock : clock);
    // Police light bars: red and blue alternate in quick double flashes.
    if (modeKind === "getaway" && bars.length) {
      const ph = (clock * 2.6) % 1,
        a = ph < 0.5 ? (ph % 0.25 < 0.12 ? 1 : 0.15) : 0.12,
        b = ph >= 0.5 ? (ph % 0.25 < 0.12 ? 1 : 0.15) : 0.12;
      for (const br of bars) {
        br.red.material.color.setRGB(5 * a, 0.2 * a, 0.15 * a);
        br.blue.material.color.setRGB(0.2 * b, 0.6 * b, 6 * b);
      }
    }
    fx.update(dt, scene.fog ? { color: scene.fog.color, density: scene.fog.density } : null);
    world.cull(camera.position);
    // Shadows follow the camera target.
    const focus = race && mode !== "replay" ? race.player.car : hero();
    world.sun.target.position.set(focus.x, focus.y ?? 0, focus.z);
    world.sun.position.copy(world.sun.target.position).addScaledVector(world.sunDir, 300);
    fringe = Math.max(fringe, riftPulse * 3);
    const cabOn = !!cockpit && !!race && mode === "race" && camMode === 2 && !photo.on && !lookingBack() && race.mode?.kind === "haul";
    if (cockpit) cockpit.visible = cabOn;
    if (post) post.render(scene, { speed: speedFx, fringe });
    else renderer.render(scene, camera);
    const showMirror = mirrorWanted();
    if (showMirror && !mirror) {
      mirror = makeMirror();
      mirror.measure();
    }
    if (H.mirror.hidden === showMirror) {
      H.mirror.hidden = !showMirror;
      hud.classList.toggle("mirror", showMirror);
      if (showMirror) mirror.measure();
    }
    if (showMirror) mirror.draw(race.player.car);
    if (H.cabL.hidden === cabOn) {
      H.cabL.hidden = H.cabR.hidden = !cabOn;
      hud.classList.toggle("cab", cabOn);
      cabMirrors?.forEach((mm) => mm.measure());
    }
    if (cabOn) drawCabMirrors(race.player.car);
    // Dynamic resolution: keep the frame rate up on weak GPUs. When even the lowest resolution is too slow in a race,
    // step the graphics down (see lighten()).
    avg = avg * 0.95 + real * 0.05;
    if (forced < 0 && clock > 4) {
      if (avg > 1 / 40 && ratio > 0.6) {
        ratio = Math.max(0.6, ratio - 0.05);
        resize();
        avg = 1 / 60;
      } else if (avg > 1 / 36 && ratio <= 0.61 && racing() && !paused) {
        slow.t += real;
        if (slow.t > 2.5) lighten();
      } else if (avg < 1 / 58 && ratio < maxRatio() - 0.01 && Math.random() < 0.01) {
        ratio = Math.min(maxRatio(), ratio + 0.05);
        resize();
      }
    }
    if (!perfBox.hidden && Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) {
      const i = renderer.info.render;
      perfBox.textContent = `${Math.round(1 / avg)} fps  ${(avg * 1000).toFixed(1)} ms\ndraws ${i.calls}  tris ${(i.triangles / 1000).toFixed(0)}k\n${TIERS[tier]} @${ratio.toFixed(2)}x`;
    }
  }

  // Long Haul, every frame: the dash phone and the gauges in the cab.
  function haulFrame(pc, speed) {
    const m = race.mode;
    if (m?.kind !== "haul") return;
    if (clock >= navNext || !nav) {
      navNext = clock + 0.1;
      nav = haulNav(race);
    }
    const j = m.jobs[m.job],
      o = pc.track ? race.track.samples[pc.track.i] : null,
      lim = o ? limitAt(o) : HAUL.limitRoad,
      left = timeLeft(race);
    gps.update(race, nav, { to: j ? m.stops[j.to].name : "Shift done", bayS: j ? m.stops[j.to].s : 0, speed, limit: lim, timeLeft: left, late: !!j && left < 0, cond: m.cond, lightAt: (jn) => lightAt(jn, race.clock).route }, clock);
    if (cockpit?.visible) {
      const kmh = prefs.units === "kmh";
      cockpit.update(pc.steer, { speed: Math.round(kmh ? speed * 3.6 : speed * 2.237), unit: kmh ? "KM/H" : "MPH", gear: pc.u < -0.5 ? "R" : speed < 0.5 ? "N" : String(pc.gear), rpm: pc.rpm, rev: (pc.rpm - 600) / 1500, cond: m.cond, over: speed * 3.6 > lim + HAUL.camTolerance, brake: (lastAid?.brake ?? 0) > 0.05, cruise: lastAid?.cruiseAt != null }, clock);
    }
  }

  function hudUpdate(c, speed) {
    const p = race.player;
    const v = prefs.units === "kmh" ? speed * 3.6 : speed * 2.237;
    H.spd.textContent = Math.round(v);
    H.gear.textContent = c.u < -0.5 ? "R" : speed < 0.5 ? "N" : c.gear;
    const rev = rig ? Math.max(0, Math.min(1, (c.rpm - 600) / 1500)) : Math.max(0, Math.min(1, (c.rpm - 900) / 6900));
    if (rig && c.track) {
      const lim = limitAt(race.track.samples[c.track.i]);
      const shown = prefs.units === "kmh" ? lim : Math.round((lim * 0.621) / 5) * 5;
      if (H.limitN.textContent !== String(shown)) H.limitN.textContent = shown;
      H.limit.classList.toggle("over", speed * 3.6 > lim + HAUL.camTolerance);
    }
    H.arc.style.strokeDashoffset = String(arcLen * (1 - rev));
    H.arc.classList.toggle("red", rev > 0.9);
    H.boost.style.width = (c.boost / BOOST.max) * 100 + "%";
    H.boostBox.classList.toggle("on", c.boosting);
    H.boostBox.classList.toggle("full", c.boost > 0.98);
    H.pos.textContent = gpNet ? gpPlace() : placeOf(race, p);
    H.lap.textContent = Math.min(race.laps, p.lap + 1);
    H.time.textContent = fmt(race.phase === "countdown" ? 0 : modeKind ? Math.max(0, race.clock) : lapClock(race));
    drawMap();
  }

  const raf = requestAnimationFrame(frame);
  init().catch((err) => {
    console.error(err);
    loading.innerHTML = `<div class="rr-logo">RIFT<b>RUNNER</b></div><p>Could not start the 3D engine. Turn on hardware acceleration (WebGL 2) and reload.</p><a class="rr-back" href="/arcade">← Arcade</a>`;
  });

  let simBot = null; // dev hook: one driver per race, so its lane memory carries across sim() calls
  if (process.env.NODE_ENV !== "production")
    window.__rift = {
      get race() {
        return race;
      },
      get mode() {
        return mode;
      },
      begin,
      showMenu,
      stats: () => ({ ...renderer.info.render, ratio, tier, slow: slow.step, post: !!post, shadows: renderer.shadowMap.enabled }),
      ready: () => !!world,
      ghostVisible: () => !!ghostMesh?.visible,
      tilt: () => input.tiltState(),
      haul: () => (race?.mode?.kind === "haul" ? { ...haulSummary(race.mode), job: race.mode.job, phase: race.mode.phase, cond: race.mode.cond, near: race.mode.near, rig: !!rig, rigVisible: !!rig?.visible, desert, track: trackId } : { rig: !!rig, desert, track: trackId }),
      haulGo,
      // the driver's seat view: cockpit, door mirrors, dash phone
      cab: () => ({ cam: camMode, cockpit: !!cockpit?.visible, mirrors: !H.cabL.hidden, mirrorsMade: !!cabMirrors, gps: gps.shown, nav: nav ? { ...nav } : null, aid: lastAid ? { steer: lastAid.steer, throttle: lastAid.throttle, brake: lastAid.brake, cruiseAt: lastAid.cruiseAt ?? null } : null, prefs: { haulCam: prefs.haulCam, steerHelp: prefs.steerHelp, cruise: prefs.cruise, voice: prefs.voice } }),
      modeState: () => (race?.mode ? { kind: race.mode.kind, over: race.mode.over, win: race.mode.win, score: race.mode.score, holder: race.mode.holder ?? null, heat: race.mode.heat ?? null, out: race.racers.filter((r) => r.out !== null).length } : null),
      modes: modesMenu,
      tracks: trackMenu,
      garage,
      world: (name) => (name ? setWorld(name) : { world: world.world, home: world.home, night: world.night, buildings: world.buildings, track: trackId, body: body() }),
      replay: () => ({ on: replay.on, frames: replay.frames.length, window: bestLapWindow(), shot: replay.shot, t: replay.t }),
      startReplay,
      photo: () => ({ on: photo.on, snap: lastSnap }),
      traffic: () => {
        const tf = race?.traffic;
        return {
          city: !!world?.city,
          cars: tf ? tf.cars.filter((c) => !c.gone).length : 0,
          moving: tf ? tf.cars.filter((c) => !c.gone && c.v > 1).length : 0,
          wrecks: tf ? tf.cars.filter((c) => !c.gone && c.wreck).length : 0,
          junctions: tf?.j.length ?? 0,
          reds: tf?.redRuns ?? 0,
          crashes: tf?.crashes ?? 0,
          signals: world?.city?.junctions?.length ?? 0,
          buildings: world?.city?.buildings ?? 0,
          parked: world?.city?.parked?.length ?? 0,
        };
      },
      look: (on) => {
        if (on !== undefined) lookToggle = !!on;
        return { on: lookingBack(), rear: !H.rear.hidden, button: !H.look.hidden };
      },
      mirror: () => ({ shown: !H.mirror.hidden, made: !!mirror, pref: prefs.mirror }),
      setPref: (k, v) => {
        prefs[k] = v;
        save(data);
      },
      photoMode,
      snap,
      career: () => ({ ...data.stats }),
      tour: () => ({ stars: { ...data.tour }, event: tourEv?.id ?? null, laps: race?.laps ?? null, cine: cine.on, track: trackId }),
      setTour(t) {
        data.tour = { ...t };
        save(data);
      },
      setCareer(st) {
        data.stats = { ...emptyStats(), ...st };
        save(data);
      },
      gp: () => ({ mode, ghosts: ghosts?.field.length ?? 0, place: gpNet && race ? gpPlace() : null, view: gv }),
      paused: () => paused,
      setCam: (m) => (camMode = m),
      autopilot: (on = true) => (autopilot = on ? makeDriver({ pace: modeKind === "haul" ? 1 : 0.97, lane: 0 }) : null),
      parts: (hide = -1) => meshes[MAXCARS - 1].body.children.map((c, i) => ((c.visible = i !== hide), `${i}:${c.type}:${c.material?.name || c.material?.type}`)),
      // Test hook: run the race forward without rendering (software GL is far too slow to drive in real time).
      sim(seconds, inp = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false }) {
        const ev = [];
        if (inp === "ai" && simBot?.race !== race) simBot = { race, d: makeDriver({ pace: modeKind === "haul" ? 1 : 0.97, lane: 0 }) };
        const bot = inp === "ai" ? simBot.d : null;
        const p = race.player;
        const dt = modeKind === "haul" ? 1 / 60 : 0.05; // the rig's pilot is tuned at 60 Hz
        for (let t = 0; t < seconds; t += dt) {
          ev.push(...stepRace(race, bot ? (modeKind === "haul" ? haulPilot(race, bot) : { ...drive(bot, p.car, p.progress, race.track, [], 0), boost: p.car.boost > 0.9 }) : inp, dt));
          if (mode === "race" || mode === "trial") recordFrame();
        }
        handle(ev);
        snapCamera();
        return ev.length;
      },
    };

  const dispose = () => {
    alive = false;
    ghosts?.dispose();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPhotoMove);
    input.dispose();
    audio.dispose();
    post?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    root.innerHTML = "";
    if (window.__rift) delete window.__rift;
  };
  /** Class Grand Prix: the room hands every fresh server view of the race to the game. */
  dispose.update = (view) => {
    if (!view || view.kind !== "rift_gp") return;
    gv = view;
    gvAt = performance.now();
    ghosts?.update(view.cars, view.you?.id);
    if (world) gpSync();
  };
  return dispose;
}
