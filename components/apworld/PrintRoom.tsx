"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { join } from "../../lib/apworld/key.mjs";
import { UNITS, topicIds, topicName } from "../../lib/apworld/course.mjs";
import { unlock } from "../../lib/apworld/lock.mjs";
import { chooseItems, chooseSets, fillPlan, nameOf, stock, swapPick } from "../../lib/apworld/packet.mjs";
import { guideHtml, packetHtml } from "../../lib/apworld/paper.mjs";
import { guidePdf } from "../../lib/apworld/pdf";
import { sheetPdf } from "../../lib/apworld/sheetpdf";
import { SaveButton, pictures, printAs } from "./Bits";

type Source = { title: string; kind: string };
type Item = { id: string; topics: string[]; ask?: string; source?: Source | null; parts?: { ask: string }[]; reason?: string };
type SetOf = { id: string; source: Source; questions: { id: string; topic: string }[] };
type Key = Record<string, unknown>;
type Unit = { unit: number; sets: SetOf[]; saq: Item[]; leq: Item[]; dbq: Item[] };
type Count = { mcq: number; saq: number; dbq: number; leq: number };
type Pick = { id: string; qs: string[] };
type Plan = { title: string; topics: string[]; count: Count; seed: string; two: boolean; bubble: boolean; words: boolean; lines: boolean; tight: boolean; big: boolean; sets: Pick[]; saq: string[]; dbq: string[]; leq: string[] };
type Kept = { at: string; plan: Plan };
type Kind = keyof Count;
type View = "student" | "key";

const PASS = "apworld:pass", PACKETS = "apworld:packets2";
const KINDS: { k: Kind; name: string; step: number }[] = [{ k: "mcq", name: "Multiple choice", step: 5 }, { k: "saq", name: "Short answer", step: 1 }, { k: "dbq", name: "Document question", step: 1 }, { k: "leq", name: "Long essay", step: 1 }];
const READY: { id: string; name: string; what: string; line: string; count: Count | "all"; two: boolean; bubble: boolean; whole?: boolean }[] = [
  { id: "quiz", name: "Quick quiz", what: "quiz", line: "10 multiple choice", count: { mcq: 10, saq: 0, dbq: 0, leq: 0 }, two: false, bubble: false },
  { id: "test", name: "Unit test", what: "test", line: "30 multiple choice, 2 short answers", count: { mcq: 30, saq: 2, dbq: 0, leq: 0 }, two: true, bubble: true },
  { id: "essay", name: "Essay day", what: "essay", line: "Students choose 1 of 3 long essays", count: { mcq: 0, saq: 0, dbq: 0, leq: 3 }, two: false, bubble: false },
  { id: "docs", name: "Document day", what: "document question", line: "One question with seven documents", count: { mcq: 0, saq: 0, dbq: 1, leq: 0 }, two: false, bubble: false },
  { id: "exam", name: "Practice exam", what: "practice exam", line: "All nine units, weighted like the real one", count: { mcq: 55, saq: 3, dbq: 1, leq: 3 }, two: true, bubble: true, whole: true },
  { id: "guide", name: "Study guides", what: "study guide", line: "Two pages for each topic, with pictures, maps and practice", count: { mcq: 0, saq: 0, dbq: 0, leq: 0 }, two: false, bubble: false },
  { id: "all", name: "Everything", what: "question book", line: "All there is for the units you pick", count: "all", two: false, bubble: false },
];
const LOOKS: { k: "two" | "bubble" | "words" | "lines" | "tight" | "big"; name: string; line: string }[] = [
  { k: "two", name: "Versions A and B", line: "Same questions in another order" }, { k: "bubble", name: "Answer sheet", line: "One page with bubbles, and a filled one for you" }, { k: "words", name: "Explain hard words", line: "A line under each source" },
  { k: "lines", name: "Lines to write on", line: "Under short answers and essays" }, { k: "tight", name: "Save paper", line: "Two sources to a page. Turn it off for bigger type" }, { k: "big", name: "Large print", line: "For students who need it" },
];
const load = (): Kept[] => { try { const v = JSON.parse(localStorage.getItem(PACKETS) ?? "[]"); return Array.isArray(v) ? v.filter((x) => x?.plan?.topics && x.plan.sets) : []; } catch { return []; } };
const keep = (key: string, v: string | null) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* private windows */ } };
const seed = () => Math.random().toString(36).slice(2, 8);
const usedIn = (kept: Kept[]) => new Set(kept.flatMap(({ plan: p }) => [...p.sets.map((s) => s.id), ...p.saq, ...p.dbq, ...p.leq]));

