"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/immutability, react-hooks/refs */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PrefsProvider, sfx, usePrefs } from "@/components/arcade/prefs";
import { CROWN, PAL, Typewriter, burstFromElement, pixelBurst } from "@/components/arcade/pencil/pixel";
import { BRACKETS, bracketById } from "@/lib/bracket/brackets.mjs";
import { championPath, finalFour, matchNumber, matchesInRound, matchup, pick, picksMade, roundName, start, totalPicks, undo } from "@/lib/bracket/engine.mjs";
import { SPRITE_H, SPRITE_W, TROPHY, creature, paletteFor } from "@/lib/bracket/sprites.mjs";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** One generated pixel creature, drawn as crisp SVG rectangles (horizontal runs merged). */
function Creature({ name, className = "", style }: { name: string; className?: string; style?: React.CSSProperties }) {
  const { rects } = useMemo(() => {
    const rows = creature(name), pal: Record<string, string> = paletteFor(name), out: { x: number; y: number; n: number; c: string }[] = [];
    rows.forEach((row: string, y: number) => { let x = 0; while (x < row.length) { const ch = row[x]; if (ch === "." || !pal[ch]) { x++; continue; } let n = 1; while (row[x + n] === ch) n++; out.push({ x, y, n, c: pal[ch] }); x += n; } });
    return { rects: out };
  }, [name]);
  return (
    <svg viewBox={`0 0 ${SPRITE_W} ${SPRITE_H}`} shapeRendering="crispEdges" className={`bk-creature ${className}`} style={style} aria-hidden>
      {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.n} height={1} fill={r.c} />)}
    </svg>
  );
}
function Trophy({ className = "" }: { className?: string }) {
  const rects = useMemo(() => { const pal: Record<string, string> = { k: PAL.ink, y: PAL.yellow, h: "#fff3a8", d: "#d9a400" }, out: any[] = []; TROPHY.forEach((row: string, y: number) => { let x = 0; while (x < row.length) { const ch = row[x]; if (ch === "." || !pal[ch]) { x++; continue; } let n = 1; while (row[x + n] === ch) n++; out.push({ x, y, n, c: pal[ch] }); x += n; } }); return out; }, []);
  return <svg viewBox="0 0 16 15" shapeRendering="crispEdges" className={className} aria-hidden>{rects.map((r: any, i: number) => <rect key={i} x={r.x} y={r.y} width={r.n} height={1} fill={r.c} />)}</svg>;
}
function Crown({ px = 8 }: { px?: number }) {
  const rects = useMemo(() => { const pal: Record<string, string> = { k: PAL.ink, y: PAL.yellow, h: "#fff3a8", r: PAL.red }, out: any[] = []; CROWN.forEach((row: string, y: number) => { let x = 0; while (x < row.length) { const ch = row[x]; if (ch === "." || !pal[ch]) { x++; continue; } let n = 1; while (row[x + n] === ch) n++; out.push({ x, y, n, c: pal[ch] }); x += n; } }); return out; }, []);
  return <svg viewBox="0 0 13 8" width={13 * px} height={8 * px} shapeRendering="crispEdges" aria-hidden>{rects.map((r: any, i: number) => <rect key={i} x={r.x} y={r.y} width={r.n} height={1} fill={r.c} />)}</svg>;
}

export default function Bracketology() { return <PrefsProvider><Inner /></PrefsProvider>; }

