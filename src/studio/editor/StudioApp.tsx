"use client";
// Movy. The home screen picks an episode; the editor shows it as
// a video you can take hold of, with a timeline under it.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GraduationCap, ArrowLeft, Braces, Calculator, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clapperboard, History as HistoryIcon, Image as ImageIcon, Palette, Pin, Plus, Redo2, ScrollText, Send, SlidersHorizontal, Undo2, Volume2, X } from "lucide-react";
import { newId, parseStoryboard, type Storyboard } from "../schema";
import { loadWorld } from "../geo";
import { loadStudioFonts } from "../exportVideo";
import { linkIn } from "../links";
import { listProjects, openLibrary, saveProject, useLibrary, type Project } from "../media";
import { onlyPlanned, stepIds, steps, walk, type StepId } from "../path";
import { button, iconButton, lime } from "./fields";
import { Lamp } from "./Lamp";
import { useLights } from "./lights";
import { PathScreen } from "./Path";
import { PublishScreen } from "./publish/PublishScreen";
import { stepColour, stepIcons, TrackBar } from "./Track";
import { LayerInspector, SceneInspector } from "./forms";
import { CoachPanel, AddPanel, JsonPanel, MediaPanel, ScriptPanel, SoundPanel, StylePanel } from "./panels";
import { NumbersPanel } from "./econ/NumbersPanel";
import { ThingInspector } from "./econ/ObjectForm";
import { isEcon } from "../econ/edit";
import { ExportDialog } from "./ExportPanel";
import { Pictures } from "./Pictures";
import { Home } from "./Home";
import { Scissors } from "./Scissors";
import { Tube } from "./Tube";
import { tubeId } from "../tube";
import { Commands, CommandsButton } from "./Commands";
import { NarratorDesk, readScenes } from "./Narrator";
import { openNarrator } from "./reading";
import { unread } from "../readers";
import { History } from "./History";
import { Keys } from "./Keys";
import { Maker } from "./Maker";
import { KeepButton } from "./Pieces";
import { pieceOf, pieceSchema } from "../kit";
import { grouped, mates, restack, withObjects } from "../econ/edit";
import { totalFrames, withAspect, type Meta } from "../schema";
import { workOffline } from "./offline";
import { useView, useWide } from "./screen";
import { Stage } from "./Stage";
import { kinds, Timeline } from "./Timeline";
import { StudioProvider, useStudio } from "./store";

const OLD = "storystudio:v1"; // where the first version kept its one episode

const tabs = {
  add: { name: "Add", icon: Plus, panel: AddPanel },
  numbers: { name: "Numbers", icon: Calculator, panel: NumbersPanel },
  script: { name: "Script", icon: ScrollText, panel: ScriptPanel },
  media: { name: "Media", icon: ImageIcon, panel: MediaPanel },
  style: { name: "Style", icon: Palette, panel: StylePanel },
  sound: { name: "Sound", icon: Volume2, panel: SoundPanel },
  coach: { name: "Coach", icon: GraduationCap, panel: CoachPanel },
  json: { name: "Code", icon: Braces, panel: JsonPanel },
};

type Tab = keyof typeof tabs | "edit"; // "edit" is the settings, which have their own column on a desk

// A phone's panel: it slides up under the video, never over it. Pull its
// handle up for more room, or down to put it away.
function Sheet({ name, title, full, side, onClose, children }: { name: string; title: string; full: boolean; side: boolean; onClose: () => void; children: ReactNode }) {
  const [tall, setTall] = useState(false);
  const from = useRef<number | null>(null);
  return (
    <aside id={name === "Settings" ? "inspector" : undefined} aria-label={name} className={`order-2 flex shrink-0 flex-col ${side ? "border-l" : "rounded-t-2xl border-t"} border-[var(--line)] bg-[var(--paper)] shadow-[0_-8px_24px_rgba(43,33,25,0.12)]`} style={side ? { width: tall ? "64%" : "46%" } : { height: full ? "64%" : tall ? "74%" : "50%", transition: "height 180ms ease-out" }}>
      <div className="relative flex shrink-0 touch-none items-center pl-4 pr-1.5 pt-1.5" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerUp={(e) => {
          const by = from.current === null ? 0 : e.clientY - from.current;
          from.current = null;
          if (by < -24) setTall(true);
          else if (by > 24) (tall ? () => setTall(false) : onClose)();
        }} onPointerCancel={() => (from.current = null)}>
        <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-[var(--line)]" />
        <h2 className="flex-1 text-[15px] font-bold">{title}</h2>
        <button type="button" className={iconButton} aria-label={tall ? "Make the panel smaller" : "Make the panel taller"} onClick={() => setTall(!tall)}>{tall ? <ChevronDown size={19} /> : <ChevronUp size={19} />}</button>
        <button type="button" className={iconButton + " !w-auto px-3 text-[13px] font-bold !text-[var(--act-ink)]"} onClick={onClose}>Done</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">{children}</div>
    </aside>
  );
}

