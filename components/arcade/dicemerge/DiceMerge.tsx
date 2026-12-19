"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// DICE MERGE: drop dice on a 5x5 board, three touching faces merge one pip higher, chains score more, sixes make gems and three gems blow up the board.
// Rules: arcade-server/dicemerge/engine.mjs. Board drawing and move animations: board.ts (imperative, interruptible). This file is the shell:
// header, controls, the drag (imperative ghost + live merge preview), home screen and cards. Input is NEVER locked while a move animates:
// a new move cuts the last animation short and the board snaps to the true state first.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { newGame, place, rotate, hold as holdMove, smash, preview, cellsOf, hammerReady, canHold as holdAllowed, validState, daySeed, RULES, SIZE, GEM } from "../../../arcade-server/dicemerge/engine.mjs";
import { PrefsProvider, usePrefs } from "../prefs";
import { DiceBoard, makePiece, GEM_SVG, HAMMER_SVG, type Hooks } from "./board";
import { snd, setMuted } from "./audio";
import "./dicemerge.css";

export const GAME_NAME = "Dice Merge";
const KEY = "dicemerge:v1", OLD_KEY = "pippop:v1";
type Save = { best: number; daily: { day: string; best: number } | null; game: any; dailyGame: any };
type Over = { score: number; newBest: boolean; daily: boolean; merges: number; gems: number; streak: number; booms: number };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function loadSave(): Save {
  const blank: Save = { best: 0, daily: null, game: null, dailyGame: null };
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || "null"); if (!j) return blank;   // Pip Pop saves carry over
    return { best: Number(j.best) || 0, daily: j.daily && typeof j.daily.day === "string" ? { day: j.daily.day, best: Number(j.daily.best) || 0 } : null,
      game: validState(j.game) && !j.game.over && !j.game.daily ? j.game : null, dailyGame: validState(j.dailyGame) && !j.dailyGame.over && j.dailyGame.daily === dayKey() ? j.dailyGame : null };
  } catch { return blank; }
}
function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); localStorage.removeItem(OLD_KEY); } catch { /* storage blocked: the game still plays */ } }

export default function DiceMerge() { return <PrefsProvider><Inner /></PrefsProvider>; }

function Die({ v }: { v: number }) { return v >= GEM ? <div className="dm-die" data-v={v} dangerouslySetInnerHTML={{ __html: GEM_SVG }} /> : <div className="dm-die" data-v={v} />; }
function Piece({ p, ds, gap }: { p: any; ds: string; gap: string }) {
  const two = p.dice.length > 1, vert = two && p.rot % 2 === 1, dice: number[] = two && p.rot >= 2 ? [p.dice[1], p.dice[0]] : p.dice;
  return <div className="dm-piece" style={{ flexDirection: vert ? "column" : "row", gap, ["--ds" as any]: ds }}>{dice.map((v, k) => <Die key={k} v={v} />)}</div>;
}
const Icon = {
  back: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>,
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /></svg>,
  sound: (on: boolean) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{on ? <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}</svg>,
  calm: (on: boolean) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">{on ? <path d="M4 12h16" /> : <path d="M3 12c3-6 6 6 9 0s6 6 9 0" />}</svg>,
};

