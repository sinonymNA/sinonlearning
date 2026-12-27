"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DAYS, PAIRS, VOICES, WORDS, lineVoices, voicesOf, wordOf } from "../../lib/salin/course.mjs";
import { answer, choices, dice, dueNow, find, flow, mix, pivot, pour, poured, saysIt, share, tiles, wordsAt } from "../../lib/salin/engine.mjs";
import { ahead, legOf } from "../../lib/salin/road.mjs";
import Mouth from "./Mouth";
import { today, type Go, type Store } from "./Salin";
import { hush, play, ready, wake } from "./sound";

type Save = (f: (s: Store) => Store) => void;
type Line = { id: string; tl: string; en: string };
const STEPS = ["Look back", "Pour", "Blackout", "Ear", "Mouth", "Build", "Rush"];
const seed = () => (Date.now() ^ (Math.random() * 1e9)) >>> 0;
const HOW: Record<string, string> = { meet: "Meet them", flash: "Faster now", gap: "Say it before it lands", rush: "All of it" };

/** One day, one thing at a time. Every step can be left and none of them is timed against you, except the pour, which is the point. */
export default function Day({ n, store, save, done, go }: { n: number; store: Store; save: Save; done: () => void; go: Go }) {
  const day = DAYS[n - 1], words = useMemo(() => WORDS.filter((w) => w.day === n).map((w) => w.id), [n]);
  const [begin] = useState(() => ({ due: dueNow(store, today()).filter((id) => !words.includes(id)).slice(0, 14), share: day.leg === 1 ? share(store) : ahead(store, day.leg) })), [step, setStep] = useState(-1);
  const next = useCallback(() => { hush(); scrollTo(0, 0); setStep((s) => { const t = s + 1; return t === 0 && !begin.due.length ? 1 : t; }); }, [begin]);
  const mark = useCallback((id: string, right: boolean, way?: string) => save((s) => answer(s, id, right, today(), way) as Store), [save]);
  useEffect(() => { void ready([...words.map((id): [string, string] => [`w-${id}`, voicesOf(id)[0]]), ...day.lines.map((l, i): [string, string] => [l.id, lineVoices(n, i)[0]])]); }, [words, day, n]);
  const finished = useRef(false); useEffect(() => { if (step === STEPS.length && !finished.current) { finished.current = true; done(); } }, [step, done]);

  if (step < 0) return (
    <div className="ask"><p className="lead">Day {n}, {legOf(day.leg).place}</p><h1>{day.title}</h1><p className="lead">{day.goal}. Eight new words, about twelve minutes, with the sound on.</p>
      <div className="doors"><button type="button" onClick={() => { wake(); next(); }}>{begin.due.length ? `Start with ${begin.due.length} you know` : "Start"}</button></div>
      <p className="lead small tip">{day.know}</p></div>
  );
  return (
    <>
      {step < STEPS.length && <nav className="rail7" aria-label="Today">{STEPS.map((s, i) => (i || begin.due.length ? <button key={s} type="button" aria-current={i === step ? "step" : undefined} className={i < step ? "past" : ""} onClick={() => { hush(); setStep(i); }}>{s}</button> : null))}</nav>}
      {step === 0 ? <Back ids={begin.due} store={store} mark={mark} next={next} />
        : step === 1 ? <Pour ids={words} trial={store.trial} mark={mark} next={next} />
        : step === 2 ? <Blackout n={n} lines={day.lines} next={next} />
        : step === 3 ? (n > 10 && n % 5 ? <Gap n={n} next={next} /> : <Ear n={n} next={next} />)
        : step === 4 ? <Mouth lines={day.lines.slice(0, 3).map((l, i) => ({ ...l, voice: lineVoices(n, i)[0] }))} next={next} />
        : step === 5 ? <Build n={n} lines={day.lines} next={next} />
        : step === 6 ? <Rush n={n} next={next} />
        : <End n={n} leg={day.leg} from={begin.share} to={day.leg === 1 ? share(store) : ahead(store, day.leg)} go={go} />}
    </>
  );
}

