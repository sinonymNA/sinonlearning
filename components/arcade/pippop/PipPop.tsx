"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// PIP POP: drop dice on a 5x5 board, three touching faces merge one pip higher, chains score more, sixes make gems and three gems blow up the board.
// All rules live in arcade-server/pippop/engine.mjs; this file only draws the state and replays the events place()/hold()/smash() return.
// Drag and hover are imperative (ghost transform + cell classes) so moving a finger never re-renders React.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { newGame, place, rotate, hold as holdMove, smash, canPlace, hammerReady, canHold as holdAllowed, validState, daySeed, RULES, SIZE, CELLS, GEM } from "../../../arcade-server/pippop/engine.mjs";
import { PrefsProvider, usePrefs, sfx, tone } from "../prefs";
import "./pippop.css";

export const GAME_NAME = "Pip Pop";
const KEY = "pippop:v1";
type Board = (number | null)[];
type Shown = { b: Board; s: number[]; a: Record<number, string> };
type Save = { best: number; daily: { day: string; best: number } | null; game: any; dailyGame: any };
type Over = { score: number; newBest: boolean; daily: boolean; merges: number; gems: number; streak: number };
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const COLOR = ["", "#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#db2777", "#e0f2fe"];
const TIP = "TAP TO TURN \u2022 DRAG TO PLACE";
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const empty = (): Board => Array(CELLS).fill(null);

function loadSave(): Save {
  const blank: Save = { best: 0, daily: null, game: null, dailyGame: null };
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (!j) return blank;
    return { best: Number(j.best) || 0, daily: j.daily && typeof j.daily.day === "string" ? { day: j.daily.day, best: Number(j.daily.best) || 0 } : null,
      game: validState(j.game) && !j.game.over && !j.game.daily ? j.game : null, dailyGame: validState(j.dailyGame) && !j.dailyGame.over && j.dailyGame.daily === dayKey() ? j.dailyGame : null };
  } catch { return blank; }
}
function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: the game still plays */ } }

export default function PipPop() { return <PrefsProvider><Inner /></PrefsProvider>; }

function GemIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden><path d="M6 3h12l4 6-10 12L2 9z" fill="#fff" /><path d="M2 9h20M9 3l-2 6 5 12 5-12-2-6" fill="none" stroke="#7dd3fc" strokeWidth="1.3" strokeLinejoin="round" /></svg>;
}
function Die({ v, size, cls }: { v: number; size?: string; cls?: string }) {
  return (
    <div className={`pip-die${cls ? " " + cls : ""}`} data-v={v} style={size ? { width: size, height: size } : undefined}>
      {v >= GEM ? <GemIcon /> : <div className="pip-face">{Array.from({ length: 9 }, (_, k) => <i key={k} className={PIPS[v].includes(k) ? "on" : ""} />)}</div>}
    </div>
  );
}
function Piece({ p, size, gap, cls }: { p: any; size: string; gap: string; cls?: string }) {
  const vert = p.dice.length > 1 && p.rot % 2 === 1, dice: number[] = p.dice.length > 1 && p.rot >= 2 ? [p.dice[1], p.dice[0]] : p.dice;
  return <div className={`pip-piece${cls ? " " + cls : ""}`} style={{ flexDirection: vert ? "column" : "row", gap }}>{dice.map((v, k) => <Die key={k} v={v} size={size} />)}</div>;
}
const Icon = {
  back: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>,
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /></svg>,
  sound: (on: boolean) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{on ? <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}</svg>,
  calm: (on: boolean) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">{on ? <path d="M4 12h16" /> : <path d="M3 12c3-6 6 6 9 0s6 6 9 0" />}</svg>,
  hammer: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 2.5l7 7-2.8 2.8-1.6-1.6-2 2-2.8-2.8 2-2-1.6-1.6z" /><path d="M11.6 9.6l2.8 2.8-9 9a2 2 0 01-2.8-2.8z" /></svg>,
};

