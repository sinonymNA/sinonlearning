// The first screen. One question starts a film; under it are the films that
// are already on their way, and shelves of things to start from.
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ArrowRight, Clapperboard, FileText, FolderOpen, ListChecks, Plus, Shirt } from "lucide-react";
import { blankScene, parseStoryboard, readStoryboard, withAspect, type Meta, type Scene, type Storyboard } from "../schema";
import { demoStoryboard } from "../demo";
import { opiumStoryboard } from "../opium";
import { blankEcon, films } from "../econ/films";
import { battles } from "../battles";
import { boardFrom, credits, templates } from "../templates";
import { withLook } from "../actions";
import { creditsOf } from "../credits";
import { themeIds, themes, type ThemeId } from "../themes";
import { beats, storyFrom, type Answers } from "../story";
import { tableFilm } from "../table/film";
import { looks } from "../table/looks";
import { lookIds } from "../table/schema";
import { unpackProject, type Project } from "../media";
import { plainHost, saveHost, savedHost, type Host } from "../host";
import { copyOf, planFilm } from "../path";
import type { Subject } from "../prompt";
import { button, FileButton, lime, note, primary } from "./fields";
import { Lamp } from "./Lamp";
import { useLights } from "./lights";
import { LookPicker, readScript } from "./panels";
import { countryList } from "./forms";
import { scriptToScenes } from "../script";
import { FilmCard, StartCard } from "./Poster";
import { useWide } from "./screen";
import { SceneStill } from "./Timeline";
import { Track } from "./Track";
import { Wardrobe, You } from "./You";

const LOOK = "studio:look";
function lastLook(): ThemeId {
  try {
    const id = localStorage.getItem(LOOK) as ThemeId;
    return themeIds.includes(id) ? id : "journal";
  } catch {
    return "journal";
  }
}
export function keepLook(id: ThemeId) {
  try { localStorage.setItem(LOOK, id); } catch {} // a private window: chosen again next time
}
export { lastLook };

// Five questions, one at a time. What is typed here is the script.
function Builder({ answers, onChange }: { answers: Answers; onChange: (a: Answers) => void }) {
  const [at, setAt] = useState(0), beat = beats[at];
  return (
    <div>
      <ol className="flex gap-1.5">
        {beats.map((b, i) => (
          <li key={b.id} className="min-w-0 flex-1">
            <button type="button" aria-label={`Step ${i + 1}: ${b.name}`} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)} className="block min-h-11 w-full cursor-pointer text-left lg:min-h-0">
              <span className={`block h-1.5 rounded-full ${i === at ? "bg-[var(--act)]" : answers[b.id]?.trim() ? "bg-[var(--strong)]" : "bg-[var(--line)]"}`} />
              <span className={`mt-1 block truncate text-[11px] font-bold ${i === at ? "" : "text-[var(--ink-2)]"}`}>{b.name}</span>
            </button>
          </li>
        ))}
      </ol>
      <label htmlFor="beat" className="mt-2 block text-lg font-bold leading-snug">{beat.ask}</label>
      <p className={note}>{beat.hint}</p>
      <textarea id="beat" key={beat.id} rows={4} value={answers[beat.id] ?? ""} placeholder={beat.example} onChange={(e) => onChange({ ...answers, [beat.id]: e.target.value })} className={wordsBox} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" className={button} disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
        <button type="button" className={primary} disabled={at === beats.length - 1} onClick={() => setAt(at + 1)}>Next: the {(beats[at + 1] ?? beat).name.toLowerCase()}</button>
      </div>
    </div>
  );
}
export const wordsBox = "mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--sunk)] p-3.5 text-base leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--act)] focus:outline-none focus:ring-2 focus:ring-[var(--act)]/25 lg:text-[15px]";

