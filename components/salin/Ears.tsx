"use client";
import { useEffect, useState } from "react";
import { WORDS, meet, wordOf } from "../../lib/salin/course.mjs";
import { dice, knows, mix } from "../../lib/salin/engine.mjs";
import { caught, didSide, legOf } from "../../lib/salin/road.mjs";
import { WILD } from "../../lib/salin/wild.mjs";
import { Wave } from "./Day";
import Mouth from "./Mouth";
import { today, type Go, type Store } from "./Salin";
import { play, wake } from "./sound";

type Clip = { id: string; tl: string; en: string; has: string[] };
type Save = (f: (s: Store) => Store) => void;
const course = (t: string) => { const id = meet(t.toLowerCase().replace(/[^a-zñ-]/g, "")); return id && id[0] !== "=" ? id : null; };
const Said = ({ c, hit }: { c: Clip; hit: (id: string) => boolean }) => <div className="spoken"><p lang="tl">{c.tl.split(" ").map((t, k) => { const id = course(t); return <span key={k}><span className={id && hit(id) ? "hit" : ""}>{t}</span> </span>; })}</p><p className="lead small">{c.en}</p></div>;

/** The seventh leg. Six people at a time: what are they talking about, which word went by, and then your own voice over theirs. */
export function Ears({ n, store, save, go }: { n: number; store: Store; save: Save; go: Go }) {
  const [queue, setQueue] = useState<Clip[]>(() => { const all = WILD as Clip[], left = all.filter((c) => (store.road.ears as Record<string, number>)[c.id] === undefined), mine = all.slice((n - 1) * 6, n * 6), todo = mine.filter((c) => left.includes(c)); return todo.length ? todo : left.length ? left.slice(0, 6) : mine; }), [i, setI] = useState(-1), [pick, setPick] = useState<string | null>(null), [step, setStep] = useState<"about" | "word" | "say">("about"), [first] = useState(queue.length), c = queue[i], [roll] = useState(() => dice((Date.now() & 0xffffff) + n));
  const [bank] = useState(() => new Map((WILD as Clip[]).map((x) => { const word = (mix(x.has.filter((id) => wordOf(id)!.tl.length > 3).length ? x.has.filter((id) => wordOf(id)!.tl.length > 3) : x.has, roll) as string[])[0], w = wordOf(word)!; return [x.id, { about: mix([x.en, ...(mix((WILD as Clip[]).filter((y) => y.id !== x.id), roll) as Clip[]).slice(0, 2).map((y) => y.en)], roll) as string[], word, words: mix([word, ...(mix(WORDS.filter((y) => y.id !== word && !x.tl.toLowerCase().includes(y.tl.toLowerCase()) && Math.abs(y.tl.length - w.tl.length) < 3), roll) as typeof WORDS).slice(0, 2).map((y) => y.id)], roll) as string[] }]; })));
  useEffect(() => { if (c && step !== "say") void play(c.id); }, [c, step]);
  if (i < 0) return <div className="ask"><p className="lead">{legOf(7).place}, stop {n}</p><h1>Nobody is slowing down</h1><p className="lead">{first} people, reading real sentences. First say what each one is about. If you miss it, it comes round again at the end.</p><div className="doors"><button type="button" onClick={() => { wake(); setI(0); }}>Listen</button></div></div>;
  if (!c) return <div className="ask"><h1>{first} more people you followed</h1><p className="lead">{Object.keys(store.road.ears).length} of {WILD.length}. News and encyclopedias are harder than dinner, so dinner is getting easier too.</p><button type="button" onClick={() => go("road")}>Back to the road</button></div>;
  const b = bank.get(c.id)!, next = () => { setPick(null); setStep("about"); setI(i + 1); };
  if (step === "say") return <Mouth lines={[{ id: c.id, tl: c.tl, en: c.en, voice: "" }]} next={next} limit={14000} last />;
  const about = step === "about", goal = about ? c.en : b.word;
  const choose = (o: string) => { if (pick) return; setPick(o); if (!about) return; if (o === c.en) save((s) => caught(s, c.id, today()) as Store); else setQueue([...queue, c]); };
  return (
    <div className="ask" key={`${i}-${step}`}><p className="lead">{Math.min(i + 1, queue.length)} of {queue.length}</p><button type="button" className="ear" aria-label="Hear it again" onClick={() => play(c.id)}><Wave /></button><button type="button" className="plain" onClick={() => play(c.id, undefined, 0.75)}>Slower</button>
      <h1 className="less">{about ? "What is it about?" : "Which of these did you hear?"}</h1>
      <div className={`opts ${about ? "one" : "three"}`}>{(about ? b.about : b.words).map((o) => <button key={o} type="button" lang={about ? "en" : "tl"} className={pick ? (o === goal ? "yes" : o === pick ? "no" : "dim") : ""} onClick={() => choose(o)}>{about ? o : wordOf(o)!.tl}</button>)}</div>
      {pick && !about && <Said c={c} hit={(id) => id === b.word} />}
      <div className="slotted">{pick && (about ? <button type="button" onClick={() => { setPick(null); setStep("word"); }}>Again, closer</button> : <><button type="button" onClick={() => setStep("say")}>Say it with them</button><button type="button" className="second" onClick={next}>Next person</button></>)}</div></div>
  );
}

