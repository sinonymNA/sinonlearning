"use client";
// Sinon Story Studio. The home screen picks an episode; the editor shows it as
// a video you can take hold of, with a timeline under it.
import { useEffect, useRef, useState } from "react";
import { GraduationCap, ArrowLeft, Braces, Check, Clapperboard, Image as ImageIcon, Palette, Plus, Redo2, ScrollText, Undo2, Volume2, X } from "lucide-react";
import { newId, parseStoryboard, type Storyboard } from "../schema";
import { loadWorld } from "../geo";
import { loadStudioFonts } from "../exportVideo";
import { listProjects, openLibrary, saveProject, useLibrary, type Project } from "../media";
import { button, iconButton, lime } from "./fields";
import { LayerInspector, SceneInspector } from "./forms";
import { CoachPanel, AddPanel, JsonPanel, MediaPanel, ScriptPanel, SoundPanel, StylePanel } from "./panels";
import { ExportDialog } from "./ExportPanel";
import { Home } from "./Home";
import { Stage } from "./Stage";
import { kinds, Timeline } from "./Timeline";
import { StudioProvider, useStudio } from "./store";

const OLD = "storystudio:v1"; // where the first version kept its one episode

const tabs = {
  add: { name: "Add", icon: Plus, panel: AddPanel },
  script: { name: "Script", icon: ScrollText, panel: ScriptPanel },
  media: { name: "Media", icon: ImageIcon, panel: MediaPanel },
  style: { name: "Style", icon: Palette, panel: StylePanel },
  sound: { name: "Sound", icon: Volume2, panel: SoundPanel },
  coach: { name: "Coach", icon: GraduationCap, panel: CoachPanel },
  json: { name: "Code", icon: Braces, panel: JsonPanel },
};