export function ShapePicker({ value, onPick }: { value: Meta["aspectRatio"]; onPick: (a: Meta["aspectRatio"]) => void }) {
  return (
    <div role="group" aria-label="Shape" className="flex gap-1.5">
      {([["9:16", "Tall", "Shorts, Reels, TikTok"], ["16:9", "Wide", "YouTube, class"], ["1:1", "Square", "Feeds"]] as const).map(([a, name, about]) => (
        <button key={a} type="button" aria-pressed={value === a} title={about} onClick={() => onPick(a)} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 bg-[var(--paper)] px-3 text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:min-h-10 ${value === a ? "border-[var(--act)]" : "border-transparent hover:border-[var(--line)]"}`}>
          <span aria-hidden className="shrink-0 rounded-[3px] border-2 border-current" style={{ width: a === "16:9" ? 22 : a === "1:1" ? 15 : 11, height: a === "16:9" ? 13 : a === "1:1" ? 15 : 20 }} />{name}
        </button>
      ))}
    </div>
  );
}

// A shelf runs on to the edges of the window.
const shelf = "mx-[calc(50%-50vw)] flex snap-x scroll-px-[calc(50vw-50%)] gap-4 overflow-x-auto px-[calc(50vw-50%)] pb-5 pt-2 lg:gap-6";
function Shelf({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="display text-[22px] leading-tight sm:text-[26px]">{title}</h2>
      {about && <p className="mt-1 max-w-[62ch] text-[14px] leading-relaxed text-[var(--ink-2)]">{about}</p>}
      <ul className={shelf + " mt-2"}>{children}</ul>
    </section>
  );
}

// What it is about, how long, and what kind: a film exists from here on.
function Asking({ subject: first, host, wide, onStart }: { subject: Subject; host: Host; wide: boolean; onStart: (topic: string, minutes: number, subject: Subject) => void }) {
  const [topic, setTopic] = useState(""), [minutes, setMinutes] = useState("4"), [subject, setSubject] = useState<Subject>(first), box = useRef<HTMLInputElement>(null);
  const n = Number(minutes), ok = n >= 0.25 && n <= 30;
  const go = () => (topic.trim() ? ok && onStart(topic, n, subject) : box.current?.focus());
  return (
    <section aria-label="Start a film">
      <h2 className="display text-balance text-[clamp(2.1rem,6vw,4.6rem)] leading-[1.02]">What’s the next video about?</h2>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="mt-5 flex flex-col gap-2 rounded-[26px] bg-[var(--paper)] p-2.5 shadow-[var(--lift)] lg:mt-8 lg:flex-row lg:items-center lg:gap-3 lg:rounded-full lg:p-3">
        <input ref={box} aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={subject === "money" ? "Why eggs got so expensive" : "Why the Mongols loved paper money"} autoComplete="off"
          className="min-w-0 flex-1 bg-transparent px-4 py-3 text-[19px] font-semibold text-[var(--ink)] placeholder:font-medium placeholder:text-[var(--ink-3)] focus:outline-none lg:px-6 lg:text-[23px]" />
        <div className="flex items-center gap-2">
          <select aria-label="What kind of video" value={subject} onChange={(e) => setSubject(e.target.value as Subject)} className="min-h-12 min-w-0 flex-1 cursor-pointer rounded-full border-0 bg-[var(--sunk)] px-4 text-[15px] font-bold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:flex-none"><option value="history">History</option><option value="money">Economics and money</option></select>
          <label className="flex min-h-12 items-center gap-1.5 rounded-full bg-[var(--sunk)] pl-4 pr-4 text-[15px] font-bold focus-within:outline-2 focus-within:outline-[var(--act)]"><input aria-label="Length of the video, in minutes" type="number" inputMode="decimal" min={0.25} max={30} step={0.25} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="w-12 bg-transparent text-right text-[var(--ink)] focus:outline-none" />minutes</label>
        </div>
        <button type="submit" className="flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--act)] px-7 text-[17px] font-bold text-[var(--on-act)] transition-transform hover:scale-[1.02] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] active:scale-[.98]">Start <ArrowRight size={19} strokeWidth={2.6} /></button>
      </form>
      {!ok && <p role="alert" className="mt-2 px-4 text-sm text-[var(--warn)]">Choose a length from 0.25 to 30 minutes.</p>}
      <div className="mx-auto mt-4 max-w-[1100px] lg:mt-7"><Track at="learn" host={host} pose={topic.trim() ? "thumb" : "point"} wide={wide} /></div>
    </section>
  );
}

export function Home({ workspace = "story", projects, saved, onOpen, onNew, onGone }: { workspace?: "story" | "economics"; projects: Project[]; saved: boolean; onOpen: (p: Project) => void; onNew: (sb: Storyboard, word?: string, wait?: boolean) => void; onGone: () => void }) {
  const wide = useWide(), [lights, flip] = useLights("home");
  const [host, setHost] = useState<Host>(savedHost), [dressing, setDressing] = useState(false);
  // Someone on a phone is most likely making a Short, a Reel or a TikTok.
  const [picked, setPicked] = useState<Meta["aspectRatio"] | null>(null), shape = picked ?? (wide ? "16:9" : "9:16");
  const [mode, setMode] = useState<"build" | "paste" | null>(null), [script, setScript] = useState(""), [answers, setAnswers] = useState<Answers>({});
  const words = mode === "build" ? storyFrom(answers) : script;
  const [look, setLook] = useState<ThemeId>(lastLook), pickLook = (id: ThemeId) => { setLook(id); keepLook(id); };
  const dressed = (sb: Storyboard) => withLook(withAspect(sb, shape), look);
  const shapes = useMemo(() => templates.map((t) => ({ ...t, board: withLook(withAspect(boardFrom(t.name, t.scenes()), shape), look) })), [shape, look]);
  const fights = useMemo(() => battles.map(({ scene, ...b }) => ({ ...b, board: withLook(withAspect(boardFrom(b.name, [scene(), { ...credits(), sources: creditsOf(boardFrom(b.name, [scene()])) } as Scene]), shape), look) })), [shape, look]);
  const done = useMemo(() => ({ demo: withLook(demoStoryboard, look), opium: withLook(opiumStoryboard, look) }), [look]);
  const tables = useMemo(() => lookIds.map((id) => ({ id, board: withAspect(tableFilm(id), shape) })), [shape]);
  const econ = useMemo(() => films.map((f) => ({ ...f, board: withAspect(f.make(), shape) })), [shape]);
  // The opening, in the look and shape that are picked.
  const opening = useDeferredValue(words);
  const sample = useMemo(() => {
    const first = opening && !/^\s*[`{]/.test(opening) ? scriptToScenes(opening, countryList()).scenes[0] : undefined;
    return withLook(withAspect(boardFrom("Sample", [first?.type === "title" ? first : blankScene("title", { kicker: "Paris, 1925", title: "The man who sold the *Eiffel Tower*" })]), shape), look);
  }, [opening, shape, look]);
  const [problem, setProblem] = useState("");
  function start() {
    const got = readScript(words);
    if (got.error) return setProblem(got.error);
    const board = got.board && !picked ? got.board : withAspect(got.board ?? boardFrom(got.title, got.scenes), shape);
    onNew(/"theme"\s*:/.test(words) || board.meta.table !== "auto" ? board : withLook(board, look), got.word);
  }
  async function open(f: File) {
    try {
      const packed = await unpackProject(f), res = packed ? parseStoryboard(packed) : readStoryboard(await f.text());
      if (!res.ok) return setProblem(`${f.name} could not be opened. ${res.errors[0]}`);
      onNew(res.storyboard);
    } catch (e) {
      setProblem(`${f.name} could not be opened. ${(e as Error).message}`);
    }
  }
  const tall = wide ? 196 : 148, w = (h: number) => Math.round((h * Number(shape.split(":")[0])) / Number(shape.split(":")[1])), card = { height: wide ? (shape === "9:16" ? 260 : 176) : shape === "16:9" ? 128 : 190 }, across = Math.max(150, w(card.height));
  const money = (
    <Shelf title="Everyday Economics" about="Change one number and every scene follows it. Invented numbers say so, and real ones name their source.">
      <li className="shrink-0 snap-start" style={{ width: across }}><Blank height={card.height} name="New economics film" about="An empty table and your own numbers." onPick={() => onNew(withAspect(blankEcon(), shape))} /></li>
      {econ.map((f) => <StartCard key={f.id} label={`New film from ${f.name}`} name={f.name} about={`${f.about}. ${f.seconds} s.`} board={f.board} width={across} height={card.height} onPick={() => onNew(f.board, undefined, true)} />)}
    </Shelf>
  );
  return (
    <main className="studio min-h-dvh overflow-x-clip bg-[var(--room)]" data-lights={lights}>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] sm:px-8 lg:gap-14 lg:pt-5">
        <div className="flex flex-col gap-8 lg:gap-12">
          <header className="relative flex items-center gap-1.5">
            <h1 className="min-w-0 flex-1 truncate text-[19px] sm:text-[22px]">Sinon Story Studio</h1>
            <Lamp lights={lights} onClick={flip} />
            <FileButton label="Open a project file" accept=".story,.json,application/json,.txt" onFiles={(f) => void open(f[0])}><FolderOpen size={16} /><span className="max-sm:sr-only">Open a file</span></FileButton>
            <button type="button" aria-expanded={dressing} onClick={() => setDressing(!dressing)} className={button}><Shirt size={16} />You</button>
            {dressing && (
              <div role="dialog" aria-label="What you wear" className="absolute right-0 top-full z-30 mt-2 w-[min(320px,calc(100vw-2rem))] rounded-3xl bg-[var(--paper)] p-4 shadow-[var(--lift)] ring-1 ring-[var(--line)]" onKeyDown={(e) => e.key === "Escape" && setDressing(false)}>
                <div className="mb-3 flex justify-center rounded-2xl bg-[var(--sunk)] pt-2"><You host={host} pose="rest" size={190} alt="You, as a cartoon" /></div>
                <Wardrobe host={host} onChange={(h) => { setHost(h); saveHost(h); }} />
                <div className="mt-3 flex justify-between gap-2"><button type="button" className={button} onClick={() => { setHost(plainHost); saveHost(plainHost); }}>As I was</button><button type="button" className={primary} onClick={() => setDressing(false)}>Done</button></div>
              </div>
            )}
          </header>
          {!saved && <p role="alert" className="rounded-2xl bg-[var(--tint)] p-4 text-sm text-[var(--warn)]">This browser is not letting the page save, which usually means a private window. Export a project file before you close it.</p>}
          <Asking subject={workspace === "economics" ? "money" : "history"} host={host} wide={wide} onStart={(topic, minutes, subject) => onNew(planFilm({ topic, minutes, subject }, { shape, host }))} />
        </div>
        {projects.length > 0 && (
          <Shelf title="Your films">
            {projects.map((p, i) => <FilmCard key={p.id} film={p} i={Math.min(i, 8)} height={tall} onOpen={() => onOpen(p)} onCopy={() => onNew(copyOf(p.storyboard))} onGone={onGone} />)}
          </Shelf>
        )}
        <section aria-label="Start with your words" className="rounded-[28px] bg-[var(--paper)] p-4 shadow-[var(--lift)] sm:p-7">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <h2 className="display text-[22px] leading-tight sm:text-[26px]">Already have the words?</h2>
            <div role="group" aria-label="How to start" className="flex flex-wrap gap-2">
              {([["paste", "I have a script", FileText], ["build", "Build it step by step", ListChecks]] as const).map(([k, name, Icon]) => (
                <button key={k} type="button" aria-pressed={mode === k} onClick={() => { setMode(mode === k ? null : k); setProblem(""); }} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] ${mode === k ? "bg-[var(--strong)] text-white" : "bg-[var(--sunk)] hover:bg-[var(--sunk-2)]"}`}><Icon size={17} />{name}</button>
              ))}
            </div>
          </div>
          {mode && (
            <div className="mt-5 grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:gap-9">
              <div className="min-w-0">
                {mode === "paste" ? <textarea aria-label="Your script" rows={9} value={script} onChange={(e) => { setScript(e.target.value); setProblem(""); }} placeholder={"Paste your script, or the whole file a chatbot made for you.\n\nIn 1637 one tulip bulb in Amsterdam cost as much as a house…"} className={wordsBox} />
                  : <Builder answers={answers} onChange={(a) => { setAnswers(a); setProblem(""); }} />}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" className={lime + " !min-h-12 !rounded-full !px-6 !text-[15px]"} disabled={!words.trim()} onClick={start}><Clapperboard size={17} /> Make my storyboard</button>
                  <span className={note}>{/"scenes"\s*:/.test(words) ? "That is a storyboard file. Its scenes open as they are." : words.trim() ? `About ${Math.round(words.trim().split(/\s+/).length / 2.6)} seconds when you read it aloud.` : "Your words, set as scenes. No AI is used."}</span>
                </div>
              </div>
              <div className="min-w-0"><div className="flex justify-center overflow-hidden rounded-2xl bg-[var(--sunk)] p-4" aria-hidden><SceneStill econ={sample.econ} scene={sample.scenes[0]} meta={sample.meta} width={shape === "9:16" ? 170 : shape === "1:1" ? 260 : wide ? 400 : 290} /></div></div>
            </div>
          )}
          {problem && <p role="alert" className="mt-3 text-sm text-[var(--warn)]">{problem}</p>}
          <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_auto]">
            <div className="min-w-0"><h3 className="mb-2 text-[13px] font-bold">The look for a new film</h3><LookPicker row value={look} onPick={pickLook} /></div>
            <div><h3 className="mb-2 text-[13px] font-bold">Its shape</h3><ShapePicker value={shape} onPick={setPicked} /></div>
          </div>
        </section>
        {workspace === "economics" && money}
        <Shelf title="Money on the table" about="One example film, made in six ways. Open it in the look you like, then put your own story in it.">
          {tables.map(({ id, board }) => <StartCard key={id} label={`New film in ${looks[id].name}`} name={looks[id].name} about={`${looks[id].about}.`} board={board} picture={`/studio/table/${id}-${shape.replace(":", "x")}.webp`} width={across} height={card.height} onPick={() => onNew(board, undefined, true)} />)}
        </Shelf>
        <Shelf title="Start from a shape" about={`An outline to fill in, in the ${themes[look].name.toLowerCase()} look.`}>
          <li className="shrink-0 snap-start" style={{ width: across }}><Blank height={card.height} name="Blank" about="One title card and nothing else." onPick={() => onNew(dressed(boardFrom("Untitled episode", [blankScene("title")])))} /></li>
          <StartCard name="See a finished one" about="The Osaka rice market, ready to pull apart." board={done.demo} width={across} height={card.height} onPick={() => onNew(withLook(demoStoryboard, look))} />
          <StartCard name="The Opium Wars" about="Four minutes, read aloud: maps, museum pieces and a sea battle." board={done.opium} width={across} height={card.height} onPick={() => onNew(withLook(opiumStoryboard, look))} />
          {shapes.map((t) => <StartCard key={t.id} name={t.name} about={t.about} board={t.board} width={across} height={card.height} onPick={() => onNew(t.board)} />)}
        </Shelf>
        <Shelf title="Example battles" about="Told for somebody who knows nothing about them. Open one, play it, then change anything.">
          {fights.map(({ id, name, about, board }) => <StartCard key={id} name={name} about={about} board={board} width={across} height={card.height} onPick={() => onNew(board)} />)}
        </Shelf>
        {workspace !== "economics" && money}
      </div>
    </main>
  );
}

function Blank({ name, about, height, onPick }: { name: string; about: string; height: number; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="group block w-full cursor-pointer rounded-2xl text-left focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--act)]">
      <span className="st-poster flex items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[var(--ink-3)] text-[var(--act-ink)] group-hover:border-[var(--act)] group-hover:bg-[var(--paper)]" style={{ height }}><Plus size={44} strokeWidth={2.2} /></span>
      <span className="mt-2 block text-[15px] font-bold leading-snug">{name}</span><span className="block text-[12.5px] leading-snug text-[var(--ink-2)]">{about}</span>
    </button>
  );
}