function Inner() {
  const { prefs, set } = usePrefs();
  const [id, setId] = useState<string | null>(null);
  const [st, setSt] = useState<any>(null);
  const [chosen, setChosen] = useState<0 | 1 | null>(null);
  const [slam, setSlam] = useState<string | null>(null);
  const stRef = useRef<any>(null), busy = useRef(false), cards = useRef<(HTMLButtonElement | null)[]>([null, null]), lastRound = useRef(0);
  const bracket = id ? bracketById(id) : null;
  const commit = useCallback((next: any) => { stRef.current = next; setSt(next); }, []);   // the ref is always the newest state, so a fast key press never acts on a stale match

  const begin = useCallback((bid: string) => {
    const b = bracketById(bid); if (!b) return;
    setId(bid); commit(start(b.names, Math.floor(Math.random() * 2 ** 31))); setChosen(null); busy.current = false; lastRound.current = 0; sfx("whoosh");
  }, [commit]);
  const menu = useCallback(() => { setId(null); commit(null); setChosen(null); busy.current = false; }, [commit]);
  const again = useCallback(() => { if (id) begin(id); }, [id, begin]);

  // a big banner whenever a new round starts
  useEffect(() => {
    if (!st || st.champion || prefs.calm) return;
    if (st.size !== lastRound.current) { lastRound.current = st.size; setSlam(roundName(st.size)); const t = setTimeout(() => setSlam(null), 1500); return () => clearTimeout(t); }
  }, [st?.size, st?.champion, prefs.calm]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = useCallback((side: 0 | 1) => {
    const st = stRef.current;
    if (!st || st.champion || busy.current) return;
    busy.current = true; setChosen(side); sfx("good");
    const loser = cards.current[side === 0 ? 1 : 0], pair = matchup(st) as any[], loserName = pair[side === 0 ? 1 : 0].name;
    if (!prefs.calm) { burstFromElement(loser, { count: 46, colors: [paletteFor(loserName).p, paletteFor(loserName).d, paletteFor(loserName).s, PAL.ink], power: 0.9 }); burstFromElement(cards.current[side], { count: 18, colors: [PAL.yellow, "#fff3a8"], power: 0.6 }); }
    setTimeout(() => {
      const next = pick(st, side); commit(next); setChosen(null); busy.current = false;
      if (next.champion) sfx("win"); else sfx("whoosh");
    }, prefs.calm ? 150 : 950);
  }, [commit, prefs.calm]);
  const back = useCallback(() => { const st = stRef.current; if (!st || busy.current || !st.log.length) return; commit(undo(st)); setChosen(null); sfx("pop"); }, [commit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stRef.current) return;
      if (e.key === "ArrowLeft" || e.key === "1" || e.key === "a") { e.preventDefault(); choose(0); }
      else if (e.key === "ArrowRight" || e.key === "2" || e.key === "d") { e.preventDefault(); choose(1); }
      else if (e.key === "Backspace" || e.key === "z") { e.preventDefault(); back(); }
      else if (e.key === "Escape") menu();
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [choose, back, menu]);

  return (
    <div className={`bk bk-stage ${bracket && st && !st.champion ? "playing" : ""}`}>
      <div className="bk-bg" aria-hidden />
      <header className="bk-top">
        <div className="bk-brand">{bracket ? <button className="bk-btn small paper" onClick={menu}>◀ MENU</button> : <Link href="/" className="bk-btn small paper">◀ SITE</Link>}<span className="bk-logo">BRACKETOLOGY</span></div>
        {bracket && st && !st.champion ? <div className="bk-roundtag"><span className="bk-label">{bracket.title.toUpperCase()}</span><span className="bk-round">{roundName(st.size)}</span><span className="bk-count">MATCH {matchNumber(st)} OF {matchesInRound(st)}</span></div> : <span />}
        <div className="bk-tools">
          {bracket && st ? <button className="bk-btn small paper" onClick={back} disabled={!st.log.length} aria-label="Undo the last pick">↶ UNDO</button> : null}
          <button className="bk-btn small paper" aria-pressed={prefs.muted} onClick={() => set({ muted: !prefs.muted })} aria-label={prefs.muted ? "Sound is off" : "Sound is on"}>{prefs.muted ? "SOUND OFF" : "SOUND ON"}</button>
          <button className="bk-btn small paper" aria-pressed={prefs.calm} onClick={() => set({ calm: !prefs.calm })} aria-label="Reduce motion">{prefs.calm ? "CALM ON" : "CALM OFF"}</button>
        </div>
      </header>

      {!bracket && <MenuScreen onPick={begin} />}
      {bracket && st && !st.champion && <Arena key={`${st.size}-${st.idx}`} st={st} chosen={chosen} onChoose={choose} cards={cards} />}
      {bracket && st && st.champion && <Champion st={st} title={bracket.title} onAgain={again} onMenu={menu} onUndo={back} />}
      {slam && <div className="bk-slam" aria-hidden key={slam}><i className="b1" /><i className="b2" /><div className="t">{slam}</div></div>}
      <p className="sr-only" role="status" aria-live="polite">{st && !st.champion ? `${roundName(st.size)}, match ${matchNumber(st)} of ${matchesInRound(st)}` : st?.champion ? `${st.champion.name} wins` : ""}</p>
    </div>
  );
}

function MenuScreen({ onPick }: { onPick: (id: string) => void }) {
  return (
    <main className="bk-menu">
      <div className="bk-hero"><Trophy className="bk-trophy" /><div><h1 className="bk-title">BRACKETOLOGY</h1><p className="bk-sub"><Typewriter text="32 contenders. One champion. Pick a bracket, then just pick a side." speed={20} /></p></div></div>
      <div className="bk-grid">
        {BRACKETS.map((b: any, i: number) => (
          <button key={b.id} className="bk-tile" style={{ "--c": b.hue, animationDelay: `${i * 55}ms` } as React.CSSProperties} onClick={() => onPick(b.id)}>
            <span className="bk-tile-art" aria-hidden>{[0, 9, 18, 27].map((k) => <Creature key={k} name={b.names[k]} />)}</span>
            <span className="bk-tile-name">{b.title}</span><span className="bk-tile-blurb">{b.blurb}</span>
          </button>
        ))}
      </div>
      <p className="bk-hint">Tip: click a card, or press ← → on the keyboard. Backspace takes back a pick.</p>
    </main>
  );
}

function Card({ c, side, chosen, onChoose, cards }: { c: any; side: 0 | 1; chosen: 0 | 1 | null; onChoose: (s: 0 | 1) => void; cards: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  const pal = paletteFor(c.name), state = chosen === null ? "" : chosen === side ? "win" : "lose";
  return (
    <button ref={(el) => { cards.current[side] = el; }} className={`bk-card ${side === 0 ? "left" : "right"} ${state}`} style={{ "--c": pal.p, "--d": pal.d, "--s": pal.s } as React.CSSProperties} onClick={() => onChoose(side)} disabled={chosen !== null} aria-label={`Pick ${c.name}`}>
      <Creature name={c.name} className="bk-art" />
      <span className="bk-name">{c.name}</span>
      {state === "win" ? <span className="bk-crown" aria-hidden><Crown px={7} /></span> : null}
    </button>
  );
}

function Arena({ st, chosen, onChoose, cards }: { st: any; chosen: 0 | 1 | null; onChoose: (s: 0 | 1) => void; cards: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  const [a, b] = matchup(st) as any[], n = matchesInRound(st);
  return (
    <main className="bk-arena">
      <Card c={a} side={0} chosen={chosen} onChoose={onChoose} cards={cards} />
      <div className={`bk-vs ${chosen !== null ? "gone" : ""}`} aria-hidden><span>VS</span></div>
      <Card c={b} side={1} chosen={chosen} onChoose={onChoose} cards={cards} />
      <footer className="bk-foot">
        <div className="bk-pips" aria-label={`Match ${matchNumber(st)} of ${n}`}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < st.idx ? "done" : i === st.idx ? "now" : ""} />)}</div>
        <span className="bk-progress">{picksMade(st)} of {totalPicks(st)} picks</span>
      </footer>
    </main>
  );
}

