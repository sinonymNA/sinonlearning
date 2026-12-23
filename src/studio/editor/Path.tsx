// From a topic to a film: the steps before there is anything to play. What is
// typed here is kept with the film, so it can be left and picked up again.
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Clapperboard, ExternalLink } from "lucide-react";
import { filled, steps, walk, type StepId } from "../path";
import { partnerPrompt, picturesFor, pictureShelves, planFor, tellingMessage } from "../prompt";
import { withAspect, type Meta, type Plan } from "../schema";
import { withLook } from "../actions";
import { boardFrom } from "../templates";
import type { ThemeId } from "../themes";
import { iconButton, lime, note } from "./fields";
import { keepLook, lastLook, ShapePicker, wordsBox } from "./Home";
import { Lamp } from "./Lamp";
import { useLights } from "./lights";
import { Copy, LookPicker, readScript } from "./panels";
import { useWide } from "./screen";
import { useStudio } from "./store";
import { Track } from "./Track";

const big = "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--act)] px-6 text-[16px] font-bold text-[var(--on-act)] transition-transform hover:scale-[1.02] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100";
const quiet = "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--strong)] px-6 text-[16px] font-bold text-white hover:bg-[var(--strong-2)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)]";
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const bots = [["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"], ["Gemini", "https://gemini.google.com/app"]] as const;
const out = "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sunk)] px-4 text-[13.5px] font-bold text-[var(--ink)] hover:bg-[var(--sunk-2)] focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:min-h-9";

function Panel({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-label={title} className="st-land grid gap-6 rounded-[28px] bg-[var(--paper)] p-5 shadow-[var(--lift)] sm:p-8 lg:grid-cols-[1.55fr_1fr] lg:gap-10">
      <div className="min-w-0"><h2 className="display text-balance text-[26px] leading-[1.08] sm:text-[36px]">{title}</h2><div className="mt-4">{children}</div></div>
      {aside && <div className="min-w-0 space-y-4 text-[15px] leading-relaxed lg:border-l lg:border-[var(--line)] lg:pl-9">{aside}</div>}
    </section>
  );
}
const Way = ({ items }: { items: ReactNode[] }) => <ol className="space-y-3">{items.map((x, i) => <li key={i} className="flex gap-3"><span aria-hidden className="display flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--sunk-2)] text-[15px]">{i + 1}</span><span className="min-w-0 pt-0.5">{x}</span></li>)}</ol>;

