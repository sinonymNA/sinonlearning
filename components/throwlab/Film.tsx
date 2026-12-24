"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FT, MPH } from "../../lib/throwlab/flight.mjs";
import { measure } from "../../lib/throwlab/measure.mjs";
import { DiscPick } from "./Timer";
import type { DiscId, Reading } from "./Result";

type P = [number, number];
type Mark = { t: number; x: number; y: number; still?: P };
type Seen = { mediaTime: number };
type Vid = Omit<HTMLVideoElement, "requestVideoFrameCallback"> & { requestVideoFrameCallback?: (f: (now: number, m: Seen) => void) => number };
const RINGS = ["the left end of the circle", "the right end of the circle", "the far edge of the circle", "the near edge of the circle"];
const LENS = 150, ZOOM = 5;

/** Four taps on the circle, then the disc in a few pictures. The film is read here and never sent anywhere. */
export default function Film({ disc, setDisc, away, setAway, done }: { disc: DiscId; setDisc: (d: DiscId) => void; away: number; setAway: (n: number) => void; done: (r: Reading) => void }) {
  const [url, setUrl] = useState(""), [step, setStep] = useState<"pick" | "ask" | "mark">("pick"), [oops, setOops] = useState("");
  const [fps, setFps] = useState(0), [dur, setDur] = useState(1), [shot, setShot] = useState(0), [near, setNear] = useState(true), [moves, setMoves] = useState(false);
  const [ring, setRing] = useState<P[]>([]), [marks, setMarks] = useState<Mark[]>([]), [still, setStill] = useState<P | null>(null), [at, setAt] = useState(0), [busy, setBusy] = useState(false);
  const vid = useRef<HTMLVideoElement>(null), view = useRef<HTMLCanvasElement>(null), lens = useRef<HTMLCanvasElement>(null), aim = useRef<{ x: number; y: number; px: number; py: number } | null>(null), turn = useRef(0);
  const one = 1 / (fps || 30), slow = shot && fps < 100 ? shot / (fps || 30) : 1;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  /* one picture at a time */
  const show = useCallback(async (t: number) => {
    const v = vid.current as Vid | null; if (!v) return; const mine = ++turn.current, to = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001)); setBusy(true);
    let seen: number | null = null; v.requestVideoFrameCallback?.((_, m) => { seen = m.mediaTime; });
    await new Promise<void>((ok) => { const end = () => { v.removeEventListener("seeked", end); ok(); }; v.addEventListener("seeked", end); setTimeout(end, 2500); v.currentTime = to; });
    if (v.requestVideoFrameCallback) for (let i = 0; i < 12 && seen === null; i++) await new Promise((ok) => setTimeout(ok, 16));
    if (mine !== turn.current) return; setAt(seen ?? to); setBusy(false);
  }, []);
  const pick = async (f?: File) => {
    if (!f) return; setOops(""); if (f.type && !f.type.startsWith("video/")) { setOops("That file is not a film."); return; }
    setRing([]); setMarks([]); setStill(null); setFps(0); setUrl(URL.createObjectURL(f)); setStep("ask");
  };
  // How many pictures a second: play a moment quietly and slowly, and look at the gaps.
  const learn = async () => {
    const v = vid.current as Vid | null; if (!v) return; const times: number[] = [];
    if (v.requestVideoFrameCallback) {
      v.muted = true; v.playbackRate = 0.25; const look = (_: number, m: Seen) => { times.push(m.mediaTime); if (times.length < 24) v.requestVideoFrameCallback!(look); }; v.requestVideoFrameCallback(look);
      await v.play().catch(() => {}); for (let i = 0; i < 40 && times.length < 24 && !v.ended; i++) await new Promise((ok) => setTimeout(ok, 50)); v.pause(); v.playbackRate = 1;
    }
    const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 0.002).sort((a, b) => a - b), g = gaps[Math.floor(gaps.length * 0.3)];
    setFps(g ? [24, 25, 30, 50, 60, 100, 120, 240].reduce((a, b) => (Math.abs(1 / g - b) < Math.abs(1 / g - a) ? b : a)) : 30); show(0);
  };

  /* drawing */
  const box = useCallback(() => { const c = view.current!, v = vid.current!, k = Math.min(c.clientWidth / v.videoWidth, c.clientHeight / v.videoHeight); return { k, x: (c.clientWidth - v.videoWidth * k) / 2, y: (c.clientHeight - v.videoHeight * k) / 2 }; }, []);
  const draw = useCallback(() => {
    const c = view.current, v = vid.current; if (!c || !v || !v.videoWidth) return; const d = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const g = c.getContext("2d")!, b = box(); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#101113"; g.fillRect(0, 0, W, H); g.drawImage(v, b.x, b.y, v.videoWidth * b.k, v.videoHeight * b.k);
    const to = (p: P): P => [b.x + p[0] * b.k, b.y + p[1] * b.k];
    const cross = (p: P, col: string) => { const [x, y] = to(p); g.lineWidth = 4; g.strokeStyle = "#000a"; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); g.lineWidth = 2; g.strokeStyle = col; } };
    if (ring.length === 4) { const [l, r, f, n] = ring.map(to), a = Math.atan2(r[1] - l[1], r[0] - l[0]); g.lineWidth = 2; g.strokeStyle = "#ffc930"; g.beginPath(); g.ellipse((l[0] + r[0]) / 2, (l[1] + r[1]) / 2, Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, Math.abs(n[1] - f[1]) / 2, a, 0, 7); g.stroke(); } else ring.forEach((p) => cross(p, "#ffc930"));
    if (marks.length) { const pts = marks.map((m) => to([m.x + (still && m.still ? still[0] - m.still[0] : 0), m.y + (still && m.still ? still[1] - m.still[1] : 0)])); g.lineWidth = 2.5; g.strokeStyle = "#ff5229"; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); for (const p of pts) { g.beginPath(); g.arc(p[0], p[1], 4.5, 0, 7); g.fillStyle = "#ff5229"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.stroke(); } }
    if (still) cross(still, "#fff");
    const l = lens.current!, a = aim.current; l.style.display = a ? "block" : "none"; if (!a) return;
    const e = l.getContext("2d")!, S = LENS * 2, w = LENS / ZOOM / Math.max(b.k, 0.35); if (l.width !== S) l.width = l.height = S; e.imageSmoothingEnabled = false; e.fillStyle = "#101113"; e.fillRect(0, 0, S, S); e.drawImage(v, a.x - w / 2, a.y - w / 2, w, w, 0, 0, S, S);
    for (const [q, col] of [[6, "#000a"], [2.5, "#ffc930"]] as [number, string][]) { e.lineWidth = q; e.strokeStyle = col; e.beginPath(); e.moveTo(S / 2, S * 0.2); e.lineTo(S / 2, S * 0.45); e.moveTo(S / 2, S * 0.55); e.lineTo(S / 2, S * 0.8); e.moveTo(S * 0.2, S / 2); e.lineTo(S * 0.45, S / 2); e.moveTo(S * 0.55, S / 2); e.lineTo(S * 0.8, S / 2); e.stroke(); }
    const [x, y] = to([a.x, a.y]), high = y > LENS + 40; l.style.left = `${Math.min(W - LENS - 6, Math.max(6, x - LENS / 2))}px`; l.style.top = `${high ? y - LENS - 34 : Math.min(H - LENS - 6, y + 40)}px`;
  }, [box, marks, ring, still]);
  useEffect(() => { if (step === "mark") draw(); }, [draw, step, at]);
  useEffect(() => { if (step !== "mark" || !view.current) return; const o = new ResizeObserver(() => draw()); o.observe(view.current); return () => o.disconnect(); }, [draw, step]);

  /* pointing: press near it, slide to line it up (the mark moves slower than the finger), let go */
  const down = (e: React.PointerEvent) => { if (busy || e.button) return; const r = view.current!.getBoundingClientRect(), b = box(); e.currentTarget.setPointerCapture(e.pointerId); aim.current = { x: (e.clientX - r.left - b.x) / b.k, y: (e.clientY - r.top - b.y) / b.k, px: e.clientX, py: e.clientY }; draw(); };
  const slide = (e: React.PointerEvent) => { const a = aim.current; if (!a) return; const b = box(), f = 0.35 / b.k; a.x += (e.clientX - a.px) * f; a.y += (e.clientY - a.py) * f; a.px = e.clientX; a.py = e.clientY; draw(); };
  const lift = () => {
    const a = aim.current; aim.current = null; if (!a) return; const v = vid.current!, p: P = [a.x, a.y]; if (p[0] < 0 || p[1] < 0 || p[0] > v.videoWidth || p[1] > v.videoHeight) { draw(); return; } setOops("");
    if (ring.length < 4) { setRing([...ring, p]); return; }
    if (moves && !still) { setStill(p); return; }
    const m: Mark = { t: at / slow, x: p[0], y: p[1], ...(moves && still ? { still } : {}) }; setMarks([...marks.filter((q) => Math.abs(q.t - m.t) > one / slow / 3), m].sort((q, r) => q.t - r.t)); if (moves) setStill(null);
    if (at + one < v.duration) show(at + one * 1.5);
  };
  const undo = () => { setOops(""); if (still) setStill(null); else if (marks.length) { const l = marks[marks.length - 1]; setMarks(marks.slice(0, -1)); show(l.t * slow + one * 0.5); } else setRing(ring.slice(0, -1)); };
  const read = () => {
    const v = vid.current!, m = measure({ ring, marks, away: away * FT, near, tap: Math.max(1, v.videoWidth / 640) });
    if ("error" in m) { setOops(m.error === "ring" ? "Those taps do not make a circle. Undo back to the circle and tap its left and right ends first." : m.error === "above" ? "This was filmed from too high up. It needs a view from the side." : "Mark the disc in at least two pictures."); return; }
    if (m.speed < 10 || m.speed > 33) { setOops(`That reads as ${Math.round(m.speed * MPH)} miles an hour, which is ${m.speed < 10 ? "slower" : "faster"} than any real throw. ${m.speed < 10 ? "Was the film slowed down?" : "Check the circle taps and the slow motion answer."}`); return; }
    done({ speed: m.speed, angle: m.angle, give: m.give, angleGive: m.angleGive, disc, feet: null, how: "film" });
  };
  const want = ring.length < 4 ? `Tap ${RINGS[ring.length]}` : moves && !still ? "Tap something that never moves" : marks.length ? "Tap the disc again" : "Tap the middle of the disc";
  const help = ring.length < 4 ? "Find a picture where the circle is clear. Press, slide to line it up, and let go." : moves && !still ? "Use the same thing in every picture, like the foot of a cage post." : marks.length < 4 ? "Start with the first picture after it leaves the hand. Four pictures or more is best." : `${marks.length} pictures marked. That is plenty.`;

  return (
    <>
      {url && <video ref={vid} src={url} muted playsInline preload="auto" onLoadedData={(e) => { setDur(e.currentTarget.duration || 1); if (!fps && e.currentTarget.videoWidth) learn(); }} onError={() => { setOops("This browser cannot open that film. Try saving it as an MP4."); setStep("pick"); }} style={{ position: "fixed", width: 2, height: 2, opacity: 0.01, pointerEvents: "none", left: 0, bottom: 0 }} />}
      {step === "pick" && (
        <div className="ask">
          <h1>Pick your film</h1>
          <p className="lead">Filmed from the side, with the whole circle in view. It stays on this device.</p>
          <label className="file">Choose a film<input type="file" accept="video/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
          {oops && <p className="oops" role="alert">{oops}</p>}
        </div>
      )}
      {step === "ask" && (
        <form className="ask" onSubmit={(e) => { e.preventDefault(); setStep("mark"); }}>
          <h1>Where was the camera?</h1>
          <label className="away">About <input type="number" min={10} max={300} inputMode="numeric" value={away || ""} onChange={(e) => setAway(Math.max(0, Math.min(300, +e.target.value)))} /> feet from the circle</label>
          {away > 0 && away < 35 && <p className="lead">That is close. From fifty feet with the zoom, the reading is about twice as good.</p>}
          <fieldset className="picks"><legend>Which side was the throwing arm?</legend>{[[true, "The camera's side"], [false, "The far side"]].map(([v, t]) => <label key={String(v)}><input type="radio" name="near" checked={near === v} onChange={() => setNear(v as boolean)} />{t}</label>)}</fieldset>
          <fieldset className="picks"><legend>Did the camera move during the throw?</legend>{[[false, "It was still"], [true, "It moved"]].map(([v, t]) => <label key={String(v)}><input type="radio" name="moves" checked={moves === v} onChange={() => setMoves(v as boolean)} />{t}</label>)}</fieldset>
          {fps > 0 && fps < 100 && <fieldset className="picks"><legend>Was it filmed in slow motion?</legend>{[[0, "No"], [120, "120 a second"], [240, "240 a second"]].map(([v, t]) => <label key={v}><input type="radio" name="shot" checked={shot === v} onChange={() => setShot(v as number)} />{t}</label>)}</fieldset>}
          <DiscPick disc={disc} set={setDisc} />
          <button type="submit" disabled={!fps || away < 10}>{fps ? "Next" : "Opening the film"}</button>
        </form>
      )}
      {step === "mark" && (
        <>
          <div className="steps"><div><h1 aria-live="polite">{want}</h1><p>{help}</p>{oops && <p className="oops" role="alert">{oops}</p>}</div></div>
          <div className="screen" onPointerDown={down} onPointerMove={slide} onPointerUp={lift} onPointerCancel={() => { aim.current = null; draw(); }}><canvas ref={view} aria-label="The film, one picture at a time" /><canvas ref={lens} className="lens" style={{ display: "none" }} aria-hidden="true" /></div>
          <div className="deck">
            <button type="button" className="grey" onClick={() => show(at - one * 0.5)} aria-label="One picture back">Back</button>
            <input type="range" aria-label="Place in the film" min={0} max={Math.max(0.01, dur - one / 2)} step={one / 2} value={at} onChange={(e) => show(+e.target.value)} />
            <button type="button" className="grey" onClick={() => show(at + one * 1.5)} aria-label="One picture on">Next</button>
            <button type="button" className="grey" onClick={undo} disabled={!ring.length}>Undo</button>
            <button type="button" onClick={read} disabled={marks.length < 2}>Read it</button>
          </div>
        </>
      )}
    </>
  );
}
