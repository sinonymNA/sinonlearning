"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DAYS, WORDS } from "../../lib/salin/course.mjs";
import { dueNow } from "../../lib/salin/engine.mjs";
import { chart, farTo, along, shore } from "../../lib/salin/map.mjs";
import { LEGS, STOPS, VOICED, ahead, hours, known, legOf, nextStop, open, passed, stateOf } from "../../lib/salin/road.mjs";
import { today, type Go, type Store } from "./Salin";
import { play, wake } from "./sound";

type Stop = { id: string; kind: string; leg: number; n?: number; side?: boolean; title: string; goal?: number };
type Board = { set: (s: { of: Record<string, string>; prizes: string[] }) => void; at: (id: string | null) => void; drive: (a: string, b: string) => Promise<void>; end: () => void };
const SEEN = "salin:at", GO: Record<string, [Parameters<Go>[0], string]> = { talk: ["talk", "Talk"], catch: ["wild", "Listen"], ears: ["ears", "Listen"], pages: ["read", "Read"], people: ["talk", "Talk"], test: ["tests", "See the test"] };
const mark = (s: Stop) => (s.kind === "day" ? s.n! : s.kind === "gate" ? "" : s.side ? "" : s.n);
const Icon = ({ kind }: { kind: string }) => <svg viewBox="0 0 24 24" aria-hidden="true">{kind === "gate" ? <path d="M5 21V8a7 7 0 0 1 14 0v13M9 21v-9a3 3 0 0 1 6 0v9" /> : kind === "talk" ? <path d="M4 5h16v11H11l-5 4v-4H4z" /> : <path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z" />}</svg>;

/** The road itself. The page holds the buttons, board.js draws the islands under them, and the jeepney drives to wherever you have got to. */
export default function Road({ go, store }: { go: Go; store: Store }) {
  const box = useRef<HTMLDivElement>(null), bd = useRef<Board | null>(null), [W, setW] = useState(0), [solid, setSolid] = useState(false), [pick, setPick] = useState<Stop | null>(null), [lost, setLost] = useState(false), sheet = useRef<HTMLDialogElement>(null);
  const map = useMemo(() => (W ? chart(W) : null), [W]), next = nextStop(store) as Stop | null, due = dueNow(store, today()).length, of = states(store), prizes = won(store), here = legOf(next?.leg ?? 10);
  useLayoutEffect(() => { const el = box.current!, see = () => setW(Math.round(el.clientWidth)); see(); const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!map) return; let gone = false, before: string | null = null; try { before = sessionStorage.getItem(SEEN); if (next) sessionStorage.setItem(SEEN, next.id); } catch { /* private windows */ }
    const id = next?.id ?? null, from = before && id && before !== id && map.path.some((p) => p.id === before) && farTo(map, before) < farTo(map, id) ? before : id, see = (y: number, smooth = false) => scrollTo({ top: Math.max(0, box.current!.offsetTop + y - innerHeight * 0.56), behavior: smooth ? "smooth" : "instant" });
    see(along(map, from ? farTo(map, from) : 1e9).y);
    import("./board.js").then(async (m) => { if (gone) return; const b = m.board(box.current!.querySelector(".board"), map, { moved: (p: { y: number }) => see(p.y) }) as Board | null; if (!b) return; bd.current = b; b.set({ of, prizes }); b.at(from); setSolid(true); if (from !== id && from && id) { await new Promise((r) => setTimeout(r, 450)); if (!gone) await b.drive(from, id); } }).catch(() => {});
    return () => { gone = true; bd.current?.end(); bd.current = null; setSolid(false); };
  }, [map]); // eslint-disable-line react-hooks/exhaustive-deps -- laid once for each width; what changes later goes through set()
  useEffect(() => { bd.current?.set({ of: states(store), prizes: won(store) }); }, [store]);
  useEffect(() => { if (!map || !next) return; const y = along(map, farTo(map, next.id)).y, see = () => { const t = box.current!.getBoundingClientRect().top + y; setLost(t < 0 || t > innerHeight); }; see(); addEventListener("scroll", see, { passive: true }); return () => removeEventListener("scroll", see); }, [map, next]);
  useEffect(() => { if (pick) sheet.current?.showModal(); }, [pick]);
  const shut = () => { sheet.current?.close(); setPick(null); }, start = (s: Stop) => { if (!VOICED[s.leg - 1]) { const own = STOPS.find((x) => x.id === s.id); shut(); if (own) setPick(own as Stop); return; } wake(); shut(); if (s.kind === "day") go("day", s.n); else if (s.kind === "gate") go("gate", s.leg); else if (s.side) go(GO[s.kind][0], s.leg); else go(GO[s.kind][0], s.kind === "ears" ? s.n : s.leg); };
  const find = () => { if (map && next) scrollTo({ top: box.current!.offsetTop + along(map, farTo(map, next.id)).y - innerHeight * 0.56, behavior: "smooth" }); };
  const at = next && map ? map.stops.find((s) => s.id === next.id) : null, h = Math.floor(hours(store)), day = pick?.kind === "day" ? DAYS[pick.n! - 1] : null, st = pick ? of[pick.id] : "", leg = pick ? legOf(pick.leg) : null;
  const what = (s: Stop) => (s.kind === "day" ? `Day ${s.n}. ${s.title}` : s.title);
  return (
    <div className={`way${solid ? " solid" : ""}`}>
      <header className="top3"><button type="button" onClick={() => go("about")}>Salin</button><button type="button" onClick={() => go("log")}><b>{known(store)}</b> {known(store) === 1 ? "word" : "words"}<i /> <b>{h}</b> {h === 1 ? "hour" : "hours"}</button></header>
      <div className="land" ref={box} style={{ height: map?.height ?? "300vh" }}>
        <div className="board" />
        {map && <>
          <svg className="plain2d" width={map.W} height={map.height} aria-hidden="true">{map.legs.map((l) => <polygon key={l.n} className={`isle i${l.n}`} points={shore(l).map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(" ")} />)}<polyline className="lane" points={map.path.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(" ")} /></svg>
          {map.legs.map((l) => <section key={l.n} className={open(store, l.n) ? "head3" : "head3 far"} style={{ top: l.y + 34 }}><p>{l.n === 10 ? "The last leg" : `Leg ${l.n}`}, {l.place}</p><h2>{l.title}</h2><p>{l.goal}.</p></section>)}
          <ol className="stops">{map.stops.map((s) => { const k = of[s.id]; return <li key={s.id} style={{ left: s.x, top: s.y }}><button type="button" className={`stop ${k} ${s.kind}`} aria-label={`${what(s as Stop)}, ${{ done: "done", over: "skipped", next: "your next stop", open: "open", shut: "not open yet" }[k as string]}`} onClick={() => setPick(s as Stop)}>{s.kind === "gate" || s.side ? <Icon kind={s.kind} /> : mark(s as Stop)}</button></li>; })}</ol>
          {at && next && <button type="button" className={`callout ${at.x > map.W / 2 ? "to-left" : "to-right"}`} style={{ left: at.x, top: at.y }} onClick={() => start(next)}><b>{next.kind === "day" ? `Day ${next.n}` : next.kind === "gate" ? "The gate" : legOf(next.leg).place}</b><span>{next.title}</span></button>}
        </>}
      </div>
      <nav className="dock" aria-label="Practice">{lost && next && <button type="button" className="find" onClick={find}>Back to the jeepney</button>}
        <div><button type="button" onClick={() => go(due ? "back" : "words")}>{due ? <><b>{due}</b> to look back at</> : "Your words"}</button><button type="button" onClick={() => go("talk", Math.min(7, here.n))}>Talk</button><button type="button" onClick={() => go("read")}>Read</button><button type="button" onClick={() => go("wild")}>Listen</button></div></nav>
      <dialog ref={sheet} className="card3" onClose={() => setPick(null)} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>{pick && leg && <div>
        <p>{pick.side ? "Beside the road" : `Leg ${pick.leg}, ${leg.place}`}</p><h2>{what(pick)}</h2>
        {day ? <><p className="lead">{day.goal}.</p><p className="eight" lang="tl">{WORDS.filter((w) => w.day === day.n).map((w) => <button key={w.id} type="button" onClick={() => { wake(); void play(`w-${w.id}`); }} title={w.en}>{w.tl}</button>)}</p></>
          : pick.kind === "gate" ? <p className="lead">{passed(store, pick.leg) ? `You're through. ${leg.got}, yours to keep.` : `Hold a conversation of eight turns with three hearts. You know ${ahead(store, pick.leg)}% of its words. Pass it and you win ${leg.got.toLowerCase()} for your jeepney.`}</p>
          : pick.kind === "talk" ? <p className="lead">Take a prompt to the chatbot you already use. It plays a Filipino who only uses words you know.</p>
          : pick.kind === "catch" ? <p className="lead">Catch your words in recordings of real people. It doesn&rsquo;t hold you up if you skip it.</p>
          : <p className="lead">{leg.goal}. {leg.fact}</p>}
        <div className="doors">{!VOICED[pick.leg - 1] ? <p className="lead"><b>{open(store, pick.leg) ? "" : `Opens after the gate at ${legOf(pick.leg - 1).place}. `}The voices for this leg are still being recorded.</b></p> : st === "shut" ? <p className="lead"><b>{open(store, pick.leg) ? "Finish the stop before this one first." : `Opens after the gate at ${legOf(pick.leg - 1).place}.`}</b></p> : <button type="button" onClick={() => start(pick)}>{pick.kind === "gate" ? (st === "done" ? "Do it again" : "Try the gate") : pick.kind === "day" ? (st === "done" || st === "over" ? "Do it again" : "Start") : GO[pick.kind][1]}</button>}
          {st === "shut" && !open(store, pick.leg) && VOICED[nextGate(store) - 1] && <button type="button" className="second" onClick={() => start({ id: "", kind: "gate", leg: nextGate(store), title: "" })}>Know some Tagalog? Try the next gate</button>}
          <button type="button" className="plain" onClick={shut}>Close</button></div></div>}</dialog>
    </div>
  );
}
const states = (st: Store) => Object.fromEntries(STOPS.map((s) => [s.id, stateOf(st, s)])) as Record<string, string>, won = (st: Store) => LEGS.filter((l) => passed(st, l.n)).map((l) => l.prize);
const nextGate = (st: Store) => LEGS.find((l) => l.n <= 6 && !passed(st, l.n))?.n ?? 6;
