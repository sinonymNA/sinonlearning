"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FT, MPH, fly } from "../../lib/throwlab/flight.mjs";
import { Finder, judge, onward, toHand } from "../../lib/throwlab/find.mjs";
import { apart, doubled, follow, greys, inside, move, undo } from "../../lib/throwlab/follow.mjs";
import { readFeet, sayFeet } from "../../lib/throwlab/plan.mjs";
import { lensIn } from "../../lib/throwlab/lens.mjs";
import { lensOf, pace, read as solve } from "../../lib/throwlab/space.mjs";
import { DiscPick } from "./Timer";
import Scan from "./Scan";
import Walk, { type Stride, type Walked } from "./Walk";
import type { DiscId, Reading } from "./Result";
import { repack } from "./repack";

type P = [number, number];
type Mark = { t: number; x: number; y: number; give?: number };
type Four = [number, number, number, number];
type Move = { t: number; to: number[] };
type Pic = { t: number; w: number; h: number; data: Uint8ClampedArray };
type Seen = { mediaTime: number };
type Vid = Omit<HTMLVideoElement, "requestVideoFrameCallback"> & { requestVideoFrameCallback?: (f: (now: number, m: Seen) => void) => number };
type Path = { marks: Mark[]; moves: Move[]; home: number; slow: number };
type Found = { worth: number; marks: (Mark & { own: P })[] };
type Oval = { x: number; y: number; a: number; b: number; turn: number };
type Small = { t: number; w: number; h: number; data: Uint8Array };
const CIRCLE = ["the left end of the circle", "the right end of the circle", "the far edge of the circle", "the near edge of the circle"];
type Glass = "wide" | "usual" | "zoomed"; const glassOf = (mm: number): Glass => (mm < 18 ? "wide" : mm < 34 ? "usual" : "zoomed"), GLASS: [Glass, string][] = [["wide", "0.5\u00d7"], ["usual", "1\u00d7"], ["zoomed", "Zoomed in"]];
const LENS = 150, ZOOM = 5, MOST = 1920, SMALL = 960, SURE = 8; // SURE: what a path has to be worth before it is believed. A real throw scores ten or more, and arms and feet have never passed seven (see `judge`)
const pause = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
const LONG = 30000; // how long a film may take to open, once somebody is waiting for it
const WHY = {
  blind: "This browser can play the sound of that film, but not its picture. iPhones save films in a way that some computers cannot show. Open this page on the phone that filmed it and pick it there.",
  no: "This browser cannot open that film. Open this page on the phone that filmed it, or save the film as an MP4.",
  slow: "That film would not open. Try it once more, or trim it to the few seconds around the throw.",
  broke: "This browser stopped partway through that film. Open this page on the phone that filmed it, or trim the film to the few seconds around the throw.",
};
class Shut extends Error { constructor(public why: keyof typeof WHY) { super(why); } }

/**
 * A film and its distance go in, and the throw comes out. It watches the film, finds the disc, follows it and works out the flight, all here on the device.
 * If it cannot find the disc, two taps show it. Four taps on the circle are extra: they sharpen the angle, or stand in for the tape when there is none.
 */