/** Beside the road: catch the words you already have in somebody's real speech. Five at a time. */
export default function Wild({ leg, store, save, go }: { leg: number; store: Store; save: Save; go: Go }) {
  const deal = () => { const roll = dice((Date.now() & 0xffffff) + 1), sure = (c: Clip) => c.has.filter((id) => knows(store, id)).length, best = [...(WILD as Clip[])].filter((c) => c.has.length > 1).sort((a, b) => sure(b) - sure(a)).slice(0, 18); return (mix(best, roll) as Clip[]).slice(0, 5).map((c) => { const want = (mix(c.has, roll) as string[]).sort((a, b) => +knows(store, b) - +knows(store, a)).slice(0, 4); return { c, want, bag: mix([...want, ...(mix(WORDS.filter((w) => !c.has.includes(w.id) && !c.tl.toLowerCase().includes(w.tl.toLowerCase()) && w.tl.length > 3 && w.day <= Math.max(10, ...want.map((id) => wordOf(id)!.day))), roll) as typeof WORDS).slice(0, 6 - want.length).map((w) => w.id)], roll) as string[] }; }); };
  const [set, setSet] = useState(deal), [i, setI] = useState(-1), [got, setGot] = useState<string[]>([]), [told, setTold] = useState(false), q = set[i];
  useEffect(() => { if (q) void play(q.c.id); }, [q]);
  if (i < 0) return <div className="ask"><h1>Catch the words you know</h1><p className="lead">These are real people reading, not computer voices, and most of it will fly past. That&rsquo;s fine. Your only job is to notice the words that are yours.</p><button type="button" onClick={() => { wake(); setI(0); }}>Listen</button></div>;
  if (!q) return <div className="ask"><h1>Your ear is waking up</h1><p className="lead">Each time, a little more of the noise turns into words.</p><div className="doors"><button type="button" onClick={() => go("road")}>Back to the road</button><button type="button" className="second" onClick={() => { setSet(deal()); setGot([]); setTold(false); setI(0); }}>Five more</button></div></div>;
  const right = got.filter((g) => q.want.includes(g)).length, on = () => { if (i + 1 === set.length && leg >= 1 && leg <= 6) save((s) => didSide(s, `c${leg}`, today()) as Store); setGot([]); setTold(false); setI(i + 1); };
  return (
    <div className="ask" key={i}><p className="lead">{i + 1} of {set.length}</p><h1 className="less">{told ? `You caught ${right} of ${q.want.length}` : `${["", "One", "Two", "Three", "Four"][q.want.length]} of these went by`}</h1>
      <button type="button" className="ear" aria-label="Play it" onClick={() => play(q.c.id)}><Wave /></button><button type="button" className="plain" onClick={() => play(q.c.id, undefined, 0.7)}>Slower</button>
      <div className="opts three">{q.bag.map((id) => <button key={id} type="button" lang="tl" aria-pressed={got.includes(id)} className={told ? (q.want.includes(id) ? "yes" : got.includes(id) ? "no" : "dim") : got.includes(id) ? "held" : ""} onClick={() => { if (!told) setGot(got.includes(id) ? got.filter((g) => g !== id) : [...got, id]); }}>{wordOf(id)!.tl}</button>)}</div>
      {told && <Said c={q.c} hit={(id) => q.c.has.includes(id)} />}
      <div className="slotted">{told ? <button type="button" onClick={on}>Next</button> : <button type="button" disabled={!got.length} onClick={() => setTold(true)}>That&rsquo;s what I heard</button>}</div></div>
  );
}
