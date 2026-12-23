"use client";
// Sinon Story Studio. The home screen picks an episode; the editor shows it as
// a video you can take hold of, with a timeline under it.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GraduationCap, ArrowLeft, Braces, Calculator, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clapperboard, History as HistoryIcon, Image as ImageIcon, Palette, Plus, Redo2, ScrollText, SlidersHorizontal, Undo2, Volume2, X } from "lucide-react";
import { newId, parseStoryboard, type Storyboard } from "../schema";
import { loadWorld } from "../geo";
import { loadStudioFonts } from "../exportVideo";
import { linkIn } from "../links";
import { listProjects, openLibrary, saveProject, useLibrary, type Project } from "../media";
import { button, iconButton, lime } from "./fields";
import { LayerInspector, SceneInspector } from "./forms";
import { CoachPanel, AddPanel, JsonPanel, MediaPanel, ScriptPanel, SoundPanel, StylePanel } from "./panels";
import { NumbersPanel } from "./econ/NumbersPanel";
import { ThingInspector } from "./econ/ObjectForm";
import { isEcon } from "../econ/edit";
import { burgerFilm } from "../econ/films";
import { ExportDialog } from "./ExportPanel";
import { Home } from "./Home";
import { Scissors } from "./Scissors";
import { Commands, CommandsButton } from "./Commands";
import { NarratorDesk, readScenes } from "./Narrator";
import { openNarrator } from "./reading";
import { unread } from "../readers";
import { History } from "./History";
import { Keys } from "./Keys";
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
    <aside id={name === "Settings" ? "inspector" : undefined} aria-label={name} className={`order-2 flex shrink-0 flex-col ${side ? "border-l" : "rounded-t-2xl border-t"} border-[#E2DACB] bg-white shadow-[0_-8px_24px_rgba(43,33,25,0.12)]`} style={side ? { width: tall ? "64%" : "46%" } : { height: full ? "64%" : tall ? "74%" : "50%", transition: "height 180ms ease-out" }}>
      <div className="relative flex shrink-0 touch-none items-center pl-4 pr-1.5 pt-1.5" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerUp={(e) => {
          const by = from.current === null ? 0 : e.clientY - from.current;
          from.current = null;
          if (by < -24) setTall(true);
          else if (by > 24) (tall ? () => setTall(false) : onClose)();
        }} onPointerCancel={() => (from.current = null)}>
        <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-[#D8CEBC]" />
        <h2 className="flex-1 text-[15px] font-bold">{title}</h2>
        <button type="button" className={iconButton} aria-label={tall ? "Make the panel smaller" : "Make the panel taller"} onClick={() => setTall(!tall)}>{tall ? <ChevronDown size={19} /> : <ChevronUp size={19} />}</button>
        <button type="button" className={iconButton + " !w-auto px-3 text-[13px] font-bold !text-[#9A3B26]"} onClick={onClose}>Done</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">{children}</div>
    </aside>
  );
}

const SEEN = "studio:economics"; // set once the first film has been shown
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
      try {
        // The first time here there is a film to look at, stopped on its best picture.
        if (workspace === "economics" && !localStorage.getItem(SEEN)) {
          localStorage.setItem(SEEN, "1");
          begin(burgerFilm(), undefined, true);
        }
      } catch {} // a private window: the films are on the first screen
    })();
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  if (!projects) return <main className="flex h-dvh items-center justify-center bg-[#FAF6EE] font-semibold text-[#2B2119]">Opening your studio…</main>;
  if (!open) return <Home workspace={workspace} projects={projects} saved={saved} onOpen={(p) => { setWaiting(false); setHello(undefined); setOpen(p); }} onNew={begin} onGone={() => void refresh()} />;
  return (
    <StudioProvider key={open.id} id={open.id} first={open.storyboard} hello={hello} waiting={waiting}>
      <Editor id={open.id} onNew={begin} onHome={() => void refresh().then(() => setOpen(null))} />
    </StudioProvider>
  );
}