function Inner() {
  const { prefs, set } = usePrefs();
  const calm = prefs.calm;
  const [save, setSave] = useState<Save | null>(null);
  const [screen, setScreen] = useState<"home" | "play">("home");
  const [game, setGame] = useState<any>(null);
  const [shown, setShown] = useState<Shown>({ b: empty(), s: Array(CELLS).fill(0), a: {} });
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [hammer, setHammer] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [msg, setMsg] = useState("");
  const [dragging, setDragging] = useState(false);
  const [kb, setKb] = useState<{ r: number; c: number } | null>(null);
  const [fresh, setFresh] = useState(0);
  const [entry, setEntry] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null), wrapRef = useRef<HTMLDivElement>(null), boardRef = useRef<HTMLDivElement>(null), fxRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null), spRef = useRef<HTMLButtonElement>(null), holdRef = useRef<HTMLButtonElement>(null), scoreRef = useRef<HTMLElement>(null);
  const cells = useRef<(HTMLDivElement | null)[]>([]);
  const gameRef = useRef<any>(null), shownRef = useRef(shown), busyRef = useRef(false), saveRef = useRef<Save | null>(null), calmRef = useRef(calm);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; lift: number } | null>(null), hov = useRef<number[]>([]), msgTimer = useRef<any>(null);
  const prevBest = useRef(0), prevDailyBest = useRef(0), hammerOn = useRef(false), kbRef = useRef<{ r: number; c: number } | null>(null);
  useEffect(() => { calmRef.current = calm; }, [calm]);
  useEffect(() => { hammerOn.current = hammer; }, [hammer]);
  useEffect(() => { kbRef.current = kb; }, [kb]);

  // ---- load the save once
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
  useEffect(() => { const s = loadSave(); saveRef.current = s; setSave(s); }, []);
  const commitSave = useCallback((s: Save) => { saveRef.current = s; setSave(s); writeSave(s); }, []);

  // ---- the board's cell size follows the space it has (never scrolls)
  useEffect(() => {
    const wrap = wrapRef.current, root = rootRef.current; if (!wrap || !root) return;
    const fit = () => { const w = wrap.clientWidth - 16, h = wrap.clientHeight - 10, c = Math.max(30, Math.min(104, Math.floor(Math.min(w, h) / 5.82)));
      root.style.setProperty("--cell", c + "px"); root.style.setProperty("--gap", Math.max(4, Math.round(c * 0.12)) + "px"); root.style.setProperty("--pad", Math.max(6, Math.round(c * 0.16)) + "px"); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(wrap); return () => ro.disconnect();
  }, [screen]);

  const show = useCallback((b: Board, a: Record<number, string> = {}) => {
    const prev = shownRef.current, s = prev.s.slice(); for (let i = 0; i < CELLS; i++) if (b[i] != null && (b[i] !== prev.b[i] || a[i])) s[i]++;
    const next = { b: b.slice(), s, a }; shownRef.current = next; setShown(next);
  }, []);
  const lock = (v: boolean) => { busyRef.current = v; setBusy(v); };

  // ---- persistence: every final state is saved at once (a refresh mid-animation keeps the move)
  const keep = useCallback((st: any) => {
    gameRef.current = st; setGame(st);
    const s = { ...(saveRef.current as Save) }; if (st.daily) s.dailyGame = st.over ? null : st; else s.game = st.over ? null : st;
    if (st.score > s.best) s.best = st.score; if (st.daily) { const was = s.daily && s.daily.day === st.daily ? s.daily.best : 0; s.daily = { day: st.daily, best: Math.max(was, st.score) }; }
    commitSave(s);
  }, [commitSave]);

  // ---- effects (imperative, no React work per particle)
  const centerOf = (i: number) => { const r = cells.current[i]?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }; };
  const float = (text: string, x: number, y: number, cls = "", color?: string) => {
    const fx = fxRef.current; if (!fx) return; const el = document.createElement("div"); el.className = "pip-float " + cls; el.textContent = text; el.style.left = x + "px"; el.style.top = y + "px"; if (color) el.style.color = color;
    fx.appendChild(el); setTimeout(() => el.remove(), 1100);
  };
  const burst = (x: number, y: number, color: string, n: number) => {
    const fx = fxRef.current; if (!fx || calmRef.current) return;
    for (let k = 0; k < n; k++) { const p = document.createElement("i"); p.className = "pip-pt"; p.style.background = color; p.style.left = x + "px"; p.style.top = y + "px"; fx.appendChild(p);
      const a = Math.random() * Math.PI * 2, d = 36 + Math.random() * 46; p.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(0)`, opacity: 0 }], { duration: 600, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => p.remove(); }
  };
  const shake = () => { const b = boardRef.current; if (!b || calmRef.current) return; b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); };
  const bumpScore = () => { const el = scoreRef.current; if (!el) return; el.classList.add("bump"); setTimeout(() => el.classList.remove("bump"), 140); };
  const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* optional */ } };
  const say = (t: string) => { setMsg(t); clearTimeout(msgTimer.current); msgTimer.current = setTimeout(() => setMsg(""), 1800); };

  // ---- replay the engine's events, then settle on the final state
  const replay = useCallback(async (prev: Board, events: any[], st: any, startScore: number) => {
    lock(true); const slow = calmRef.current ? 0.45 : 1; const b = prev.slice(); let sc = startScore;
    for (const e of events) {
      if (e.t === "place") { for (const [i, v] of e.cells) b[i] = v; show(b, Object.fromEntries(e.cells.map(([i]: number[]) => [i, "in"]))); sfx("pop"); buzz(8); await wait(150 * slow); }
      else if (e.t === "merge") {
        const to = cells.current[e.to]?.getBoundingClientRect(), anims: Promise<any>[] = [];
        if (to) for (const k of e.from) { const el = cells.current[k]?.firstElementChild as HTMLElement | null, r = cells.current[k]?.getBoundingClientRect(); if (!el || !r) continue;
          anims.push(el.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${to.left - r.left}px,${to.top - r.top}px) scale(.55)`, opacity: 0.25 }], { duration: 190 * slow, easing: "cubic-bezier(.55,0,.8,.4)", fill: "forwards" }).finished.catch(() => null)); }
        await Promise.all(anims); for (const k of e.from) b[k] = null; b[e.to] = e.v; show(b, { [e.to]: "up" }); sc += e.pts; setScore(sc); bumpScore();
        const c = centerOf(e.to); float(`+${e.pts}`, c.x, c.y - 6); if (e.wave > 1) float(`COMBO x${e.wave}`, c.x, c.y + 18, "combo");
        burst(c.x, c.y, COLOR[e.v - 1], 9); tone(392 * Math.pow(1.19, Math.min(e.wave - 1, 8)), 0.09, "triangle", 0.11); buzz(14); await wait(240 * slow);
      } else if (e.t === "gem") { const c = centerOf(e.to); sc += e.pts; setScore(sc); float("GEM!", c.x, c.y - 30, "", "#e0f2fe"); burst(c.x, c.y, "#ffffff", 16); sfx("good"); await wait(260 * slow); }
      else if (e.t === "boom") {
        for (const g of e.gems) (cells.current[g]?.firstElementChild as HTMLElement | null)?.classList.add("flash"); await wait(380 * slow);
        for (const k of e.cleared) (cells.current[k]?.firstElementChild as HTMLElement | null)?.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(2)", opacity: 0, filter: "brightness(2)" }], { duration: 420 * slow, easing: "ease-out", fill: "forwards" });
        for (const g of e.gems) { const c = centerOf(g); burst(c.x, c.y, "#ffffff", 14); (cells.current[g]?.firstElementChild as HTMLElement | null)?.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.6)" }], { duration: 300, fill: "forwards" }); }
        const bc = boardRef.current?.getBoundingClientRect(); sc += e.pts; setScore(sc); bumpScore(); if (bc) float(`BOOM! +${e.pts}`, bc.left + bc.width / 2, bc.top + bc.height / 2, "big", "#fff");
        sfx("boom"); shake(); buzz(40); await wait(430 * slow); for (const k of [...e.gems, ...e.cleared]) b[k] = null; show(b);
      } else if (e.t === "smash") { const c = centerOf(e.to); burst(c.x, c.y, "#ef4444", 14); shake(); sfx("boom"); buzz(30); b[e.to] = null; show(b); await wait(160 * slow); }
    }
    show(st.board); setScore(st.score);
    if (st.over) {
      sfx("bad"); const dice = [...(boardRef.current?.querySelectorAll<HTMLElement>(".pip-die") || [])];
      if (!calmRef.current) await Promise.all(dice.map((d) => { const r = d.getBoundingClientRect(); return d.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 100}px,${innerHeight - r.top + 150}px) rotate(${(Math.random() - 0.5) * 720}deg)`, opacity: 0 }],
        { duration: 600 + Math.random() * 400, delay: Math.random() * 300, easing: "cubic-bezier(.55,.055,.675,.19)", fill: "forwards" }).finished.catch(() => null); }));
      setOver({ score: st.score, newBest: st.score > (st.daily ? prevDailyBest.current : prevBest.current), daily: !!st.daily, merges: st.merges, gems: st.gems, streak: st.bestStreak });
    }
    lock(false);
  }, [show]);

  // ---- starting games
  const begin = useCallback((st: any) => {
    const s = saveRef.current as Save; prevBest.current = s.best; prevDailyBest.current = s.daily?.day === dayKey() ? s.daily.best : 0;
    setOver(null); setHammer(false); setKb(null); setScore(st.score); keep(st); shownRef.current = { b: st.board.slice(), s: Array(CELLS).fill(0), a: {} }; setShown(shownRef.current);
    setScreen("play"); setEntry((n) => n + 1); setFresh((n) => n + 1); lock(false); sfx("whoosh");
  }, [keep]);
  const startClassic = () => begin(newGame((Math.random() * 4294967296) >>> 0 || 1));
  const startDaily = () => { const s = saveRef.current as Save, day = dayKey(); begin(s.dailyGame?.daily === day ? s.dailyGame : newGame(daySeed(day), { daily: day })); };
  const resume = () => { const s = saveRef.current as Save; if (s.game) begin(s.game); };
  const again = () => (gameRef.current?.daily ? begin(newGame(daySeed(dayKey()), { daily: dayKey() })) : startClassic());

  // ---- moves
  const drop = useCallback((r: number, c: number) => {
    const g = gameRef.current; if (!g || busyRef.current) return false;
    const res = place(g, r, c, g.cur.rot); if (res.err) { sfx("bad"); say(res.err); return false; }
    keep(res.st); setFresh((n) => n + 1); void replay(g.board, res.events ?? [], res.st, g.score); return true;
  }, [keep, replay]);
  const turn = useCallback(() => { const g = gameRef.current; if (!g || busyRef.current || g.cur.dice.length < 2) return; keep(rotate(g)); sfx("tick"); }, [keep]);
  const doHold = useCallback(() => {
    const g = gameRef.current; if (!g || busyRef.current || hammerOn.current) return; const r = holdMove(g);
    if (r.err) { sfx("bad"); say(r.err); return; }
    keep(r.st); setScore(r.st.score); setFresh((n) => n + 1); sfx("whoosh"); const hb = holdRef.current?.getBoundingClientRect(); if (hb) float(`-${RULES.holdCost}`, hb.left + hb.width / 2, hb.top, "", "#f87171");
    if (r.st.over) void replay(g.board, [], r.st, r.st.score);
  }, [keep, replay]);
  const toggleHammer = useCallback(() => { const g = gameRef.current; if (!g || busyRef.current) return; if (!hammerOn.current && !hammerReady(g)) { say(`Make ${g.hammer.max - g.hammer.charge} more merges to charge the hammer.`); return; } setHammer((h) => !h); sfx("tick"); }, []);
  const onCell = useCallback((i: number) => {
    const g = gameRef.current; if (!g || busyRef.current || !hammerOn.current) return; const r = smash(g, Math.floor(i / SIZE), i % SIZE);
    if (r.err) { sfx("bad"); say(r.err); return; }
    setHammer(false); keep(r.st); void replay(g.board, r.events ?? [], r.st, g.score);
  }, [keep, replay]);

  // ---- drag from the spawner (tap = turn)
  const step = () => { const a = cells.current[0]?.getBoundingClientRect(), b = cells.current[1]?.getBoundingClientRect(); return a && b ? { a, s: b.left - a.left } : null; };
  const anchorAt = (x: number, y: number) => {
    const g = gameRef.current, m = step(); if (!g || !m) return null; const two = g.cur.dice.length > 1, vert = two && g.cur.rot % 2 === 1, w = two && !vert ? 2 : 1, h = vert ? 2 : 1;
    let c = Math.round((x - (w - 1) * m.s / 2 - (m.a.left + m.a.width / 2)) / m.s), r = Math.round((y - (h - 1) * m.s / 2 - (m.a.top + m.a.height / 2)) / m.s);
    if (c < -1 || r < -1 || c > SIZE || r > SIZE) return null; c = Math.max(0, Math.min(SIZE - w, c)); r = Math.max(0, Math.min(SIZE - h, r)); return { r, c };
  };
  const paint = useCallback((at: { r: number; c: number } | null, ok = true) => {
    for (const i of hov.current) cells.current[i]?.classList.remove("hov"); hov.current = [];
    const g = gameRef.current; if (!at || !g || !ok || !canPlace(g.board, g.cur, at.r, at.c, g.cur.rot)) return;
    const two = g.cur.dice.length > 1, vert = two && g.cur.rot % 2 === 1, list = [at.r * SIZE + at.c]; if (two) list.push(vert ? (at.r + 1) * SIZE + at.c : at.r * SIZE + at.c + 1);
    for (const i of list) cells.current[i]?.classList.add("hov"); hov.current = list;
  }, []);
  const moveGhost = (x: number, y: number) => { const gh = ghostRef.current; if (!gh) return; gh.style.transform = `translate(${x - gh.offsetWidth / 2}px, ${y - gh.offsetHeight / 2}px) scale(1.06)`; };
  const onDown = (e: React.PointerEvent) => {
    if (busyRef.current || hammerOn.current || !gameRef.current || gameRef.current.over) return; e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* fine */ }
    const m = step(); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, lift: e.pointerType === "mouse" ? 0 : (m ? m.s * 0.9 : 50) + 18 }; setKb(null);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) { d.moved = true; setDragging(true); }
    if (!d.moved) return; const y = e.clientY - d.lift; moveGhost(e.clientX, y); paint(anchorAt(e.clientX, y));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return; drag.current = null; paint(null);
    if (!d.moved) { turn(); return; }
    setDragging(false); const at = anchorAt(e.clientX, e.clientY - d.lift); if (at) drop(at.r, at.c);
  };
  const onCancel = () => { drag.current = null; paint(null); setDragging(false); };
  useEffect(() => { if (dragging && drag.current) moveGhost(drag.current.x, drag.current.y - drag.current.lift); }, [dragging]);

  // ---- keyboard: arrows aim, Enter drops (or smashes), R/space turn, H hold, X hammer, Esc cancels
  useEffect(() => {
    if (screen !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current; if (!g || over) return; const k = e.key;
      if (k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown") { e.preventDefault(); setKb((p) => { const q = p || { r: 2, c: 1 }, dr = k === "ArrowUp" ? -1 : k === "ArrowDown" ? 1 : 0, dc = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0; return { r: Math.max(0, Math.min(SIZE - 1, q.r + dr)), c: Math.max(0, Math.min(SIZE - 1, q.c + dc)) }; }); }
      else if (k === "Enter") { const p = kbRef.current; if (!p) return; e.preventDefault(); if (hammerOn.current) onCell(p.r * SIZE + p.c); else drop(p.r, p.c); }
      else if (k === "r" || k === "R" || k === " ") { e.preventDefault(); turn(); }
      else if (k === "h" || k === "H") doHold(); else if (k === "x" || k === "X") toggleHammer(); else if (k === "Escape") { setHammer(false); setKb(null); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [screen, over, drop, turn, doHold, toggleHammer, onCell]);
  useEffect(() => {
    for (const el of cells.current) el?.classList.remove("kb"); if (!kb) { if (!drag.current) paint(null); return; }
    cells.current[kb.r * SIZE + kb.c]?.classList.add("kb"); if (!hammer) paint(kb);
  }, [kb, game, hammer, paint]);

  if (!save) return <div className="pip-root" />;
  const cur = game?.cur, ready = game ? hammerReady(game) : false, holdOk = game ? holdAllowed(game) : false, today = dayKey();
  const dailyBest = save.daily?.day === today ? save.daily.best : 0;
  const pct = game ? Math.min(100, (game.hammer.charge / game.hammer.max) * 100) : 0;

  return (
    <div ref={rootRef} className={`pip-root${hammer ? " hammer" : ""}`} data-screen={screen}>
      <header className="pip-top">
        <button className="pip-iconbtn" onClick={() => { setScreen("home"); setHammer(false); }} aria-label="Menu" title="Menu">{Icon.home}</button>
        <div className="pip-title">
          <h1 className="pip-logo">PIP POP</h1>
          <div className="pip-sub">
            {game?.daily ? <span className="daily">DAILY</span> : null}
            <span>BEST <b data-testid="best">{(game?.daily ? Math.max(dailyBest, score) : Math.max(save.best, score)).toLocaleString()}</b></span>
            {game && game.streak > 1 ? <span className="streak">STREAK <b>x{game.streak}</b></span> : null}
          </div>
        </div>
        <div className="pip-score"><small>SCORE</small><b ref={scoreRef} data-testid="score">{score.toLocaleString()}</b></div>
      </header>

      <main className="pip-wrap" ref={wrapRef}>
        {msg ? <div className="pip-msg" role="status">{msg}</div> : null}
        <div className="pip-board" ref={boardRef} key={entry}>
          {Array.from({ length: CELLS }, (_, i) => (
            <div key={i} ref={(el) => { cells.current[i] = el; }} className={`pip-cell${calm ? "" : " boardin"}`} style={calm ? undefined : { animationDelay: `${i * 22}ms` }} data-i={i} onClick={() => onCell(i)}>
              {shown.b[i] != null ? <Die key={shown.s[i]} v={shown.b[i] as number} cls={shown.a[i]} /> : null}
            </div>
          ))}
        </div>
      </main>

      <footer className="pip-ctl">
        <button ref={holdRef} className={`pip-box hold${holdOk && !hammer ? " on" : ""}`} onClick={doHold} disabled={!game || busy || hammer || !game.canHold} aria-label={`Hold, costs ${RULES.holdCost} points`}>
          <small>HOLD ({RULES.holdCost})</small>
          {game?.hold ? <Piece p={{ ...game.hold, rot: 0 }} size="calc(var(--mini) * .34)" gap="3px" /> : null}
        </button>
        <button ref={spRef} className={`pip-sp${dragging ? " drag" : ""}${fresh ? " fresh" : ""}`} key={`sp${fresh}`} data-busy={busy ? "1" : undefined} disabled={!game || hammer || game.over} aria-label="Current piece: tap to turn, drag onto the board"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onContextMenu={(e) => e.preventDefault()}>
          {cur ? <Piece key={cur.rot} p={cur} size="calc(var(--sp) * .4)" gap="calc(var(--sp) * .05)" cls={cur.rot ? "spin" : ""} /> : null}
        </button>
        <div className="pip-box next"><small>NEXT</small>{game?.next ? <Piece p={game.next} size="calc(var(--mini) * .34)" gap="3px" /> : null}</div>
        <button className={`pip-ham${ready ? " ready" : ""}${hammer ? " on" : ""}`} onClick={toggleHammer} aria-pressed={hammer} aria-label={ready ? "Hammer: smash one die" : "Hammer charging"} title="Smash a die">
          <span className="fill" style={{ height: pct + "%" }} />{Icon.hammer}
        </button>
      </footer>
      <div className={`pip-tip${hammer ? " red" : ""}`}>{hammer ? "TAP A DIE TO SMASH IT" : TIP}</div>

      {dragging && cur ? <div ref={ghostRef} className="pip-ghost"><Piece p={cur} size="var(--cell)" gap="var(--gap)" /></div> : null}
      <div className="pip-fx" ref={fxRef} />

      {over ? (
        <div className="pip-modal">
          <div className="pip-card" role="dialog" aria-label="Game over">
            <Die v={6} size="clamp(40px, 8dvh, 60px)" />
            <h2>GAME OVER</h2>
            <div className="pip-final"><small>{over.daily ? "DAILY ROLL SCORE" : "FINAL SCORE"}</small><b data-testid="final">{over.score.toLocaleString()}</b>{over.newBest ? <em>NEW BEST</em> : null}</div>
            <div className="pip-stats"><span>Merges <b>{over.merges}</b></span><span>Gems <b>{over.gems}</b></span><span>Best streak <b>{over.streak}</b></span></div>
            <button className="pip-go" onClick={again}>{over.daily ? "Try today's roll again" : "Play again"}</button>
            <button className="pip-go alt" onClick={() => { setOver(null); setScreen("home"); }}>Menu</button>
          </div>
        </div>
      ) : null}

      {screen === "home" ? (
        <div className="pip-home">
          <Link href="/arcade" className="pip-iconbtn pip-back" aria-label="Back to the arcade" title="Arcade">{Icon.back}</Link>
          <div className="pip-toggles">
            <button className="pip-iconbtn" aria-pressed={prefs.muted} onClick={() => set({ muted: !prefs.muted })} aria-label={prefs.muted ? "Sound is off" : "Sound is on"} title="Sound">{Icon.sound(!prefs.muted)}</button>
            <button className="pip-iconbtn" aria-pressed={calm} onClick={() => set({ calm: !calm })} aria-label="Reduce motion" title="Reduce motion">{Icon.calm(calm)}</button>
          </div>
          <div className="pip-homecard">
            <div className="head">
              <div className="pip-roll"><Die v={6} /></div>
              <h1 className={`pip-logo pip-bigl${calm ? "" : " pop"}`}>PIP POP</h1>
            </div>
            <div className="pip-how">
              <div><span className="mini"><Die v={2} /><Die v={2} /><Die v={2} /></span><span className="arrow">&rarr;</span><span className="mini"><Die v={3} /></span><span>Three touching faces merge one pip higher.</span></div>
              <div><span className="mini"><Die v={6} /><Die v={6} /><Die v={6} /></span><span className="arrow">&rarr;</span><span className="mini"><Die v={7} /></span><span>Sixes make a gem. Three gems go BOOM.</span></div>
              <div><span className="mini"><span className="pip-ham ready" style={{ width: 22, height: 22, borderWidth: 2 }}><span className="fill" style={{ height: "100%" }} />{Icon.hammer}</span></span><span>Merges charge the hammer: smash any die.</span></div>
            </div>
            <div className="right">
              <div className="pip-homebtns">
                {save.game ? <button className="pip-go" onClick={resume} data-testid="continue">Continue<small>{save.game.score.toLocaleString()} points</small></button> : null}
                <button className={`pip-go${save.game ? " alt" : ""}`} onClick={startClassic} data-testid="play">{save.game ? "New game" : "Play"}</button>
                <button className="pip-go daily" onClick={startDaily} data-testid="daily">Daily Roll<small>Same dice for everyone today</small></button>
              </div>
              <div className="pip-bests"><span>BEST <b>{save.best.toLocaleString()}</b></span><span>TODAY <b>{dailyBest.toLocaleString()}</b></span></div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
