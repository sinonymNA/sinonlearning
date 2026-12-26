// From a topic to a film: the steps before there is anything to play. What is
// typed here is kept with the film, so it can be left and picked up again.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardPaste, Clapperboard, ExternalLink, Plus } from "lucide-react";
import { CUT_OFF } from "../mend";
import { filled, steps, walk, type StepId } from "../path";
import { toned, tones, type Tone } from "../play/tone";
import { clip, copyPrompt, isStoryList, recent, remember, storyPrompt, storyShapes, type StoryShape } from "../play/prompt";
import { goesWith } from "../table/labels";
import { looks } from "../table/looks";
import { lookIds, type LookId } from "../table/schema";
import { CheckField } from "./fields";
import { MyMusic, withMyMusic } from "./MyMusic";
import { readScenes } from "./Narrator";
import { look as lookForVoice, useNarrator } from "./reading";
import { filmPrompt, goOnMessage, partnerPrompt, picturesFor, pictureShelves, planFor, tellingMessage } from "../prompt";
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

const big = "mv-go inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-[17px] font-semibold text-[var(--on-accent)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40";
const quiet = "mv-go inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--strong)] px-7 text-[17px] font-semibold text-white hover:bg-[var(--strong-2)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)]";
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const bots = [["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"], ["Gemini", "https://gemini.google.com/app"]] as const;
const out = "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sunk)] px-4 text-[13.5px] font-bold text-[var(--ink)] hover:bg-[var(--sunk-2)] focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:min-h-9";

function Panel({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-label={title} className="st-land grid gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
      <div className="min-w-0"><h2 className="display text-balance text-[34px] leading-[1.03] sm:text-[52px]">{title}</h2><div className="mt-4">{children}</div></div>
      {aside && <div className="min-w-0 space-y-4 text-[15px] leading-relaxed lg:border-l lg:border-[var(--line)] lg:pl-9">{aside}</div>}
    </section>
  );
}
const Way = ({ items }: { items: ReactNode[] }) => <ol className="space-y-3">{items.map((x, i) => <li key={i} className="flex gap-3"><span aria-hidden className="display flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--sunk-2)] text-[15px]">{i + 1}</span><span className="min-w-0 pt-0.5">{x}</span></li>)}</ol>;