function Editor({ id, onHome, onNew }: { id: string; onHome: () => void; onNew: (sb: Storyboard) => void }) {
  const s = useStudio();
  const { sb, scene, layer, player } = s;
  const wide = useWide(), view = useView();
  const [tab, setTab] = useState<Tab | null>(wide ? "add" : null);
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
        live.current.say("Fetching that picture…");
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
      <button type="button" className="mb-2 min-h-10 cursor-pointer text-xs font-semibold text-[#9A3B26] hover:underline lg:min-h-0" onClick={() => s.select(scene.id, null, false)}>‹ Back to the scene</button>
      <LayerInspector key={layer.id} layer={layer} />
    </>
  ) : (
    <>
      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold">
        <Icon size={17} className="text-[#9A3B26]" /> {name} scene
        <span className="flex-1" />
        <button type="button" className={iconButton} aria-label="Move scene earlier" title="Move earlier" disabled={at === 0} onClick={() => s.reorder(scene.id, at - 1)}><ChevronLeft size={18} /></button>
        <button type="button" className={iconButton} aria-label="Move scene later" title="Move later" disabled={at === sb.scenes.length - 1} onClick={() => s.reorder(scene.id, at + 2)}><ChevronRight size={18} /></button>
      </h2>
      <SceneInspector key={scene.id} />
      <div className="border-t border-[#EBE4D6] py-3"><KeepButton scene={scene} ids={[]} /></div>
    </>
  );
  // With the keyboard up there is only room for the video and what is being typed.
  const typing = !wide && view.keyboard;
  const side = !wide && view.sideways; // a phone on its side: panels go beside the video
  return (
    <main
      className={`flex flex-col overflow-hidden bg-[#F1EBDF] text-[#1F1A15] ${wide ? "h-dvh" : "fixed inset-x-0"}`} style={{ colorScheme: "light", fontFamily: '"Studio Hanken", system-ui, sans-serif', ...(wide ? {} : { top: view.top, height: view.height }) }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => { if (!e.relatedTarget) setDropping(false); }}
      onDropCapture={() => setDropping(false)}
      onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void s.addFiles([...e.dataTransfer.files]); }}
    >
      <header className={`${typing || s.clean ? "hidden" : "flex"} items-center gap-0.5 border-b border-[#E2DACB] bg-white px-1.5 pb-1 pt-[max(0.25rem,env(safe-area-inset-top))] lg:gap-1.5 lg:px-3 lg:py-2`}>
        <button type="button" className={iconButton} aria-label="All episodes" title="All episodes" disabled={!s.saved} onClick={onHome}><ArrowLeft size={18} /></button>
        <input aria-label="Episode title" value={sb.meta.title} onChange={(e) => s.setMeta({ title: e.target.value })} style={{ fontFamily: '"Studio DM Serif", serif' }}
          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-base hover:border-[#D8CEBC] focus:border-[#B4472E] focus:outline-none sm:max-w-md lg:text-[15px]" />
        <span aria-live="polite" className="hidden items-center gap-1 text-xs text-[#6B5F50] sm:flex">{s.saved ? <><Check size={13} /> Saved</> : "Saving…"}</span>
        <span className="hidden flex-1 sm:block" />
        <select aria-label="Shape of the video" title="Shape of the video" value={sb.meta.aspectRatio} onChange={(e) => s.update((x) => withAspect(x, e.target.value as Meta["aspectRatio"]))} className="hidden cursor-pointer rounded-lg border border-[#D8CEBC] bg-white px-2 py-1.5 text-[13px] font-semibold text-[#1F1A15] focus-visible:outline-2 focus-visible:outline-[#B4472E] lg:block">
          <option value="16:9">Wide 16:9</option><option value="9:16">Tall 9:16</option><option value="1:1">Square 1:1</option>
        </select>
        <CommandsButton onClick={() => setAsking(true)} />
        <button type="button" className={iconButton + " hidden sm:inline-flex"} aria-label="Earlier versions" title="Earlier versions" onClick={() => { player.current?.pause(); setLooking(true); }}><HistoryIcon size={18} /></button>
        <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={s.undo}><Undo2 size={18} /></button>
        <button type="button" className={iconButton} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={s.redo}><Redo2 size={18} /></button>
        <button type="button" className={lime + " ml-1"} onClick={() => { player.current?.pause(); setExporting(true); }}><Clapperboard size={16} /> Export</button>
      </header>
      <div className={`flex min-h-0 flex-1 lg:flex-row ${side ? "flex-row" : "flex-col"}`}>
        <nav aria-label="Tools" className={`${typing || s.clean ? "hidden" : "flex"} ${side ? "w-16 flex-col overflow-y-auto border-r pl-[env(safe-area-inset-left)]" : "order-3 border-t pb-[env(safe-area-inset-bottom)]"} shrink-0 border-[#E2DACB] bg-white lg:order-none lg:w-[68px] lg:flex-col lg:border-r lg:border-t-0 lg:py-2`}>
          {([...(wide ? [] : ["edit"]), ...Object.keys(tabs)] as Tab[]).map((k) => {
            const { icon: I, name: n } = k === "edit" ? { icon: SlidersHorizontal, name: "Edit" } : tabs[k];
            return (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(tab === k ? null : k)}
                className={`mx-0.5 my-1 flex min-h-12 min-w-0 flex-1 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-[#B4472E] lg:m-1 lg:min-h-0 lg:min-w-14 lg:px-1 lg:flex-none lg:py-2 ${tab === k ? "bg-[#2B2119] text-white" : "text-[#6B5F50] hover:bg-[#F0E8DA]"}`}>
                <I size={19} /> {n}
              </button>
            );
          })}
        </nav>
        {s.clean ? null : wide ? Panel && <aside aria-label={tabs[tab as keyof typeof tabs].name} className="relative w-[290px] shrink-0 overflow-y-auto border-r border-[#E2DACB] bg-white p-3.5"><Panel key={tab === "media" ? asked : tab} /></aside>
          : tab && (
            <Sheet key={tab} name={tab === "edit" ? "Settings" : tabs[tab].name} title={tab === "edit" ? "Edit" : tabs[tab].name} full={typing} side={side} onClose={() => setTab(null)}>
              {tab === "edit" ? settings : Panel && <Panel key={tab === "media" ? asked : tab} />}
            </Sheet>
          )}
        <div className="order-1 flex min-h-0 min-w-0 flex-1 flex-col lg:order-none">
          <div className="relative min-h-0 flex-1 p-2 lg:p-4"><Stage /></div>
          <div className={typing ? "hidden" : `shrink-0 ${s.clean ? "h-[52px] overflow-hidden" : wide ? (tallest ? "h-[min(420px,48dvh)]" : "h-[236px]") : tab ? "" : side ? "h-[128px]" : "h-[196px]"}`}><Timeline narrow={!wide} bare={(!wide && !!tab) || s.clean} tallest={tallest} onTaller={() => setTallest(!tallest)} onOpen={setTab} onKeys={() => setHelping(true)} /></div>
        </div>
        {wide && !s.clean && <aside id="inspector" aria-label="Settings" className="relative w-[310px] shrink-0 overflow-y-auto border-l border-[#E2DACB] bg-white p-3.5">{settings}</aside>}
      </div>
      {s.notice && (
        <div role="status" className={`fixed left-1/2 top-16 z-40 w-max lg:bottom-60 lg:top-auto flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl ${s.notice.bad ? "bg-[#A8231D]" : "bg-[#2B2119]"}`}>
          {s.notice.text}
          <button type="button" className={iconButton + " !size-6 !text-white hover:!bg-white/20"} aria-label="Dismiss" onClick={s.hush}><X size={14} /></button>
        </div>
      )}
      {dropping && <div className="pointer-events-none fixed inset-0 z-30 flex items-start justify-center border-4 border-dashed border-[#B4472E] pt-20"><span className={button + " !border-[#B4472E] !text-base shadow-xl"}>Drop to add it to your episode</span></div>}
      {s.snipping && <Scissors of={s.snipping} />}
      {helping && <Keys onClose={() => setHelping(false)} />}
      {s.clean && <button type="button" className={button + " fixed right-3 top-3 z-40 shadow-lg"} onClick={() => s.setClean(false)}><X size={14} /> Back to editing</button>}
      {asking && <Commands outside={outside} onClose={() => setAsking(false)} />}
      {looking && <History project={id} onClose={() => setLooking(false)} />}
      <NarratorDesk />
      {exporting && <ExportDialog onNew={onNew} onClose={() => setExporting(false)} />}
    </main>
  );
}