export default function StudioApp({ workspace = "story" }: { workspace?: "story" | "economics" }) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const [saved, setSaved] = useState(true);
  const refresh = () => listProjects().then((list) => setProjects(list), () => setProjects([]));
  useEffect(() => {
    void (async () => {
      workOffline();
      const ok = await openLibrary();
      setSaved(ok);
      await Promise.allSettled([loadWorld("110m"), loadWorld("50m")]);
      try {
        const old = ok && localStorage.getItem(OLD);
        const res = old && parseStoryboard(JSON.parse(old));
        if (res && res.ok) await saveProject({ id: "first", updated: Date.now(), storyboard: res.storyboard });
        if (old) localStorage.removeItem(OLD);
      } catch {} // an unreadable old episode stays where it was
      await refresh();
    })();
    // Once, when the page opens.
  }, []);
  const [waiting, setWaiting] = useState(false);
  const [hello, setHello] = useState<string>();
  function begin(storyboard: Storyboard, word?: string, wait = false) {
    setWaiting(wait);
    const p: Project = { id: newId("episode"), updated: Date.now(), storyboard };
    saveProject(p).catch(() => setSaved(false));
    setHello(word);
    setOpen(p);
  }
  if (!projects) return <main className="studio flex h-dvh items-center justify-center bg-[var(--ground)] font-semibold">Opening Movy…</main>;
  if (!open) return <Home workspace={workspace} projects={projects} saved={saved} onOpen={(p) => { setWaiting(false); setHello(undefined); setOpen(p); }} onNew={begin} onGone={() => void refresh()} />;
  return (
    <StudioProvider key={open.id} id={open.id} first={open.storyboard} hello={hello} waiting={waiting}>
      <Rooms id={open.id} onNew={begin} onHome={() => void refresh().then(() => { setOpen(null); scrollTo(0, 0); })} />
    </StudioProvider>
  );
}

// One film, three rooms: where it is thought up, where it is made, and where
// it is sent off.
function Rooms(p: { id: string; onHome: () => void; onNew: (sb: Storyboard) => void }) {
  const { sb } = useStudio(), [room, setRoom] = useState<"plan" | "film" | "publish">(onlyPlanned(sb) ? "plan" : "film"), [step, setStep] = useState<StepId | null>(null);
  // `made`: the path says that there is a film now, before this has heard of it.
  const go = (id: StepId, made = !onlyPlanned(sb)) => { setStep(id); setRoom(id === "publish" ? "publish" : id === "voice" || (id === "build" && made) ? "film" : "plan"); scrollTo(0, 0); };
  if (room === "plan") return <PathScreen start={step} onHome={p.onHome} onFilm={(id) => go(id, true)} />;
  if (room === "publish") return <PublishScreen onHome={p.onHome} onStep={(id) => go(id)} onNew={p.onNew} />;
  return <Editor {...p} voice={step === "voice"} onStep={(id) => go(id)} />;
}

