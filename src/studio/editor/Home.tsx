// The first screen: build a story or paste a script, choose its look, start from a shape, or go on with
// an episode.
import { useDeferredValue, useMemo, useState } from "react";
import { Clapperboard, Copy, FolderOpen, Plus, Trash2 } from "lucide-react";
import { blankScene, readStoryboard, withAspect, type Meta, type Scene, type Storyboard } from "../schema";
import { demoStoryboard } from "../demo";
import { opiumStoryboard } from "../opium";
import { blankEcon, films } from "../econ/films";
import { battles } from "../battles";
import { boardFrom, credits, templates } from "../templates";
import { withLook } from "../actions";
import { creditsOf } from "../credits";
import { themeIds, type ThemeId } from "../themes";
import { beats, storyFrom, type Answers } from "../story";
import { tableFilm } from "../table/film";
import { looks } from "../table/looks";
import { lookIds } from "../table/schema";
import { forgetProject } from "../versions";
import { deleteProject, unpackProject, type Project } from "../media";
import { parseStoryboard } from "../schema";
import { button, FileButton, iconButton, lime, note, primary, tile } from "./fields";
import { LookPicker, PartnerPrompt, readScript } from "./panels";
import { countryList } from "./forms";
import { scriptToScenes } from "../script";
import { useWide } from "./screen";
import { SceneStill } from "./Timeline";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const LOOK = "studio:look";
function lastLook(): ThemeId {
  try {
    const id = localStorage.getItem(LOOK) as ThemeId;
    return themeIds.includes(id) ? id : "journal";
  } catch {
    return "journal";
  }
}

// Five questions, one at a time. What is typed here is the script.
function Builder({ answers, onChange }: { answers: Answers; onChange: (a: Answers) => void }) {
  const [at, setAt] = useState(0);
  const beat = beats[at];
  return (
    <div className="mt-4 rounded-xl bg-white p-3 text-[#1F1A15] sm:p-4">
      <ol className="flex gap-1.5">
        {beats.map((b, i) => (
          <li key={b.id} className="min-w-0 flex-1">
            <button type="button" aria-label={`Step ${i + 1}: ${b.name}`} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)} className="group block min-h-11 w-full cursor-pointer text-left lg:min-h-0">
              <span className={`block h-1.5 rounded-full ${i === at ? "bg-[#B4472E]" : answers[b.id]?.trim() ? "bg-[#2B2119]" : "bg-[#E2DACB] group-hover:bg-[#D8CEBC]"}`} />
              <span className={`mt-1 block truncate text-[11px] font-bold ${i === at ? "" : "text-[#6B5F50]"}`}>{b.name}</span>
            </button>
          </li>
        ))}
      </ol>
      <label htmlFor="beat" className="mt-2 block text-lg font-bold leading-snug">{beat.ask}</label>
      <p className={note}>{beat.hint}</p>
      <textarea id="beat" key={beat.id} rows={4} value={answers[beat.id] ?? ""} placeholder={beat.example} onChange={(e) => onChange({ ...answers, [beat.id]: e.target.value })}
        className="mt-2 w-full rounded-lg border border-[#D8CEBC] bg-white p-3 text-base leading-relaxed placeholder:text-[#A09381] focus:border-[#B4472E] focus:outline-none focus:ring-2 focus:ring-[#B4472E]/25 lg:text-[15px]" />
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" className={button} disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
        <button type="button" className={primary} disabled={at === beats.length - 1} onClick={() => setAt(at + 1)}>Next: the {(beats[at + 1] ?? beat).name.toLowerCase()}</button>
      </div>
    </div>
  );
}