// What the little people and their world are made of.
const Made = ({ value, onPick }: { value: LookId; onPick: (id: LookId) => void }) => (
  <div role="group" aria-label="Look" className="flex flex-wrap gap-2">
    {lookIds.map((id) => <button key={id} type="button" aria-pressed={value === id} title={looks[id].about} onClick={() => onPick(id)} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 bg-[var(--paper)] px-3 text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] ${value === id ? "border-[var(--act)]" : "border-[var(--line)]"}`}><span aria-hidden className="size-5 shrink-0 rounded-full border border-black/15" style={{ background: `linear-gradient(135deg, ${looks[id].back[0]} 50%, ${looks[id].accent} 50%)` }} />{looks[id].name}</button>)}
  </div>
);

// The short way: one prompt out, one answer back.
type QuickWay = { plan: Plan; set: (p: Partial<Plan>, key?: string) => void; text: string; setText: (t: string) => void; problem: string; make: (words: string) => Promise<void>; shape: Meta["aspectRatio"]; setShape: (a: Meta["aspectRatio"]) => void; look: ThemeId; setLook: (id: ThemeId) => void; wide: boolean; saved: boolean; table: LookId; setTable: (id: LookId) => void; read: boolean; setRead: (on: boolean) => void };
// A story with characters, as short as it can be: the prompt is already copied,
// the chatbot is answered with a number, and one press makes the film.
function Easy({ plan, set, text, setText, problem, make, shape, setShape, wide, table, setTable, read, setRead, tone, setTone }: QuickWay & { tone: Tone; setTone: (t: Tone) => void }) {
  const [before] = useState(recent), prompt = storyPrompt(plan.topic, plan.minutes, plan.shape, plan.know, before, tone), [copied, setCopied] = useState(clip.has), [byHand, setByHand] = useState(false), [busy, setBusy] = useState(false), [shut, setShut] = useState(false), [open, setOpen] = useState(false), voice = useNarrator();
  // The copy that Start began may still be under way.
  useEffect(() => { void lookForVoice(); void clip.done.then((ok) => { if (ok) setCopied(clip.has); }); }, []);
  const has = copied === prompt, cut = problem === CUT_OFF, list = isStoryList(text), typed = open || shut || !!problem || !!text.trim();
  const copy = () => void copyPrompt(prompt).then((ok) => { setByHand(!ok); if (ok) setCopied(prompt); });
  const build = async (words: string) => { if (isStoryList(words)) return; setBusy(true); try { await make(words); } finally { setBusy(false); } };
  const paste = async () => {
    const words = (await navigator.clipboard.readText().catch(() => "")).trim();
    if (!words || words === prompt.trim()) return setShut(true);
    const all = cut ? `${text}\n\n${words}` : words; setText(all); await build(all);
  };
  const row = "flex gap-4 sm:gap-6", dot = "display flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--sunk-2)] text-[22px] sm:size-14 sm:text-[28px]", say = "display text-balance text-[26px] leading-[1.08] sm:text-[38px]";
  return (
    <div className="mx-auto mt-8 max-w-[760px] lg:mt-12">
      <ol className="space-y-10 sm:space-y-12">
        <li className={row}><span aria-hidden className={dot}>{has ? <Check size={24} strokeWidth={2.8} /> : 1}</span><div className="min-w-0 flex-1 pt-1.5 sm:pt-2">
          <h2 className={say}>{has ? "Your prompt is copied. Paste it into a chatbot." : "Copy the prompt and paste it into a chatbot."}</h2>
          <p className="mt-4 flex flex-wrap items-center gap-2">{!has && <button type="button" className={big} onClick={copy}>Copy the prompt</button>}{bots.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" onClick={copy} className={out + " !min-h-11"}>{name} <ExternalLink size={13} /></a>)}{has && <button type="button" className="min-h-11 cursor-pointer px-2 text-[14px] font-bold underline underline-offset-4" onClick={copy}>Copy it again</button>}</p>
          {byHand && <textarea readOnly rows={5} aria-label="Prompt" className={wordsBox} value={prompt} onFocus={(e) => e.target.select()} />}
        </div></li>
        <li className={row}><span aria-hidden className={dot}>2</span><div className="min-w-0 flex-1 pt-1.5 sm:pt-2"><h2 className={say}>It offers {plan.shape === "lesson" ? "three" : "five"} stories. Answer with a number.</h2></div></li>
        <li className={row}><span aria-hidden className={dot}>3</span><div className="min-w-0 flex-1 pt-1.5 sm:pt-2">
          <h2 className={say}>Copy the script it writes, and come back.</h2>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {text.trim() && !cut && !list ? <button type="button" className={big} disabled={busy} onClick={() => void build(text)}><Clapperboard size={19} /> {busy ? "Making it…" : "Make my film"}</button>
              : <button type="button" className={big} disabled={busy} onClick={() => void paste()}><ClipboardPaste size={19} /> {busy ? "Making it…" : cut ? "Paste the rest" : "Paste and make my film"}</button>}
            {cut && <Copy className={quiet} label="Copy “go on”" text={goOnMessage} />}
          </div>
          {list && <p role="alert" className="mt-4 text-[15px] leading-relaxed text-[var(--warn)]">That is the list of stories. Send the chatbot the number you like, then copy the script it writes.</p>}
          {shut && !text.trim() && <p role="status" className="mt-4 text-[15px] text-[var(--warn)]">There was no script to read on the clipboard. Copy the chatbot’s answer, or paste it into the box.</p>}
          {problem && !list && <p role="alert" className="mt-4 text-[15px] leading-relaxed text-[var(--warn)]">{cut ? "The answer stops before the end. Send the chatbot “go on”, copy what it adds, and paste the rest here." : problem}</p>}
          {typed && <textarea aria-label="Your script" rows={wide ? 6 : 5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the script here." className={wordsBox} />}
          {read && voice.stored === false && <p className="mt-4 text-[14px] text-[var(--ink-2)]">The first film also fetches the narrator’s voice: about 90 MB, once, from Hugging Face.</p>}
        </div></li>
      </ol>
      <details className="mt-12 border-t border-[var(--line)] pt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[16px] font-semibold"><Plus size={18} /> More choices</summary>
        <div className="space-y-6 pt-3">
          <div><p className="mb-2 text-[15px] font-semibold">How the story is told</p><div role="group" aria-label="How the story is told" className="flex flex-wrap gap-2">{(Object.keys(storyShapes) as StoryShape[]).map((id) => <button key={id} type="button" aria-pressed={plan.shape === id} title={storyShapes[id].about} onClick={() => set({ shape: id, ...((id === "lesson") === (plan.shape === "lesson") ? {} : { minutes: id === "lesson" ? 5 : 0.75 }) })} className={`min-h-11 cursor-pointer rounded-full px-4 text-[14px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] ${plan.shape === id ? "bg-[var(--strong)] text-white" : "bg-[var(--sunk)] hover:bg-[var(--sunk-2)]"}`}>{storyShapes[id].name}</button>)}</div></div>
          <div><p className="text-[15px] font-semibold">Tell it what you already know</p><textarea aria-label="What I know" rows={4} value={plan.know} onChange={(e) => set({ know: e.target.value }, "know")} placeholder="The parts you love, the joke you always make, what your class gets wrong." className={wordsBox} /></div>
          <div><p className="mb-2 text-[15px] font-semibold">Look</p><Made value={table} onPick={setTable} /></div>
          <div><p className="mb-2 text-[15px] font-semibold">Shape</p><ShapePicker value={shape} onPick={setShape} /></div>
          <div><p className="mb-2 text-[15px] font-semibold">How crazy it gets</p><div role="group" aria-label="How crazy it gets" className="flex flex-wrap gap-2">{(Object.keys(tones) as Tone[]).map((id) => <button key={id} type="button" aria-pressed={tone === id} onClick={() => setTone(id)} className={`min-h-11 cursor-pointer rounded-full px-4 text-[14px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] ${tone === id ? "bg-[var(--strong)] text-white" : "bg-[var(--sunk)]"}`}>{tones[id].name}</button>)}</div><p className="mt-2 text-[14px] text-[var(--ink-2)]">{tones[tone].about}</p></div>
          <MyMusic />
          <CheckField label="Have the narrator read it out loud" checked={read} onChange={setRead} />
          {!typed && <button type="button" className="min-h-11 cursor-pointer text-[15px] font-bold underline underline-offset-4" onClick={() => setOpen(true)}>Paste the script by hand</button>}
          <p className="text-[14px] text-[var(--ink-2)]">A new choice changes the prompt, so copy it again if the first step asks for it.</p>
        </div>
      </details>
    </div>
  );
}

function Quick({ plan, set, text, setText, problem, make, shape, setShape, look, setLook, wide, saved }: QuickWay) {
  const prompt = filmPrompt(plan.topic, plan.minutes, plan.subject, plan.know), [copied, setCopied] = useState(""), [byHand, setByHand] = useState(false), [busy, setBusy] = useState(false), [shut, setShut] = useState(false);
  const cut = problem === CUT_OFF, has = copied === prompt;
  const copy = () => navigator.clipboard.writeText(prompt).then(() => setCopied(prompt), () => setByHand(true));
  const build = async (words: string) => { setBusy(true); try { await make(words); } finally { setBusy(false); } };
  // One press: read what was copied, and make the film of it. Browsers that will not hand it over leave the box.
  const paste = async () => {
    const got = await navigator.clipboard.readText().catch(() => ""), words = got.trim();
    if (!words || words === prompt.trim()) return setShut(true);
    const all = cut ? `${text}\n\n${words}` : words;
    setText(all); await build(all);
  };
  return (
    <>
      <div className="mt-8 grid gap-14 lg:mt-14 lg:grid-cols-2 lg:gap-20">
        <section aria-label="Take this to a chatbot" className="st-land min-w-0">
          <h2 className="display text-balance text-[38px] leading-none sm:text-[58px]">Take this to a chatbot</h2>
          <p className="mt-4 max-w-[34em] text-pretty text-[18px] leading-relaxed text-[var(--ink-2)]">The prompt asks for the whole film: the words, the maps, {plan.subject === "money" ? "the numbers" : "the battles"} and which pictures to look for.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3"><button type="button" className={big} onClick={() => void copy()}>{has ? <><Check size={19} strokeWidth={2.6} /> Copied</> : "Copy the prompt"}</button></div>
          <p className="mt-5 flex flex-wrap items-center gap-2"><span className="mr-1 text-[15px] text-[var(--ink-2)]">Copy it and open</span>{bots.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" onClick={() => void copy()} className={out + " !min-h-11"}>{name} <ExternalLink size={13} /></a>)}</p>
          {byHand && <textarea readOnly rows={5} aria-label="Prompt" className={wordsBox} value={prompt} onFocus={(e) => e.target.select()} />}
          <details className="mt-7" open={!!plan.know || undefined}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[16px] font-semibold"><Plus size={18} /> Tell it what you already know</summary>
            <textarea aria-label="What I know" rows={5} value={plan.know} onChange={(e) => set({ know: e.target.value }, "know")} placeholder="The parts you love, the joke you always make, what your class gets wrong. It goes along in the prompt." className={wordsBox} />
          </details>
        </section>
        <section aria-label="Bring back its answer" className="st-land min-w-0" style={{ ["--i" as string]: 2 }}>
          <h2 className="display text-balance text-[38px] leading-none sm:text-[58px]">Bring back its answer</h2>
          <p className="mt-4 max-w-[34em] text-pretty text-[18px] leading-relaxed text-[var(--ink-2)]">Copy everything it wrote, then press the button. Movy draws the maps, lines up the armies and looks for the pictures.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {text.trim() && !cut ? <button type="button" className={big} disabled={busy} onClick={() => void build(text)}><Clapperboard size={19} /> {busy ? "Making it…" : "Make my film"}</button>
              : <button type="button" className={has || cut ? big : quiet} disabled={busy} onClick={() => void paste()}><ClipboardPaste size={19} /> {busy ? "Making it…" : cut ? "Paste the rest" : "Paste and make my film"}</button>}
            {cut && <Copy className={quiet} label="Copy “go on”" text={goOnMessage} />}
          </div>
          {shut && !text.trim() && <p role="status" className="mt-4 text-[15px] text-[var(--warn)]">There was no answer to read on the clipboard. Copy the chatbot’s answer, or paste it into the box.</p>}
          {problem && <p role="alert" className="mt-4 text-[15px] leading-relaxed text-[var(--warn)]">{cut ? "The answer stops before the end. Send the chatbot “go on”, copy what it adds, and paste the rest here." : problem}</p>}
          <textarea aria-label="Your script" rows={wide ? 5 : 4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Or paste it here. Text around the file is fine." className={wordsBox + " !mt-5"} />
          <div className="mt-6"><p className="mb-2 text-[15px] font-semibold">Look</p><LookPicker row econ={plan.subject === "money"} value={look} onPick={setLook} /></div>
          <div className="mt-4"><p className="mb-2 text-[15px] font-semibold">Shape</p><ShapePicker value={shape} onPick={setShape} /></div>
        </section>
      </div>
      <p className="mt-12 text-[15px] text-[var(--ink-2)]" aria-live="polite">{saved ? "Saved on this device." : "Saving…"} <button type="button" className="min-h-11 cursor-pointer font-bold text-[var(--ink)] underline underline-offset-4" onClick={() => set({ way: "tell" })}>I want to tell the story myself</button></p>
    </>
  );
}

export function PathScreen({ start, onHome, onFilm }: { start: StepId | null; onHome: () => void; onFilm: (step: StepId) => void }) {
  const { sb, update, saved } = useStudio(), wide = useWide(), [lights, flip] = useLights("home"), plan: Plan = sb.plan ?? { topic: sb.meta.title, minutes: 4, subject: "history", at: "learn", way: "quick", acted: false, shape: "auto", know: "", telling: "" }, quick = plan.way === "quick" && !start, short = plan.acted && plan.shape !== "lesson"; // counted in seconds
  const w = walk(sb), [at, setAt] = useState<Plan["at"]>(start && start !== "voice" && start !== "publish" ? start : plan.at), [text, setText] = useState(""), [problem, setProblem] = useState(""), [look, setLook] = useState<ThemeId>(lastLook), [shape, setShape] = useState<Meta["aspectRatio"]>(sb.meta.aspectRatio), [table, setTable] = useState<LookId>("toys"), [read, setRead] = useState(true), [tone, setTone] = useState<Tone>("fun");
  const set = (p: Partial<Plan>, key?: string) => update((x) => ({ ...x, plan: { ...plan, ...x.plan, ...p }, ...(p.topic !== undefined && x.scenes.length <= 1 ? { meta: { ...x.meta, title: p.topic.trim() || "Untitled film" } } : {}) }), key && `plan${key}`);
  const order = ["learn", "tell", "choose", "build"] as const;
  // Going back to look at an earlier step does not undo the later ones.
  const go = (id: Plan["at"]) => { setAt(id); setProblem(""); if (order.indexOf(id) > order.indexOf(plan.at)) set({ at: id }); scrollTo({ top: 0, behavior: "smooth" }); };
  const step = (id: StepId) => (id === "voice" || id === "publish" ? onFilm(id) : go(id));
  const length = planFor(plan.minutes), told = count(plan.telling), search = encodeURIComponent(plan.topic).replace(/%20/g, "+"), made = w.done.build;
  async function make(words: string) {
    const got = await readScript(words);
    if (got.error) return setProblem(got.error);
    if (plan.acted && got.board?.scenes.some((s) => s.type === "play")) {
      const theme = goesWith[table], story = withAspect(got.board, shape), film = withMyMusic(withLook(toned({ ...story, meta: { ...story.meta, table } }, tone), theme));
      remember(film); update((x) => filled(x, film)); onFilm("build");
      // The narrator sits in the next room, which has to open first.
      if (read) setTimeout(() => readScenes(film.scenes.filter((s) => s.narrationText.trim()).map((s) => s.id), true), 900);
      return;
    }
    const board = withAspect(got.board ?? boardFrom(got.title, got.scenes), shape), film = !quick && /"theme"\s*:/.test(words) || (!quick && board.meta.table !== "auto") ? board : withLook(board, look);
    update((x) => filled(x, got.board ? film : { ...film, meta: { ...film.meta, title: plan.topic.trim() || film.meta.title } }));
    onFilm("build");
  }
  return (
    <main className="studio min-h-dvh bg-[var(--ground)]" data-lights={lights}>
      <div className="mx-auto max-w-[1180px] px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] sm:px-8">
        <header className="flex items-center gap-2">
          <button type="button" className={iconButton} aria-label="All episodes" title="All films" disabled={!saved} onClick={onHome}><ArrowLeft size={20} /></button>
          <input aria-label="Topic" value={plan.topic} onChange={(e) => set({ topic: e.target.value }, "topic")} className="display min-w-0 flex-1 rounded-xl bg-transparent px-2 py-1 text-[20px] hover:bg-[var(--sunk)] focus:bg-[var(--sunk)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/40 sm:text-[26px]" />
          <label className="flex min-h-11 items-center gap-1 rounded-full bg-[var(--sunk-2)] px-4 text-[14px] font-bold"><input aria-label={`Length of the video, in ${short ? "seconds" : "minutes"}`} type="number" inputMode="decimal" min={short ? 15 : 0.25} max={short ? 180 : 30} step={short ? 5 : 0.25} value={short ? Math.round(plan.minutes * 60) : plan.minutes} onChange={(e) => { const n = Number(e.target.value) / (short ? 60 : 1); if (n >= 0.25 && n <= 30) set({ minutes: n }, "minutes"); }} className="w-11 bg-transparent text-right focus:outline-none" />{short ? "s" : "min"}</label>
          <Lamp lights={lights} onClick={flip} />
        </header>
        {quick && plan.acted ? <Easy plan={plan} set={set} text={text} setText={(t) => { setText(t); setProblem(""); }} problem={problem} make={make} shape={shape} setShape={setShape} look={look} setLook={(id) => { setLook(id); keepLook(id); }} wide={wide} saved={saved} table={table} setTable={setTable} read={read} setRead={setRead} tone={tone} setTone={setTone} /> : quick ? <Quick plan={plan} set={set} text={text} setText={(t) => { setText(t); setProblem(""); }} problem={problem} make={make} shape={shape} setShape={setShape} look={look} setLook={(id) => { setLook(id); keepLook(id); }} wide={wide} saved={saved} table={table} setTable={setTable} read={read} setRead={setRead} /> : <>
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
              <p className={note}>Open the picture you like and send the chatbot the link of its page. Movy fetches it and credits it.</p>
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
                <button type="button" className={big} disabled={!text.trim()} onClick={() => void make(text)}><Clapperboard size={18} /> Make my storyboard</button>
                {made ? <button type="button" className={quiet} onClick={() => onFilm("build")}>Back to the film</button> : told > 20 && !text.trim() && <button type="button" className={lime + " !min-h-13 !rounded-full !px-6 !text-[15px]"} onClick={() => void make(plan.telling)}>Use my telling as it is</button>}
              </div>
              <p className={note + " mt-3"}>{/"scenes"\s*:/.test(text) ? "That is a storyboard file. Its scenes open as they are." : text.trim() ? `About ${Math.round(count(text) / 2.6)} seconds when you read it aloud.` : "Your words become the scenes. Movy adds none of its own."}</p>
            </Panel>
          )}
        </div>
        <p className="mt-5 px-1 text-[13px] text-[var(--ink-2)]" aria-live="polite">{saved ? "Saved on this device" : "Saving…"}, step {order.indexOf(at) + 1} of 6: {steps[at].ask.toLowerCase()}. {!made && <button type="button" className="cursor-pointer font-bold text-[var(--ink)] underline underline-offset-4" onClick={() => set({ way: "quick" })}>Let a chatbot write it instead</button>}</p>
        </>}
      </div>
    </main>
  );
}