function Inner() {
  const { prefs, set } = usePrefs();
  const calm = prefs.calm;
  const [save, setSave] = useState<Save | null>(null);
  const [screen, setScreen] = useState<"home" | "play">("home");
  const [game, setGame] = useState<any>(null);
  const [hammer, setHammer] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [msg, setMsg] = useState("");
  const [deal, setDeal] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null), wrapRef = useRef<HTMLDivElement>(null), boardEl = useRef<HTMLDivElement>(null), fxRef = useRef<HTMLDivElement>(null), bannerRef = useRef<HTMLDivElement>(null);
  const spRef = useRef<HTMLButtonElement>(null), nextRef = useRef<HTMLDivElement>(null), holdRef = useRef<HTMLButtonElement>(null), scoreRef = useRef<HTMLElement>(null), finalRef = useRef<HTMLElement>(null);
  const board = useRef<DiceBoard | null>(null), gameRef = useRef<any>(null), saveRef = useRef<Save | null>(null), hammerOn = useRef(false), ending = useRef(false);
  const scoreFx = useRef({ shown: 0, target: 0, raf: 0 }), bestRef = useRef({ was: 0, told: false }), msgTimer = useRef<any>(null), kb = useRef<{ r: number; c: number } | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; lift: number; ghost: HTMLDivElement | null; tag: HTMLDivElement | null; at: string; anchor: { r: number; c: number } | null; vx: number; lx: number; raf: number; px: number; py: number } | null>(null);
  useEffect(() => { hammerOn.current = hammer; rootRef.current?.classList.toggle("hammer", hammer); }, [hammer]);
  useEffect(() => { setMuted(prefs.muted); }, [prefs.muted]);
  const lowMotion = () => calm || (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => { if (board.current) board.current.calm = lowMotion(); });

  // ---- save + board instance
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
  useEffect(() => { const s = loadSave(); saveRef.current = s; setSave(s); }, []);
  useEffect(() => { if (!save || board.current || !boardEl.current || !fxRef.current) return; board.current = new DiceBoard(boardEl.current, fxRef.current); }, [save]);
  const commitSave = useCallback((s: Save) => { saveRef.current = s; setSave(s); writeSave(s); }, []);
  const keep = useCallback((st: any) => {
    gameRef.current = st; setGame(st);
    const s = { ...(saveRef.current as Save) }; if (st.daily) s.dailyGame = st.over ? null : st; else s.game = st.over ? null : st;
    if (st.score > s.best) s.best = st.score; if (st.daily) { const was = s.daily && s.daily.day === st.daily ? s.daily.best : 0; s.daily = { day: st.daily, best: Math.max(was, st.score) }; }
    commitSave(s);
  }, [commitSave]);

  // ---- the board's cell size follows the space it has (the page never scrolls)
  useEffect(() => {
    const wrap = wrapRef.current, root = rootRef.current; if (!wrap || !root) return;
    const fit = () => { const w = wrap.clientWidth - 16, h = wrap.clientHeight - 12, c = Math.max(30, Math.min(108, Math.floor(Math.min(w, h) / 5.82)));
      root.style.setProperty("--cell", c + "px"); root.style.setProperty("--gap", Math.max(4, Math.round(c * 0.12)) + "px"); root.style.setProperty("--pad", Math.max(6, Math.round(c * 0.16)) + "px"); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(wrap); return () => ro.disconnect();
  }, [save]);

  // ---- score counter (tweened imperatively), messages, banners
  const scoreTo = useCallback((v: number, instant = false) => {
    const f = scoreFx.current; f.target = v; cancelAnimationFrame(f.raf); const el = scoreRef.current; if (!el) return;
    if (instant || calm) { f.shown = v; el.textContent = v.toLocaleString(); return; }
    const from = f.shown, t0 = performance.now(), dur = Math.min(600, 200 + Math.abs(v - from) * 0.6);
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); f.shown = Math.round(from + (v - from) * e); el.textContent = f.shown.toLocaleString(); if (k < 1) f.raf = requestAnimationFrame(tick); };
    f.raf = requestAnimationFrame(tick); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
  }, [calm]);
  const say = (t: string) => { setMsg(t); clearTimeout(msgTimer.current); msgTimer.current = setTimeout(() => setMsg(""), 1900); };
  const banner = useCallback((text: string, kind: string) => {
    const host = bannerRef.current; if (!host) return; const b = document.createElement("div"); b.className = "dm-banner " + kind; b.textContent = text; host.replaceChildren(b);
    b.animate([{ transform: "scale(.3) rotate(-8deg)", opacity: 0 }, { transform: "scale(1.15) rotate(2deg)", opacity: 1, offset: 0.3 }, { transform: "scale(1)", opacity: 1, offset: 0.7 }, { transform: "scale(1.05) translateY(-14px)", opacity: 0 }], { duration: calm ? 700 : 1000, easing: "ease-out" }).finished.then(() => b.remove(), () => b.remove());
  }, [calm]);
  const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* optional */ } };
  const hooks = useCallback((): Hooks => ({
    score: (total) => { scoreTo(total); const b = bestRef.current; if (!b.told && b.was > 0 && total > b.was) { b.told = true; setTimeout(() => { banner("NEW BEST!", "best"); snd.best(); }, 250); } },
    banner, buzz, sound: (n, a) => (snd as any)[n]?.(a),
  }), [scoreTo, banner]);

  // ---- after a move: danger glow, game over
  const settle = useCallback(async (st: any) => {
    const empty = st.board.filter((v: any) => v == null).length; board.current?.danger(empty > 0 && empty <= 4 && !st.over);
    if (!st.over || ending.current) return; ending.current = true; snd.over(); await new Promise((r) => setTimeout(r, 350)); await board.current?.fall();
    setOver({ score: st.score, newBest: st.score > bestRef.current.was, daily: !!st.daily, merges: st.merges, gems: st.gems, streak: st.bestStreak, booms: st.booms });
  }, []);
  const run = useCallback((prev: any[], events: any[], st: any, start: number) => {
    const b = board.current; if (!b) return; void b.play(prev, events, st.board, start, hooks()).then((r) => { if (r === "done") void settle(st); });
    if (!events.length) void settle(st);
  }, [hooks, settle]);

  // ---- starting games
  const begin = useCallback((st: any) => {
    const s = saveRef.current as Save; bestRef.current = { was: st.daily ? (s.daily && s.daily.day === st.daily ? s.daily.best : 0) : s.best, told: false }; ending.current = false;
    setOver(null); setHammer(false); kb.current = null; keep(st); scoreTo(st.score, true); board.current?.reset(st.board, true); board.current?.danger(false);
    setScreen("play"); setDeal((n) => n + 1); snd.start();
  }, [keep, scoreTo]);
  const startClassic = () => begin(newGame((Math.random() * 4294967296) >>> 0 || 1));
  const startDaily = () => { const s = saveRef.current as Save, day = dayKey(); begin(s.dailyGame?.daily === day ? s.dailyGame : newGame(daySeed(day), { daily: day })); };
  const resume = () => { const s = saveRef.current as Save; if (s.game) begin(s.game); };
  const again = () => (gameRef.current?.daily ? begin(newGame(daySeed(dayKey()), { daily: dayKey() })) : startClassic());
  const toMenu = () => { board.current?.skip(); setHammer(false); setOver(null); setScreen("home"); };

  // ---- moves (never blocked by a running animation)
  const drop = useCallback((r: number, c: number) => {
    const g = gameRef.current; if (!g || g.over || ending.current) return false;
    const res = place(g, r, c, g.cur.rot); if (res.err) { snd.bad(); say(res.err); return false; }
    keep(res.st); setDeal((n) => n + 1); run(g.board, res.events ?? [], res.st, g.score); return true;
  }, [keep, run]);
  const turn = useCallback(() => { const g = gameRef.current; if (!g || g.over || g.cur.dice.length < 2 || ending.current) return; keep(rotate(g)); snd.turn(); }, [keep]);
  const doHold = useCallback(() => {
    const g = gameRef.current; if (!g || ending.current || hammerOn.current) return; const r = holdMove(g);
    if (r.err) { snd.bad(); say(r.err); return; }
    keep(r.st); setDeal((n) => n + 1); scoreTo(r.st.score); snd.hold(); const hb = holdRef.current?.getBoundingClientRect(); if (hb) board.current?.float(`-${RULES.holdCost}`, hb.left + hb.width / 2, hb.top, "cost");
    if (r.st.over) void settle(r.st);
  }, [keep, scoreTo, settle]);
  const toggleHammer = useCallback(() => { const g = gameRef.current; if (!g || ending.current) return; if (!hammerOn.current && !hammerReady(g)) { say(`${g.hammer.max - g.hammer.charge} more merges to charge the hammer`); snd.bad(); return; } setHammer((h) => !h); snd.turn(); }, []);
  const smashAt = useCallback((i: number) => {
    const g = gameRef.current; if (!g || !hammerOn.current || ending.current) return; const r = smash(g, Math.floor(i / SIZE), i % SIZE);
    if (r.err) { snd.bad(); say(r.err); return; }
    setHammer(false); keep(r.st); run(g.board, r.events ?? [], r.st, g.score);
  }, [keep, run]);
  const onBoardClick = (e: React.MouseEvent) => { const c = (e.target as HTMLElement).closest(".dm-cell") as HTMLElement | null; if (c && hammerOn.current) smashAt(Number(c.dataset.i)); };

  // ---- drag from the spawner (tap = turn). Everything per-frame is imperative.
  const geo = () => { const b = board.current; if (!b) return null; const a = b.cells[0].getBoundingClientRect(), n = b.cells[1].getBoundingClientRect(); return { a, s: n.left - a.left }; };
  const anchorAt = (x: number, y: number) => {
    const g = gameRef.current, m = geo(); if (!g || !m) return null; const two = g.cur.dice.length > 1, vert = two && g.cur.rot % 2 === 1, w = two && !vert ? 2 : 1, h = vert ? 2 : 1;
    let c = Math.round((x - (w - 1) * m.s / 2 - (m.a.left + m.a.width / 2)) / m.s), r = Math.round((y - (h - 1) * m.s / 2 - (m.a.top + m.a.height / 2)) / m.s);
    if (c < -1 || r < -1 || c > SIZE || r > SIZE) return null; c = Math.max(0, Math.min(SIZE - w, c)); r = Math.max(0, Math.min(SIZE - h, r)); return { r, c };
  };
  /** Mark where the piece would land and which dice it would merge (from the engine's own preview). Returns whether the drop is allowed. */
  const showAim = useCallback((at: { r: number; c: number } | null, tag?: HTMLDivElement | null) => {
    const g = gameRef.current, b = board.current; if (!b || !g) return false; const pv = at ? preview(g, at.r, at.c, g.cur.rot) : null;
    if (!pv || !at) { b.unmark(); if (tag) { tag.textContent = ""; tag.className = "dm-gtag"; } return false; }
    b.mark((cellsOf(g.cur, at.r, at.c, g.cur.rot) ?? []) as [number, number][], pv.cells);
    if (tag) { tag.textContent = pv.pts ? `+${pv.pts}${pv.boom ? " BOOM" : pv.gem ? " GEM" : pv.waves > 1 ? ` x${pv.waves}` : ""}` : ""; tag.className = "dm-gtag" + (pv.pts ? " on" : "") + (pv.boom || pv.gem ? " big" : ""); }
    return true;
  }, []);
  const place2 = (d: NonNullable<typeof drag.current>) => {
    const gh = d.ghost; if (!gh) return; d.vx = d.vx * 0.75 + (d.px - d.lx) * 0.25; d.lx = d.px; const tilt = calm ? 0 : Math.max(-12, Math.min(12, d.vx * 0.9));
    gh.style.transform = `translate(${d.px - gh.offsetWidth / 2}px, ${d.py - d.lift - gh.offsetHeight / 2}px) rotate(${tilt}deg) scale(1.06)`;
    const at = anchorAt(d.px, d.py - d.lift), key = at ? `${at.r},${at.c}` : ""; if (key !== d.at) { d.at = key; d.anchor = showAim(at, d.tag) ? at : null; }
  };
  const startDrag = (d: NonNullable<typeof drag.current>) => {
    const g = gameRef.current, m = geo(); if (!g || !m || !rootRef.current) return; d.moved = true; snd.lift(); buzz(6);
    const cell = m.a.width, gap = m.s - cell, gh = document.createElement("div"); gh.className = "dm-ghost"; gh.appendChild(makePiece(g.cur, cell, gap));
    const tag = document.createElement("div"); tag.className = "dm-gtag"; gh.appendChild(tag); rootRef.current.appendChild(gh); d.ghost = gh; d.tag = tag; spRef.current?.classList.add("drag");
    const tick = () => { if (drag.current !== d) return; place2(d); d.raf = requestAnimationFrame(tick); }; d.raf = requestAnimationFrame(tick);
  };
  const endDrag = (d: NonNullable<typeof drag.current>, dropIt: boolean) => {
    cancelAnimationFrame(d.raf); drag.current = null; board.current?.unmark(); const gh = d.ghost;
    const placed = dropIt && d.anchor ? drop(d.anchor.r, d.anchor.c) : false;
    if (!gh) return; if (placed || calm) { gh.remove(); spRef.current?.classList.remove("drag"); return; }
    const sp = spRef.current?.getBoundingClientRect(), gr = gh.getBoundingClientRect(); if (dropIt && d.at) snd.bad();
    if (!sp) { gh.remove(); spRef.current?.classList.remove("drag"); return; }
    gh.animate([{ transform: gh.style.transform }, { transform: `translate(${sp.left + sp.width / 2 - gr.width / 2}px, ${sp.top + sp.height / 2 - gr.height / 2}px) scale(.6)`, opacity: 0.4 }], { duration: 220, easing: "cubic-bezier(.3,.8,.4,1)" })
      .finished.then(() => { gh.remove(); spRef.current?.classList.remove("drag"); }, () => gh.remove());
  };
  const onDown = (e: React.PointerEvent) => {
    const g = gameRef.current; if (!g || g.over || ending.current || hammerOn.current || drag.current) return; e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* fine */ }
    const m = geo(); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, lx: e.clientX, vx: 0, moved: false, lift: e.pointerType === "mouse" ? 0 : (m ? m.s * 0.7 : 44) + 14, ghost: null, tag: null, at: "", anchor: null, raf: 0 };
    kb.current = null; board.current?.unmark();
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return; d.px = e.clientX; d.py = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) startDrag(d);
  };
  const onUp = (e: React.PointerEvent) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; if (!d.moved) { drag.current = null; turn(); return; } d.px = e.clientX; d.py = e.clientY; place2(d); endDrag(d, true); };
  const onCancel = () => { const d = drag.current; if (d) endDrag(d, false); };

  // ---- the next piece slides from NEXT into the hand; a turn spins the piece
  const lastDeal = useRef(0), lastRot = useRef(0);
  useLayoutEffect(() => {
    const pc = spRef.current?.querySelector(".dm-piece") as HTMLElement | null, g = gameRef.current; if (!pc || !g) return;
    if (deal !== lastDeal.current) {
      lastDeal.current = deal; lastRot.current = g.cur.rot; if (calm) return; const nx = nextRef.current?.getBoundingClientRect(), sp = spRef.current?.getBoundingClientRect(); if (!nx || !sp) return;
      pc.animate([{ transform: `translate(${nx.left + nx.width / 2 - (sp.left + sp.width / 2)}px, ${nx.top + nx.height * 0.58 - (sp.top + sp.height / 2)}px) scale(.55)`, opacity: 0.5 }, { transform: "scale(1.08)", opacity: 1, offset: 0.75 }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.9,.3,1)" });
      const np = nextRef.current?.querySelector(".dm-piece"); np?.animate([{ transform: "scale(0)" }, { transform: "scale(1.15)", offset: 0.7 }, { transform: "none" }], { duration: 300, delay: 120, easing: "ease-out", fill: "backwards" });
    } else if (g.cur.rot !== lastRot.current) { lastRot.current = g.cur.rot; if (!calm) pc.animate([{ transform: "rotate(-90deg) scale(.85)" }, { transform: "rotate(6deg) scale(1.04)", offset: 0.7 }, { transform: "none" }], { duration: 200, easing: "ease-out" }); }
  }, [game, deal, calm]);

  // ---- keyboard: arrows aim, Enter drops (or smashes), R/space turn, H hold, X hammer, Esc cancels
  useEffect(() => {
    if (screen !== "play") return;
    const aim = () => { const b = board.current, p = kb.current; if (!b) return; for (const c of b.cells) c.classList.remove("kb"); if (!p) { b.unmark(); return; } b.cells[p.r * SIZE + p.c].classList.add("kb"); if (hammerOn.current) b.unmark(); else showAim(p); };
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current; if (!g || over) return; const k = e.key;
      if (k.startsWith("Arrow")) { e.preventDefault(); const q = kb.current || { r: 2, c: 1 }, dr = k === "ArrowUp" ? -1 : k === "ArrowDown" ? 1 : 0, dc = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0; kb.current = { r: Math.max(0, Math.min(SIZE - 1, q.r + dr)), c: Math.max(0, Math.min(SIZE - 1, q.c + dc)) }; aim(); }
      else if (k === "Enter") { const p = kb.current; if (!p) return; e.preventDefault(); if (hammerOn.current) smashAt(p.r * SIZE + p.c); else drop(p.r, p.c); requestAnimationFrame(aim); }
      else if (k === "r" || k === "R" || k === " ") { e.preventDefault(); turn(); requestAnimationFrame(aim); }
      else if (k === "h" || k === "H") doHold(); else if (k === "x" || k === "X") toggleHammer(); else if (k === "Escape") { setHammer(false); kb.current = null; aim(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [screen, over, drop, turn, doHold, toggleHammer, smashAt, showAim]);

  // ---- game over card counts the score up
  useEffect(() => {
    if (!over || !finalRef.current) return; const el = finalRef.current, t0 = performance.now(), dur = calm ? 1 : 900; let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(over.score * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); if (over.newBest) setTimeout(() => snd.best(), 700); return () => cancelAnimationFrame(raf);
  }, [over, calm]);

  if (!save) return <div className="dm-root" />;
  const cur = game?.cur, ready = game ? hammerReady(game) : false, holdOk = game ? holdAllowed(game) : false, today = dayKey();
  const dailyBest = save.daily?.day === today ? save.daily.best : 0, pct = game ? Math.min(100, (game.hammer.charge / game.hammer.max) * 100) : 0;
  const best = game?.daily ? dailyBest : save.best;

  return (
    <div ref={rootRef} className="dm-root" data-screen={screen}>
      <div className="dm-bg" aria-hidden />
      <header className="dm-top">
        <button className="dm-iconbtn" onClick={toMenu} aria-label="Menu" title="Menu">{Icon.home}</button>
        <div className="dm-title">
          <h1 className="dm-logo">DICE MERGE</h1>
          <div className="dm-sub">
            {game?.daily ? <span className="daily">DAILY</span> : null}
            <span>BEST <b data-testid="best">{best.toLocaleString()}</b></span>
            {game && game.streak > 1 ? <span className="streak" key={game.streak}>STREAK <b>x{game.streak}</b></span> : null}
          </div>
        </div>
        <div className="dm-score"><small>SCORE</small><b ref={scoreRef} data-testid="score">0</b></div>
      </header>

      <main className="dm-wrap" ref={wrapRef}>
        {msg ? <div className="dm-msg" role="status">{msg}</div> : null}
        <div className="dm-boardbox">
          <div className="dm-board" ref={boardEl} onClick={onBoardClick} />
          <div className="dm-bannerhost" ref={bannerRef} aria-live="polite" />
        </div>
      </main>

      <footer className="dm-ctl">
        <button ref={holdRef} className={`dm-box hold${holdOk && !hammer ? " on" : ""}`} onClick={doHold} disabled={!game || hammer || !game.canHold} aria-label={`Hold, costs ${RULES.holdCost} points`}>
          <small>HOLD <i>{RULES.holdCost}</i></small>
          <span className="dm-slot">{game?.hold ? <Piece p={{ ...game.hold, rot: 0 }} ds="calc(var(--mini) * .3)" gap="3px" /> : <em className="dm-empty" />}</span>
        </button>
        <button ref={spRef} className="dm-sp" disabled={!game || hammer || game.over} aria-label="Your piece: tap to turn, drag onto the board"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onLostPointerCapture={onCancel} onContextMenu={(e) => e.preventDefault()}>
          {cur ? <Piece p={cur} ds="calc(var(--sp) * .38)" gap="calc(var(--sp) * .05)" /> : null}
        </button>
        <div className="dm-box next" ref={nextRef}><small>NEXT</small><span className="dm-slot">{game?.next ? <Piece p={game.next} ds="calc(var(--mini) * .3)" gap="3px" /> : null}</span></div>
        <button className={`dm-ham${ready ? " ready" : ""}${hammer ? " on" : ""}`} onClick={toggleHammer} aria-pressed={hammer} aria-label={ready ? "Hammer: smash one die" : "Hammer charging"} title="Smash a die">
          <span className="fill" style={{ height: pct + "%" }} /><span className="ico" dangerouslySetInnerHTML={{ __html: HAMMER_SVG }} />
        </button>
      </footer>
      <div className={`dm-tip${hammer ? " red" : ""}`}>{hammer ? "TAP A DIE TO SMASH IT \u2022 ESC TO CANCEL" : "TAP TO TURN \u2022 DRAG TO PLACE"}</div>

      <div className="dm-fx" ref={fxRef} />

      {over ? (
        <div className="dm-modal">
          <div className="dm-card" role="dialog" aria-label="Game over">
            <div className="dm-cardice"><Die v={5} /><Die v={6} /><Die v={GEM} /></div>
            <h2>GAME OVER</h2>
            <div className="dm-final"><small>{over.daily ? "DAILY ROLL" : "FINAL SCORE"}</small><b ref={finalRef} data-testid="final">0</b>{over.newBest ? <em>NEW BEST</em> : null}</div>
            <div className="dm-stats"><span><b>{over.merges}</b>merges</span><span><b>{over.gems}</b>gems</span><span><b>{over.booms}</b>booms</span><span><b>{over.streak}</b>best streak</span></div>
            <button className="dm-go" onClick={again}>{over.daily ? "Try today's roll again" : "Play again"}</button>
            <button className="dm-go alt" onClick={toMenu}>Menu</button>
          </div>
        </div>
      ) : null}

      {screen === "home" ? (
        <div className="dm-home">
          <Link href="/arcade" className="dm-iconbtn dm-back" aria-label="Back to the arcade" title="Arcade">{Icon.back}</Link>
          <div className="dm-toggles">
            <button className="dm-iconbtn" aria-pressed={prefs.muted} onClick={() => set({ muted: !prefs.muted })} aria-label={prefs.muted ? "Sound is off" : "Sound is on"} title="Sound">{Icon.sound(!prefs.muted)}</button>
            <button className="dm-iconbtn" aria-pressed={calm} onClick={() => set({ calm: !calm })} aria-label="Reduce motion" title="Reduce motion">{Icon.calm(calm)}</button>
          </div>
          <div className="dm-homecard">
            <div className="head">
              <div className="dm-cube" aria-hidden>{[1, 2, 3, 4, 5, 6].map((v) => <div key={v} className={`f f${v}`}><Die v={v} /></div>)}</div>
              <h1 className="dm-logo dm-bigl">DICE MERGE</h1>
            </div>
            <div className="dm-how">
              <div><span className="dm-demo" aria-hidden><Die v={2} /><Die v={2} /><Die v={2} /><span className="up"><Die v={3} /></span></span><span>Three touching faces merge one pip higher.</span></div>
              <div><span className="mini" aria-hidden><Die v={6} /><Die v={6} /><Die v={6} /></span><span className="arrow">&rarr;</span><span className="mini" aria-hidden><Die v={GEM} /></span><span>Sixes make a gem. Three gems go BOOM.</span></div>
              <div><span className="mini ham" aria-hidden dangerouslySetInnerHTML={{ __html: HAMMER_SVG }} /><span>Merges charge the hammer: smash any die.</span></div>
            </div>
            <div className="right">
              <div className="dm-homebtns">
                {save.game ? <button className="dm-go" onClick={resume} data-testid="continue">Continue<small>{save.game.score.toLocaleString()} points</small></button> : null}
                <button className={`dm-go${save.game ? " alt" : ""}`} onClick={startClassic} data-testid="play">{save.game ? "New game" : "Play"}</button>
                <button className="dm-go daily" onClick={startDaily} data-testid="daily">Daily Roll<small>Same dice for everyone today</small></button>
              </div>
              <div className="dm-bests"><span>BEST <b>{save.best.toLocaleString()}</b></span><span>TODAY <b>{dailyBest.toLocaleString()}</b></span></div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