// One film about money, in each of the six ways it can be made.
function TableFilms({ shape, onNew }: { shape: Meta["aspectRatio"]; onNew: (sb: Storyboard, word?: string, wait?: boolean) => void }) {
  const wide = useWide(), w = wide ? (shape === "9:16" ? 150 : shape === "1:1" ? 230 : 340) : shape === "9:16" ? 96 : 150, [across, down] = shape.split(":").map(Number);
  return (
    <section aria-label="Money on the table" className="max-lg:order-3">
      <h2 className="text-lg font-bold">Money on the table</h2>
      <p className={note + " mb-3"}>One example film, made in six ways. Open it in the look you like, play it, then put your own story in it. You can change the look at any time.</p>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-3">
        {lookIds.map((id) => (
          <button key={id} type="button" aria-label={`New film in ${looks[id].name}`} className={tile + " flex flex-col items-stretch p-3"} onClick={() => onNew(withAspect(tableFilm(id), shape), undefined, true)}>
            {/* A picture of the film, made by scripts/table-stills.mjs. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="flex justify-center overflow-hidden rounded-md bg-[#F1EBDF]" aria-hidden><img src={`/studio/table/${id}-${shape.replace(":", "x")}.webp`} alt="" width={w} height={Math.round((w * down) / across)} style={{ width: w, height: "auto", maxWidth: "100%" }} /></span>
            <span className="mt-2 block font-bold">{looks[id].name}</span><span className={note}>{looks[id].about}.</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// The economics films, each an ordinary project to open, play and change.
function EconFilms({ shape, onNew, first }: { shape: Meta["aspectRatio"]; onNew: (sb: Storyboard, word?: string, wait?: boolean) => void; first: boolean }) {
  const wide = useWide(), boards = useMemo(() => films.map((f) => ({ ...f, board: withAspect(f.make(), shape) })), [shape]), w = wide ? (shape === "9:16" ? 112 : shape === "1:1" ? 180 : 262) : shape === "9:16" ? 96 : 138;
  return (
    <section aria-label="Everyday Economics" className={first ? "" : "max-lg:order-3"}>
      <h2 className="text-lg font-bold">Everyday Economics</h2>
      <p className={note + " mb-3"}>Follow the money. Start from an example, change one number, and every scene follows. Invented numbers say so, and real ones name their source.</p>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withAspect(blankEcon(), shape))}><Plus size={20} className="text-[#9A3B26]" /><span className="mt-2 block font-bold">New economics film</span><span className={note}>An empty table and your own numbers.</span></button>
        {boards.map((f) => (
          <button key={f.id} type="button" aria-label={`New film from ${f.name}`} className={tile + " flex flex-col items-stretch p-3"} onClick={() => onNew(f.board, undefined, true)}>
            <span className="flex justify-center overflow-hidden rounded-md bg-[#F1EBDF]" aria-hidden><SceneStill econ={f.board.econ} scene={f.board.scenes[0]} meta={f.board.meta} width={w} /></span>
            <span className="mt-2 block font-bold">{f.name}</span><span className={note}>{f.about}. {f.seconds} s. Opens as a fresh copy.</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Home({ workspace = "story", projects, saved, onOpen, onNew, onGone }: { workspace?: "story" | "economics"; projects: Project[]; saved: boolean; onOpen: (p: Project) => void; onNew: (sb: Storyboard, word?: string, wait?: boolean) => void; onGone: () => void }) {
  const wide = useWide();
  // Someone on a phone is most likely making a Short, a Reel or a TikTok.
  const [picked, setPicked] = useState<Meta["aspectRatio"] | null>(null);
  const shape = picked ?? (wide ? "16:9" : "9:16");
  const [mode, setMode] = useState<"build" | "paste">("build");
  const [script, setScript] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const words = mode === "build" ? storyFrom(answers) : script;
  const [look, setLook] = useState<ThemeId>(lastLook);
  const fights = useMemo(() => battles.map(({ scene, ...b }) => ({ ...b, board: withLook(withAspect(boardFrom(b.name, [scene(), { ...credits(), sources: creditsOf(boardFrom(b.name, [scene()])) } as Scene]), shape), look) })), [shape, look]);
  const pickLook = (id: ThemeId) => {
    setLook(id);
    try {
      localStorage.setItem(LOOK, id);
    } catch {} // a private window: chosen again next time
  };
  // The opening, in the look and shape that are picked.
  const opening = useDeferredValue(words);
  const sample = useMemo(() => {
    const first = opening && !/^\s*[`{]/.test(opening) ? scriptToScenes(opening, countryList()).scenes[0] : undefined;
    return withLook(withAspect(boardFrom("Sample", [first?.type === "title" ? first : blankScene("title", { kicker: "Paris, 1925", title: "The man who sold the *Eiffel Tower*" })]), shape), look);
  }, [opening, shape, look]);
  const [problem, setProblem] = useState("");
  const [doomed, setDoomed] = useState<string | null>(null);
  function start() {
    const got = readScript(words);
    if (got.error) return setProblem(got.error);
    const board = got.board && !picked ? got.board : withAspect(got.board ?? boardFrom(got.title, got.scenes), shape);
    onNew(/"theme"\s*:/.test(words) || board.meta.table !== "auto" ? board : withLook(board, look), got.word);
  }
  async function open(f: File) {
    try {
      const packed = await unpackProject(f);
      const res = packed ? parseStoryboard(packed) : readStoryboard(await f.text());
      if (!res.ok) return setProblem(`${f.name} could not be opened. ${res.errors[0]}`);
      onNew(res.storyboard);
    } catch (e) {
      setProblem(`${f.name} could not be opened. ${(e as Error).message}`);
    }
  }
  return (
    <main className="min-h-dvh bg-[#FAF6EE] text-[#1F1A15]" style={{ colorScheme: "light", fontFamily: '"Studio Hanken", system-ui, sans-serif' }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-7 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 lg:gap-10 lg:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl" style={{ fontFamily: '"Studio DM Serif", serif' }}>Sinon Story Studio</h1>
          <FileButton label="Open a project file" accept=".story,.json,application/json,.txt" onFiles={(f) => void open(f[0])}><FolderOpen size={15} /> Open a file</FileButton>
        </header>
        {!saved && <p role="alert" className="rounded-xl border border-[#E8B4A0] bg-[#FFF6F2] p-3 text-sm text-[#A8401A]">This browser is not letting the page save, which usually means a private window. Export a project file before you close it.</p>}
        <section className="grid gap-5 rounded-3xl bg-[#2B2119] p-4 max-lg:order-2 text-white sm:p-8 lg:grid-cols-[1.5fr_1fr] lg:gap-8">
          <div className="min-w-0">
            <h2 className="text-balance text-3xl leading-tight sm:text-[2.6rem]" style={{ fontFamily: '"Studio DM Serif", serif' }}>What story are you telling?</h2>
            <div role="group" aria-label="How to start" className="mt-4 inline-flex rounded-xl bg-[#4A3A2C] p-1">
              {([["build", "Build it step by step"], ["paste", "I have a script"]] as const).map(([k, name]) => (
                <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={`min-h-10 cursor-pointer rounded-lg px-3 text-[13px] font-bold sm:px-4 ${mode === k ? "bg-white text-[#1F1A15]" : "text-white hover:bg-[#3D3025]"}`}>{name}</button>
              ))}
            </div>
            {mode === "paste" ? (
              <textarea aria-label="Your script" rows={8} value={script} onChange={(e) => { setScript(e.target.value); setProblem(""); }}
                placeholder={"Paste your script, or the whole file a chatbot made for you.\n\nIn 1637 one tulip bulb in Amsterdam cost as much as a house…"}
                className="mt-4 w-full rounded-xl border-2 border-transparent bg-white p-4 text-base leading-relaxed lg:text-[15px] text-[#1F1A15] placeholder:text-[#7A6D5C] focus:border-[#F0BE4E] focus:outline-none" />
            ) : <Builder answers={answers} onChange={(a) => { setAnswers(a); setProblem(""); }} />}
            <h3 className="mb-2 mt-5 text-sm font-bold">The look</h3>
            <LookPicker dark value={look} onPick={pickLook} />
            <h3 className="mb-2 mt-4 text-sm font-bold">The shape</h3>
            <div role="group" aria-label="Shape" className="flex gap-2">
              {([["9:16", "Tall", "Shorts, Reels, TikTok"], ["16:9", "Wide", "YouTube, class"], ["1:1", "Square", "Feeds"]] as const).map(([a, name, about]) => (
                <button key={a} type="button" aria-pressed={shape === a} onClick={() => setPicked(a)} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left sm:flex-none sm:pr-4 ${shape === a ? "border-[#F0BE4E] bg-[#4A3A2C]" : "border-[#6B5540] hover:bg-[#3D3025]"}`}>
                  <span aria-hidden className="shrink-0 rounded-[3px] border-2 border-current" style={{ width: a === "16:9" ? 24 : a === "1:1" ? 17 : 13, height: a === "16:9" ? 14 : a === "1:1" ? 17 : 23 }} />
                  <span className="text-[13px] font-bold leading-tight">{name}<span className="block text-[11px] font-medium text-[#DCCDB4] max-sm:hidden">{about}</span></span>
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" className={lime + " !px-5 !py-2.5 !text-[15px] disabled:!opacity-70"} disabled={!words.trim()} onClick={start}><Clapperboard size={17} /> Make my storyboard</button>
              <span className="text-xs text-[#DCCDB4]">{/"scenes"\s*:/.test(words) ? "That is a storyboard file. Its scenes open as they are." : words.trim() ? `About ${Math.round(words.trim().split(/\s+/).length / 2.6)} seconds when you read it aloud.` : "Your words, set as scenes. No AI is used."}</span>
            </div>
            {problem && <p role="alert" className="mt-3 text-sm text-[#FFB4AE]">{problem}</p>}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex justify-center overflow-hidden rounded-2xl bg-[#4A3A2C] p-4 max-lg:hidden" aria-hidden>
              <SceneStill econ={sample.econ} scene={sample.scenes[0]} meta={sample.meta} width={shape === "9:16" ? 214 : shape === "1:1" ? 330 : 380} />
            </div>
            <div className="rounded-2xl bg-white p-5 text-[#1F1A15]">
              <h3 className="mb-1 text-sm font-bold">Make it with a chatbot</h3>
              <PartnerPrompt subject={workspace === "economics" ? "money" : "history"} />
            </div>
          </div>
        </section>
        {projects.length > 0 && (
          <section className="max-lg:order-1">
            <h2 className="mb-3 text-lg font-bold">Your episodes</h2>
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {projects.map((p) => (
                <li key={p.id} className="relative w-[62vw] shrink-0 snap-center sm:w-auto">
                  <button type="button" aria-label={`Open ${p.storyboard.meta.title}`} className={tile + " block w-full overflow-hidden"} onClick={() => onOpen(p)}>
                    <span className="flex h-36 items-center justify-center overflow-hidden bg-[#2B2119]">
                      <SceneStill econ={p.storyboard.econ} scene={p.storyboard.scenes[0]} meta={p.storyboard.meta} width={p.storyboard.meta.width > p.storyboard.meta.height ? 262 : p.storyboard.meta.width === p.storyboard.meta.height ? 144 : 81} />
                    </span>
                    <span className="block px-3 pb-3 pt-2 pr-20">
                      <span className="block truncate text-sm font-bold">{p.storyboard.meta.title}</span>
                      <span className={note}>{p.storyboard.scenes.length} scenes, {day(p.updated)}</span>
                    </span>
                  </button>
                  {doomed === p.id ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-white/95 p-3 text-center">
                      <p className="text-sm font-bold">Delete this episode for good?</p>
                      <div className="flex gap-2">
                        <button type="button" className={button} onClick={() => setDoomed(null)}>Keep it</button>
                        <button type="button" className={primary + " !bg-[#B3261E]"} onClick={() => void Promise.all([deleteProject(p.id), forgetProject(p.id).catch(() => {})]).then(onGone)}>Delete</button>
                      </div>
                    </div>
                  ) : <button type="button" aria-label={`Delete ${p.storyboard.meta.title}`} className={iconButton + " absolute bottom-2.5 right-2"} onClick={() => setDoomed(p.id)}><Trash2 size={15} /></button>}
                  {doomed !== p.id && <button type="button" aria-label={`Copy ${p.storyboard.meta.title}`} title="Make a copy" className={iconButton + " absolute bottom-2.5 right-10"} onClick={() => onNew({ ...structuredClone(p.storyboard), meta: { ...p.storyboard.meta, title: `${p.storyboard.meta.title} (copy)` } })}><Copy size={15} /></button>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <TableFilms shape={shape} onNew={onNew} />
        <section className="max-lg:order-3">
          <h2 className="mb-3 text-lg font-bold">Start from a shape</h2>
          <div className="grid grid-cols-2 gap-2.5 lg:gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withLook(withAspect(boardFrom("Untitled episode", [blankScene("title")]), shape), look))}><Plus size={20} className="text-[#9A3B26]" /><span className="mt-2 block font-bold">Blank</span><span className={note}>One title card and nothing else.</span></button>
            {templates.map((t) => (
              <button key={t.id} type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withLook(withAspect(boardFrom(t.name, t.scenes()), shape), look))}>
                <span className="flex gap-1" aria-hidden>{t.scenes().map((s) => <span key={s.id} className="h-5 flex-1 rounded-sm bg-[#C9A24B]" style={{ opacity: s.type === "title" ? 1 : 0.45 }} />)}</span>
                <span className="mt-2 block font-bold">{t.name}</span><span className={note}>{t.about}</span>
              </button>
            ))}
            <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withLook(demoStoryboard, look))}>
              <span className="block h-5 rounded-sm bg-[#F0BE4E]" aria-hidden />
              <span className="mt-2 block font-bold">See a finished one</span><span className={note}>The Osaka rice market, ready to pull apart.</span>
            </button>
            <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withLook(opiumStoryboard, look))}>
              <span className="block h-5 rounded-sm bg-[#9A3B26]" aria-hidden />
              <span className="mt-2 block font-bold">The Opium Wars</span><span className={note}>Four minutes, read aloud: maps, museum pieces and a sea battle. Retell it your way.</span>
            </button>
          </div>
          <h2 className="mb-1 mt-8 text-lg font-bold">Example battles</h2>
          <p className={note + " mb-3"}>Told for somebody who knows nothing about them. Open one, play it, then change anything.</p>
          <div className="grid grid-cols-2 gap-2.5 lg:gap-3 lg:grid-cols-3">
            {fights.map(({ id, name, about, board }) => (
              <button key={id} type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(board)}>
                <span className="flex justify-center overflow-hidden rounded-md bg-[#F1EBDF]" aria-hidden><SceneStill econ={board.econ} scene={board.scenes[0]} meta={board.meta} width={wide ? (shape === "9:16" ? 112 : shape === "1:1" ? 180 : 270) : shape === "9:16" ? 96 : 138} /></span>
                <span className="mt-2 block font-bold">{name}</span><span className={note}>{about}</span>
              </button>
            ))}
          </div>
        </section>
        <EconFilms first={false} shape={shape} onNew={onNew} />
      </div>
    </main>
  );
}
