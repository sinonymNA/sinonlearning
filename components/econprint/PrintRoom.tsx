"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { unlock } from "../../lib/apworld/lock.mjs";
import { sheetPdf } from "../../lib/apworld/sheetpdf";
import { join } from "../../lib/econprint/bank.mjs";
import { BLUEPRINT, LESSONS, LEVELS, MIXES, TYPES, UNITS, lessonIds } from "../../lib/econprint/course.mjs";
import { allTypes, fillPlan, nameOf, stock, swap } from "../../lib/econprint/packet.mjs";
import { packetHtml } from "../../lib/econprint/paper.mjs";
import { SaveButton, pictures, printAs } from "../apworld/Bits";

type Q = { id: string; lesson: string; dok: number; type: string; stem: string };
type Key = Record<string, unknown>;
type Kind = "mc" | "tei";
type Count = Record<Kind, number>;
type Mix = keyof typeof MIXES;
type Plan = { title: string; lessons: string[]; count: Count; mix: Mix; types: string[]; seed: string; two: boolean; bubble: boolean; tight: boolean; big: boolean; ids: string[] };
type Kept = { at: string; plan: Plan };
type Sum = { n: number; points: number; mc: number; dok: Record<number, number> };

const PASS = "apworld:pass", PACKETS = "econprint:packets"; // the teacher words are the same as in the AP World print room
const KINDS: { k: Kind; name: string; step: number }[] = [{ k: "mc", name: "Multiple choice", step: 5 }, { k: "tei", name: "Other questions", step: 1 }];
const READY: { id: string; name: string; what: string; line: string; count: Count | "all" | "each"; two: boolean; bubble: boolean; whole?: boolean }[] = [
  { id: "ticket", name: "Exit ticket", what: "exit ticket", line: "4 multiple choice and 1 other", count: { mc: 4, tei: 1 }, two: false, bubble: false },
  { id: "quiz", name: "Quick quiz", what: "quiz", line: "10 multiple choice and 2 others", count: { mc: 10, tei: 2 }, two: false, bubble: false },
  { id: "test", name: "Unit test", what: "test", line: "25 multiple choice and 5 others", count: { mc: 25, tei: 5 }, two: true, bubble: true },
  { id: "final", name: "Practice final", what: "practice final", line: "38 questions and 78 points, like the real one", count: { mc: BLUEPRINT.mc, tei: BLUEPRINT.tei }, two: true, bubble: true, whole: true },
  { id: "each", name: "One of each", what: "question types", line: "All eight other kinds, to learn how they work", count: "each", two: false, bubble: false },
  { id: "all", name: "Everything", what: "question book", line: "All there is for the units you pick", count: "all", two: false, bubble: false },
];
const LOOKS: { k: "two" | "bubble" | "tight" | "big"; name: string; line: string }[] = [
  { k: "two", name: "Versions A and B", line: "Same questions in another order" }, { k: "bubble", name: "Answer sheet", line: "Bubbles for the multiple choice, and a filled one for you" },
  { k: "tight", name: "Save paper", line: "Turn it off for bigger type" }, { k: "big", name: "Large print", line: "For students who need it" },
];
const load = (): Kept[] => { try { const v = JSON.parse(localStorage.getItem(PACKETS) ?? "[]"); return Array.isArray(v) ? v.filter((x) => x?.plan?.lessons && x.plan.ids) : []; } catch { return []; } };
const keep = (key: string, v: string | null) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* private windows */ } };
const seed = () => Math.random().toString(36).slice(2, 8), inOrder = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