const Say = ({ say }: { say: string }) => <span className="say">{say.split(/([A-Z']+)/).map((t, i) => (/[A-Z]/.test(t) ? <b key={i}>{t}</b> : t))}</span>;

/** Words from other days: say it out loud first, then look. */
export function Back({ ids, store, mark, next, end }: { ids: string[]; store: Store; mark: (id: string, right: boolean) => void; next: () => void; end?: string }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(false), w = find(store, ids[i]) as { id: string; tl: string; en: string; say?: string } | undefined, mineOnly = w?.id.startsWith("my:");
  if (!w) return <div className="ask"><h1>All looked over</h1><p className="lead">Pulling a word out of your own head is what makes it stay.</p><button type="button" onClick={next}>{end ?? "On to today"}</button></div>;
  const mine = (right: boolean) => { mark(w.id, right); setShown(false); setI(i + 1); };
  return (
    <div className="ask" key={w.id}><p className="lead">{i + 1} of {ids.length}</p><h1>{w.en}</h1>
      {shown ? <><p className="word mid" lang="tl">{w.tl}</p>{w.say && <Say say={w.say} />}<div className="doors"><button type="button" onClick={() => mine(true)}>I had it</button><button type="button" className="second" onClick={() => mine(false)}>Not yet</button></div>{!mineOnly && <button type="button" className="plain" onClick={() => play(`w-${w.id}`)}>Hear it again</button>}</>
        : <><p className="lead">Say it in Tagalog, out loud</p><div className="doors"><button type="button" onClick={() => { setShown(true); if (!mineOnly) void play(`w-${w.id}`, voicesOf(w.id)[w.id.length % 2]); }}>Show me</button></div></>}
    </div>
  );
}

/** The pour. A clock walks through the plan; the words are placed by it and the sound follows. */
function Pour({ ids, trial, mark, next }: { ids: string[]; trial: boolean; mark: (id: string, right: boolean, way?: string) => void; next: () => void }) {
  const [go, setGo] = useState(false), [speed, setSpeed] = useState(1), [set, setSet] = useState(() => poured(ids, trial)), [at, setAt] = useState(0), [landed, setLanded] = useState(false), [still, setStill] = useState(false), [part, setPart] = useState<"pour" | "cards" | "check">("pour"), [roll] = useState(() => dice(seed()));
  const plan = useMemo(() => pour(set, dice(set.length * 97 + set[0].length), speed), [set, speed]), x = plan[at], w = x && wordOf(x.id), cards = ids.filter((id) => !poured(ids, trial).includes(id));
  useEffect(() => {
    if (!go || still || part !== "pour") return;
    if (!x) { setPart(cards.length && set.length > 1 ? "cards" : "check"); return; } // eslint-disable-line react-hooks/set-state-in-effect -- the plan has run out
    const v = voicesOf(x.id)[at % 2], t: ReturnType<typeof setTimeout>[] = []; setLanded(x.kind !== "gap");
    if (x.kind === "gap") t.push(setTimeout(() => { setLanded(true); void play(`w-${x.id}`, v); }, x.land)); else void play(`w-${x.id}`, v);
    t.push(setTimeout(() => setAt((a) => a + 1), x.ms)); return () => t.forEach(clearTimeout);
  }, [go, still, part, x, at, cards.length, set.length]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === " " && part === "pour" && go && !(e.target as HTMLElement).closest("button")) { e.preventDefault(); setStill((s) => !s); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [part, go]);

  if (part === "cards") return <Cards ids={cards} next={() => setPart("check")} />;
  if (part === "check") return <Check ids={set.length === ids.length || at === 0 ? ids : [...set, ...cards]} roll={roll} mark={(id, right) => mark(id, right, cards.includes(id) ? "plain" : "pour")} done={(missed) => { if (missed.length) { setSet(missed); setAt(0); setPart("pour"); setGo(false); } else next(); }} />;
  if (!go) return (
    <div className="ask"><h1>{set.length < ids.length && !trial ? `${set.length} more ${set.length === 1 ? "time" : "times"} round` : "Ready to pour?"}</h1><p className="lead">{set.length < ids.length && !trial ? "Only the ones that slipped." : "Words come at you with their sound, faster each time round. When only the English shows, say the word before it lands."}</p>
      <fieldset className="picks"><legend>Speed</legend>{([[0.75, "Gentle"], [1, "Steady"], [1.35, "Quick"]] as const).map(([v, t]) => <label key={v}><input type="radio" name="speed" checked={speed === v} onChange={() => setSpeed(v)} />{t}</label>)}</fieldset>
      <button type="button" onClick={() => { wake(); setGo(true); }}>Pour</button></div>
  );
  if (!w) return null;
  const p = pivot(w.tl), quick = x.kind === "rush";
  return (
    <button type="button" className="pour" aria-label={still ? "Go on" : "Pause"} onClick={() => setStill((s) => !s)} data-kind={x.kind}>
      <i className="juice" style={{ transform: `translateY(${100 - ((at + 1) / plan.length) * 100}%)` }} aria-hidden="true" />
      <span className="how">{still ? "Paused. Tap to go on" : HOW[x.kind]}</span>
      <span className="drop" key={`${at}-${landed}`}>
        {landed ? quick ? <span className="word orp" lang="tl"><span>{w.tl.slice(0, p)}</span><em>{w.tl[p]}</em><span>{w.tl.slice(p + 1)}</span></span> : <span className="word" lang="tl">{w.tl}</span> : <span className="word ghost">?</span>}
        {x.kind === "meet" && <Say say={w.say} />}
        {x.kind !== "rush" && <span className="mean">{w.en}</span>}
        {x.kind === "meet" && w.hook && <span className="hook">{w.hook}</span>}
        {x.kind === "meet" && w.forms && <span className="forms" lang="tl">{(["did", "doing", "will"] as const).map((k, j) => <span key={k}><b>{w.forms![j + 1]}</b><small lang="en">{k}</small></span>)}</span>}
      </span>
    </button>
  );
}

/** The other half of the test: the same words on cards that keep still. */
function Cards({ ids, next }: { ids: string[]; next: () => void }) {
  const [i, setI] = useState(0), [turned, setTurned] = useState(false), [lap, setLap] = useState(0), w = wordOf(ids[i])!;
  const on = () => { setTurned(false); if (i + 1 < ids.length) setI(i + 1); else if (lap < 2) { setLap(lap + 1); setI(0); } else next(); };
  return <div className="ask" key={`${lap}-${i}`}><p className="lead">Cards, round {lap + 1} of 3</p><h1 lang="tl">{w.tl}</h1>{turned || !lap ? <><Say say={w.say} /><p className="lead">{w.en}</p></> : <p className="lead">What does it mean?</p>}<div className="doors">{turned || !lap ? <button type="button" onClick={on}>Next</button> : <button type="button" onClick={() => setTurned(true)}>Turn it over</button>}<button type="button" className="second" onClick={() => play(`w-${w.id}`)}>Hear it</button></div></div>;
}

/** Hear a word, pick what it means. The first try is the one that counts. */
function Check({ ids, roll, mark, done }: { ids: string[]; roll: () => number; mark: (id: string, right: boolean) => void; done: (missed: string[]) => void }) {
  const [list] = useState(() => mix(ids, roll) as string[]), [i, setI] = useState(0), [pick, setPick] = useState<string | null>(null), [missed, setMissed] = useState<string[]>([]), id = list[i], w = wordOf(id);
  const [opts] = useState(() => list.map((x) => choices(x, roll) as string[]));
  useEffect(() => { if (id) void play(`w-${id}`, voicesOf(id)[1]); }, [id]);
  if (!w) return <div className="ask"><h1>{missed.length ? `${list.length - missed.length} of ${list.length} stuck` : "Every one stuck"}</h1><p className="lead">{missed.length ? "Let's pour the others once more." : "They'll come back tomorrow, when remembering them counts."}</p><button type="button" onClick={() => done(missed)}>{missed.length ? "Pour those again" : "Next"}</button></div>;
  const choose = (o: string) => { if (pick) return; setPick(o); const right = o === id; mark(id, right); if (!right) setMissed([...missed, id]); };
  return (
    <div className="ask" key={id}><p className="lead">{i + 1} of {list.length}</p><button type="button" className="ear" aria-label="Hear it again" onClick={() => play(`w-${id}`, voicesOf(id)[1])}><Wave /></button>
      <p className="word mid" lang="tl" aria-live="polite">{pick ? w.tl : "\u00a0"}</p>
      <div className="opts">{opts[i].map((o) => <button key={o} type="button" className={pick ? (o === id ? "yes" : o === pick ? "no" : "dim") : ""} onClick={() => choose(o)}>{wordOf(o)!.en}</button>)}</div>
      <div className="slotted">{pick && <button type="button" onClick={() => { setPick(null); setI(i + 1); }}>Next</button>}</div></div>
  );
}
export const Wave = () => <svg viewBox="0 0 64 64" aria-hidden="true">{[14, 30, 46, 26, 38, 18].map((h, i) => <rect key={i} x={6 + i * 9.2} y={32 - h / 2} width="5.6" height={h} rx="2.8" fill="currentColor" />)}</svg>;

/** Whole lines with nothing to read. */
function Blackout({ n, lines, next }: { n: number; lines: Line[]; next: () => void }) {
  const [roll] = useState(() => dice(seed())), [i, setI] = useState(-1), [pick, setPick] = useState<string | null>(null), l = lines[i];
  const [opts] = useState(() => { const all = DAYS.slice(Math.max(0, n - 2), Math.max(2, n)).flatMap((d) => d.lines); return lines.map((x) => mix([x, ...(mix(all.filter((y) => y.en !== x.en), roll) as Line[]).slice(0, 2)], roll) as Line[]); });
  useEffect(() => { if (l) void play(l.id, lineVoices(n, i)[0]); }, [l, i, n]);
  if (!l) return <div className="ask black"><h1>{i < 0 ? "Now with the lights off" : "You did that by ear"}</h1><p className="lead">{i < 0 ? "Four whole lines and nothing to read. Close your eyes if it helps." : "Those are four things you can say tonight."}</p><button type="button" onClick={() => (i < 0 ? setI(0) : next())}>{i < 0 ? "Lights off" : "Next"}</button></div>;
  const v = lineVoices(n, i)[0];
  return (
    <div className="ask black" key={i}><p className="lead">{i + 1} of {lines.length}</p><button type="button" className="ear" aria-label="Hear it again" onClick={() => play(l.id, v)}><Wave /></button><button type="button" className="plain" onClick={() => play(l.id, v, 0.68)}>Slower</button>
      <p className="line" lang="tl" aria-live="polite">{pick ? l.tl : "\u00a0"}</p>
      <div className="opts one">{opts[i].map((o) => <button key={o.id} type="button" className={pick ? (o.id === l.id ? "yes" : o.id === pick ? "no" : "dim") : ""} onClick={() => { if (!pick) { setPick(o.id); void play(l.id, lineVoices(n, i)[1]); } }}>{o.en}</button>)}</div>
      <div className="slotted">{pick && <button type="button" onClick={() => { setPick(null); setI(i + 1); }}>Next</button>}</div></div>
  );
}

/** Two words that differ only in where you lean, in voices that keep changing. */
function Ear({ n, next }: { n: number; next: () => void }) {
  const pair = PAIRS[(n - 1) % PAIRS.length], [set] = useState(() => { const roll = dice(seed()), vs = Object.keys(VOICES); return (mix([0, 1, 0, 1, 0, 1, 0, 1], roll) as number[]).map((side, i) => ({ side, v: mix(vs, roll)[i % 4] as string })); });
  const [i, setI] = useState(-1), [pick, setPick] = useState<number | null>(null), [right, setRight] = useState(0), q = set[i], key = (s: number) => `p-${pair.id}-${s ? "b" : "a"}`;
  useEffect(() => { if (q) void play(key(q.side), q.v); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps -- one sound for each question
  if (i < 0) return <div className="ask"><h1>Same letters, two words</h1><p className="lead">The only difference is which part you hold longer. Listen to both, then tell them apart in four voices.</p><div className="doors">{[pair.a, pair.b].map((s, k) => <button key={k} type="button" className="second two" onClick={() => play(key(k), "ana")}><Say say={s.say} />{s.en}</button>)}</div><button type="button" onClick={() => setI(0)}>Test my ear</button></div>;
  if (!q) return <div className="ask"><h1>{right} of 8</h1><p className="lead">{right >= 7 ? "Your ear has it. Most beginners never hear this at all." : right >= 5 ? "It's coming. Better than a coin, and it grows with practice." : "Four of eight is guessing, so your brain hasn't found the difference yet. It does, with a few minutes on different days."}</p><div className="doors"><button type="button" onClick={next}>Next</button><button type="button" className="second" onClick={() => { setRight(0); setI(-1); }}>Again</button></div></div>;
  const tap = (s: number) => { if (pick !== null) { void play(key(s), q.v); return; } setPick(s); if (s === q.side) setRight(right + 1); };
  return (
    <div className="ears"><div className="halves">{[pair.a, pair.b].map((s, k) => <button key={k} type="button" className={pick === null ? "" : k === q.side ? "yes" : k === pick ? "no" : "dim"} onClick={() => tap(k)}><span className="word mid"><Say say={s.say} /></span><span className="mean">{s.en}</span></button>)}</div>
      <div className="under"><span>{i + 1} of 8</span>{pick === null ? <button type="button" className="second" onClick={() => play(key(q.side), q.v)}>Hear it again</button> : <><span role="status">{pick === q.side ? "Yes" : "The other one. Tap both to compare"}</span><button type="button" onClick={() => { setPick(null); setI(i + 1); }}>Next</button></>}</div></div>
  );
}

/** Put a line together from its pieces, starting from the English. */
function Build({ n, lines, next }: { n: number; lines: Line[]; next: () => void }) {
  const [list] = useState(() => lines.map((l, i) => ({ ...l, v: lineVoices(n, i)[1] })).filter((l) => tiles(l.tl).length > 2).slice(0, 3)), [roll] = useState(() => dice(seed())), [i, setI] = useState(0), l = list[i];
  const [bags] = useState(() => list.map((x) => { const a = tiles(x.tl) as string[]; let b = a, k = 0; while (saysIt(x.tl, b) && k++ < 9) b = mix(a, roll) as string[]; return b; })), [used, setUsed] = useState<number[]>([]), [state, setState] = useState<"" | "yes" | "no">("");
  if (!l) return <div className="ask"><h1>Those are your sentences now</h1><p className="lead">Swap one word and each of them becomes another.</p><button type="button" onClick={next}>Next</button></div>;
  const bag = bags[i], put = (k: number) => { if (state === "yes") return; const u = [...used, k]; setUsed(u); setState(""); if (u.length === bag.length) { const ok = saysIt(l.tl, u.map((x) => bag[x])); setState(ok ? "yes" : "no"); if (ok) void play(l.id, l.v); } };
  return (
    <div className="ask" key={l.id}><p className="lead">Say this in Tagalog</p><h1 className="less">{l.en}</h1>
      <div className={`built ${state}`} lang="tl">{used.length ? used.map((k, j) => <button key={k} type="button" onClick={() => { if (state !== "yes") { setUsed(used.filter((_, z) => z !== j)); setState(""); } }}>{bag[k]}</button>) : <span>Tap the pieces in order</span>}</div>
      <div className="bag" lang="tl">{bag.map((t, k) => <button key={k} type="button" disabled={used.includes(k)} onClick={() => put(k)}>{t}</button>)}</div>
      <div className="slotted">{state === "yes" ? <button type="button" onClick={() => { setUsed([]); setState(""); setI(i + 1); }}>Next</button> : state === "no" ? <><p role="status" className="oops">Close. Tap a piece to take it back.</p><button type="button" className="plain" onClick={() => { const a = tiles(l.tl) as string[], u: number[] = []; for (const t of a) u.push(bag.findIndex((b, z) => b === t && !u.includes(z))); setUsed(u); setState("yes"); void play(l.id, l.v); }}>Show me</button></> : null}</div></div>
  );
}

/** The day's story: heard once with its words, then read at a speed you could never translate at. */
function Rush({ n, next }: { n: number; next: () => void }) {
  const day = DAYS[n - 1], ask = day.ask!, [part, setPart] = useState<"in" | "hear" | "speed" | "run" | "ask">("in"), [i, setI] = useState(0), [wpm, setWpm] = useState(220), [pick, setPick] = useState<string | null>(null), words = useMemo(() => flow(day.story, wpm) as { text: string; line: number; ms: number }[], [day, wpm]);
  const [opts] = useState(() => mix(ask.options, dice(seed())) as string[]);
  useEffect(() => { let on = true; if (part === "hear") { const l = day.story[i]; if (!l) setPart("speed"); /* eslint-disable-line react-hooks/set-state-in-effect -- the story is over */ else void play(l.id, l.who).then((ok) => { if (on && ok) setTimeout(() => { if (on) setI((x) => x + 1); }, 260); }); } return () => { on = false; }; }, [part, i, day]);
  useEffect(() => { if (part !== "run") return; const w = words[i]; if (!w) { setPart("ask"); return; } /* eslint-disable-line react-hooks/set-state-in-effect -- the words have run out */ const t = setTimeout(() => setI((x) => x + 1), w.ms); return () => clearTimeout(t); }, [part, i, words]);
  if (part === "in") return <div className="ask"><h1>A story in words you have</h1><p className="lead">Hear it once. Then the words will rush past, one at a time, and you only have to let them in.</p><button type="button" onClick={() => { setI(0); setPart("hear"); }}>Hear it</button></div>;
  if (part === "hear") return <div className="ask"><div className="tale" lang="tl">{day.story.map((l, k) => <p key={l.id} className={k === i ? "now" : k < i ? "gone" : ""}>{l.tl}</p>)}</div><button type="button" className="plain" onClick={() => { hush(); setPart("speed"); }}>Skip ahead</button></div>;
  if (part === "speed") return <div className="ask"><h1>How fast?</h1><fieldset className="picks"><legend>Words a minute</legend>{[150, 220, 300, 400].map((v) => <label key={v}><input type="radio" name="wpm" checked={wpm === v} onChange={() => setWpm(v)} />{v}</label>)}</fieldset><button type="button" onClick={() => { setI(0); setPart("run"); }}>Rush</button></div>;
  if (part === "run") { const w = words[i]?.text ?? "", p = pivot(w); return <div className="pour rush" data-kind="rush" role="img" aria-label="The story, one word at a time"><i className="juice" aria-hidden="true" style={{ transform: `translateY(${100 - (i / words.length) * 100}%)` }} /><span className="drop"><span className="word orp" lang="tl"><span>{w.slice(0, p)}</span><em>{w[p]}</em><span>{w.slice(p + 1)}</span></span></span></div>; }
  const right = pick === ask.options[0];
  return (
    <div className="ask"><h1 className="less">{ask.q}</h1><div className="opts one">{opts.map((o) => <button key={o} type="button" className={pick ? (o === ask.options[0] ? "yes" : o === pick ? "no" : "dim") : ""} onClick={() => { if (!pick) setPick(o); }}>{o}</button>)}</div>
      {pick && <div className="both-lines">{day.story.map((l) => <button key={l.id} type="button" onClick={() => play(l.id, l.who)}><b lang="tl">{l.tl}</b>{l.en}</button>)}</div>}
      <div className="slotted">{pick && <><button type="button" onClick={next}>{right ? "Finish the day" : "Finish anyway"}</button><button type="button" className="second" onClick={() => { setPick(null); setPart("speed"); }}>Rush it again</button></>}</div></div>
  );
}

/** From the second leg on: a whole line goes by, and one word of it is missing on the page. */
function Gap({ n, next }: { n: number; next: () => void }) {
  const [set] = useState(() => { const roll = dice(seed()), from = DAYS.slice(Math.max(0, n - 6), n).flatMap((d) => d.lines.map((l, i) => ({ ...l, v: lineVoices(d.n, i)[0] }))); return (mix(from, roll) as (Line & { v: string })[]).map((l) => { const at = (mix(wordsAt(l.tl), roll) as { i: number; id: string }[]).find((x) => wordOf(x.id)!.tl.length > 3); if (!at) return null; const w = wordOf(at.id)!, all = l.tl.split(" "), said = all[at.i].replace(/[.,!?]/g, ""); return { ...l, all, at: at.i, said, opts: mix([said.toLowerCase(), ...(mix(WORDS.filter((x) => x.id !== w.id && x.day <= n && Math.abs(x.tl.length - said.length) < 3 && !l.tl.toLowerCase().includes(x.tl.toLowerCase())), roll) as typeof WORDS).slice(0, 2).map((x) => x.tl.toLowerCase())], roll) as string[] }; }).filter((x) => x !== null).slice(0, 6); });
  const [i, setI] = useState(-1), [pick, setPick] = useState<string | null>(null), [right, setRight] = useState(0), q = set[i];
  useEffect(() => { if (q) void play(q.id, q.v); }, [q]);
  if (i < 0) return <div className="ask"><h1>Which word went by?</h1><p className="lead">Six lines from this week, with a word missing from each. Your ear fills it in.</p><button type="button" onClick={() => setI(0)}>Test my ear</button></div>;
  if (!q) return <div className="ask"><h1>{right} of {set.length}</h1><p className="lead">{right === set.length ? "You heard every one of them." : "The ones you miss are usually the small words. They get louder."}</p><button type="button" onClick={next}>Next</button></div>;
  const goal = q.said.toLowerCase();
  return (
    <div className="ask" key={i}><p className="lead">{i + 1} of {set.length}</p><button type="button" className="ear" aria-label="Hear it again" onClick={() => play(q.id, q.v)}><Wave /></button><button type="button" className="plain" onClick={() => play(q.id, q.v, 0.7)}>Slower</button>
      <p className="line" lang="tl" aria-live="polite">{q.all.map((t, k) => <span key={k}>{k === q.at ? pick ? <b>{t}</b> : <i className="hole" aria-label="missing word" /> : t} </span>)}</p><p className="lead">{pick ? q.en : "\u00a0"}</p>
      <div className="opts three">{q.opts.map((o) => <button key={o} type="button" lang="tl" className={pick ? (o === goal ? "yes" : o === pick ? "no" : "dim") : ""} onClick={() => { if (pick) return; setPick(o); if (o === goal) setRight(right + 1); }}>{o}</button>)}</div>
      <div className="slotted">{pick && <button type="button" onClick={() => { setPick(null); setI(i + 1); }}>Next</button>}</div></div>
  );
}

function End({ n, leg, from, to, go }: { n: number; leg: number; from: number; to: number; go: Go }) {
  const [v, setV] = useState(from);
  useEffect(() => { if (matchMedia("(prefers-reduced-motion:reduce)").matches) { setV(to); return; } /* eslint-disable-line react-hooks/set-state-in-effect -- no counting for people who asked for less movement */ let f = 0; const t0 = performance.now(), tick = (t: number) => { const k = Math.min(1, (t - t0) / 1100); setV(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) f = requestAnimationFrame(tick); }; f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f); }, [from, to]);
  return (
    <div className="ask fin"><i className="juice" aria-hidden="true" style={{ transform: `translateY(${100 - v}%)` }} /><p className="lead">You now know</p><div className="clock">{v}%</div><p className="lead">of the words in {leg === 1 ? "a real evening with a Filipino family" : `the conversation at the gate in ${legOf(leg).place}`}{to > from ? `, up from ${from}% when you sat down` : ""}.</p>
      <div className="doors"><button type="button" onClick={() => go("road")}>Back on the road</button>{leg === 1 && <button type="button" className="second" onClick={() => go("clip")}>Hear it now</button>}</div>
      <p className="lead small">{n % 10 ? "Sleep on it. Tomorrow starts with these eight, and that is when they begin to stay." : "That was the last day of this leg. The gate is next, and somebody is waiting there to talk to you."}</p></div>
  );
}
