"use client";
import { useEffect, useRef, useState } from "react";
import { GATES, VOICES, WORDS } from "../../lib/salin/course.mjs";
import { answer, dice, mix } from "../../lib/salin/engine.mjs";
import { HEARTS, LEGS, ahead, legOf, passGate, passed } from "../../lib/salin/road.mjs";
import { Wave } from "./Day";
import Ride from "./Ride";
import { today, type Go, type Store } from "./Salin";
import { play, ready, wake } from "./sound";

type Turn = { id: string; who: string; tl: string; en: string; reply: { id: string; tl: string; en: string }; replies: string[] };
const Heart = ({ full }: { full: boolean }) => <svg viewBox="0 0 24 24" className={full ? "full" : ""} aria-hidden="true"><path d="M12 21C5 16 2.5 12.5 2.5 8.5A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.3C21.5 12.5 19 16 12 21z" /></svg>;

/** The end of a leg: somebody talks to you, nothing is written down, and you answer the way a person would. */
export default function Gate({ n, store, save, go }: { n: number; store: Store; save: (f: (s: Store) => Store) => void; go: Go }) {
  const leg = legOf(n), turns = GATES[n - 1] as Turn[], [was] = useState(() => passed(store, n)), [i, setI] = useState(-1), [hearts, setHearts] = useState(HEARTS), [pick, setPick] = useState<string | null>(null), [part, setPart] = useState<"ask" | "sort" | "won">("ask"), [no, setNo] = useState<string[]>([]), [lap, setLap] = useState(0), t = turns[i], name = t ? VOICES[t.who as keyof typeof VOICES] : "", at = useRef(0);
  const [opts] = useState(() => { const roll = dice((Date.now() ^ (n * 7919)) >>> 0); return turns.map((x) => mix(x.replies, roll) as string[]); });
  const unmet = WORDS.filter((w) => LEGS.some((l) => l.n <= n && l.n === Math.ceil(w.day / 10)) && !store.words[w.id as keyof typeof store.words]);
  useEffect(() => { void ready(turns.flatMap((x): [string, string][] => [[x.id, x.who], [x.reply.id, "jun"]])); const a = at; return () => { a.current++; }; }, [turns]);
  useEffect(() => { if (t) void play(t.id, t.who); }, [i, lap]); // eslint-disable-line react-hooks/exhaustive-deps -- one line for each turn
  const begin = () => { wake(); setHearts(HEARTS); setPick(null); setLap((x) => x + 1); setI(0); };
  const choose = async (r: string) => { if (pick) return; const right = r === t.replies[0], me = ++at.current; setPick(r); if (!right) setHearts((h) => h - 1); await new Promise((x) => setTimeout(x, right ? 100 : 700)); if (at.current === me) void play(t.reply.id, "jun"); };
  const on = () => { at.current++; if (hearts <= 0) { setPick(null); setI(-2); return; } setPick(null); if (i + 1 < turns.length) { setI(i + 1); return; } save((s) => passGate(s, n, today()) as Store); setI(turns.length); setPart(unmet.length > 8 ? "sort" : "won"); };
  if (i === -2) return <div className="ask"><h1>The bar stays down for now</h1><p className="lead">You know {ahead(store, n)}% of the words in this conversation. Nothing is lost, and the same people will be standing here when you come back.</p><div className="doors"><button type="button" onClick={begin}>Try again</button><button type="button" className="second" onClick={() => go("road")}>Back to the road</button></div></div>;
  if (i < 0) return <div className="ask"><p className="lead">The gate at {leg.place}</p><h1>Hold up your end</h1><p className="lead">Someone starts talking. Listen, then pick the answer that makes sense. Eight turns, three hearts, and nothing written down until you have answered.</p><div className="doors"><button type="button" onClick={begin}>I&rsquo;m ready</button></div><p className="lead small tip">You know {ahead(store, n)}% of the words that come up.</p></div>;
  if (part === "sort") return <Sort list={unmet} no={no} setNo={setNo} done={() => { save((s) => unmet.reduce((o, w) => (no.includes(w.id) ? o : (answer(o, w.id, true, today()) as Store)), s)); setPart("won"); }} />;
  if (part === "won" || !t) return (
    <div className="ask won"><Ride store={store} /><p className="lead">{was ? "Through again" : `The gate at ${leg.place} is open`}</p><h1>{was ? "Still yours" : leg.got}</h1><p className="lead">{was ? "You still have the conversation." : `That's for your jeepney. ${n < 10 ? `The next leg is ${legOf(n + 1).place}: ${legOf(n + 1).goal.toLowerCase()}.` : ""}`}</p><div className="doors"><button type="button" onClick={() => go("road")}>{was ? "Back to the road" : "Drive on"}</button></div></div>
  );
  const right = pick === t.replies[0];
  return (
    <div className="ask gate3" key={`${lap}-${i}`}><div className="hearts" role="img" aria-label={`${hearts} hearts left`}>{Array.from({ length: HEARTS }, (_, k) => <Heart key={k} full={k < hearts} />)}</div>
      <p className="lead">{name}, turn {i + 1} of {turns.length}</p><button type="button" className="ear" aria-label="Hear it again" onClick={() => play(t.id, t.who)}><Wave /></button>
      {pick ? <p className="line" lang="tl">{t.tl}<small lang="en">{t.en}</small></p> : <button type="button" className="plain" onClick={() => play(t.id, t.who, 0.7)}>Slower</button>}
      <div className="opts one">{opts[i].map((o) => <button key={o} type="button" lang="tl" className={pick ? (o === t.replies[0] ? "yes" : o === pick ? "no" : "dim") : ""} onClick={() => choose(o)}>{o}{pick && o === t.replies[0] && <small lang="en">{t.reply.en}</small>}</button>)}</div>
      <div className="slotted">{pick && <button type="button" onClick={on}>{right || hearts > 0 ? "Go on" : "Oh well"}</button>}</div></div>
  );
}

/** For somebody who got through early: which of the words here are new? The rest count as known, and come back tomorrow to be checked. */
function Sort({ list, no, setNo, done }: { list: typeof WORDS; no: string[]; setNo: (x: string[]) => void; done: () => void }) {
  return <div className="ask sort3"><h1>You knew more than we taught</h1><p className="lead">Tap the words you don&rsquo;t know. The others are counted as yours, and you&rsquo;ll be asked about them from tomorrow.</p><div className="chips3" lang="tl">{list.map((w) => <button key={w.id} type="button" aria-pressed={no.includes(w.id)} title={w.en} onClick={() => setNo(no.includes(w.id) ? no.filter((x) => x !== w.id) : [...no, w.id])}>{w.tl}</button>)}</div><div className="doors stick"><button type="button" onClick={done}>{no.length ? `I know the other ${list.length - no.length}` : "I know all of them"}</button><button type="button" className="second" onClick={() => setNo(no.length === list.length ? [] : list.map((w) => w.id))}>{no.length === list.length ? "Clear" : "I know none of them"}</button></div></div>;
}