/** Anyone can make and print a packet. Only the answers are in a locked file, which the teacher words open. */
export default function PrintRoom() {
  const [units, setUnits] = useState<Unit[] | null>(null), [no, setNo] = useState(false), [go, setGo] = useState(0);
  useEffect(() => { let gone = false; fetch("/apworld/bank.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((b: { units: Unit[] }) => { if (!gone) setUnits(b.units); }).catch(() => { if (!gone) setNo(true); }); return () => { gone = true; }; }, [go]);
  if (units) return <Room open={units} />;
  return <div className="tool"><header className="bar"><Link className="btn plain" href="/apworld">AP World History</Link><span /></header><div className="ask"><h1>Print room</h1>{no ? <><p className="no" role="alert">The questions could not be loaded. Check the connection and try again.</p><button type="button" onClick={() => { setNo(false); setGo(go + 1); }}>Try again</button></> : <p className="lead" role="status">Getting the questions…</p>}</div></div>;
}

/** The key: what a teacher sees before the words are typed. */
function KeyDoor({ give }: { give: (key: Key) => void }) {
  const [word, setWord] = useState(""), [stay, setStay] = useState(false), [busy, setBusy] = useState(false), [no, setNo] = useState("");
  const open = async () => {
    setBusy(true); setNo("");
    try { const r = await fetch("/apworld/key.enc"); if (!r.ok) throw new Error(String(r.status)); const key = (await unlock(new Uint8Array(await r.arrayBuffer()), word)) as Key | null; if (key) { if (stay) keep(PASS, word); give(key); return; } setNo("Those words don’t open it. Check the spelling and the order."); } catch { setNo("The key could not be loaded. Check the connection and try again."); }
    setBusy(false);
  };
  return (
    <form className="keydoor" onSubmit={(e) => { e.preventDefault(); void open(); }}><h2>The key is for teachers</h2><p>Anyone can print the questions. The answers, reasons and rubrics open with the teacher words.</p>
      <label className="pass"><span>Teacher words</span><input type="password" name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <label className="tick"><input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} /><span>Remember them on this computer. Leave this off on a computer that students use.</span></label>
      {no && <p className="no" role="alert">{no}</p>}<button type="submit" disabled={busy || !word.trim()}>{busy ? "Opening…" : "Open the key"}</button></form>
  );
}

function Room({ open }: { open: Unit[] }) {
  const [key, setKey] = useState<Key | null>(null), [quiet, setQuiet] = useState(false), units = useMemo(() => (key ? (join(open, key) as Unit[]) : open), [open, key]);
  // The words were kept on this computer: the key opens by itself.
  useEffect(() => { let gone = false, was = ""; try { was = localStorage.getItem(PASS) ?? ""; } catch { /* private windows */ } if (was) fetch("/apworld/key.enc").then((r) => r.arrayBuffer()).then((b) => unlock(new Uint8Array(b), was)).then((k) => { if (gone) return; if (k) setKey(k as Key); else keep(PASS, null); }).catch(() => {}); return () => { gone = true; }; }, []);
  const forget = () => { keep(PASS, null); setKey(null); };
  const [ready, setReady] = useState("test"), [kept, setKept] = useState<Kept[]>(load), [fresh, setFresh] = useState(false), [named, setNamed] = useState(false), [view, setView] = useState<View>("student"), [turn, setTurn] = useState(0), [list, setList] = useState<Kind | null>(null), [topicsOpen, setTopicsOpen] = useState(false), sheet = useRef<HTMLDivElement>(null);
  const skip = useMemo(() => (fresh ? usedIn(kept) : new Set<string>()), [fresh, kept]);
  const [plan, setPlan] = useState<Plan>(() => { const topics = topicIds.filter((t) => t.startsWith("1.")); return fillPlan(units, { title: nameOf(topics, "test"), topics, count: READY[1].count, seed: seed(), two: true, bubble: true, words: true, lines: true, tight: true, big: false }) as Plan; });
  const most = useMemo(() => stock(units, plan.topics) as Count, [units, plan.topics]), chosen = useMemo(() => [...new Set(plan.topics.map((t) => +t.split(".")[0]))], [plan.topics]);
  const guide = ready === "guide", html = useMemo(() => { if (guide) return guideHtml(plan.topics); const p = packetHtml(units, plan); return view === "key" ? p.key : p.student; }, [units, plan, view, guide]);
  const n = (k: Kind) => (k === "mcq" ? plan.sets.reduce((a, s) => a + s.qs.length, 0) : plan[k].length), empty = !KINDS.some(({ k }) => n(k));

  const start = (id: string, topics: string[]) => {
    const r = READY.find((x) => x.id === id)!, t = r.whole ? topicIds : topics.length ? topics : plan.topics, s = stock(units, t) as Count, count = r.count === "all" ? s : (Object.fromEntries(KINDS.map(({ k }) => [k, Math.min((r.count as Count)[k], s[k])])) as Count);
    setReady(id); setPlan((p) => fillPlan(units, { ...p, topics: t, count, two: r.two, bubble: r.bubble, title: named && !r.whole ? p.title : nameOf(t, r.what) }, r.count === "all" ? new Set() : skip) as Plan);
  };
  const setTopics = (topics: string[]) => { if (!topics.length) return; const r = READY.find((x) => x.id === ready)!, s = stock(units, topics) as Count, count = r.count === "all" ? s : (Object.fromEntries(KINDS.map(({ k }) => [k, Math.min(Math.max(plan.count[k], 0), s[k])])) as Count); setPlan(fillPlan(units, { ...plan, topics, count, title: named ? plan.title : nameOf(topics, r.what) }, skip) as Plan); };
  const flip = (u: number) => { const all = topicIds.filter((t) => t.startsWith(`${u}.`)), on = chosen.includes(u); setTopics(topicIds.filter((t) => (all.includes(t) ? !on : plan.topics.includes(t)))); };
  const setCount = (k: Kind, v: number) => { const c = Math.max(0, Math.min(v, most[k])), next = { ...plan, count: { ...plan.count, [k]: c } }; setPlan(k === "mcq" ? { ...next, sets: c ? (chooseSets(units.flatMap((u) => u.sets), plan.topics, c, plan.seed, skip) as Pick[]) : [] } : { ...next, [k]: c ? chooseItems(units.flatMap((u) => u[k]), plan.topics, c, plan.seed, skip) : [] }); };
  const shuffle = () => setPlan((p) => fillPlan(units, { ...p, seed: seed() }, skip) as Plan);
  const swap = (k: Kind, id: string) => { setTurn(turn + 1); setPlan(swapPick(units, plan, k === "mcq" ? "sets" : k, id, turn, skip) as Plan); };
  const tick = (k: Kind, id: string) => setPlan((p) => {
    if (k === "mcq") { const on = p.sets.some((s) => s.id === id), x = units.flatMap((u) => u.sets).find((s) => s.id === id)!, sets = on ? p.sets.filter((s) => s.id !== id) : [...p.sets, { id, qs: x.questions.filter((q) => p.topics.includes(q.topic)).map((q) => q.id) }].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })); return { ...p, sets, count: { ...p.count, mcq: sets.reduce((a, s) => a + s.qs.length, 0) } }; }
    const now = p[k].includes(id) ? p[k].filter((x) => x !== id) : [...p[k], id]; return { ...p, [k]: now, count: { ...p.count, [k]: now.length } };
  });
  // What was printed or saved is remembered, so that it can be left out next time.
  const remember = () => { if (guide || empty) return; const next = [{ at: new Date().toISOString(), plan }, ...load().filter((x) => x.plan.seed !== plan.seed || x.plan.title !== plan.title)].slice(0, 40); keep(PACKETS, JSON.stringify(next)); setKept(next); };
  const name = guide ? nameOf(plan.topics, "study guide") : view === "key" ? `${plan.title} KEY` : plan.title, look = guide ? "paper" : `paper${plan.tight ? " tight" : ""}${plan.big ? " p-big" : ""}`;
  const save = async () => { const file = await (guide ? guidePdf(plan.topics, true) : sheetPdf(html, look, name)); remember(); return file; };
  const print = async () => {
    // A phone only opens its print window straight after a tap, so nothing is waited for unless a picture is still on its way.
    if ([...sheet.current!.querySelectorAll("img")].some((i) => !i.complete)) await pictures(sheet.current!);
    remember();
    setQuiet(!(await printAs(name)));
  };
  const drop = (at: string) => { const next = kept.filter((x) => x.at !== at); keep(PACKETS, JSON.stringify(next)); setKept(next); };
  const guidePages = plan.topics.length * 2 + chosen.length, shut = !guide && view === "key" && !key;

  return (
    <div className="room"><header className="bar"><Link className="btn plain" href="/apworld">AP World History</Link>{key ? <button type="button" className="plain" onClick={forget}>Lock the key</button> : <span />}</header>
      <div className="side"><h1>Print room</h1>
        <section><h2>What do you need?</h2><div className="ready">{READY.map((r) => <button type="button" key={r.id} aria-pressed={ready === r.id} onClick={() => start(r.id, plan.topics)}><strong>{r.name}</strong><small>{r.line}</small></button>)}</div></section>
        <section><h2>Which units?</h2><div className="chips nine">{UNITS.map((u) => <button type="button" key={u.n} aria-pressed={chosen.includes(u.n)} aria-label={`Unit ${u.n}, ${u.name}`} title={u.name} onClick={() => flip(u.n)}>{u.n}</button>)}</div>
          <p className="said">{chosen.length === 9 ? "The whole course" : chosen.length === 1 ? UNITS[chosen[0] - 1].name : chosen.map((c) => UNITS[c - 1].name).join(", ")}</p>
          <button type="button" className="plain more" aria-expanded={topicsOpen} onClick={() => setTopicsOpen(!topicsOpen)}>{topicsOpen ? "Hide topics" : plan.topics.length === topicIds.filter((t) => chosen.includes(+t.split(".")[0])).length ? "Choose topics" : `${plan.topics.length} topics chosen`}</button>
          {topicsOpen && <div className="ticks2">{topicIds.filter((t) => chosen.includes(+t.split(".")[0])).map((t) => <label className="tick" key={t}><input type="checkbox" checked={plan.topics.includes(t)} onChange={() => setTopics(plan.topics.includes(t) ? plan.topics.filter((x) => x !== t) : topicIds.filter((x) => x === t || plan.topics.includes(x)))} /><span><b>{t}</b> {topicName(t)}</span></label>)}</div>}</section>
        {!guide && <><section><div className="row"><h2>How many?</h2><button type="button" className="plain" onClick={shuffle}>New questions</button></div>
          {KINDS.map(({ k, name, step }) => <div className="kind" key={k}><div className="count"><span id={`k-${k}`}>{name}</span><button type="button" aria-label={`Fewer: ${name}`} disabled={!n(k)} onClick={() => setCount(k, Math.ceil(n(k) / step) * step - step)}>−</button><input type="number" inputMode="numeric" aria-labelledby={`k-${k}`} min={0} max={most[k]} value={n(k)} onChange={(e) => setCount(k, Math.round(+e.target.value) || 0)} /><button type="button" aria-label={`More: ${name}`} disabled={n(k) >= most[k]} onClick={() => setCount(k, Math.floor(n(k) / step) * step + step)}>+</button></div>
            <div className="under"><small>{most[k]} to choose from</small><button type="button" className="plain more" aria-expanded={list === k} onClick={() => setList(list === k ? null : k)}>{list === k ? "Close the list" : "Choose by hand"}</button></div>
            {list === k && <Chooser kind={k} units={units} plan={plan} tick={(id) => tick(k, id)} swap={(id) => swap(k, id)} />}</div>)}
          {kept.length > 0 && <label className="tick"><input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} /><span>Leave out what I have printed before. This counts from the next choice you make.</span></label>}</section>
        <section><h2>How should it look?</h2><label className="field"><span>Title</span><input type="text" value={plan.title} maxLength={80} onChange={(e) => { setNamed(true); setPlan({ ...plan, title: e.target.value }); }} /></label>
          <div className="looks">{LOOKS.map((l) => <label className="tick" key={l.k}><input type="checkbox" checked={plan[l.k]} onChange={(e) => setPlan({ ...plan, [l.k]: e.target.checked, ...(e.target.checked && l.k === "big" ? { tight: false } : e.target.checked && l.k === "tight" ? { big: false } : !e.target.checked && l.k === "big" ? { tight: true } : {}) })} /><span><b>{l.name}</b><small>{l.line}</small></span></label>)}</div></section></>}
        {kept.length > 0 && <section><h2>Printed before</h2><ul className="kept">{kept.map((x) => <li key={x.at}><button type="button" className="plain" onClick={() => { setPlan(x.plan); setNamed(true); setReady("test"); setView("student"); scrollTo({ top: 0 }); }}>{x.plan.title}</button><small>{new Date(x.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small><button type="button" className="plain" aria-label={`Forget ${x.plan.title}`} onClick={() => drop(x.at)}>×</button></li>)}</ul></section>}
      </div>
      <div className="sheets"><div className="tabs">{guide ? <strong>Study guide, {guidePages} pages</strong> : <div className="which" role="group" aria-label="What to look at">{([["student", "For students"], ["key", "Key"]] as [View, string][]).map(([v, name]) => <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{name}</button>)}</div>}
        {!shut && <div className="getit"><button type="button" className="print" disabled={!guide && empty} onClick={() => void print()}>Print</button><SaveButton className="second pdf" disabled={!guide && empty} name={name} id={guide ? plan.topics.join() : `${look}${name}${html}`} make={save} /></div>}</div>
        {quiet && <p className="quiet" role="status">Nothing opened? This browser keeps pages from printing. Press Save as PDF and print that file, or open this page in Safari or Chrome.</p>}
        {shut ? <KeyDoor give={setKey} /> : !guide && empty ? <p className="lead none">Nothing chosen yet. Say how many questions you want of each kind.</p> : <div ref={sheet} className={look} dangerouslySetInnerHTML={{ __html: html }} />}</div>
    </div>
  );
}