export default function StudioApp() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const [saved, setSaved] = useState(true);
  const refresh = () => listProjects().then((list) => setProjects(list), () => setProjects([]));
  useEffect(() => {
    void (async () => {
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
  }, []);
  function begin(storyboard: Storyboard) {
    const p: Project = { id: newId("episode"), updated: Date.now(), storyboard };
    saveProject(p).catch(() => setSaved(false));
    setOpen(p);
  }
  if (!projects) return <main className="flex h-dvh items-center justify-center bg-[#F3FAF5] font-semibold text-[#0B3D2C]">Opening your studio…</main>;
  if (!open) return <Home projects={projects} saved={saved} onOpen={setOpen} onNew={begin} onGone={() => void refresh()} />;
  return (
    <StudioProvider key={open.id} id={open.id} first={open.storyboard}>
      <Editor onHome={() => void refresh().then(() => setOpen(null))} />
    </StudioProvider>
  );
}

function Editor({ onHome }: { onHome: () => void }) {
  const s = useStudio();
  const { sb, scene, layer, player } = s;
  const [tab, setTab] = useState<keyof typeof tabs | null>("add");
  const [exporting, setExporting] = useState(false);
  const [dropping, setDropping] = useState(false);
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
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      const button = e.target instanceof HTMLElement && !!e.target.closest("button, summary, a");
      const nudge = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (mod && k === "z") (e.shiftKey ? x.redo : x.undo)();
      else if (mod && k === "y") x.redo();
      else if (mod && k === "d") x.duplicate();
      else if (mod || (e.altKey && nudge)) return;
      else if (k === " " && !button) p?.toggle();
      else if (k === "delete" || k === "backspace") x.remove();
      else if (k === "escape") x.select(x.scene.id, null, false);
      else if (k === "s") x.split();
      else if (nudge && x.layer) {
        const by = e.shiftKey ? 0.05 : 0.005;
        x.setLayer({ x: Math.round((x.layer.x + nudge[0] * by) * 1000) / 1000, y: Math.round((x.layer.y + nudge[1] * by) * 1000) / 1000 }, "nudge");
      } else if (nudge && nudge[0] && p && !(e.target instanceof HTMLInputElement)) p.seekTo(Math.max(0, p.getCurrentFrame() + nudge[0] * (e.shiftKey ? 30 : 1)));
      else return;
      e.preventDefault();
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (!files.length) return;
      e.preventDefault();
      void live.current.addFiles(files);
    };
    addEventListener("keydown", key);
    addEventListener("paste", paste);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("paste", paste);
    };
  }, []);

  const Panel = tab && tabs[tab].panel;
  const { icon: Icon, name } = kinds[scene.type];
  return (
    <main
      className="flex min-h-dvh flex-col bg-[#EAF5EE] text-[#0B2E21] lg:h-dvh lg:overflow-hidden" style={{ colorScheme: "light", fontFamily: '"Studio Hanken", system-ui, sans-serif' }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => { if (!e.relatedTarget) setDropping(false); }}
      onDropCapture={() => setDropping(false)}
      onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void s.addFiles([...e.dataTransfer.files]); }}
    >
      <header className="flex items-center gap-1.5 border-b border-[#D5E8DC] bg-white px-3 py-2">
        <button type="button" className={iconButton} aria-label="All episodes" title="All episodes" disabled={!s.saved} onClick={onHome}><ArrowLeft size={18} /></button>
        <input aria-label="Episode title" value={sb.meta.title} onChange={(e) => s.setMeta({ title: e.target.value })} style={{ fontFamily: '"Studio Dela", sans-serif' }}
          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-[15px] hover:border-[#CFE3D7] focus:border-[#0E9F5E] focus:outline-none sm:max-w-md" />
        <span aria-live="polite" className="hidden items-center gap-1 text-xs text-[#4F6F61] sm:flex">{s.saved ? <><Check size={13} /> Saved</> : "Saving…"}</span>
        <span className="hidden flex-1 lg:block" />
        <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={s.undo}><Undo2 size={18} /></button>
        <button type="button" className={iconButton} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={s.redo}><Redo2 size={18} /></button>
        <button type="button" className={lime + " ml-1"} onClick={() => { player.current?.pause(); setExporting(true); }}><Clapperboard size={16} /> Export</button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav aria-label="Tools" className="order-2 flex shrink-0 overflow-x-auto border-[#D5E8DC] bg-white lg:order-none lg:w-[68px] lg:flex-col lg:border-r lg:py-2">
          {(Object.keys(tabs) as (keyof typeof tabs)[]).map((k) => {
            const { icon: I, name: n } = tabs[k];
            return (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(tab === k ? null : k)}
                className={`m-1 flex min-w-14 flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-[#0E9F5E] lg:flex-none ${tab === k ? "bg-[#0B3D2C] text-white" : "text-[#4F6F61] hover:bg-[#E3F3EA]"}`}>
                <I size={19} /> {n}
              </button>
            );
          })}
        </nav>
        {Panel && <aside aria-label={tabs[tab].name} className="relative order-3 shrink-0 overflow-y-auto border-[#D5E8DC] bg-white p-3.5 lg:order-none lg:w-[290px] lg:border-r"><Panel /></aside>}
        <div className="order-1 flex min-h-0 min-w-0 flex-1 flex-col lg:order-none">
          <div className="relative h-[46dvh] min-h-0 p-3 lg:h-auto lg:flex-1 lg:p-4"><Stage /></div>
          <div className="h-[236px] shrink-0"><Timeline /></div>
        </div>
        <aside id="inspector" aria-label="Settings" className="relative order-4 shrink-0 overflow-y-auto border-[#D5E8DC] bg-white p-3.5 lg:order-none lg:w-[310px] lg:border-l">
          {layer ? (
            <>
              <button type="button" className="mb-2 cursor-pointer text-xs font-semibold text-[#0E7A49] hover:underline" onClick={() => s.select(scene.id, null, false)}>‹ Back to the scene</button>
              <LayerInspector key={layer.id} layer={layer} />
            </>
          ) : (
            <>
              <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold"><Icon size={17} className="text-[#0E7A49]" /> {name} scene</h2>
              <SceneInspector key={scene.id} />
            </>
          )}
        </aside>
      </div>
      {s.notice && (
        <div role="status" className={`fixed bottom-60 left-1/2 z-40 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl ${s.notice.bad ? "bg-[#A8231D]" : "bg-[#0B3D2C]"}`}>
          {s.notice.text}
          <button type="button" className={iconButton + " !size-6 !text-white hover:!bg-white/20"} aria-label="Dismiss" onClick={s.hush}><X size={14} /></button>
        </div>
      )}
      {dropping && <div className="pointer-events-none fixed inset-0 z-30 flex items-start justify-center border-4 border-dashed border-[#0E9F5E] pt-20"><span className={button + " !border-[#0E9F5E] !text-base shadow-xl"}>Drop to add it to your episode</span></div>}
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </main>
  );
}