// The way there on a phone: one button with the step to do next.
function StepMenu({ onStep }: { onStep: (id: StepId) => void }) {
  const { sb } = useStudio(), [open, setOpen] = useState(false), w = walk(sb), Icon = stepIcons[w.at];
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} aria-label={`Steps. Next: ${steps[w.at].name}`} className={iconButton} onClick={() => setOpen(!open)}><span className="flex size-7 items-center justify-center rounded-full text-white" style={{ background: stepColour(w.at) }}><Icon size={16} /></span></button>
      {open && (
        <ol className="absolute right-0 top-full z-50 mt-1 w-56 rounded-2xl bg-[var(--paper)] p-1.5 shadow-[var(--lift)] ring-1 ring-[var(--line)]">
          {stepIds.map((id) => { const I = w.done[id] ? Check : stepIcons[id]; return <li key={id}><button type="button" onClick={() => { setOpen(false); onStep(id); }} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-left text-[14px] font-bold hover:bg-[var(--sunk)]"><span className="flex size-7 items-center justify-center rounded-full text-white" style={{ background: stepColour(id), opacity: w.done[id] || id === w.at ? 1 : 0.5 }}><I size={15} /></span>{steps[id].name}</button></li>; })}
        </ol>
      )}
    </div>
  );
}

const PIN = "studio:settings"; // whether the settings stay where they are
const pinnedOpen = () => { try { return localStorage.getItem(PIN) === "open"; } catch { return false; } };

function Editor({ id, onHome, onNew, onStep, voice }: { id: string; onHome: () => void; onNew: (sb: Storyboard) => void; onStep: (id: StepId) => void; voice: boolean }) {
  const s = useStudio();
  const { sb, scene, layer, player } = s;
  const wide = useWide(), view = useView();
  const [lights, flip] = useLights("film");
  const [tab, setTab] = useState<Tab | null>(voice ? "script" : wide && sb.scenes.length <= 1 ? "add" : null);
  // The settings come with whatever is clicked, and can be pinned.
  const [pinned, setPinned] = useState(pinnedOpen), [shown, setShown] = useState(pinned || sb.scenes.length <= 1), [picked, setPicked] = useState(s.picks);
  if (picked !== s.picks) { setPicked(s.picks); setShown(true); }
  const pin = () => { try { localStorage.setItem(PIN, pinned ? "asked" : "open"); } catch {} setPinned(!pinned); };
  const [exporting, setExporting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [looking, setLooking] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [helping, setHelping] = useState(false);
  const [tallest, setTallest] = useState(false);
  useLibrary(); // pictures and sounds appear the moment they are added

  const live = useRef(s);
  useEffect(() => {
    void loadStudioFonts(live.current.sb);
  }, [sb.meta.fonts]);
  useEffect(() => {
    live.current = s;
    // Lets scripts/studio-shot.mjs seek to an exact frame. Development only.
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __studioPlayer: player });
  });
  useEffect(() => {
    const typing = (e: Event) => e.target instanceof HTMLElement && !!e.target.closest("input:not([type=range]):not([type=checkbox]), textarea, select, dialog, [role=dialog], audio");
    const key = (e: KeyboardEvent) => {
      const x = live.current, p = x.player.current;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        return setAsking((on) => !on || !document.querySelector("dialog[open]"));
      }
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      const button = e.target instanceof HTMLElement && !!e.target.closest("button, summary, a");
      const nudge = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (mod && k === "z") (e.shiftKey ? x.redo : x.undo)();
      else if (mod && k === "y") x.redo();
      else if (mod && k === "d") x.duplicate();
      else if (mod && k === "a" && isEcon(x.scene)) x.pickThings(x.scene.objects.map((o) => o.id));
      else if (mod || (e.altKey && nudge)) return;
      else if (k === " " && !button) p?.toggle();
      else if (k === "delete" || k === "backspace") { if (!x.picking) x.remove(); }
      else if (k === "escape") { if (x.clean) x.setClean(false); else x.select(x.scene.id, null, false); }
      else if (k === "s") x.split();
      else if (k === "m") x.mark();
      else if (k === "l") x.toggleLoop();
      else if (k === "p") x.setClean(!x.clean);
      else if (k === "f") void p?.requestFullscreen();
      else if (k === "home" || k === "end") p?.seekTo(k === "home" ? 0 : totalFrames(x.sb) - 1);
      else if (e.key === "?") setHelping(true);
      else if (k === "g" && x.things.length > 1) { const s = x.scene, ids = x.things; x.update((y) => (isEcon(s) && mates(s, ids[0]).length === ids.length && s.objects.find((o) => o.id === ids[0])?.group ? withObjects(y, s.id, (l) => l.map((o) => (ids.includes(o.id) ? { ...o, group: undefined } : o))) : grouped(y, s.id, ids))); }
      else if ((k === "[" || k === "]") && x.things.length === 1) x.update((y) => restack(y, x.scene.id, x.things[0], k === "]" ? 1 : -1));
      else if (nudge && x.layer) {
        const by = e.shiftKey ? 0.05 : 0.005;
        x.setLayer({ x: Math.round((x.layer.x + nudge[0] * by) * 1000) / 1000, y: Math.round((x.layer.y + nudge[1] * by) * 1000) / 1000 }, "nudge");
      } else if (nudge && x.things.length) {
        const by = e.shiftKey ? 0.05 : 0.005;
        x.nudge(nudge[0] * by, nudge[1] * by);
      } else if (nudge && nudge[0] && p && !(e.target instanceof HTMLInputElement)) p.seekTo(Math.max(0, p.getCurrentFrame() + nudge[0] * (e.shiftKey ? x.sb.meta.fps : 1)));
      else return;
      e.preventDefault();
    };
    // Things travel between scenes, and between films, on the clipboard with their numbers.
    const copy = (e: ClipboardEvent) => {
      const x = live.current;
      if (typing(e) || !x.things.length || getSelection()?.toString()) return;
      e.clipboardData?.setData("text/plain", JSON.stringify(pieceOf(x.sb, x.scene, x.things, "Copied", "copied")));
      e.preventDefault();
      x.say(`Copied ${x.things.length === 1 ? "it" : `${x.things.length} things`}. Paste on any economics scene, in this film or another.`);
    };
    const paste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!typing(e) && text.startsWith('{"id":"copied"')) {
        let got; try { got = pieceSchema.safeParse(JSON.parse(text)); } catch { return; }
        if (got.success) { e.preventDefault(); live.current.place(got.data); }
        return;
      }
      const files = [...(e.clipboardData?.files ?? [])];
      // A copied link to a picture works like the picture.
      const words = e.clipboardData?.getData("text/plain").trim() ?? "", link = /\s/.test(words) ? "" : linkIn(words);
      if (!files.length && (!link || typing(e))) return;
      e.preventDefault();
      if (files.length) void live.current.addFiles(files);
      else {
        if (!tubeId(link)) live.current.say("Fetching that picture…");
        void live.current.addLink(link);
      }
    };
    addEventListener("keydown", key);
    addEventListener("paste", paste);
    addEventListener("copy", copy);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("paste", paste);
      removeEventListener("copy", copy);
    };
  }, []);

  // On a phone, whatever was just added comes into view, and new words can be typed straight away.
  const count = sb.scenes.reduce((n, x) => n + 1 + x.layers.length, 0);
  const pictures = sb.scenes.map((x) => ("mediaUrl" in x && x.mediaUrl) || ("items" in x && x.items.length) || "").join();
  const [had, setHad] = useState({ count, pictures });
  if (had.count !== count || had.pictures !== pictures) {
    setHad({ count, pictures });
    if (!wide && (count > had.count || (count === had.count && pictures.length >= had.pictures.length)) && (tab === "add" || tab === "media")) setTab(layer?.kind === "text" ? "edit" : null);
  }

  // "Find this picture" opens the free pictures with the words filled in.
  const [{ hunt, asked }, setHunted] = useState({ hunt: s.hunt, asked: 0 });
  if (hunt !== s.hunt) {
    setHunted({ hunt: s.hunt, asked: asked + 1 });
    setTab("media");
  }

  const outside = [
    { name: "Publish it", also: "youtube tiktok instagram upload post share send", run: () => { player.current?.pause(); onStep("publish"); } },
    ...(sb.plan ? (["learn", "tell", "choose", "build"] as const).map((k) => ({ name: `Back to ${steps[k].name}`, also: "steps path plan topic telling prompt", run: () => onStep(k) })) : []),
    { name: lights === "day" ? "Turn the lights down" : "Turn the lights up", also: "dark light mode theme night day", run: flip },
    { name: "Export the video", also: "render save download mp4 publish finish", run: () => { player.current?.pause(); setExporting(true); } },
    { name: "Narrator voice", also: "text to speech tts read aloud ai voiceover pronounce say names", run: () => { player.current?.pause(); openNarrator(); } },
    ...(scene.narrationText.trim() ? [{ name: "Read this scene for me", also: "text to speech tts narrator voice aloud", run: () => readScenes([scene.id]) }] : []),
    ...(unread(sb.scenes, sb.meta).length ? [{ name: "Read the whole episode for me", also: "text to speech tts narrator voice all", run: () => readScenes(unread(sb.scenes, sb.meta).map((x) => x.id)) }] : []),
    { name: "Shortcuts", also: "keys keyboard help", run: () => setHelping(true) },
    { name: "Put a marker here", also: "flag cue timeline", run: s.mark },
    { name: s.loop ? "Stop going round" : "Loop this moment", also: "repeat play again beat", run: s.toggleLoop },
    { name: s.guides ? "Hide the guides" : "Show the guides", also: "thirds safe area grid lines", run: () => s.setGuides(!s.guides) },
    { name: "Only the picture", also: "clean preview hide panels", run: () => s.setClean(true) },
    { name: "Go back to an earlier version", also: "history versions restore", run: () => { player.current?.pause(); setLooking(true); } },
    ...(Object.keys(tabs) as (keyof typeof tabs)[]).map((k) => ({ name: `Open ${tabs[k].name}`, also: `panel ${{ add: "scenes stickers icons", numbers: "variables scenarios formula price data source", script: "words teleprompter record", media: "pictures museum search upload clips", style: "theme fonts captions", sound: "music voice effects", coach: "notes check advice", json: "storyboard text" }[k]}`, run: () => setTab(k) })),
  ];

  const Panel = tab && tab !== "edit" && tabs[tab].panel;
  const { icon: Icon, name } = kinds[scene.type];
  const at = sb.scenes.indexOf(scene);
  const settings = isEcon(scene) && s.things.length ? <ThingInspector scene={scene} /> : layer ? (
    <>
      <button type="button" className="mb-2 min-h-10 cursor-pointer text-xs font-semibold text-[var(--act-ink)] hover:underline lg:min-h-0" onClick={() => s.select(scene.id, null, false)}>‹ Back to the scene</button>
      <LayerInspector key={layer.id} layer={layer} />
    </>
  ) : (
    <>
      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold">
        <Icon size={17} className="text-[var(--act-ink)]" /> {name} scene
        <span className="flex-1" />
        <button type="button" className={iconButton} aria-label="Move scene earlier" title="Move earlier" disabled={at === 0} onClick={() => s.reorder(scene.id, at - 1)}><ChevronLeft size={18} /></button>
        <button type="button" className={iconButton} aria-label="Move scene later" title="Move later" disabled={at === sb.scenes.length - 1} onClick={() => s.reorder(scene.id, at + 2)}><ChevronRight size={18} /></button>
      </h2>
      <SceneInspector key={scene.id} />
      <div className="border-t border-[var(--line)] py-3"><KeepButton scene={scene} ids={[]} /></div>
    </>
  );
  // With the keyboard up there is only room for the video and what is being typed.
  const typing = !wide && view.keyboard;
  const side = !wide && view.sideways; // a phone on its side: panels go beside the video
  return (
    <main
      className={`studio flex flex-col overflow-hidden bg-[var(--room)] ${wide ? "h-dvh" : "fixed inset-x-0"}`} data-lights={lights} style={wide ? undefined : { top: view.top, height: view.height }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => { if (!e.relatedTarget) setDropping(false); }}
      onDropCapture={() => setDropping(false)}
      onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void s.addFiles([...e.dataTransfer.files]); }}
    >
      <header className={`${typing || s.clean ? "hidden" : "flex"} items-center gap-0.5 px-1.5 pb-1 pt-[max(0.25rem,env(safe-area-inset-top))] lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] lg:gap-3 lg:px-3 lg:pb-0 lg:pt-3`}>
        <div className="flex min-w-0 flex-1 items-center gap-0.5 lg:gap-1.5">
          <button type="button" className={iconButton} aria-label="All episodes" title="All films" disabled={!s.saved} onClick={onHome}><ArrowLeft size={18} /></button>
          <input aria-label="Episode title" value={sb.meta.title} onChange={(e) => s.setMeta({ title: e.target.value })} className="display min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-base hover:border-[var(--line)] focus:border-[var(--act)] focus:outline-none sm:max-w-md lg:text-[17px]" />
          <span aria-live="polite" className="hidden shrink-0 items-center gap-1 text-xs text-[var(--ink-2)] sm:flex">{s.saved ? <><Check size={13} /> Saved</> : "Saving…"}</span>
        </div>
        {wide ? <TrackBar walk={walk(sb)} at={voice && tab === "script" ? "voice" : "build"} onGo={(k) => (k === "voice" ? (setTab("script"), onStep("voice")) : k === "build" ? onStep("build") : (player.current?.pause(), onStep(k)))} /> : <StepMenu onStep={(k) => { if (k === "voice") setTab("script"); if (k !== "voice" && k !== "build") player.current?.pause(); onStep(k); }} />}
        <div className="flex shrink-0 items-center justify-end gap-0.5 lg:gap-1">
          <select aria-label="Shape of the video" title="Shape of the video" value={sb.meta.aspectRatio} onChange={(e) => s.update((x) => withAspect(x, e.target.value as Meta["aspectRatio"]))} className="hidden cursor-pointer rounded-lg border-0 bg-[var(--sunk)] px-2 py-1.5 text-[13px] font-semibold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--act)] min-[1680px]:block">
            <option value="16:9">Wide 16:9</option><option value="9:16">Tall 9:16</option><option value="1:1">Square 1:1</option>
          </select>
          <CommandsButton onClick={() => setAsking(true)} />
          <button type="button" className={iconButton + " max-sm:!hidden"} aria-label="Earlier versions" title="Earlier versions" onClick={() => { player.current?.pause(); setLooking(true); }}><HistoryIcon size={18} /></button>
          <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={s.undo}><Undo2 size={18} /></button>
          <button type="button" className={iconButton + " max-sm:!hidden"} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={s.redo}><Redo2 size={18} /></button>
          <span className="max-sm:hidden"><Lamp lights={lights} onClick={flip} /></span>
          <button type="button" className={button + " ml-1 max-sm:!hidden"} onClick={() => { player.current?.pause(); setExporting(true); }}><Clapperboard size={16} /> Export</button>
          <button type="button" className={lime + " !px-3 lg:!px-4"} onClick={() => { player.current?.pause(); onStep("publish"); }}><Send size={15} /> Publish</button>
        </div>
      </header>
      <div className={`flex min-h-0 flex-1 lg:flex-row lg:gap-3 lg:p-3 ${side ? "flex-row" : "flex-col"}`}>
        <nav aria-label="Tools" className={`${typing || s.clean ? "hidden" : "flex"} ${side ? "w-16 flex-col overflow-y-auto border-r pl-[env(safe-area-inset-left)]" : "order-3 border-t pb-[env(safe-area-inset-bottom)]"} shrink-0 border-[var(--line)] bg-[var(--paper)] lg:order-none lg:w-[66px] lg:flex-col lg:self-start lg:rounded-[22px] lg:border-0 lg:p-1 lg:shadow-[var(--lift)]`}>
          {([...(wide ? [] : ["edit"]), ...Object.keys(tabs)] as Tab[]).map((k) => {
            const { icon: I, name: n } = k === "edit" ? { icon: SlidersHorizontal, name: "Edit" } : tabs[k];
            return (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(tab === k ? null : k)}
                className={`mx-0.5 my-1 flex min-h-12 min-w-0 flex-1 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:m-0 lg:min-h-0 lg:flex-none lg:rounded-[18px] lg:py-2 ${tab === k ? "bg-[var(--strong)] text-white" : "text-[var(--ink-2)] hover:bg-[var(--sunk-2)] hover:text-[var(--ink)]"}`}>
                <I size={19} /> {n}
              </button>
            );
          })}
        </nav>
        {s.clean ? null : wide ? Panel && (
          <aside aria-label={tabs[tab as keyof typeof tabs].name} className="relative flex w-[300px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-[var(--paper)] shadow-[var(--lift)]">
            <div className="flex shrink-0 items-center pl-4 pr-2 pt-2.5"><h2 className="display flex-1 text-[19px]">{tabs[tab as keyof typeof tabs].name}</h2><button type="button" className={iconButton} aria-label={`Put ${tabs[tab as keyof typeof tabs].name} away`} title="Put away" onClick={() => setTab(null)}><X size={17} /></button></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"><Panel key={tab === "media" ? asked : tab} /></div>
          </aside>
        )
          : tab && (
            <Sheet key={tab} name={tab === "edit" ? "Settings" : tabs[tab].name} title={tab === "edit" ? "Edit" : tabs[tab].name} full={typing} side={side} onClose={() => setTab(null)}>
              {tab === "edit" ? settings : Panel && <Panel key={tab === "media" ? asked : tab} />}
            </Sheet>
          )}
        <div className="order-1 flex min-h-0 min-w-0 flex-1 flex-col lg:order-none lg:gap-3" style={wide ? { containerType: "inline-size" } : undefined}>
          {/* The film is as big as the room allows. Height it cannot use goes to the timeline. */}
          <div className="relative min-h-0 flex-1 p-2 lg:p-0" style={wide && !s.clean ? { flexGrow: 1000, maxHeight: `calc(100cqw * ${(sb.meta.height / sb.meta.width).toFixed(4)} + 12px)` } : undefined}><Stage /></div>
          <div className={typing ? "hidden" : `shrink-0 lg:overflow-hidden lg:rounded-[22px] lg:shadow-[var(--lift)] ${s.clean ? "h-[52px] overflow-hidden" : wide ? (tallest ? "grow basis-[min(420px,48dvh)]" : "max-h-[min(420px,48dvh)] grow basis-[228px]") : tab ? "" : side ? "h-[128px]" : "h-[196px]"}`}><Timeline narrow={!wide} bare={(!wide && !!tab) || s.clean} tallest={tallest} onTaller={() => setTallest(!tallest)} onOpen={setTab} onKeys={() => setHelping(true)} /></div>
        </div>
        {wide && !s.clean && shown && (
          <aside id="inspector" aria-label="Settings" className="relative flex w-[312px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-[var(--paper)] shadow-[var(--lift)]">
            <div className="flex shrink-0 items-center justify-end gap-0.5 px-2 pt-2">
              <button type="button" className={iconButton + (pinned ? " !bg-[var(--sunk-2)] !text-[var(--ink)]" : "")} aria-pressed={pinned} aria-label="Keep the settings open" title={pinned ? "They stay open" : "Keep them open"} onClick={pin}><Pin size={15} /></button>
              <button type="button" className={iconButton} aria-label="Put the settings away" title="Put away" onClick={() => { setShown(false); if (pinned) pin(); }}><X size={17} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{settings}</div>
          </aside>
        )}
      </div>
      {s.notice && (
        <div role="status" className={`fixed left-1/2 top-16 z-40 w-max lg:top-[4.6rem] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl ${s.notice.bad ? "bg-[var(--bad)]" : "bg-[var(--strong)]"}`}>
          {s.notice.text}
          {s.notice.look && <button type="button" className={button + " shrink-0 !min-h-9 !bg-white !text-black"} onClick={() => { player.current?.pause(); s.hush(); s.setChecking(true); }}>Check them</button>}
          <button type="button" className={iconButton + " !size-6 !text-white hover:!bg-white/20"} aria-label="Dismiss" onClick={s.hush}><X size={14} /></button>
        </div>
      )}
      {dropping && <div className="pointer-events-none fixed inset-0 z-30 flex items-start justify-center border-4 border-dashed border-[var(--act)] pt-20"><span className={button + " !border-[var(--act)] !text-base shadow-xl"}>Drop to add it to your episode</span></div>}
      {s.snipping && (s.snipping.url ? <Scissors of={s.snipping} /> : <Maker />)}
      {s.tubing && <Tube of={s.tubing} />}
      {helping && <Keys onClose={() => setHelping(false)} />}
      {s.clean && <button type="button" className={button + " fixed right-3 top-3 z-40 shadow-lg"} onClick={() => s.setClean(false)}><X size={14} /> Back to editing</button>}
      {asking && <Commands outside={outside} onClose={() => setAsking(false)} />}
      {looking && <History project={id} onClose={() => setLooking(false)} />}
      <NarratorDesk />
      {s.checking && <Pictures onClose={() => s.setChecking(false)} />}
      {exporting && <ExportDialog onNew={onNew} onClose={() => setExporting(false)} />}
    </main>
  );
}
