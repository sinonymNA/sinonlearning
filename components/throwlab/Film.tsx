"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FT, MPH, fly } from "../../lib/throwlab/flight.mjs";
import { apart, doubled, follow, greys, inside, move, undo } from "../../lib/throwlab/follow.mjs";
import { read as solve } from "../../lib/throwlab/space.mjs";
import { DiscPick } from "./Timer";
import type { DiscId, Reading } from "./Result";

type P = [number, number];
type Mark = { t: number; x: number; y: number };
type Four = [number, number, number, number];
type Move = { t: number; to: number[] };
type Pic = { t: number; w: number; h: number; data: Uint8ClampedArray };
type Seen = { mediaTime: number };
type Vid = Omit<HTMLVideoElement, "requestVideoFrameCallback"> & { requestVideoFrameCallback?: (f: (now: number, m: Seen) => void) => number };
export type Hand = "right" | "left";
const CIRCLE = ["the left end of the circle", "the right end of the circle", "the far edge of the circle", "the near edge of the circle", "the front of the circle"];
const LENS = 150, ZOOM = 5, MOST = 1920;

/** Five taps on the circle and two on the disc. The rest of the flight is followed here, on the device, and the film is never sent anywhere. */
export default function Film({ disc, setDisc, away, setAway, hand, setHand, done }: { disc: DiscId; setDisc: (d: DiscId) => void; away: number; setAway: (n: number) => void; hand: Hand; setHand: (h: Hand) => void; done: (r: Reading) => void }) {
  const [url, setUrl] = useState(""), [step, setStep] = useState<"pick" | "ask" | "mark">("pick"), [oops, setOops] = useState("");
  const [fps, setFps] = useState(0), [ready, setReady] = useState(false), [twice, setTwice] = useState(false), [dur, setDur] = useState(1), [shot, setShot] = useState(0), [zoomed, setZoomed] = useState(false);
  const [ring, setRing] = useState<P[]>([]), [home, setHome] = useState(0), [taps, setTaps] = useState<Mark[]>([]), [path, setPath] = useState<{ marks: Mark[]; moves: Move[] } | null>(null), [at, setAt] = useState(0), [busy, setBusy] = useState(false), [count, setCount] = useState(-1);
  const vid = useRef<HTMLVideoElement>(null), view = useRef<HTMLCanvasElement>(null), lens = useRef<HTMLCanvasElement>(null), aim = useRef<{ x: number; y: number; px: number; py: number } | null>(null), turn = useRef(0), pad = useRef<HTMLCanvasElement | null>(null), size = useRef<number[]>([0, 0, 1, 1]), gone = useRef(false), same = useRef(0);
  const one = 1 / (fps || 30), slow = shot && fps < 100 ? shot / (fps || 30) : 1, following = count >= 0;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  /* one picture at a time */
  const seek = useCallback(async (t: number) => {
    const v = vid.current as Vid, to = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001)); let seen: number | null = null; v.requestVideoFrameCallback?.((_, m) => { seen = m.mediaTime; });
    await new Promise<void>((ok) => { const end = () => { v.removeEventListener("seeked", end); ok(); }; v.addEventListener("seeked", end); setTimeout(end, 2500); v.currentTime = to; });
    if (v.requestVideoFrameCallback) for (let i = 0; i < 12 && seen === null; i++) await new Promise((ok) => setTimeout(ok, 16));
    return seen ?? to;
  }, []);
  /** The picture on show, as plain dots. Never more than 1920 long. */
  const grab = useCallback((t: number, most = MOST): Pic => {
    const v = vid.current!, k = Math.min(1, most / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k), c = (pad.current ??= document.createElement("canvas")); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(v, 0, 0, w, h); return { t, w, h, data: g.getImageData(0, 0, w, h).data };
  }, []);
  const show = useCallback(async (t: number) => {
    if (!vid.current) return; const mine = ++turn.current; setBusy(true); let seen = await seek(t);
    // In a screen recording every picture is there twice. Settle on the first of the two, so that its time is right.
    if (twice && mine === turn.current && seen > one / 2) { const now = greys(grab(0, 480)), t = seen, prev = await seek(t - one / 2); seen = apart(now, greys(grab(0, 480))) < same.current ? prev : await seek(t + one / 2); }
    if (mine !== turn.current) return; setAt(seen); setBusy(false);
  }, [seek, grab, twice, one]);
  const pick = async (f?: File) => {
    if (!f) return; setOops(""); if (f.type && !f.type.startsWith("video/")) { setOops("That file is not a film."); return; }
    setRing([]); setTaps([]); setPath(null); setFps(0); setReady(false); setTwice(false); setUrl(URL.createObjectURL(f)); setStep("ask");
  };
  // How many pictures a second: play a moment quietly and slowly, and look at the gaps. Then look for black bars and for pictures shown twice.
  const learn = async () => {
    const v = vid.current as Vid | null; if (!v) return; const times: number[] = [];
    if (v.requestVideoFrameCallback) {
      v.muted = true; v.playbackRate = 0.25; const look = (_: number, m: Seen) => { times.push(m.mediaTime); if (times.length < 24) v.requestVideoFrameCallback!(look); }; v.requestVideoFrameCallback(look);
      await v.play().catch(() => {}); for (let i = 0; i < 40 && times.length < 24 && !v.ended; i++) await new Promise((ok) => setTimeout(ok, 50)); v.pause(); v.playbackRate = 1;
    }
    const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 0.002).sort((a, b) => a - b), g = gaps[Math.floor(gaps.length * 0.3)];
    const n = g ? [24, 25, 30, 50, 60, 100, 120, 240].reduce((a, b) => (Math.abs(1 / g - b) < Math.abs(1 / g - a) ? b : a)) : 30; setFps(n);
    const mid = v.duration / 2; await seek(mid); if (gone.current) return; const k = Math.min(1, MOST / Math.max(v.videoWidth, v.videoHeight)); size.current = (inside(grab(0)) as number[]).map((q) => q / k);
    if (n === 50 || n === 60) { const d: number[] = []; let last = null; for (let i = 0; i < 13; i++) { await seek(mid + (i + 0.5) / n); if (gone.current) return; const p = greys(grab(0, 480)); if (last) d.push(apart(last, p)); last = p; } const s = [...d].sort((a, b) => a - b); same.current = (s[3] + s[9]) / 2; setTwice(doubled(d)); }
    setAt(await seek(0)); setReady(true);
  };

  /* drawing */
  const box = useCallback(() => { const c = view.current!, v = vid.current!, k = Math.min(c.clientWidth / v.videoWidth, c.clientHeight / v.videoHeight); return { k, x: (c.clientWidth - v.videoWidth * k) / 2, y: (c.clientHeight - v.videoHeight * k) / 2 }; }, []);
  const draw = useCallback(() => {
    const c = view.current, v = vid.current; if (!c || !v || !v.videoWidth) return; const d = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const g = c.getContext("2d")!, b = box(); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#101113"; g.fillRect(0, 0, W, H); g.drawImage(v, b.x, b.y, v.videoWidth * b.k, v.videoHeight * b.k);
    const to = (p: P): P => [b.x + p[0] * b.k, b.y + p[1] * b.k];
    const cross = (p: P, col: string) => { const [x, y] = to(p); g.lineWidth = 4; g.strokeStyle = "#000a"; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); g.lineWidth = 2; g.strokeStyle = col; } };
    const slid = path?.moves.reduce<Move | null>((m, q) => (!m || Math.abs(q.t - at / slow) < Math.abs(m.t - at / slow) ? q : m), null), back = slid && Math.abs(slid.t - at / slow) < 0.05 ? undo(slid.to as Four) : null, here = (p: P): P => (back ? (move(back as Four, p) as P) : p);
    if (ring.length >= 4) { const [l, r, f, n] = ring.map((p) => to(here(p))), a = Math.atan2(r[1] - l[1], r[0] - l[0]); g.lineWidth = 2; g.strokeStyle = "#ffc930"; g.beginPath(); g.ellipse((l[0] + r[0]) / 2, (l[1] + r[1]) / 2, Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, Math.abs(n[1] - f[1]) / 2, a, 0, 7); g.stroke(); if (ring[4]) cross(here(ring[4]), "#ffc930"); } else ring.forEach((p) => cross(p, "#ffc930"));
    const list = path ? path.marks.map((m) => to(here([m.x, m.y]))) : taps.map((m) => to([m.x, m.y]));
    if (list.length) { g.lineWidth = path ? 1.5 : 2.5; g.strokeStyle = "#ff5229"; g.beginPath(); list.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); for (const p of list) { g.beginPath(); g.arc(p[0], p[1], path ? Math.max(1.8, Math.min(3.5, W / 260)) : 4.5, 0, 7); g.fillStyle = "#ff5229"; g.fill(); g.lineWidth = path ? 0.8 : 1.5; g.strokeStyle = "#fff"; g.stroke(); } }
    const l = lens.current!, a = aim.current; l.style.display = a ? "block" : "none"; if (!a) return;
    const e = l.getContext("2d")!, S = LENS * 2, w = LENS / ZOOM / Math.max(b.k, 0.35); if (l.width !== S) l.width = l.height = S; e.imageSmoothingEnabled = false; e.fillStyle = "#101113"; e.fillRect(0, 0, S, S); e.drawImage(v, a.x - w / 2, a.y - w / 2, w, w, 0, 0, S, S);
    for (const [q, col] of [[6, "#000a"], [2.5, "#ffc930"]] as [number, string][]) { e.lineWidth = q; e.strokeStyle = col; e.beginPath(); e.moveTo(S / 2, S * 0.2); e.lineTo(S / 2, S * 0.45); e.moveTo(S / 2, S * 0.55); e.lineTo(S / 2, S * 0.8); e.moveTo(S * 0.2, S / 2); e.lineTo(S * 0.45, S / 2); e.moveTo(S * 0.55, S / 2); e.lineTo(S * 0.8, S / 2); e.stroke(); }
    const [x, y] = to([a.x, a.y]), high = y > LENS + 40; l.style.left = `${Math.min(W - LENS - 6, Math.max(6, x - LENS / 2))}px`; l.style.top = `${high ? y - LENS - 34 : Math.min(H - LENS - 6, y + 40)}px`;
  }, [box, taps, ring, path, at, slow]);
  useEffect(() => { if (step === "mark") draw(); }, [draw, step, at]);
  useEffect(() => { if (step !== "mark" || !view.current) return; const o = new ResizeObserver(() => draw()); o.observe(view.current); return () => o.disconnect(); }, [draw, step]);

  /* pointing: press near it, slide to line it up (the mark moves slower than the finger), let go */
  const down = (e: React.PointerEvent) => { if (busy || following || path || e.button) return; const r = view.current!.getBoundingClientRect(), b = box(); e.currentTarget.setPointerCapture(e.pointerId); aim.current = { x: (e.clientX - r.left - b.x) / b.k, y: (e.clientY - r.top - b.y) / b.k, px: e.clientX, py: e.clientY }; draw(); };
  const slide = (e: React.PointerEvent) => { const a = aim.current; if (!a) return; const b = box(), f = 0.35 / b.k; a.x += (e.clientX - a.px) * f; a.y += (e.clientY - a.py) * f; a.px = e.clientX; a.py = e.clientY; draw(); };
  const lift = () => {
    const a = aim.current; aim.current = null; if (!a) return; const v = vid.current!, p: P = [a.x, a.y]; if (p[0] < 0 || p[1] < 0 || p[0] > v.videoWidth || p[1] > v.videoHeight) { draw(); return; } setOops("");
    if (ring.length < 5) { if (!ring.length) setHome(at); setRing([...ring, p]); return; }
    const m: Mark = { t: at / slow, x: p[0], y: p[1] }; setTaps([...taps.filter((q) => Math.abs(q.t - m.t) > one / slow / 3), m].sort((q, r) => q.t - r.t));
    if (at + one < v.duration) show(at + one * (twice ? 2.5 : 1.5));
  };
  const back = () => { setOops(""); if (path) setPath(null); else if (taps.length) { const l = taps[taps.length - 1]; setTaps(taps.slice(0, -1)); show(l.t * slow + one * 0.5); } else { if (ring.length > 1) show(home + one * 0.5); setRing(ring.slice(0, -1)); } };

  /* what was said about the film */
  const facts = () => ({ away: zoomed ? away * FT : null, hand, disc });

  /* following it */
  const chase = async () => {
    const v = vid.current!, k = Math.min(1, MOST / Math.max(v.videoWidth, v.videoHeight)), start = taps[0].t * slow; setOops(""); setCount(0); ++turn.current;
    const pic = grab(await seek(home + one * 0.5)), real = (fps || 30) * slow, every = Math.max(1, Math.round(real / 60)), times = Array.from({ length: Math.ceil((1.6 * slow) / one / every) }, (_, i) => start + i * every * one).concat(taps.map((m) => m.t * slow)).sort((a, b) => a - b).filter((t, i, l) => t < v.duration && (!i || t - l[i - 1] > one * 0.5)); let i = 0, last = -1;
    const next = async () => { while (i < times.length && !gone.current) { const t = await seek(times[i++] + one * 0.5); if (t > last + 1e-4) { last = t; return grab(t / slow); } } return null; };
    const small = { ...facts(), ring: ring.slice(0, 4).map((p) => [p[0] * k, p[1] * k]), front: [ring[4][0] * k, ring[4][1] * k], size: size.current.map((q) => q * k) };
    const guess = (list: Mark[]) => { const f = solve({ ...small, marks: list }); return "error" in f ? null : (t: number) => f.draw([t])[0]; };
    const r = (await follow({ home: pic, next, marks: taps.map((m) => ({ t: m.t, x: m.x * k, y: m.y * k })), twice, said: (k: number) => setCount(k), guess })) as { error?: string; marks: Mark[]; moves: Move[] }; if (gone.current) return; setCount(-1);
    if (r.error) { setOops("The camera moved too much to follow it. Rest the phone on something and film the next one."); show(taps[0].t * slow + one * 0.5); return; }
    const flown = solve({ ...small, marks: r.marks }), good = "error" in flown ? r.marks : (flown.marks as Mark[]), list = good.map((m) => ({ t: m.t, x: m.x / k, y: m.y / k })), moves = r.moves.map((m) => ({ t: m.t, to: [m.to[0], m.to[1], m.to[2] / k, m.to[3] / k] })); setPath({ marks: list, moves });
    if (list.length < 5) setOops(`It only found the disc in ${list.length} pictures, which is too few. Undo, tap it in the next ones too, and follow again.`); show(Math.min(list[list.length - 1].t * slow + one * 0.5, v.duration));
  };
  const read = async () => {
    const v = vid.current!, film = { ...facts(), ring: ring.slice(0, 4), front: ring[4], marks: path!.marks, size: size.current }, m = solve(film); setOops("");
    if ("error" in m) { setOops(m.error === "ring" ? "Those taps do not make a circle. Undo back to the circle and tap its left and right ends first." : m.error === "above" ? "This was filmed from too high up. Film it from the ground or a few steps up." : "Tap the disc in at least two pictures."); return; }
    if (m.speed < 10 || m.speed > 33) { setOops(`That reads as ${Math.round(m.speed * MPH)} miles an hour, which is ${m.speed < 10 ? "slower" : "faster"} than any real throw. ${m.speed < 10 ? "Was the film slowed down, or zoomed in?" : "Check the circle taps and the slow motion answer."}`); return; }
    // What it saw, drawn on the film: the circle, the disc where it was found, and the flight it worked out.
    await seek(home + one * 0.5); const [sx, sy, sw, sh] = size.current, z = Math.min(1, 1280 / sw), c = document.createElement("canvas"); c.width = Math.round(sw * z); c.height = Math.round(sh * z); const g = c.getContext("2d")!, to = ([x, y]: number[]): P => [(x - sx) * z, (y - sy) * z]; g.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const t0 = path!.marks[0].t, air = fly({ speed: m.speed, angle: m.angle, tilt: m.tilt, wind: m.wind, height: m.height, disc }).time, line = (m.draw(Array.from({ length: 80 }, (_, i) => t0 + (air * i) / 79)) as number[][]).map(to), u = c.width / 1280; g.lineCap = g.lineJoin = "round";
    for (const [w, col] of [[9, "#0008"], [5, "#ffc930"]] as [number, string][]) { g.lineWidth = w * u; g.strokeStyle = col; g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.lineWidth = (w * u) / 2; const o = m.oval; g.beginPath(); g.ellipse(...to([o.x, o.y]), o.a * z, o.b * z, o.turn, 0, 7); g.stroke(); }
    for (const p of path!.marks.map((q) => to([q.x, q.y]))) { g.beginPath(); g.arc(p[0], p[1], 5 * u, 0, 7); g.fillStyle = "#ff5229"; g.fill(); g.lineWidth = 1.5 * u; g.strokeStyle = "#fff"; g.stroke(); }
    const say = (q: typeof m): Partial<Reading> => ("error" in q ? {} : { speed: q.speed, angle: q.angle, give: q.give, angleGive: q.angleGive, tilt: q.tilt, wind: q.wind });
    done({ speed: m.speed, angle: m.angle, give: m.give, angleGive: m.angleGive, tilt: m.tilt, wind: m.wind, far: m.far / FT, farGive: m.farGive / FT, away: m.away / FT, tall: m.tall / FT, pictures: path!.marks.length, shot: c.toDataURL("image/jpeg", 0.86), disc, feet: null, how: "film", taped: (feet) => say(solve({ ...film, tape: feet * FT }) as typeof m) });
  };
  const n = ring.length, want = following ? "Following the disc" : path ? `Found it in ${path.marks.length} pictures` : n < 5 ? `Tap ${CIRCLE[n]}` : !taps.length ? "Tap the middle of the disc" : "Tap the disc again";
  const help = following ? `${count} pictures so far.` : path ? "The dots should sit on the disc. Step back and forth to check, then read it." : n < 4 ? "Find a picture where the circle is clear. Press, slide to line it up, and let go." : n < 5 ? "The middle of the side the throws go out of." : !taps.length ? "Go to the first picture after it leaves the hand." : taps.length < 2 ? "This is the next picture. One more tap and it follows the rest." : "That is enough. It can follow the rest from here.";

  return (
    <>
      {url && <video ref={vid} src={url} muted playsInline preload="auto" onLoadedData={(e) => { setDur(e.currentTarget.duration || 1); if (!fps && e.currentTarget.videoWidth) learn(); }} onError={() => { setOops("This browser cannot open that film. Try saving it as an MP4."); setStep("pick"); }} style={{ position: "fixed", width: 2, height: 2, opacity: 0.01, pointerEvents: "none", left: 0, bottom: 0 }} />}
      {step === "pick" && (
        <div className="ask">
          <h1>Pick your film</h1>
          <p className="lead">From behind or from the side, with the phone still and the whole circle in view. It stays on this device.</p>
          <label className="file">Choose a film<input type="file" accept="video/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
          {oops && <p className="oops" role="alert">{oops}</p>}
        </div>
      )}
      {step === "ask" && (
        <form className="ask" onSubmit={(e) => { e.preventDefault(); setStep("mark"); }}>
          <h1>About this film</h1>
          <fieldset className="picks"><legend>Which hand do they throw with?</legend>{(["right", "left"] as Hand[]).map((h) => <label key={h}><input type="radio" name="hand" checked={hand === h} onChange={() => setHand(h)} />{h === "right" ? "Right" : "Left"}</label>)}</fieldset>
          <fieldset className="picks"><legend>Was the phone zoomed in?</legend>{[[false, "No"], [true, "Yes"]].map(([v, t]) => <label key={String(v)}><input type="radio" name="zoomed" checked={zoomed === v} onChange={() => setZoomed(v as boolean)} />{t}</label>)}</fieldset>
          {zoomed && <label className="away">It was about <input type="number" min={5} max={300} inputMode="numeric" aria-label="Feet from the phone to the circle" value={away || ""} onChange={(e) => setAway(Math.max(0, Math.min(300, +e.target.value)))} /> feet away</label>}
          {fps > 0 && fps < 100 && !twice && <fieldset className="picks"><legend>Was it filmed in slow motion?</legend>{[[0, "No"], [120, "120 a second"], [240, "240 a second"]].map(([v, t]) => <label key={v}><input type="radio" name="shot" checked={shot === v} onChange={() => setShot(v as number)} />{t}</label>)}</fieldset>}
          <DiscPick disc={disc} set={setDisc} />
          <button type="submit" disabled={!ready || (zoomed && away < 5)}>{ready ? "Next" : "Opening the film"}</button>
        </form>
      )}
      {step === "mark" && (
        <>
          <div className="steps"><div><h1 aria-live="polite">{want}</h1>{oops ? <p className="oops" role="alert">{oops}</p> : <p>{help}</p>}</div></div>
          <div className="screen" aria-busy={busy || following} onPointerDown={down} onPointerMove={slide} onPointerUp={lift} onPointerCancel={() => { aim.current = null; draw(); }}><canvas ref={view} aria-label="The film, one picture at a time" /><canvas ref={lens} className="lens" style={{ display: "none" }} aria-hidden="true" /></div>
          <div className="deck">
            <button type="button" className="grey" disabled={following} onClick={() => show(at - one * 0.5)} aria-label="One picture back">Back</button>
            <input type="range" aria-label="Place in the film" min={0} max={Math.max(0.01, dur - one / 2)} step={one / 2} value={at} disabled={following || (n > 0 && n < 5)} onChange={(e) => show(+e.target.value)} />
            <button type="button" className="grey" disabled={following} onClick={() => show(at + one * (twice ? 2.5 : 1.5))} aria-label="One picture on">Next</button>
            <button type="button" className="grey" onClick={back} disabled={!n || following}>Undo</button>
            {path ? <button type="button" onClick={read} disabled={busy || path.marks.length < 5}>Read it</button> : <button type="button" onClick={chase} disabled={taps.length < 2 || following || busy}>Follow it</button>}
          </div>
        </>
      )}
    </>
  );
}