/** Every question there is for the chosen topics, with a tick on the ones in the packet. */
function Chooser({ kind, units, plan, tick, swap }: { kind: Kind; units: Unit[]; plan: Plan; tick: (id: string) => void; swap: (id: string) => void }) {
  const [find, setFind] = useState(""), want = new Set(plan.topics);
  const rows = kind === "mcq" ? units.flatMap((u) => u.sets).map((s) => ({ id: s.id, name: s.source.title, topics: [...new Set(s.questions.map((q) => q.topic))], n: s.questions.filter((q) => want.has(q.topic)).length })) : units.flatMap((u) => u[kind]).map((x) => ({ id: x.id, name: x.ask ?? (x.source ? x.source.title : x.parts![0].ask), topics: x.topics, n: 0 }));
  const on = (id: string) => (kind === "mcq" ? plan.sets.some((s) => s.id === id) : plan[kind].includes(id)), flat = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"'), q = flat(find.trim()), shown = rows.filter((r) => (r.topics.some((t) => want.has(t)) || on(r.id)) && (!q || flat(`${r.name} ${r.topics.join(" ")}`).includes(q)));
  return (
    <div className="chooser"><input type="search" aria-label="Find in the list" placeholder="Find a word or a topic" value={find} onChange={(e) => setFind(e.target.value)} />
      <ul>{shown.map((r) => <li key={r.id}><label className="tick"><input type="checkbox" checked={on(r.id)} onChange={() => tick(r.id)} /><span>{r.name}<small>{r.topics.join(", ")}{r.n ? ` · ${r.n} question${r.n === 1 ? "" : "s"}` : ""}</small></span></label>{on(r.id) && <button type="button" className="plain" aria-label={`Change ${r.name} for another one`} onClick={() => swap(r.id)}>Change</button>}</li>)}</ul>{!shown.length && <p>Nothing with that word.</p>}</div>
  );
}