export function PathScreen({ start, onHome, onFilm }: { start: StepId | null; onHome: () => void; onFilm: (step: StepId) => void }) {
  const { sb, update, saved } = useStudio(), wide = useWide(), [lights, flip] = useLights("home"), plan: Plan = sb.plan ?? { topic: sb.meta.title, minutes: 4, subject: "history", at: "learn", know: "", telling: "" };
  const w = walk(sb), [at, setAt] = useState<Plan["at"]>(start && start !== "voice" && start !== "publish" ? start : plan.at), [text, setText] = useState(""), [problem, setProblem] = useState(""), [look, setLook] = useState<ThemeId>(lastLook), [shape, setShape] = useState<Meta["aspectRatio"]>(sb.meta.aspectRatio);
  const set = (p: Partial<Plan>, key?: string) => update((x) => ({ ...x, plan: { ...plan, ...x.plan, ...p }, ...(p.topic !== undefined && x.scenes.length <= 1 ? { meta: { ...x.meta, title: p.topic.trim() || "Untitled film" } } : {}) }), key && `plan${key}`);
  const order = ["learn", "tell", "choose", "build"] as const;
  // Going back to look at an earlier step does not undo the later ones.
  const go = (id: Plan["at"]) => { setAt(id); setProblem(""); if (order.indexOf(id) > order.indexOf(plan.at)) set({ at: id }); scrollTo({ top: 0, behavior: "smooth" }); };
  const step = (id: StepId) => (id === "voice" || id === "publish" ? onFilm(id) : go(id));
  const length = planFor(plan.minutes), told = count(plan.telling), search = encodeURIComponent(plan.topic).replace(/%20/g, "+"), made = w.done.build;
  function make(words: string) {
    const got = readScript(words);
    if (got.error) return setProblem(got.error);
    const board = withAspect(got.board ?? boardFrom(got.title, got.scenes), shape), film = /"theme"\s*:/.test(words) || board.meta.table !== "auto" ? board : withLook(board, look);
    update((x) => filled(x, got.board ? film : { ...film, meta: { ...film.meta, title: plan.topic.trim() || film.meta.title } }));
    onFilm("build");
  }
  return (
    <main className="studio min-h-dvh bg-[var(--room)]" data-lights={lights}>
      <div className="mx-auto max-w-[1180px] px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] sm:px-8">
        <header className="flex items-center gap-2">
          <button type="button" className={iconButton} aria-label="All episodes" title="All films" disabled={!saved} onClick={onHome}><ArrowLeft size={20} /></button>
          <input aria-label="Topic" value={plan.topic} onChange={(e) => set({ topic: e.target.value }, "topic")} className="display min-w-0 flex-1 rounded-xl bg-transparent px-2 py-1 text-[20px] hover:bg-[var(--paper)] focus:bg-[var(--paper)] focus:outline-none focus:ring-2 focus:ring-[var(--act)]/40 sm:text-[26px]" />
          <label className="flex min-h-11 items-center gap-1 rounded-full bg-[var(--paper)] px-4 text-[14px] font-bold"><input aria-label="Length of the video, in minutes" type="number" inputMode="decimal" min={0.25} max={30} step={0.25} value={plan.minutes} onChange={(e) => { const n = Number(e.target.value); if (n >= 0.25 && n <= 30) set({ minutes: n }, "minutes"); }} className="w-11 bg-transparent text-right focus:outline-none" />min</label>
          <Lamp lights={lights} onClick={flip} />
        </header>
        <div className="mx-auto mt-4 max-w-[1040px] lg:mt-6"><Track walk={w} at={at} onGo={step} host={sb.meta.host} wide={wide} locked={(id) => (id === "voice" || id === "publish") && !made} /></div>
        <div className="mt-5 lg:mt-8" key={at}>
          {at === "learn" && (
            <Panel title="What do you already know?" aside={<>
              <Way items={["Say everything you know, or think you know. Wrong things are useful here.", <>Copy the prompt and paste it into a chatbot. It writes you a reading of up to {length.chapter.toLocaleString("en-US")} words about only what you are missing.</>, "Read it, then come back and tell the story."]} />
              <p className="flex flex-wrap gap-2">{bots.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className={out}>{name} <ExternalLink size={13} /></a>)}</p>
            </>}>
              <textarea aria-label="What I know" rows={wide ? 9 : 7} value={plan.know} onChange={(e) => set({ know: e.target.value }, "know")} placeholder="Press the microphone on your keyboard and talk. Any order, no full stops needed." className={wordsBox + " !mt-0"} />
              <div className="mt-4 flex flex-wrap items-center gap-3"><Copy className={quiet} label="Copy the chatbot prompt" text={partnerPrompt(plan.topic, plan.minutes, plan.subject, plan.know)} /><button type="button" className={big} onClick={() => go("tell")}>I have read it <ArrowRight size={18} /></button></div>
              <p className={note + " mt-3"}>For {length.length} you tell about {length.words.toLocaleString("en-US")} words. {plan.know.trim() ? "What you wrote goes along in the prompt, so the chatbot starts with your gaps." : "You can leave this empty. The chatbot asks you the same question first."}</p>
            </Panel>
          )}
          {at === "tell" && (
            <Panel title="Now tell it like you are in class" aside={<>
              <Way items={["Put the reading away.", "Talk it through from start to finish. Jokes, side remarks and all.", "Do not tidy anything. The chatbot takes out the ums and keeps your words."]} />
              <div><div className="flex items-baseline justify-between"><span className="display text-[30px] tabular-nums">{told.toLocaleString("en-US")}</span><span className={note}>of about {length.words.toLocaleString("en-US")} words</span></div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--sunk-2)]"><div className="h-full rounded-full transition-[width]" style={{ width: `${Math.min(100, (told / length.words) * 100)}%`, background: told > length.words * 1.5 ? "var(--choose)" : "var(--tell)" }} /></div>
                <p className={note + " mt-2"}>{told > length.words * 1.5 ? "Longer than the film. That is fine: you choose what to cut in the next step." : told > length.words * 0.8 ? "That is enough for the whole film." : "Longer is fine. You cut it down later."}</p></div>
            </>}>
              <textarea aria-label="My telling" rows={wide ? 13 : 10} value={plan.telling} onChange={(e) => set({ telling: e.target.value }, "telling")} placeholder="So picture this…" className={wordsBox + " !mt-0"} />
              <div className="mt-4 flex flex-wrap items-center gap-3">{told > 0 && <Copy className={quiet} label="Copy it for the chatbot" text={tellingMessage(plan.telling)} />}<button type="button" className={big} onClick={() => go("choose")}>{told ? "It has my story" : "I told the chatbot instead"} <ArrowRight size={18} /></button></div>
            </Panel>
          )}
          {at === "choose" && (
            <Panel title="You make the calls" aside={<>
              <p className="font-bold">Free pictures about this</p>
              <ul className="space-y-2">{pictureShelves.map(([name, about, link]) => <li key={name}><a href={link(search)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-[var(--sunk)] px-4 py-2.5 hover:bg-[var(--sunk-2)] focus-visible:outline-2 focus-visible:outline-[var(--act)]"><span className="min-w-0 flex-1"><span className="block text-[14.5px] font-bold leading-tight">{name}</span><span className={note}>{about}</span></span><ExternalLink size={15} className="shrink-0 text-[var(--ink-2)]" /></a></li>)}</ul>
              <p className={note}>Open the picture you like and send the chatbot the link of its page. The studio fetches it and credits it.</p>
            </>}>
              <p className="text-[16px] leading-relaxed">The chatbot asks one question at a time. Answer with a letter, say something else, or tell it to pick.</p>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">{["Which surprise comes first", "The line everything builds to", "What to cut and where to slow down", "The feeling, and where it turns", "The jokes and notes written on screen", "The last line they go home with", ...(plan.subject === "money" ? ["The one thing that carries the story", "How it is made: toys, clay, comic…"] : ["What to put on the table in 3D"]), `About ${picturesFor(plan.minutes)} pictures, all chosen by you`].map((x) => <li key={x} className="flex items-start gap-2.5 rounded-2xl bg-[var(--sunk)] px-4 py-3 text-[14.5px] font-semibold leading-snug"><span aria-hidden className="mt-[5px] size-2.5 shrink-0 rounded-full" style={{ background: "var(--choose)" }} />{x}</li>)}</ul>
              <div className="mt-5"><button type="button" className={big} onClick={() => go("build")}>I have my file <ArrowRight size={18} /></button></div>
            </Panel>
          )}
          {at === "build" && (
            <Panel title={made ? "Your film is built" : "Paste it in and watch it stand up"} aside={<>
              <div><p className="mb-2 text-[13px] font-bold">Shape</p><ShapePicker value={shape} onPick={setShape} /></div>
              <div><p className="mb-2 text-[13px] font-bold">Look, if the file does not choose one</p><LookPicker row econ={plan.subject === "money"} value={look} onPick={(id) => { setLook(id); keepLook(id); }} /></div>
            </>}>
              {made && <p className="mb-4 text-[16px] leading-relaxed">Pasting a new file replaces its scenes. The one you have stays under Earlier versions.</p>}
              <textarea aria-label="Your script" rows={wide ? 10 : 8} value={text} onChange={(e) => { setText(e.target.value); setProblem(""); }} placeholder={"Paste the chatbot's whole answer. Text around the file is fine.\n\nA plain script works too, one paragraph for each scene."} className={wordsBox + " !mt-0"} />
              {problem && <p role="alert" className="mt-3 text-sm text-[var(--warn)]">{problem}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className={big} disabled={!text.trim()} onClick={() => make(text)}><Clapperboard size={18} /> Make my storyboard</button>
                {made ? <button type="button" className={quiet} onClick={() => onFilm("build")}>Back to the film</button> : told > 20 && !text.trim() && <button type="button" className={lime + " !min-h-13 !rounded-full !px-6 !text-[15px]"} onClick={() => make(plan.telling)}>Use my telling as it is</button>}
              </div>
              <p className={note + " mt-3"}>{/"scenes"\s*:/.test(text) ? "That is a storyboard file. Its scenes open as they are." : text.trim() ? `About ${Math.round(count(text) / 2.6)} seconds when you read it aloud.` : "Your words become the scenes. The studio adds none of its own."}</p>
            </Panel>
          )}
        </div>
        <p className="mt-5 px-1 text-[13px] text-[var(--ink-2)]" aria-live="polite">{saved ? "Saved on this device" : "Saving…"}, step {order.indexOf(at) + 1} of 6: {steps[at].ask.toLowerCase()}.</p>
      </div>
    </main>
  );
}