function Champion({ st, title, onAgain, onMenu, onUndo }: { st: any; title: string; onAgain: () => void; onMenu: () => void; onUndo: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null), { prefs } = usePrefs();
  const path = championPath(st), four = finalFour(st);
  useEffect(() => {
    if (prefs.calm) return;
    const t = [200, 1100, 2000, 3200].map((ms, i) => setTimeout(() => { burstFromElement(ref.current, { count: 70, power: 1.25, colors: [PAL.yellow, PAL.cyan, PAL.pink, PAL.lime, PAL.orange] }); if (i === 0) pixelBurst(window.innerWidth * 0.15, window.innerHeight * 0.6, { count: 40 }); if (i === 1) pixelBurst(window.innerWidth * 0.85, window.innerHeight * 0.6, { count: 40 }); }, ms));
    return () => t.forEach(clearTimeout);
  }, [prefs.calm]);
  return (
    <main className="bk-champ">
      <div className="bk-champ-main" ref={ref}>
        <span className="bk-label big">{title.toUpperCase()} CHAMPION</span>
        <div className="bk-champ-art"><span className="bk-champ-crown"><Crown px={11} /></span><Creature name={st.champion.name} className="bk-art huge" /></div>
        <h1 className="bk-champ-name">{st.champion.name}</h1>
        <p className="bk-champ-sub">Won {path.length} matchups in a row out of {st.total} contenders</p>
      </div>
      <aside className="bk-recap">
        <div className="bk-card-lite"><span className="bk-label">THE FINAL FOUR</span><ul>{four.map((c: any) => <li key={c.seed} className={c.seed === st.champion.seed ? "w" : ""}>{c.name}</li>)}</ul></div>
        <div className="bk-card-lite"><span className="bk-label">PATH TO THE TITLE</span><ol>{path.map((p: any, i: number) => <li key={i}><b>{roundName(p.size)}</b> beat {p.beat.name}</li>)}</ol></div>
        <div className="bk-actions"><button className="bk-btn lime" onClick={onAgain}>PLAY AGAIN</button><button className="bk-btn cyan" onClick={onMenu}>NEW BRACKET</button><button className="bk-btn paper" onClick={onUndo}>↶ CHANGE THE FINAL</button></div>
      </aside>
    </main>
  );
}
