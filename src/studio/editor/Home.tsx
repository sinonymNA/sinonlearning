// The first screen: write or paste a script, start from a shape, or go on with
// an episode.
import { useState } from "react";
import { FolderOpen, Plus, Trash2, WandSparkles } from "lucide-react";
import { blankScene, readStoryboard, withAspect, type Meta, type Storyboard } from "../schema";
import { demoStoryboard } from "../demo";
import { boardFrom, templates } from "../templates";
import { deleteProject, unpackProject, type Project } from "../media";
import { parseStoryboard } from "../schema";
import { button, FileButton, iconButton, lime, note, primary, tile } from "./fields";
import { CopyPrompt, readScript } from "./panels";
import { useWide } from "./screen";
import { SceneStill } from "./Timeline";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function Home({ projects, saved, onOpen, onNew, onGone }: { projects: Project[]; saved: boolean; onOpen: (p: Project) => void; onNew: (sb: Storyboard) => void; onGone: () => void }) {
  const wide = useWide();
  // Someone on a phone is most likely making a Short, a Reel or a TikTok.
  const [picked, setPicked] = useState<Meta["aspectRatio"] | null>(null);
  const shape = picked ?? (wide ? "16:9" : "9:16");
  const [script, setScript] = useState("");
  const [problem, setProblem] = useState("");
  const [doomed, setDoomed] = useState<string | null>(null);
  function start() {
    const got = readScript(script);
    if (got.error) return setProblem(got.error);
    onNew(got.board && !picked ? got.board : withAspect(got.board ?? boardFrom(got.title, got.scenes), shape));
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
    <main className="min-h-dvh bg-[#F3FAF5] text-[#0B2E21]" style={{ colorScheme: "light", fontFamily: '"Studio Hanken", system-ui, sans-serif' }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-7 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 lg:gap-10 lg:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl" style={{ fontFamily: '"Studio Dela", sans-serif' }}>Sinon Story Studio</h1>
          <FileButton label="Open a project file" accept=".story,.json,application/json,.txt" onFiles={(f) => void open(f[0])}><FolderOpen size={15} /> Open a file</FileButton>
        </header>
        {!saved && <p role="alert" className="rounded-xl border border-[#E8B4A0] bg-[#FFF6F2] p-3 text-sm text-[#A8401A]">This browser is not letting the page save, which usually means a private window. Export a project file before you close it.</p>}
        <section className="grid gap-5 rounded-3xl bg-[#0B3D2C] p-4 max-lg:order-2 text-white sm:p-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-balance text-2xl leading-tight sm:text-4xl" style={{ fontFamily: '"Studio Dela", sans-serif' }}>Paste a script. Get a video to play with.</h2>
            <textarea aria-label="Your script" rows={7} value={script} onChange={(e) => { setScript(e.target.value); setProblem(""); }}
              placeholder={"In 1637 one tulip bulb in Amsterdam cost as much as a house.\n\nThe flowers came from Constantinople…"}
              className="mt-5 w-full rounded-xl border-2 border-transparent bg-white p-4 text-base leading-relaxed lg:text-[15px] text-[#0B2E21] placeholder:text-[#6B8A7C] focus:border-[#C4F54A] focus:outline-none" />
            <div role="group" aria-label="Shape" className="mt-3 flex gap-2">
              {([["9:16", "Tall", "Shorts, Reels, TikTok"], ["16:9", "Wide", "YouTube, class"], ["1:1", "Square", "Feeds"]] as const).map(([a, name, about]) => (
                <button key={a} type="button" aria-pressed={shape === a} onClick={() => setPicked(a)} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left sm:flex-none sm:pr-4 ${shape === a ? "border-[#C4F54A] bg-[#175A42]" : "border-[#2C8461] hover:bg-[#0F5039]"}`}>
                  <span aria-hidden className="shrink-0 rounded-[3px] border-2 border-current" style={{ width: a === "16:9" ? 24 : a === "1:1" ? 17 : 13, height: a === "16:9" ? 14 : a === "1:1" ? 17 : 23 }} />
                  <span className="text-[13px] font-bold leading-tight">{name}<span className="block text-[11px] font-medium text-[#B9DCCB] max-sm:hidden">{about}</span></span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" className={lime + " !px-5 !py-2.5 !text-[15px] disabled:!opacity-70"} disabled={!script.trim()} onClick={start}><WandSparkles size={17} /> Make my storyboard</button>
              <span className="text-xs text-[#B9DCCB]">One paragraph per scene. It works on this page, with no AI.</span>
            </div>
            {problem && <p role="alert" className="mt-3 text-sm text-[#FFB4AE]">{problem}</p>}
          </div>
          <div className="self-center rounded-2xl bg-white p-5 text-[#0B2E21]">
            <h3 className="mb-2 text-sm font-bold">No script yet?</h3>
            <CopyPrompt />
          </div>
        </section>
        {projects.length > 0 && (
          <section className="max-lg:order-1">
            <h2 className="mb-3 text-lg font-bold">Your episodes</h2>
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {projects.map((p) => (
                <li key={p.id} className="relative w-[62vw] shrink-0 snap-center sm:w-auto">
                  <button type="button" aria-label={`Open ${p.storyboard.meta.title}`} className={tile + " block w-full overflow-hidden"} onClick={() => onOpen(p)}>
                    <span className="flex h-36 items-center justify-center overflow-hidden bg-[#0B3D2C]">
                      <SceneStill scene={p.storyboard.scenes[0]} meta={p.storyboard.meta} width={p.storyboard.meta.width > p.storyboard.meta.height ? 262 : p.storyboard.meta.width === p.storyboard.meta.height ? 144 : 81} />
                    </span>
                    <span className="block px-3 pb-3 pt-2 pr-11">
                      <span className="block truncate text-sm font-bold">{p.storyboard.meta.title}</span>
                      <span className={note}>{p.storyboard.scenes.length} scenes, {day(p.updated)}</span>
                    </span>
                  </button>
                  {doomed === p.id ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-white/95 p-3 text-center">
                      <p className="text-sm font-bold">Delete this episode for good?</p>
                      <div className="flex gap-2">
                        <button type="button" className={button} onClick={() => setDoomed(null)}>Keep it</button>
                        <button type="button" className={primary + " !bg-[#B3261E]"} onClick={() => void deleteProject(p.id).then(onGone)}>Delete</button>
                      </div>
                    </div>
                  ) : <button type="button" aria-label={`Delete ${p.storyboard.meta.title}`} className={iconButton + " absolute bottom-2.5 right-2"} onClick={() => setDoomed(p.id)}><Trash2 size={15} /></button>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="max-lg:order-3">
          <h2 className="mb-3 text-lg font-bold">Start from a shape</h2>
          <div className="grid grid-cols-2 gap-2.5 lg:gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withAspect(boardFrom("Untitled episode", [blankScene("title")]), shape))}><Plus size={20} className="text-[#0E7A49]" /><span className="mt-2 block font-bold">Blank</span><span className={note}>One title card and nothing else.</span></button>
            {templates.map((t) => (
              <button key={t.id} type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(withAspect(boardFrom(t.name, t.scenes()), shape))}>
                <span className="flex gap-1" aria-hidden>{t.scenes().map((s) => <span key={s.id} className="h-5 flex-1 rounded-sm bg-[#38C172]" style={{ opacity: s.type === "title" ? 1 : 0.45 }} />)}</span>
                <span className="mt-2 block font-bold">{t.name}</span><span className={note}>{t.about}</span>
              </button>
            ))}
            <button type="button" className={tile + " flex flex-col items-stretch p-4"} onClick={() => onNew(demoStoryboard)}>
              <span className="block h-5 rounded-sm bg-[#C4F54A]" aria-hidden />
              <span className="mt-2 block font-bold">See a finished one</span><span className={note}>The Osaka rice market, ready to pull apart.</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
