"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Clip = { url: string; name: string; dur: number; w: number; h: number };
type Side = 0 | 1;
const FPS_OPTS = [24, 30, 60, 120];
const SPEEDS = [0.1, 0.25, 0.5, 0.75, 1];
const SPEED_PRESETS = [0.125, 0.25, 0.5, 1, 2, 4, 8];
const QUALITY = [{ id: 540, label: "540p each" }, { id: 720, label: "720p each" }, { id: 1080, label: "1080p each" }];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rate = (speed: number, r: number) => clamp(speed * r, 0.0625, 16);   // browsers refuse playback rates outside this range
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const fmt = (s: number) => `${s < 0 ? "-" : ""}${Math.abs(s).toFixed(2)}s`;
function pickMime() {
  const list = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

export default function SideSync() {
  const vid = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)];
  const cv = useRef<HTMLCanvasElement>(null);
  const [clips, setClips] = useState<(Clip | null)[]>([null, null]);
  const [t, setT] = useState(0);          // master time = video A time
  const [d, setD] = useState(0);          // video B time = r * A time + d
  const [r, setR] = useState(1);          // how fast B runs compared with A (1 = same real-time speed)
  const [fps, setFps] = useState(30);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [labels, setLabels] = useState(["A", "B"]);
  const [guide, setGuide] = useState({ on: false, y: 0.5 });
  const [quality, setQuality] = useState(720);
  const [inT, setInT] = useState<number | null>(null);
  const [outT, setOutT] = useState<number | null>(null);
  const [exp, setExp] = useState<{ pct: number } | null>(null);
  const [result, setResult] = useState<{ url: string; ext: string; mb: number } | null>(null);
  const [err, setErr] = useState("");
  const live = useRef({ clips, d, r, speed, playing, loop, labels, guide, quality, outT: null as number | null, inT: null as number | null, exp: false, fps });
  live.current = { clips, d, r, speed, playing, loop, labels, guide, quality, outT, inT, exp: !!exp, fps };
  const rec = useRef<{ r: MediaRecorder; chunks: Blob[]; mime: string; cancelled: boolean } | null>(null);
  const step = 1 / fps;
  const ready = !!clips[0] && !!clips[1];

  const bounds = useCallback(() => {
    const [a, b] = live.current.clips; if (!a || !b) return { lo: 0, hi: 0 };
    const dd = live.current.d, rr = live.current.r; const lo = Math.max(0, -dd / rr), hi = Math.min(a.dur, (b.dur - dd) / rr);
    return hi > lo ? { lo, hi } : { lo: 0, hi: a.dur };
  }, []);
  const seek = useCallback((ta: number, dd = live.current.d, rr = live.current.r) => {
    const [a, b] = live.current.clips; if (!a || !b) return;
    const A = vid[0].current!, B = vid[1].current!;
    A.currentTime = clamp(ta, 0, Math.max(0, a.dur - 0.001)); B.currentTime = clamp(ta * rr + dd, 0, Math.max(0, b.dur - 0.001)); setT(A.currentTime);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* load files */
  const load = (side: Side, f: File | undefined) => {
    if (!f) return; if (!f.type.startsWith("video/")) { setErr("That file is not a video."); return; }
    setErr(""); setResult(null); pause();
    const old = clips[side]; if (old) URL.revokeObjectURL(old.url);
    const url = URL.createObjectURL(f); const v = vid[side].current!; v.src = url; v.load();
    const name = f.name.replace(/\.[^.]+$/, "");
    setClips((c) => { const n = [...c]; n[side] = { url, name, dur: 0, w: 0, h: 0 }; return n; });
    setLabels((l) => { const n = [...l]; n[side] = name.slice(0, 24); return n; });
    setInT(null); setOutT(null);
  };
  const onMeta = (side: Side) => {
    const v = vid[side].current!;
    setClips((c) => { const n = [...c]; if (n[side]) n[side] = { ...n[side]!, dur: v.duration, w: v.videoWidth, h: v.videoHeight }; return n; });
    v.currentTime = 0; setD(0); setT(0);
  };
  useEffect(() => () => { clips.forEach((c) => c && URL.revokeObjectURL(c.url)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* layout of the output canvas: each clip keeps its own shape at the same height */
  const layout = useCallback(() => {
    const [a, b] = live.current.clips; if (!a || !b || !a.w || !b.w) return null;
    const H = even(live.current.quality); const wa = even(H * a.w / a.h), wb = even(H * b.w / b.h);
    return { H, wa, wb, W: wa + wb };
  }, []);

  const pause = useCallback(() => { vid[0].current?.pause(); vid[1].current?.pause(); setPlaying(false); }, []);
  const play = () => {
    if (!ready) return; const { lo, hi } = bounds(); const A = vid[0].current!;
    if (A.currentTime >= hi - 0.05 || A.currentTime < lo - 1e9) seek(lo);
    A.playbackRate = speed; vid[1].current!.playbackRate = rate(speed, r); A.play().catch(() => {}); setPlaying(true);
  };
  useEffect(() => { if (vid[0].current) vid[0].current.playbackRate = speed; if (vid[1].current) vid[1].current.playbackRate = rate(speed, r); }, [speed, r]); // eslint-disable-line react-hooks/exhaustive-deps

  /* render + sync loop */
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const L = live.current, A = vid[0].current!, B = vid[1].current!, c = cv.current; const lay = layout();
      if (!c || !lay || !A || !B) return;
      if (c.width !== lay.W || c.height !== lay.H) { c.width = lay.W; c.height = lay.H; }
      const [ca, cb] = L.clips as Clip[];
      if (L.playing) {
        const { lo, hi } = bounds(); const ta = A.currentTime, want = ta * L.r + L.d;
        const stopAt = L.exp && L.outT != null ? Math.min(L.outT, hi) : hi;
        if (ta >= stopAt - 0.02 || A.ended) {
          if (L.exp) finishExport();
          else if (L.loop) { seek(lo); A.play().catch(() => {}); } else pause();
        } else if (want < 0 || want > cb.dur - 0.02) { if (!B.paused) B.pause(); B.currentTime = clamp(want, 0, cb.dur - 0.001); }
        else if (B.paused) { B.currentTime = want; B.play().catch(() => {}); }
        else if (Math.abs(B.currentTime - want) > 0.12 * Math.max(1, L.speed * L.r)) B.currentTime = want;
        const wr = rate(L.speed, L.r); if (Math.abs(B.playbackRate - wr) > 0.001) B.playbackRate = wr;
        setT(A.currentTime);
      }
      const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, lay.W, lay.H);
      if (A.readyState >= 2) g.drawImage(A, 0, 0, lay.wa, lay.H);
      if (B.readyState >= 2) g.drawImage(B, lay.wa, 0, lay.wb, lay.H);
      g.fillStyle = "#fff"; g.fillRect(lay.wa - 1, 0, 2, lay.H);
      if (L.guide.on) { g.strokeStyle = "rgba(255,210,63,.95)"; g.lineWidth = Math.max(2, lay.H / 360); const y = L.guide.y * lay.H; g.beginPath(); g.moveTo(0, y); g.lineTo(lay.W, y); g.stroke(); }
      const fs = Math.round(lay.H / 22); g.font = `700 ${fs}px system-ui, sans-serif`; g.textBaseline = "top";
      [[L.labels[0], 0], [L.labels[1], lay.wa]].forEach(([txt, x]) => { if (!txt) return; const w = g.measureText(String(txt)).width + fs; g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(Number(x) + fs / 2, fs / 2, w, fs * 1.5); g.fillStyle = "#fff"; g.fillText(String(txt), Number(x) + fs, fs / 2 + fs * 0.25); });
      void ca;
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [layout, bounds, seek, pause]); // eslint-disable-line react-hooks/exhaustive-deps

  /* nudging and scrubbing */
  const together = (ta: number) => { const { lo, hi } = bounds(); seek(clamp(ta, lo, hi)); };
  const aloneA = (ta: number) => { const [a] = live.current.clips; if (!a) return; const B = vid[1].current!; const tb = B.currentTime; const nd = tb - ta * live.current.r; setD(nd); vid[0].current!.currentTime = clamp(ta, 0, a.dur - 0.001); setT(vid[0].current!.currentTime); live.current.d = nd; };
  const aloneB = (tb: number) => { const [, b] = live.current.clips; if (!b) return; const A = vid[0].current!; const nd = clamp(tb, 0, b.dur - 0.001) - A.currentTime * live.current.r; setD(nd); vid[1].current!.currentTime = clamp(tb, 0, b.dur - 0.001); live.current.d = nd; };
  const tA = t, tB = t * r + d;
  const setRatio = (nr: number) => { nr = clamp(nr, 0.1, 8); const A = vid[0].current; if (!A) return; const nd = A.currentTime * r + d - A.currentTime * nr; live.current.r = nr; live.current.d = nd; setR(nr); setD(nd); };

  /* wheel / drag scrub on the picture. Wheel = both. Alt+wheel over a side = only that side. */
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); if (live.current.exp) return; pause();
      const dy = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX); const unit = (e.deltaMode === 1 ? 16 : 1) * dy;
      const dt = clamp(unit, -300, 300) / 120 * (1 / live.current.fps) * (e.shiftKey ? 0.25 : 1);
      const lay = layout(); const rect = c.getBoundingClientRect(); const left = lay ? (e.clientX - rect.left) / rect.width < lay.wa / lay.W : true;
      const A = vid[0].current!, B = vid[1].current!;
      if (e.altKey) { if (left) aloneA(A.currentTime + dt); else aloneB(B.currentTime + dt); } else together(A.currentTime + dt);
    };
    c.addEventListener("wheel", onWheel, { passive: false }); return () => c.removeEventListener("wheel", onWheel);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const drag = useRef<{ x: number; t: number; side: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { if (exp || !ready) return; pause(); (e.target as Element).setPointerCapture(e.pointerId); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const lay = layout(); drag.current = { x: e.clientX, t: vid[0].current!.currentTime, side: lay && (e.clientX - r.left) / r.width < lay.wa / lay.W ? 0 : 1 }; };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current; if (!g) return; const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dt = ((e.clientX - g.x) / box.width) * Math.min(6, (clips[0]?.dur ?? 3));
    if (e.altKey) { if (g.side === 0) aloneA(g.t + dt); else aloneB(g.t * r + d + dt); } else together(g.t + dt);
  };

  /* keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement; if (/INPUT|SELECT|TEXTAREA/.test(tg.tagName) && !(tg as HTMLInputElement).type?.match(/range|checkbox/)) return;
      if (!live.current.clips[0] || !live.current.clips[1] || live.current.exp) return;
      const f = 1 / live.current.fps; const A = vid[0].current!;
      if (e.key === " ") { e.preventDefault(); live.current.playing ? pause() : play(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); pause(); together(A.currentTime + f * (e.shiftKey ? 10 : 1)); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); pause(); together(A.currentTime - f * (e.shiftKey ? 10 : 1)); }
      else if (e.key === "[") setInT(A.currentTime); else if (e.key === "]") setOutT(A.currentTime);
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  /* export: record the canvas while both videos play in sync */
  function finishExport() {
    const r = rec.current; pause(); if (r && r.r.state !== "inactive") r.r.stop();
  }
  const startExport = async () => {
    setErr(""); setResult(null); const c = cv.current; const mime = pickMime();
    if (!c || !mime || typeof c.captureStream !== "function") { setErr("This browser cannot record video from a page. Try Chrome, Edge, Firefox or a recent Safari."); return; }
    const { lo, hi } = bounds(); const a0 = clamp(inT ?? lo, lo, hi), a1 = clamp(outT ?? hi, lo, hi); if (a1 - a0 < 0.2) { setErr("Pick an In point before an Out point (at least 0.2s apart)."); return; }
    pause(); setInT(a0); setOutT(a1); seek(a0); await new Promise((r) => setTimeout(r, 350));
    const stream = c.captureStream(30); let mr: MediaRecorder;
    try { mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 }); } catch { setErr("Could not start recording in this browser."); return; }
    const chunks: Blob[] = []; rec.current = { r: mr, chunks, mime, cancelled: false };
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      const me = rec.current; setExp(null); if (!me || me.cancelled) return;
      const blob = new Blob(chunks, { type: mime.split(";")[0] }); setResult({ url: URL.createObjectURL(blob), ext: mime.includes("mp4") ? "mp4" : "webm", mb: blob.size / 1e6 }); seek(a0);
    };
    setExp({ pct: 0 }); mr.start(250); const A = vid[0].current!; A.playbackRate = speed; vid[1].current!.playbackRate = rate(speed, r); A.play().catch(() => {}); setPlaying(true);
    const iv = setInterval(() => { if (!live.current.exp) { clearInterval(iv); return; } setExp({ pct: clamp((vid[0].current!.currentTime - a0) / (a1 - a0), 0, 1) }); }, 150);
  };
  const cancelExport = () => { const me = rec.current; if (me) { me.cancelled = true; if (me.r.state !== "inactive") me.r.stop(); } pause(); setExp(null); };

  const { lo, hi } = bounds(); const dFrames = Math.round((tB - tA) * fps);
  const dur = (i: Side) => clips[i]?.dur ?? 0;
  const mimeNote = typeof window !== "undefined" && pickMime().includes("mp4") ? "MP4" : "WebM";

  return (
    <main className="ss">
      <header className="ss-head"><h1>Throw Sync</h1><p>Line two videos up on the moment that matters, play them together side by side, and save the comparison. Your videos never leave this device.</p></header>

      <div className="ss-slots">
        {([0, 1] as Side[]).map((i) => (
          <label key={i} className={`ss-slot ${clips[i] ? "on" : ""}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); load(i, e.dataTransfer.files?.[0]); }}>
            <input type="file" accept="video/*" onChange={(e) => { load(i, e.target.files?.[0]); e.target.value = ""; }} />
            <b>{i ? "Video B" : "Video A"}</b>
            <span>{clips[i] ? `${clips[i]!.name} · ${clips[i]!.dur ? clips[i]!.dur.toFixed(1) + "s" : "loading"}${clips[i]!.w ? ` · ${clips[i]!.w}×${clips[i]!.h}` : ""}` : "Tap to choose, or drop a video here"}</span>
          </label>
        ))}
      </div>
      {err && <p className="ss-err" role="alert">{err}</p>}

      <div className="ss-hidden">
        <video ref={vid[0]} muted playsInline preload="auto" onLoadedMetadata={() => onMeta(0)} />
        <video ref={vid[1]} muted playsInline preload="auto" onLoadedMetadata={() => onMeta(1)} />
      </div>

      {ready && clips[0]!.w > 0 && clips[1]!.w > 0 && (<>
        <div className="ss-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
          <canvas ref={cv} aria-label="Side by side preview" />
        </div>
        <p className="ss-hint">Scroll or drag on the picture to scrub both together. Hold <kbd>Alt</kbd> over one side to move only that video. <kbd>Space</kbd> plays, <kbd>←</kbd><kbd>→</kbd> step a frame (<kbd>Shift</kbd> = 10).</p>

        <section className="ss-panel">
          <h2>1. Line them up</h2>
          <p className="ss-sub">Move each video alone to the same moment (for example, the instant of release), then use the together slider to check the rest of the throw.</p>
          <Row label={`A alone · ${fmt(tA)}`}><input type="range" min={0} max={dur(0)} step={step / 4} value={tA} onChange={(e) => { pause(); aloneA(+e.target.value); }} /><Nudge onBack={() => { pause(); aloneA(tA - step); }} onFwd={() => { pause(); aloneA(tA + step); }} /></Row>
          <Row label={`B alone · ${fmt(tB)}`}><input type="range" min={0} max={dur(1)} step={step / 4} value={clamp(tB, 0, dur(1))} onChange={(e) => { pause(); aloneB(+e.target.value); }} /><Nudge onBack={() => { pause(); aloneB(tB - step); }} onFwd={() => { pause(); aloneB(tB + step); }} /></Row>
          <Row label={`Together · ${fmt(tA)}`}><input type="range" min={lo} max={Math.max(hi, lo + 0.01)} step={step / 4} value={clamp(tA, lo, Math.max(hi, lo + 0.01))} onChange={(e) => { pause(); together(+e.target.value); }} /><Nudge onBack={() => { pause(); together(tA - step); }} onFwd={() => { pause(); together(tA + step); }} /></Row>
          <p className="ss-off">{dFrames === 0 ? "Both videos are at the same time." : `B is ${Math.abs(dFrames)} frame${Math.abs(dFrames) === 1 ? "" : "s"} (${fmt(Math.abs(tB - tA))}) ${dFrames > 0 ? "further in than" : "behind"} A.`} Overlap plays from {fmt(lo)} to {fmt(hi)}.</p>
        </section>

        <section className="ss-panel">
          <h2>Speed of each video</h2>
          <p className="ss-sub">A is {clips[0]!.dur.toFixed(1)}s long and B is {clips[1]!.dur.toFixed(1)}s. Both play at real speed unless you change it here{Math.max(clips[0]!.dur, clips[1]!.dur) / Math.max(0.01, Math.min(clips[0]!.dur, clips[1]!.dur)) > 1.4 ? ". The lengths are very different, which usually means the longer one was filmed in slow motion (slow-mo phone video is already stretched in the file). If so, speed it up here to match." : "."}</p>
          <div className="ss-bar flat">
            <label>B speed vs A <select value={SPEED_PRESETS.includes(r) ? r : "custom"} onChange={(e) => e.target.value !== "custom" && setRatio(+e.target.value)}>{SPEED_PRESETS.map((x) => <option key={x} value={x}>{x}×</option>)}{!SPEED_PRESETS.includes(r) && <option value="custom">{r.toFixed(2)}×</option>}</select></label>
            <button className="ss-btn" disabled={!!exp} onClick={() => setRatio(clips[1]!.dur / clips[0]!.dur)}>Fit B to A's length</button>
            <button className="ss-btn" disabled={!!exp} onClick={() => setRatio(1)}>Reset to real speed</button>
          </div>
        </section>

        <section className="ss-panel ss-bar">
          <button className="ss-btn main" onClick={() => (playing ? pause() : play())} disabled={!!exp}>{playing ? "Pause" : "Play together"}</button>
          <label>Speed <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select></label>
          <label>Frame step <select value={fps} onChange={(e) => setFps(+e.target.value)}>{FPS_OPTS.map((f) => <option key={f} value={f}>1/{f}s</option>)}</select></label>
          <label className="chk"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> Loop</label>
          <label className="chk"><input type="checkbox" checked={guide.on} onChange={(e) => setGuide({ ...guide, on: e.target.checked })} /> Guide line</label>
          {guide.on && <input type="range" aria-label="Guide line height" min={0} max={1} step={0.005} value={guide.y} onChange={(e) => setGuide({ ...guide, y: +e.target.value })} />}
        </section>

        <section className="ss-panel">
          <h2>2. Save the side-by-side</h2>
          <div className="ss-grid">
            <label>Label A <input value={labels[0]} maxLength={24} onChange={(e) => setLabels([e.target.value, labels[1]])} /></label>
            <label>Label B <input value={labels[1]} maxLength={24} onChange={(e) => setLabels([labels[0], e.target.value])} /></label>
            <label>Size <select value={quality} onChange={(e) => setQuality(+e.target.value)}>{QUALITY.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}</select></label>
          </div>
          <div className="ss-bar flat">
            <button className="ss-btn" onClick={() => setInT(vid[0].current!.currentTime)} disabled={!!exp}>Set In here{inT != null ? ` (${fmt(inT)})` : ""}</button>
            <button className="ss-btn" onClick={() => setOutT(vid[0].current!.currentTime)} disabled={!!exp}>Set Out here{outT != null ? ` (${fmt(outT)})` : ""}</button>
            <button className="ss-btn" onClick={() => { setInT(null); setOutT(null); }} disabled={!!exp}>Use full overlap</button>
          </div>
          {!exp ? <button className="ss-btn main big" onClick={startExport}>Record at {speed}× speed as {mimeNote}</button>
            : <div className="ss-prog"><div><i style={{ width: `${Math.round(exp.pct * 100)}%` }} /></div><span>Recording {Math.round(exp.pct * 100)}%. Keep this tab open and visible.</span><button className="ss-btn" onClick={cancelExport}>Cancel</button></div>}
          <p className="ss-sub">The file is recorded live as the clips play, so a 10 second clip at 0.5× takes about 20 seconds to save. Audio is left out. Pick a slower speed before recording for slow motion.</p>
          {result && <div className="ss-result"><video src={result.url} controls playsInline /><a className="ss-btn main" href={result.url} download={`throw-compare.${result.ext}`}>Download {result.ext.toUpperCase()} ({result.mb.toFixed(1)} MB)</a></div>}
        </section>
      </>)}
    </main>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) { return <div className="ss-row"><span>{label}</span><div>{children}</div></div>; }
function Nudge({ onBack, onFwd }: { onBack: () => void; onFwd: () => void }) { return <span className="ss-nudge"><button className="ss-btn" aria-label="Back one frame" onClick={onBack}>◀</button><button className="ss-btn" aria-label="Forward one frame" onClick={onFwd}>▶</button></span>; }