export default function Film({ disc, setDisc, away, setAway, done, reopen, hidden, walk, stride, setStride }: { walk: Walked | null; stride: Stride; setStride: (s: Stride) => void; disc: DiscId; setDisc: (d: DiscId) => void; away: number; setAway: (n: number) => void; done: (r: Reading) => void; reopen: () => void; hidden: boolean }) {
  const [step, setStep] = useState<"pick" | "ask" | "watch" | "mark">("pick"), [oops, setOops] = useState(""), [text, setText] = useState(walk ? (walk.give ? String(walk.feet) : sayFeet(walk.feet)) : ""), [walked, setWalked] = useState(walk), [pacing, setPacing] = useState(false), [feet, setFeet] = useState<number | null>(null);
  const [fps, setFps] = useState(0), [ready, setReady] = useState(false), [twice, setTwice] = useState(false), [dur, setDur] = useState(1), [glass, setGlass] = useState<Glass | null>(null), [named, setNamed] = useState<number | null>(null), [doing, setDoing] = useState<"open" | "watch" | "again" | "find" | "follow">("watch"), [part, setPart] = useState(0), [over, setOver] = useState(false);
  const [ring, setRing] = useState<P[]>([]), [taps, setTaps] = useState<Mark[]>([]), [live, setLive] = useState<Mark[]>([]), [path, setPath] = useState<Path | null>(null), [at, setAt] = useState(0), [busy, setBusy] = useState(false), [following, setFollowing] = useState(false);
  const vid = useRef<HTMLVideoElement>(null), view = useRef<HTMLCanvasElement>(null), lens = useRef<HTMLCanvasElement>(null), aim = useRef<{ x: number; y: number; px: number; py: number } | null>(null), turn = useRef(0), pad = useRef<HTMLCanvasElement | null>(null), size = useRef<number[]>([0, 0, 1, 1]), gone = useRef(false), same = useRef(0), link = useRef(""), job = useRef(0), asked = useRef(0), held = useRef(false);
  const one = 1 / (fps || 30), typed = readFeet(text);
  // The lens: as the film says, or as somebody picked. With neither it stays open, and the answer allows for it.
  const optics: { lens?: number; zoom?: boolean } = named && glass === glassOf(named) ? { lens: lensOf(named) as number } : glass === "zoomed" ? { zoom: true } : glass ? { lens: lensOf(glass === "wide" ? 13 : 26) as number } : {}, zoomed = !!optics.zoom;
  useEffect(() => { gone.current = false; return () => { gone.current = true; if (link.current) URL.revokeObjectURL(link.current); link.current = ""; }; }, []);

  /* one picture at a time */
  const clock = useRef<{ one: number; echo: boolean; known: number[] }>({ one: 1 / 30, echo: false, known: [] });
  const seek = useCallback(async (t: number, raw = false) => {
    const v = vid.current as Vid, { one, echo } = clock.current, to = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001)); let seen: number | null = null, over = false;
    // When a picture really starts. Safari answers with the time that was asked for, so there it is worked out from the times heard while the film was playing.
    const starts = () => { let from = 0; for (const k of clock.current.known) if (k <= to + one * 0.05 && k > from) from = k; return from + Math.max(0, Math.floor((to - from) / one + 0.05)) * one; };
    // Safari can also answer late, with the picture before this one. That is not the answer, so keep listening.
    const hear = (_: number, m: Seen) => { if (over) return; if (Math.abs(m.mediaTime - to) < one * 2.2) seen = m.mediaTime; else v.requestVideoFrameCallback?.(hear); }; v.requestVideoFrameCallback?.(hear);
    await new Promise<void>((ok) => { const end = () => { v.removeEventListener("seeked", end); ok(); }; v.addEventListener("seeked", end); setTimeout(end, 2500); v.currentTime = to; });
    if (v.requestVideoFrameCallback) for (let i = 0; i < 12 && seen === null; i++) await pause(16);
    over = true; if (v.error) throw new Shut("broke"); return raw ? seen ?? to : seen === null || echo ? starts() : seen;
  }, []);
  /** The picture on show, as plain dots. Never more than 1920 long. */
  const grab = useCallback((t: number, most = MOST): Pic => {
    const v = vid.current!, k = Math.min(1, most / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k), c = (pad.current ??= document.createElement("canvas")); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(v, 0, 0, w, h); return { t, w, h, data: g.getImageData(0, 0, w, h).data };
  }, []);
  /** Say why, and go back to picking. Never leave somebody waiting on a film that is not coming. */
  const giveUp = useCallback((e: unknown) => { const v = vid.current; if (gone.current || !v) return; job.current++; ++turn.current; v.pause(); v.removeAttribute("src"); setBusy(false); setFollowing(false); setReady(false); setOops(WHY[e instanceof Shut ? e.why : "no"]); setStep("pick"); }, []);
  const show = useCallback(async (t: number) => {
    if (!vid.current) return; const mine = ++turn.current; setBusy(true); try { let seen = await seek(t);
    // In a screen recording every picture is there twice. Settle on the first of the two, so that its time is right.
    if (twice && mine === turn.current && seen > one / 2) { const now = greys(grab(0, 480)), t = seen, prev = await seek(t - one / 2); seen = apart(now, greys(grab(0, 480))) < same.current ? prev : await seek(t + one / 2); }
    if (mine !== turn.current) return; setAt(seen); setBusy(false); } catch (e) { if (mine === turn.current) giveUp(e); }
  }, [seek, grab, twice, one, giveUp]);
  const pick = (f?: File) => {
    const v = vid.current; if (!f || !v) return; setOops(""); if (f.type && !f.type.startsWith("video/")) { setOops("That file is not a film."); return; }
    setRing([]); setTaps([]); setLive([]); setPath(null); setFps(0); setReady(false); setTwice(false); setNamed(null); setGlass(null); setStep("ask"); clock.current = { one: 1 / 30, echo: false, known: [] }; if (link.current) URL.revokeObjectURL(link.current); link.current = URL.createObjectURL(f); asked.current = 0; v.src = link.current; nudge(); const mine = ++job.current; learn(f, mine);
    lensIn(f.size, (a: number, b: number) => f.slice(a, b).arrayBuffer()).then((mm: number | null) => { if (mm && mine === job.current && !gone.current) { setNamed(mm); setGlass(glassOf(mm)); } });
  };
  /** Ask it to play. An iPhone loads no picture until then, and in Low Power Mode it will only listen while somebody is pressing a button. */
  const nudge = () => { const v = vid.current!; v.muted = v.defaultMuted = true; v.playsInline = true; v.play().catch(() => {}); };
  // Open it, then how many pictures a second: play a moment quietly and slowly, and look at the gaps. Then look for black bars and for pictures shown twice.
  // Nothing here waits for the browser to say that it is ready, because some never say it.
  const learn = async (film: File, mine: number) => {
    const v = vid.current as Vid, off = () => gone.current || mine !== job.current, late = () => asked.current > 0 && performance.now() - asked.current > LONG, times: number[] = []; let packed = film.size > 4e8; held.current = true;
    const again = async () => { packed = true; const b = await repack(film).catch(() => null); if (!b || off()) return; const old = link.current; link.current = URL.createObjectURL(b); v.src = link.current; URL.revokeObjectURL(old); nudge(); await pause(200); };
    try {
      for (let i = 1, blind = 0; v.readyState < 2 || !v.videoWidth; i++) {
        if (off()) return; if (v.error || (i > 40 && !v.readyState)) { if (!packed) { await again(); continue; } if (v.error) throw new Shut("no"); }
        if (v.readyState >= 2 && ++blind > 15) throw new Shut("blind"); if (late()) throw new Shut("slow");
        if (i % 10 === 0 && v.paused) nudge(); await pause(100);
      }
      if (v.requestVideoFrameCallback) {
        // It may still refuse to play until the button is pressed. A film that has not been played cannot be timed.
        for (;;) { const no = await Promise.race([v.play().then(() => "", (e: Error) => e.name), pause(1500).then(() => "")]); if (off()) return; if (no !== "NotAllowedError" || (asked.current && performance.now() - asked.current > 4000)) break; await pause(150); }
        held.current = false; v.pause(); await long(v); await seek(0); if (off()) return;
        v.playbackRate = 0.25; let ears = true; const look = (_: number, m: Seen) => { if (!ears) return; times.push(m.mediaTime); if (times.length < 24) v.requestVideoFrameCallback!(look); }; v.requestVideoFrameCallback(look);
        await Promise.race([v.play().catch(() => {}), pause(1500)]); for (let i = 0; i < 40 && times.length < 24 && !v.ended; i++) await pause(50); ears = false; v.pause(); v.playbackRate = 1; if (off()) return;
      } else { held.current = false; v.pause(); await long(v); }
      const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 0.002).sort((a, b) => a - b), g = gaps[Math.floor(gaps.length * 0.3)];
      const n = g ? [24, 25, 30, 50, 60, 100, 120, 240].reduce((a, b) => (Math.abs(1 / g - b) < Math.abs(1 / g - a) ? b : a)) : 30; setFps(n); setDur(v.duration);
      // Ask for the middle of a picture whose start is known. A browser that says "the middle" is only repeating the question.
      const c = (clock.current = { one: 1 / n, echo: !times.length, known: times }), p = times[2] ?? times[0]; if (p !== undefined) { const ask = p + 0.4 / n; c.echo = Math.abs((await seek(ask, true)) - ask) < 0.1 / n; if (off()) return; }
      const mid = v.duration / 2; await seek(mid); if (off()) return; const k = Math.min(1, MOST / Math.max(v.videoWidth, v.videoHeight)); size.current = (inside(grab(0)) as number[]).map((q) => q / k);
      if (n === 50 || n === 60) { const d: number[] = []; let last = null; for (let i = 0; i < 13; i++) { await seek(mid + (i + 0.5) / n); if (off()) return; const p = greys(grab(0, 480)); if (last) d.push(apart(last, p)); last = p; } const s = [...d].sort((a, b) => a - b); same.current = (s[3] + s[9]) / 2; setTwice(doubled(d)); }
      setAt(await seek(0)); if (!off()) setReady(true);
    } catch (e) { if (!off()) giveUp(e); }
  };
  /** A film recorded by a web page can come without its length. Going far past the end makes the browser work it out. */
  const long = async (v: Vid) => { if (Number.isFinite(v.duration)) return; v.currentTime = 1e7; for (let i = 0; i < 40 && !Number.isFinite(v.duration); i++) await pause(100); if (!Number.isFinite(v.duration)) throw new Shut("no"); };

  /* drawing */
  const box = useCallback(() => { const c = view.current!, v = vid.current!, k = Math.min(c.clientWidth / v.videoWidth, c.clientHeight / v.videoHeight); return { k, x: (c.clientWidth - v.videoWidth * k) / 2, y: (c.clientHeight - v.videoHeight * k) / 2 }; }, []);
  const draw = useCallback(() => {
    const c = view.current, v = vid.current; if (!c || !v || !v.videoWidth) return; const d = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const g = c.getContext("2d")!, b = box(); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#101113"; g.fillRect(0, 0, W, H); g.drawImage(v, b.x, b.y, v.videoWidth * b.k, v.videoHeight * b.k);
    const to = (p: P): P => [b.x + p[0] * b.k, b.y + p[1] * b.k];
    const cross = (p: P, col: string) => { const [x, y] = to(p); g.lineWidth = 4; g.strokeStyle = "#000a"; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); g.lineWidth = 2; g.strokeStyle = col; } };
    const slow = path?.slow ?? 1, slid = path?.moves.reduce<Move | null>((m, q) => (!m || Math.abs(q.t - at / slow) < Math.abs(m.t - at / slow) ? q : m), null), back = slid && Math.abs(slid.t - at / slow) < 0.05 ? undo(slid.to as Four) : null, here = (p: P): P => (back ? (move(back as Four, p) as P) : p);
    if (ring.length >= 4) { const [l, r, f, n] = ring.map((p) => to(here(p))), a = Math.atan2(r[1] - l[1], r[0] - l[0]); g.lineWidth = 2; g.strokeStyle = "#ffc930"; g.beginPath(); g.ellipse((l[0] + r[0]) / 2, (l[1] + r[1]) / 2, Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, Math.abs(n[1] - f[1]) / 2, a, 0, 7); g.stroke(); } else ring.forEach((p) => cross(p, "#ffc930"));
    const list = path ? path.marks.map((m) => to(here([m.x, m.y]))) : (live.length ? live : taps).map((m) => to([m.x, m.y])), many = !!path || live.length > 0;
    if (list.length) { g.lineWidth = many ? 1.5 : 2.5; g.strokeStyle = "#ff5229"; g.beginPath(); list.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); for (const p of list) { g.beginPath(); g.arc(p[0], p[1], many ? Math.max(1.8, Math.min(3.5, W / 260)) : 4.5, 0, 7); g.fillStyle = "#ff5229"; g.fill(); g.lineWidth = many ? 0.8 : 1.5; g.strokeStyle = "#fff"; g.stroke(); } }
    const l = lens.current!, a = aim.current; l.style.display = a ? "block" : "none"; if (!a) return;
    const e = l.getContext("2d")!, S = LENS * 2, w = LENS / ZOOM / Math.max(b.k, 0.35); if (l.width !== S) l.width = l.height = S; e.imageSmoothingEnabled = false; e.fillStyle = "#101113"; e.fillRect(0, 0, S, S); e.drawImage(v, a.x - w / 2, a.y - w / 2, w, w, 0, 0, S, S);
    for (const [q, col] of [[6, "#000a"], [2.5, "#ffc930"]] as [number, string][]) { e.lineWidth = q; e.strokeStyle = col; e.beginPath(); e.moveTo(S / 2, S * 0.2); e.lineTo(S / 2, S * 0.45); e.moveTo(S / 2, S * 0.55); e.lineTo(S / 2, S * 0.8); e.moveTo(S * 0.2, S / 2); e.lineTo(S * 0.45, S / 2); e.moveTo(S * 0.55, S / 2); e.lineTo(S * 0.8, S / 2); e.stroke(); }
    const [x, y] = to([a.x, a.y]), high = y > LENS + 40; l.style.left = `${Math.min(W - LENS - 6, Math.max(6, x - LENS / 2))}px`; l.style.top = `${high ? y - LENS - 34 : Math.min(H - LENS - 6, y + 40)}px`;
  }, [box, taps, live, ring, path, at]);
  const shown = (step === "mark" || step === "watch") && !hidden;
  useEffect(() => { if (shown) draw(); }, [draw, shown, at]);
  useEffect(() => { if (!shown || !view.current) return; const o = new ResizeObserver(() => draw()); o.observe(view.current); return () => o.disconnect(); }, [draw, shown]);

  /* pointing: press near it, slide to line it up (the mark moves slower than the finger), let go */
  const down = (e: React.PointerEvent) => { if (step !== "mark" || busy || following || (path && ring.length > 3) || e.button) return; const r = view.current!.getBoundingClientRect(), b = box(); e.currentTarget.setPointerCapture(e.pointerId); aim.current = { x: (e.clientX - r.left - b.x) / b.k, y: (e.clientY - r.top - b.y) / b.k, px: e.clientX, py: e.clientY }; draw(); };
  const slide = (e: React.PointerEvent) => { const a = aim.current; if (!a) return; const b = box(), f = 0.35 / b.k; a.x += (e.clientX - a.px) * f; a.y += (e.clientY - a.py) * f; a.px = e.clientX; a.py = e.clientY; draw(); };
  const lift = () => {
    const a = aim.current; aim.current = null; if (!a) return; const v = vid.current!, p: P = [a.x, a.y]; if (p[0] < 0 || p[1] < 0 || p[0] > v.videoWidth || p[1] > v.videoHeight) { draw(); return; } setOops("");
    if (path) { setRing([...ring, p]); return; }
    const m: Mark = { t: at, x: p[0], y: p[1] }; setTaps([...taps.filter((q) => Math.abs(q.t - m.t) > one / 3), m].sort((q, r) => q.t - r.t));
    if (at + one < v.duration) show(at + one * (twice ? 2.5 : 1.5));
  };
  const back = () => { setOops(""); if (path && ring.length) setRing(ring.slice(0, -1)); else if (path) byHand(); else if (taps.length) { const l = taps[taps.length - 1]; setTaps(taps.slice(0, -1)); show(l.t + one * 0.5); } };
  /** Somebody points at the disc instead. */
  const byHand = (why = "") => { setPath(null); setRing([]); setTaps([]); setLive([]); setOops(why); setStep("mark"); show(at); };

  /* 1. watch: the film plays through once, and small grey pictures of it are looked at. `saw` says what share of its pictures this device kept up with */
  const watch = async (rate: number) => {
    const v = vid.current as Vid, k = Math.min(1, SMALL / Math.max(v.videoWidth, v.videoHeight)), finders = (fps < 100 && !twice ? [1, 4, 8] : [1]).map((slow) => ({ slow, f: new Finder({ lag: 0.1 * slow }) })); let pics: Small[] = [], before: ReturnType<typeof greys> | null = null, asked = 0, was = -9, pair = NaN; const gaps: number[] = [], used: number[] = [];
    const keep = (t: number) => { const { w, h, data } = grab(t, SMALL), a = new Uint8Array(w * h); for (let i = 0, j = 0; i < a.length; i++, j += 4) a[i] = (data[j] * 77 + data[j + 1] * 151 + data[j + 2] * 28) >> 8; pics.push({ t, w, h, data: a }); };
    const look = async (from: number, to: number) => { const list = pics; pics = []; for (const [i, p] of list.entries()) { if (gone.current) return; const g = greys(p as unknown as { w: number; h: number; data: Uint8ClampedArray }); let t = p.t; if (before && twice) {
        // Every picture is there twice, and playing can skip one. The second of a pair is really from one step earlier, and the pairs keep in step.
        const d = apart(before, g), i = Math.round(t * fps); gaps.push(d); const top = [...gaps.slice(-24)].sort((a, b) => b - a)[Math.min(gaps.length, 24) >> 2], again = d < 0.4 * top; if (again && i - was === 1) pair = was; was = i; if (again) { before = g; continue; } if (Math.abs(i - pair) % 2 === 1) t -= one;
      } before = g; used.push(t); for (const { f } of finders) f.add(t, g); if (i % 4 === 3) { setPart(from + ((to - from) * i) / list.length); await pause(); } } };
    // Playing is many times quicker than stepping. If this device drops pictures it plays slower, and if it will not play at all it steps.
    const play = (rate: number, from: number) => new Promise<"end" | "full" | "slow" | "no">((ok) => {
      let n = 0, last = performance.now(), first = -1, shut = false; const stop = (r: "end" | "full" | "slow" | "no") => { shut = true; clearInterval(watchdog); v.removeEventListener("ended", ended); v.pause(); ok(r); }, ended = () => stop("end"), watchdog = setInterval(() => { if (gone.current || performance.now() - last > 2500) stop(n ? "end" : "no"); }, 300);
      const see = (_: number, m: Seen) => { if (shut) return; last = performance.now(); if (gone.current) return stop("end"); if (first < 0) first = m.mediaTime; n++; clock.current.known.push(m.mediaTime); keep(m.mediaTime); setAt(m.mediaTime); setPart((0.6 * m.mediaTime) / v.duration); const ran = m.mediaTime - first; if (rate > 0.25 && ran > 0.8 && ran < 2 && n / ran < 0.7 * Math.min(30, fps)) return stop("slow"); if (pics.length > 220) return stop("full"); if (v.ended) return stop("end"); v.requestVideoFrameCallback!(see); };
      v.muted = true; v.playbackRate = rate; v.addEventListener("ended", ended); v.requestVideoFrameCallback!(see); if (from >= 0) v.currentTime = from; v.play().catch(() => stop("no"));
    });
    let how: string = v.requestVideoFrameCallback && rate ? "" : "no", from = 0; while (how !== "no" && how !== "end" && !gone.current) { how = await play(rate, from); if (how === "slow") { rate /= 2; pics = []; from = 0; } else if (how === "full") { from = -1; await look(asked, (asked = (0.6 * v.currentTime) / v.duration)); } }
    v.playbackRate = 1; if (how === "no") { pics = []; const began = performance.now(); let steps = 0; for (let t = 0; t < v.duration && !gone.current; t += Math.max(one, 1 / 30)) { const s = await seek(t + one * 0.4); if (++steps === 8 && performance.now() - began > 9000) throw new Shut("broke"); keep(s); setAt(s); setPart((0.6 * t) / v.duration); if (pics.length > 220) await look(0, 0); } }
    if (gone.current) return { saw: 1, found: null }; setDoing("find"); await look(0.6, 0.85);
    const facts = { wide: SMALL * Math.min(1, Math.max(v.videoWidth, v.videoHeight) * k / SMALL), size: size.current.map((q) => q * k), tape: feet ? feet * FT : null, disc, ...optics }; let best = null as (Found & { slow: number }) | null, n = 0; const rest = async () => { setPart(0.85 + 0.15 * (1 - 1 / (1 + n++ / 6))); await pause(); return gone.current; };
    for (const { slow, f } of finders) { const r = (await judge(f, { ...facts, slow }, rest)) as Found | null; if (r && r.worth >= SURE && (!best || r.worth > best.worth * 1.3)) best = { ...r, slow }; if (best) break; }
    // The first moments out of the hand say the most about the angle. If any of those pictures were skipped, go back and look at them one at a time.
    if (best && how !== "no") {
      const step = one * (twice ? 2 : 1), lag = 0.1 * best.slow, hop = step * Math.max(1, Math.round((lag * 0.25) / step)), t0 = best.marks[0].t, span: number[] = []; for (let j = -Math.ceil((4.5 * lag) / hop); j * hop <= 5 * lag; j++) { const t = t0 + j * hop; if (t >= 0 && t < v.duration - one * 0.6) span.push(t); }
      if (span.some((t) => !used.some((u) => Math.abs(u - t) < step * 0.6))) {
        const close = new Finder({ lag }); for (const t of span) { await seek(t + one * 0.5); if (gone.current) return { saw: 1, found: null }; keep(t); const [p] = pics.splice(0); close.add(t, greys(p as unknown as { w: number; h: number; data: Uint8ClampedArray })); }
        const r = (await judge(close, { ...facts, slow: best.slow }, rest)) as Found | null, same = r?.marks.some((m) => best!.marks.some((q) => Math.abs(q.t - m.t) < step * 0.6 && Math.hypot(q.own[0] - m.own[0], q.own[1] - m.own[1]) < SMALL * 0.012)); if (r && same && r.marks[0].t < best.marks[0].t + step * 0.6) best = { ...r, slow: best.slow };
      }
    }
    return { saw: how === "no" ? 1 : used.length / (v.duration * Math.min(60, fps / (twice ? 2 : 1)) * 0.98 || 1), rate, found: best && { slow: best.slow, taps: best.marks.map((m) => ({ t: m.t, x: m.own[0] / k, y: m.own[1] / k })) } };
  };
  /* 2. follow: the same few moments again, at full size, one picture at a time. Places it `found` itself all sit on the first picture of a pair, so it can step over the copies */
  const chase = async (all: Mark[], likely: number, found = false) => {
    const v = vid.current!, k = Math.min(1, MOST / Math.max(v.videoWidth, v.videoHeight)), from = found ? all.slice(0, 3) : all, start = from[0].t, big = (m: Mark) => ({ t: m.t / likely, x: m.x * k, y: m.y * k }); setOops(""); setLive([]); setDoing("follow"); setFollowing(true); ++turn.current;
    const film = { size: size.current.map((q) => q * k), tape: feet ? feet * FT : 45, disc, ...optics }; // with no tape, any throw will do for following it
    const pic = grab(((await seek(start + one * 0.5)), start / likely)), pairs = twice && !found, every = Math.max(1, Math.round((fps * likely) / 60)) * (twice && found ? 2 : 1), times = Array.from({ length: Math.ceil((1.6 * likely) / one / every) }, (_, i) => start + i * every * one).concat(all.map((m) => m.t)).sort((a, b) => a - b).filter((t, i, l) => t < v.duration && (!i || t - l[i - 1] > one * 0.5)); let i = 1, last = start + one * 0.5, first = true;
    // The first picture is already open. Asked for the same one again, a browser may not say which it is showing.
    const next = async () => { if (first) { first = false; setAt(start); return pic; } while (i < times.length && !gone.current) { const t = await seek(times[i++] + one * 0.5); if (t > last + 1e-4) { last = t; setAt(t); return grab(t / likely); } } return null; };
    const guess = (list: Mark[]) => { const f = solve({ ...film, quick: true, marks: list }); return "error" in f ? null : (t: number) => f.draw([t])[0]; };
    const r = (await follow({ home: pic, next, marks: from.map(big), hints: found ? all.map(big) : [], twice: pairs, said: (_: number, p: Mark) => setLive((l) => [...l, { t: p.t, x: p.x / k, y: p.y / k }]), guess })) as { error?: string; marks: Mark[]; moves: Move[] }; if (gone.current) return null;
    if (found && !r.error) r.marks = onward({ film: { ...film, quick: true }, marks: r.marks, till: all[all.length - 1].t / likely }) as Mark[];
    // Then backwards. In small grey pictures a disc can be lost against the trees as it leaves the hand, and those first moments say the most about the angle.
    if (found && !r.error && r.marks.length > 6) {
      const step = every * one, t0 = r.marks[0].t; let n = 3; const prev = async () => { while (n > -10 && !gone.current) { const t = t0 * likely + n-- * step; if (t < 0) return null; if (t >= v.duration - one * 0.6) continue; const s = await seek(t + one * 0.5); setAt(s); return grab(-s / likely); } return null; };
      const b = (await follow({ home: pic, next: prev, known: r.marks.slice(0, 6).map((m) => ({ ...m, t: -m.t })).reverse() })) as { marks?: Mark[]; moves?: Move[] }, early = (b.marks ?? []).filter((m) => -m.t < t0 - (0.5 * step) / likely).map((m) => ({ ...m, t: -m.t })).reverse();
      if (gone.current) return null; const whole = toHand({ film: { ...film, quick: true }, marks: r.marks, early }) as Mark[]; if (whole.length > r.marks.length) { r.marks = whole; r.moves = [...(b.moves ?? []).map((m) => ({ ...m, t: -m.t })).filter((m) => m.t < t0 - (0.5 * step) / likely && m.t > whole[0].t - (0.5 * step) / likely).reverse(), ...r.moves]; }
    }
    setFollowing(false); setLive([]);
    if (r.error) return "The camera moved too much to follow it. Rest the phone on something and film the next one.";
    if (r.marks.length < 5) return `It only found the disc in ${r.marks.length} pictures, which is too few. Tap it in more of them, and follow again.`;
    // Slow motion saved as an ordinary film gives itself away here: the flight only fits at the right speed.
    const { slow: more, r: flown } = pace({ ...film, marks: r.marks }, 1, fps < 100 && !twice ? (likely > 1 ? [0.5, 2] : [2, 4, 8]) : []), good = "error" in flown ? r.marks : (flown.marks as Mark[]).map((m) => ({ ...m, t: m.t * more }));
    return { home: start, slow: likely * more, marks: good.map((m) => ({ t: m.t / more, x: m.x / k, y: m.y / k, give: (m.give ?? 0) / k })), moves: r.moves.map((m) => ({ t: m.t / more, to: [m.to[0], m.to[1], m.to[2] / k, m.to[3] / k] })) } as Path;
  };
  /* 3. read: what the throw was */
  const read = async (from: Path, circle: P[] | null): Promise<string> => {
    const v = vid.current!, film = { size: size.current, ...optics, away: !feet && zoomed ? away * FT : null, disc, marks: from.marks, ring: circle }, tape = feet ? feet * FT : null, give = walked && feet === walked.feet ? walked.give : 0, m = solve({ ...film, tape, tapeGive: Math.max(0.4, (give * FT) / 1.65) });
    if ("error" in m) return m.error === "ring" ? "Those taps do not make a circle. Undo, and tap its left and right ends first." : m.error === "above" ? "This was filmed from too high up. Film it from the ground or a few steps up." : "There is too little of the flight to read. Tap the disc in a few more pictures.";
    if (m.speed < 10 || m.speed > 33) return `That reads as ${Math.round(m.speed * MPH)} miles an hour, which is ${m.speed < 10 ? "slower" : "faster"} than any real throw. Check that the dots sit on the disc.`;
    if (feet && m.cost > 9 * m.marks.length) return `That does not look like a throw of ${sayFeet(feet)}. Check that the dots sit on the disc, and check the tape.`;
    // What it saw, drawn on the film: the circle, the disc where it was found, and the flight it worked out.
    await seek(from.home + one * 0.5); const [sx, sy, sw, sh] = size.current, z = Math.min(1, 1280 / sw), c = document.createElement("canvas"); c.width = Math.round(sw * z); c.height = Math.round(sh * z); const g = c.getContext("2d")!, to = ([x, y]: number[]): P => [(x - sx) * z, (y - sy) * z]; g.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const t0 = from.marks[0].t, air = fly({ speed: m.speed, angle: m.angle, tilt: m.tilt, wind: m.wind, height: m.height, disc }).time, line = (m.draw(Array.from({ length: 80 }, (_, i) => t0 + (air * i) / 79)) as number[][]).map(to), u = c.height > c.width ? c.height / 850 : c.width / 1280; g.lineCap = g.lineJoin = "round";
    for (const [w, col] of [[9, "#0008"], [5, "#ffc930"]] as [number, string][]) { g.lineWidth = w * u; g.strokeStyle = col; g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); const o = m.oval as Oval | null; if (!o) continue; g.lineWidth = (w * u) / 2; g.beginPath(); g.ellipse(...to([o.x, o.y]), o.a * z, o.b * z, o.turn, 0, 7); g.stroke(); }
    for (const p of from.marks.map((q) => to([q.x, q.y]))) { g.beginPath(); g.arc(p[0], p[1], 5 * u, 0, 7); g.fillStyle = "#ff5229"; g.fill(); g.lineWidth = 1.5 * u; g.strokeStyle = "#fff"; g.stroke(); }
    const say = (q: typeof m): Partial<Reading> => ("error" in q ? {} : { speed: q.speed, angle: q.angle, give: q.give, angleGive: q.angleGive, tilt: q.tilt, wind: q.wind, height: q.height });
    // With the circle, the film has its own opinion of the distance, which is worth hearing beside the tape.
    const alone = circle && (tape ? solve({ ...film, tape: null }) : m), own = alone && !("error" in alone) ? { far: alone.far / FT, farGive: alone.farGive / FT } : {};
    done({ ...say(m), ...own, speed: m.speed, angle: m.angle, give: m.give, angleGive: m.angleGive, away: m.away / FT, tall: m.tall / FT, pictures: from.marks.length, slow: from.slow, circle: !!circle, walked: give || undefined, shot: c.toDataURL("image/jpeg", 0.86), disc, feet, how: "film", taped: circle ? (f) => say(solve({ ...film, tape: f * FT }) as typeof m) : undefined,
      sharpen: circle ? undefined : () => { reopen(); setRing([]); setOops(""); setStep("mark"); show(from.home + one * 0.5); }, wrong: () => { reopen(); byHand(); } });
    return "";
  };
  const settle = async (p: Path | string | null) => {
    if (!p) return; if (typeof p === "string") { setTaps([]); setStep("mark"); setOops(p); show(at); return; }
    setPath(p); setRing([]); if (feet) { const no = await read(p, null); if (no) { setStep("mark"); setOops(no); show(p.home + one * 0.5); } } else { setStep("mark"); show(p.home + one * 0.5); }
  };
  const start = (f: number | null) => { setFeet(f); setOops(""); setPart(0); setPath(null); setTaps([]); setLive([]); setDoing(ready ? "watch" : "open"); setStep("watch"); if (!ready) { asked.current = performance.now(); if (held.current) nudge(); } };
  // The canvas has to be on the page before the film plays into it.
  const begun = useRef(false); useEffect(() => {
    if (step !== "watch") { begun.current = false; return; } if (!ready || begun.current) return; begun.current = true; setDoing("watch");
    (async () => {
      let r = await watch(1), found = r.found; const again = async (rate: number) => { if (found || gone.current) return; setDoing("again"); r = await watch(rate); found = r.found; };
      // A busy device leaves pictures out, or hands one over a moment late with the wrong time on it. Slower helps with the first. One picture at a time cannot go wrong, so that always gets its turn.
      if (r.saw < 1) await again((r.rate ?? 1) / 2); await again(0); if (gone.current) return; if (!found) { setStep("mark"); setTaps([]); setOops("I could not pick the disc out by myself. Show me where it is and I will do the rest."); show(0); return; } setPart(1); await settle(await chase(found.taps, found.slow, true)); })().catch((e) => { if (gone.current) return; if (e instanceof Shut) { giveUp(e); return; } setFollowing(false); byHand("Something went wrong while looking. Show me where the disc is and I will do the rest."); });
  }, [step, ready]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once each time the film is handed over
  // On a computer a film can be dropped anywhere on the page.
  const open = useRef(pick); useEffect(() => { open.current = pick; });
  useEffect(() => {
    if (step !== "pick" || hidden) return; const drag = (e: DragEvent) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); setOver(true); }, leave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); }, drop = (e: DragEvent) => { e.preventDefault(); setOver(false); open.current(e.dataTransfer?.files[0]); };
    addEventListener("dragover", drag); addEventListener("dragleave", leave); addEventListener("drop", drop); return () => { removeEventListener("dragover", drag); removeEventListener("dragleave", leave); removeEventListener("drop", drop); };
  }, [step, hidden]);
  const n = ring.length, working = step === "watch" || following, want = working ? (doing === "open" ? "Opening the film" : doing === "watch" ? "Watching the throw" : doing === "again" ? "Watching it again, slower" : doing === "find" ? "Looking for the disc" : "Following the disc") : path ? (n < 4 ? `Tap ${CIRCLE[n]}` : "Does it sit on the circle?") : !taps.length ? "Tap the middle of the disc" : "Tap the disc again";
  const help = working ? (doing === "open" ? "This takes a few seconds." : doing === "watch" ? "This takes as long as the film does." : doing === "again" ? "This device skipped some pictures the first time." : doing === "find" ? "It is the one thing that flies like a discus." : live.length ? `${live.length} pictures so far.` : "One picture at a time.") : path ? (n < 4 ? "Press, slide to line it up, and let go." : "If it does not, undo and tap it again.") : !taps.length ? "Go to the first picture after it leaves the hand." : taps.length < 2 ? "This is the next picture. One more tap and it follows the rest." : "That is enough. It can follow the rest from here.";

  return (
    <>
      <video ref={vid} muted playsInline preload="auto" style={{ position: "fixed", width: 2, height: 2, opacity: 0.01, pointerEvents: "none", left: 0, bottom: 0 }} />
      {!hidden && step === "pick" && (
        <div className="pair" data-over={over}>
          <div className="ask">
            <h1>{over ? "Let go to open it" : "Pick your film"}</h1>
            <p className="lead">Filmed from the side or from behind, with the phone still. It stays on this device.</p>
            <label className="file">Choose a film<input type="file" accept="video/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {oops ? <p className="oops" role="alert">{oops}</p> : <p className="lead small desk">Or drop it anywhere on this page.</p>}
          </div>
          <Scan to="film" title="Is the film on your phone?">Point its camera at this. The page opens there, and nothing has to be sent.</Scan>
        </div>
      )}
      {!hidden && step === "ask" && pacing && <Walk stride={stride} setStride={setStride} back={() => setPacing(false)} done={(w) => { setWalked(w); setText(w.give ? String(w.feet) : sayFeet(w.feet)); setOops(""); setPacing(false); }} />}
      {!hidden && step === "ask" && !pacing && (
        <form className="ask far" onSubmit={(e) => { e.preventDefault(); if (typed) start(typed); else setOops("Type the distance in feet and inches, like 118 6."); }}>
          <h1>How far did it go?</h1>
          <input className="big" autoFocus inputMode="text" autoComplete="off" aria-label="Distance in feet and inches" placeholder="118 6" value={text} onChange={(e) => { setText(e.target.value); setOops(""); }} />
          <button type="button" className="plain" onClick={() => setPacing(true)}>Walk it off instead</button>
          <div className="both"><DiscPick disc={disc} set={setDisc} />
          <fieldset className="picks"><legend>{named ? "The lens, as your film says" : "Which lens, if you know?"}</legend>{GLASS.map(([v, t]) => <label key={v}><input type="radio" name="lens" checked={glass === v} onChange={() => setGlass(v)} />{t}</label>)}</fieldset></div>
          {oops && <p className="oops" role="alert">{oops}</p>}
          <div className="doors" style={{ marginTop: 0 }}><button type="submit" disabled={!text.trim()}>Work it out</button><button type="button" className="plain" onClick={() => start(null)}>I didn&rsquo;t tape it</button></div>
        </form>
      )}
      {shown && (
        <>
          <div className="steps"><div><h1 aria-live="polite">{want}</h1>{oops ? <p className="oops" role="alert">{oops}</p> : <p>{help}</p>}</div></div>
          <div className="screen" aria-busy={busy || working} onPointerDown={down} onPointerMove={slide} onPointerUp={lift} onPointerCancel={() => { aim.current = null; draw(); }}><canvas ref={view} aria-label="The film, one picture at a time" /><canvas ref={lens} className="lens" style={{ display: "none" }} aria-hidden="true" /></div>
          {working ? <div className="deck"><progress max={1} value={doing === "follow" || doing === "open" ? undefined : part} aria-label="How far it has got" /></div> : path ? (
            <div className="deck">
              {!feet && zoomed && <label className="away">Phone to circle <input type="number" min={5} max={300} inputMode="numeric" aria-label="Feet from the phone to the circle" value={away || ""} onChange={(e) => setAway(Math.max(0, Math.min(300, +e.target.value)))} /> feet</label>}
              <button type="button" className="grey" onClick={back}>{n ? "Undo" : "That is not the disc"}</button>
              {feet && n < 4 && <button type="button" className="grey" onClick={() => read(path, null).then((no) => { if (no) setOops(no); }, giveUp)}>Skip</button>}
              <button type="button" className="last" onClick={() => read(path, ring).then((no) => { if (no) setOops(no); }, giveUp)} disabled={busy || n < 4 || (!feet && zoomed && away < 5)}>Read it</button>
            </div>
          ) : (
            <div className="deck">
              <button type="button" className="grey" onClick={() => show(at - one * 0.5)} aria-label="One picture back">Back</button>
              <input type="range" aria-label="Place in the film" min={0} max={Math.max(0.01, dur - one / 2)} step={one / 2} value={at} onChange={(e) => show(+e.target.value)} />
              <button type="button" className="grey" onClick={() => show(at + one * (twice ? 2.5 : 1.5))} aria-label="One picture on">Next</button>
              <button type="button" className="grey" onClick={back} disabled={!taps.length}>Undo</button>
              <button type="button" onClick={() => chase(taps, 1).then(settle).catch(giveUp)} disabled={taps.length < 2 || busy}>Follow it</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