/** Anyone can make and print a test. Only the answers are in a locked file, which the teacher words open. */
export default function PrintRoom() {
  const [bank, setBank] = useState<Q[] | null>(null), [no, setNo] = useState(false), [go, setGo] = useState(0);
  useEffect(() => { let gone = false; fetch("/econprint/bank.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((b: { questions: Q[] }) => { if (!gone) setBank(b.questions); }).catch(() => { if (!gone) setNo(true); }); return () => { gone = true; }; }, [go]);
  if (bank) return <Room open={bank} />;
  return <div className="tool"><header className="bar"><Link className="btn plain" href="/materials">Class materials</Link><span /></header><div className="ask"><h1>Economics print room</h1>{no ? <><p className="no" role="alert">The questions could not be loaded. Check the connection and try again.</p><button type="button" onClick={() => { setNo(false); setGo(go + 1); }}>Try again</button></> : <p className="lead" role="status">Getting the questions…</p>}</div></div>;
}

const getKey = async (words: string) => { const r = await fetch("/econprint/key.enc"); if (!r.ok) throw new Error(String(r.status)); return (await unlock(new Uint8Array(await r.arrayBuffer()), words)) as Key | null; };
function KeyDoor({ give }: { give: (key: Key) => void }) {
  const [word, setWord] = useState(""), [stay, setStay] = useState(false), [busy, setBusy] = useState(false), [no, setNo] = useState("");
  const open = async () => {
    setBusy(true); setNo("");
    try { const key = await getKey(word); if (key) { if (stay) keep(PASS, word); give(key); return; } setNo("Those words don’t open it. Check the spelling and the order."); } catch { setNo("The key could not be loaded. Check the connection and try again."); }
    setBusy(false);
  };
  return (
    <form className="keydoor" onSubmit={(e) => { e.preventDefault(); void open(); }}><h2>The key is for teachers</h2><p>Anyone can print the questions. The answers and reasons open with the teacher words, the same ones as in the AP World print room.</p>
      <label className="pass"><span>Teacher words</span><input type="password" name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <label className="tick"><input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} /><span>Remember them on this computer. Leave this off on a computer that students use.</span></label>
      {no && <p className="no" role="alert">{no}</p>}<button type="submit" disabled={busy || !word.trim()}>{busy ? "Opening…" : "Open the key"}</button></form>
  );
}

function Room({ open }: { open: Q[] }) {
  const [key, setKey] = useState<Key | null>(null), [quiet, setQuiet] = useState(false), bank = useMemo(() => (key ? (join(open, key) as Q[]) : open), [open, key]);
  // The words were kept on this computer: the key opens by itself.
  useEffect(() => { let gone = false, was = ""; try { was = localStorage.getItem(PASS) ?? ""; } catch { /* private windows */ } if (was) getKey(was).then((k) => { if (!gone && k) setKey(k); }).catch(() => {}); return () => { gone = true; }; }, []);
  const forget = () => { keep(PASS, null); setKey(null); };
  const [ready, setReady] = useState("test"), [kept, setKept] = useState<Kept[]>(load), [fresh, setFresh] = useState(false), [named, setNamed] = useState(false), [view, setView] = useState<"student" | "key">("student"), [turn, setTurn] = useState(0), [list, setList] = useState<Kind | null>(null), [lessonsOpen, setLessonsOpen] = useState(false), [kindsOpen, setKindsOpen] = useState(false), sheet = useRef<HTMLDivElement>(null);
  const skip = useMemo(() => (fresh ? new Set(kept.flatMap((x) => x.plan.ids)) : new Set<string>()), [fresh, kept]);
  const [plan, setPlan] = useState<Plan>(() => { const lessons = lessonIds.filter((t) => t.startsWith("1.")); return fillPlan(open, { title: nameOf(lessons, "test"), lessons, count: { mc: 25, tei: 5 }, mix: "test", types: allTypes, seed: seed(), two: true, bubble: true, tight: true, big: false }) as Plan; });
  const most = useMemo(() => stock(bank, plan.lessons, plan.types) as Count, [bank, plan.lessons, plan.types]), chosen = useMemo(() => [...new Set(plan.lessons.map((t) => +t.split(".")[0]))], [plan.lessons]);
  const made = useMemo(() => packetHtml(bank, plan) as { student: string; key: string; sum: Sum }, [bank, plan]), html = view === "key" ? made.key : made.student, sum = made.sum, n: Count = { mc: sum.mc, tei: sum.n - sum.mc }, empty = !sum.n;

  const few = (c: Count, s: Count): Count => ({ mc: Math.min(c.mc, s.mc), tei: Math.min(c.tei, s.tei) });
  /** A test is always filled from one place, so that no change can leave the counts and the questions apart. */
  const fill = (next: Plan, id = ready, left = skip): Plan => {
    const r = READY.find((x) => x.id === id)!;
    if (r.count === "each") { const ids = next.types.flatMap((t) => (fillPlan(bank, { ...next, types: [t], count: { mc: 0, tei: 1 } }, left) as Plan).ids).sort(inOrder); return { ...next, ids, count: { mc: 0, tei: ids.length } }; }
    return fillPlan(bank, next, r.count === "all" ? new Set() : left) as Plan;
  };
  const start = (id: string) => { const r = READY.find((x) => x.id === id)!, lessons = r.whole ? lessonIds : plan.lessons, s = stock(bank, lessons, allTypes) as Count, count = r.count === "all" ? s : r.count === "each" ? { mc: 0, tei: 8 } : few(r.count, s); setReady(id); setPlan(fill({ ...plan, lessons, count, types: allTypes, mix: r.whole ? "test" : plan.mix, two: r.two, bubble: r.bubble, title: named && !r.whole ? plan.title : nameOf(lessons, r.what) }, id)); };
  const setLessons = (lessons: string[]) => { if (!lessons.length) return; const r = READY.find((x) => x.id === ready)!, s = stock(bank, lessons, plan.types) as Count, count = r.count === "all" ? s : few(typeof r.count === "object" ? { mc: Math.max(plan.count.mc, 0), tei: Math.max(plan.count.tei, 0) } : plan.count, s); setPlan(fill({ ...plan, lessons, count, title: named ? plan.title : nameOf(lessons, r.what) })); };
  const flip = (u: number) => { const on = chosen.includes(u); setLessons(lessonIds.filter((t) => (t.startsWith(`${u}.`) ? !on : plan.lessons.includes(t)))); };
  const setCount = (k: Kind, v: number) => { const id = ready === "each" ? "test" : ready; setReady(id); setPlan(fill({ ...plan, count: { ...plan.count, [k]: Math.max(0, Math.min(v, most[k])) } }, id)); };
  const setTypes = (types: string[]) => { if (types.length) setPlan(fill({ ...plan, types, count: few(plan.count, stock(bank, plan.lessons, types) as Count) })); };
  const tick = (id: string) => setPlan((p) => { const ids = p.ids.includes(id) ? p.ids.filter((x) => x !== id) : [...p.ids, id].sort(inOrder), mc = ids.filter((x) => bank.find((q) => q.id === x)!.type === "mc").length; return { ...p, ids, count: { mc, tei: ids.length - mc } }; });
  // What was printed or saved is remembered, so that it can be left out next time.
  const remember = () => { if (empty) return; const next = [{ at: new Date().toISOString(), plan }, ...load().filter((x) => x.plan.seed !== plan.seed || x.plan.title !== plan.title)].slice(0, 40); keep(PACKETS, JSON.stringify(next)); setKept(next); };
  const name = view === "key" ? `${plan.title} KEY` : plan.title, look = `paper${plan.tight ? " tight" : ""}${plan.big ? " p-big" : ""}`;
  const save = async () => { const file = await sheetPdf(html, look, name); remember(); return file; };
  // A phone only opens its print window straight after a tap, so nothing is waited for unless a picture is still on its way.
  const print = async () => { if ([...sheet.current!.querySelectorAll("img")].some((i) => !i.complete)) await pictures(sheet.current!); remember(); setQuiet(!(await printAs(name))); };
  const drop = (at: string) => { const next = kept.filter((x) => x.at !== at); keep(PACKETS, JSON.stringify(next)); setKept(next); };
  const shut = view === "key" && !key, share = (d: number, s: Record<number, number>, of: number) => (of ? Math.round((s[d] / of) * 100) : 0), short = plan.count.mc > n.mc || plan.count.tei > n.tei;

  return (
    <div className="room"><header className="bar"><Link className="btn plain" href="/materials">Class materials</Link>{key ? <button type="button" className="plain" onClick={forget}>Lock the key</button> : <span />}</header>
      <div className="side"><h1>Economics print room</h1>
        <section><h2>What do you need?</h2><div className="ready">{READY.map((r) => <button type="button" key={r.id} aria-pressed={ready === r.id} onClick={() => start(r.id)}><strong>{r.name}</strong><small>{r.line}</small></button>)}</div></section>
        <section><h2>Which units?</h2><div className="chips seven">{UNITS.map((u) => <button type="button" key={u.n} aria-pressed={chosen.includes(u.n)} aria-label={`Unit ${u.n}, ${u.name}`} title={String(u.name)} onClick={() => flip(u.n)}>{u.n}</button>)}</div>
          <p className="said">{chosen.length === 7 ? "The whole course" : chosen.map((c) => UNITS[c - 1].name).join(", ")}</p>
          <button type="button" className="plain more" aria-expanded={lessonsOpen} onClick={() => setLessonsOpen(!lessonsOpen)}>{lessonsOpen ? "Hide lessons" : plan.lessons.length === chosen.length * 10 ? "Choose lessons" : `${plan.lessons.length} lesson${plan.lessons.length === 1 ? "" : "s"} chosen`}</button>
          {lessonsOpen && <div className="ticks2">{LESSONS.filter((t) => chosen.includes(+t.id.split(".")[0])).map((t) => <label className="tick" key={t.id}><input type="checkbox" checked={plan.lessons.includes(t.id)} onChange={() => setLessons(lessonIds.filter((x) => (x === t.id ? !plan.lessons.includes(x) : plan.lessons.includes(x))))} /><span><b>{t.id}</b> {t.title}</span></label>)}</div>}</section>
        <section><div className="row"><h2>How many?</h2><button type="button" className="plain" onClick={() => setPlan((p) => fill({ ...p, seed: seed() }))}>New questions</button></div>
          {KINDS.map(({ k, name: label, step }) => <div className="kind" key={k}><div className="count"><span id={`k-${k}`}>{label}</span><button type="button" aria-label={`Fewer: ${label}`} disabled={!n[k]} onClick={() => setCount(k, Math.ceil(n[k] / step) * step - step)}>−</button><input type="number" inputMode="numeric" aria-labelledby={`k-${k}`} min={0} max={most[k]} value={n[k]} onChange={(e) => setCount(k, Math.round(+e.target.value) || 0)} /><button type="button" aria-label={`More: ${label}`} disabled={n[k] >= most[k]} onClick={() => setCount(k, Math.floor(n[k] / step) * step + step)}>+</button></div>
            <div className="under"><small>{most[k]} to choose from</small><button type="button" className="plain more" aria-expanded={list === k} onClick={() => setList(list === k ? null : k)}>{list === k ? "Close the list" : "Choose by hand"}</button></div>
            {k === "tei" && <><button type="button" className="plain more" aria-expanded={kindsOpen} onClick={() => setKindsOpen(!kindsOpen)}>{kindsOpen ? "Hide the kinds" : plan.types.length === 8 ? "Which kinds?" : `${plan.types.length} kind${plan.types.length === 1 ? "" : "s"} chosen`}</button>{kindsOpen && <div className="kinds8">{TYPES.map((t) => <label className="tick" key={t.k}><input type="checkbox" checked={plan.types.includes(t.k)} onChange={() => setTypes(allTypes.filter((x) => (x === t.k ? !plan.types.includes(x) : plan.types.includes(x))))} /><span><b>{t.name}</b><small>{t.how}</small></span></label>)}</div>}</>}
            {list === k && <Chooser kind={k} bank={bank} plan={plan} tick={tick} change={(id) => { setTurn(turn + 1); setPlan(swap(bank, plan, id, turn, skip) as Plan); }} />}</div>)}
          {kept.length > 0 && <label className="tick"><input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} /><span>Leave out what I have printed before. This counts from the next choice you make.</span></label>}</section>
        <section><h2>How hard?</h2><div className="chips three">{(Object.keys(MIXES) as Mix[]).map((m) => <button type="button" key={m} aria-pressed={plan.mix === m} onClick={() => setPlan(fill({ ...plan, mix: m }))}>{MIXES[m].name}</button>)}</div>
          <div className="sum"><p>{sum.n} question{sum.n === 1 ? "" : "s"}, {sum.points} points</p>{short && <p className="no">There are no more questions like that. Add a unit, or print one again.</p>}
            <ul>{([1, 2, 3] as const).map((d) => <li key={d}><span>{LEVELS[d]}</span><b>{share(d, sum.dok, sum.points)}%</b><i style={{ ["--w" as string]: `${share(d, sum.dok, sum.points)}%`, ["--at" as string]: `${share(d, BLUEPRINT.levels, BLUEPRINT.points)}%` }} /></li>)}</ul>
            <small>The black mark is the real final: 28% remember, 59% use it, 13% think it through.</small></div></section>
        <section><h2>How should it look?</h2><label className="field"><span>Title</span><input type="text" value={plan.title} maxLength={80} onChange={(e) => { setNamed(true); setPlan({ ...plan, title: e.target.value }); }} /></label>
          <div className="looks">{LOOKS.map((l) => <label className="tick" key={l.k}><input type="checkbox" checked={plan[l.k]} onChange={(e) => setPlan({ ...plan, [l.k]: e.target.checked, ...(e.target.checked && l.k === "big" ? { tight: false } : e.target.checked && l.k === "tight" ? { big: false } : !e.target.checked && l.k === "big" ? { tight: true } : {}) })} /><span><b>{l.name}</b><small>{l.line}</small></span></label>)}</div></section>
        {kept.length > 0 && <section><h2>Printed before</h2><ul className="kept">{kept.map((x) => <li key={x.at}><button type="button" className="plain" onClick={() => { setPlan(x.plan); setNamed(true); setReady("test"); setView("student"); scrollTo({ top: 0 }); }}>{x.plan.title}</button><small>{new Date(x.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small><button type="button" className="plain" aria-label={`Forget ${x.plan.title}`} onClick={() => drop(x.at)}>×</button></li>)}</ul></section>}
      </div>
      <div className="sheets"><div className="tabs"><div className="which" role="group" aria-label="What to look at">{([["student", "For students"], ["key", "Key"]] as const).map(([v, label]) => <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}</div>
        {!shut && <div className="getit"><button type="button" className="print" disabled={empty} onClick={() => void print()}>Print</button><SaveButton className="second pdf" disabled={empty} name={name} id={`${look}${name}${html}`} make={save} /></div>}</div>
        {quiet && <p className="quiet" role="status">Nothing opened? This browser keeps pages from printing. Press Save as PDF and print that file, or open this page in Safari or Chrome.</p>}
        {shut ? <KeyDoor give={setKey} /> : empty ? <p className="lead none">Nothing chosen yet. Say how many questions you want of each kind.</p> : <div ref={sheet} className={look} dangerouslySetInnerHTML={{ __html: html }} />}</div>
    </div>
  );
}

/** Every question there is for the chosen lessons, with a tick on the ones in the test. */
function Chooser({ kind, bank, plan, tick, change }: { kind: Kind; bank: Q[]; plan: Plan; tick: (id: string) => void; change: (id: string) => void }) {
  const [find, setFind] = useState(""), want = new Set(plan.lessons), on = new Set(plan.ids), flat = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"'), q = flat(find.trim()), kindName = (t: string) => TYPES.find((x) => x.k === t)?.name;
  const shown = bank.filter((x) => (x.type === "mc") === (kind === "mc") && ((want.has(x.lesson) && (kind === "mc" || plan.types.includes(x.type))) || on.has(x.id)) && (!q || flat(`${x.stem} ${x.lesson} ${kindName(x.type) ?? ""}`).includes(q)));
  return (
    <div className="chooser"><input type="search" aria-label="Find in the list" placeholder="Find a word or a lesson" value={find} onChange={(e) => setFind(e.target.value)} />
      <ul>{shown.map((x) => <li key={x.id}><label className="tick"><input type="checkbox" checked={on.has(x.id)} onChange={() => tick(x.id)} /><span>{x.stem}<small>{x.lesson}{kindName(x.type) ? `, ${kindName(x.type)}` : ""}, {LEVELS[x.dok as 1 | 2 | 3].toLowerCase()}</small></span></label>{on.has(x.id) && <button type="button" className="plain" aria-label={`Change ${x.stem} for another one`} onClick={() => change(x.id)}>Change</button>}</li>)}</ul>{!shown.length && <p>Nothing with that word.</p>}</div>
  );
}
