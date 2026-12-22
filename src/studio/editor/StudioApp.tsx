"use client";
// Sinon Story Studio: storyboard editor on the left, live preview and export
// on the right. The storyboard is the only state that matters; the scene list
// and the JSON tab are two views of it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import {
  ChartLine, ChevronDown, ChevronRight, Copy, Download, FilePlay, Globe2, MoveDown, MoveUp, Music, Plus, RectangleHorizontal, RectangleVertical, Trash2, Upload, X,
} from "lucide-react";
import {
  blankScene, demoStoryboard, parseStoryboard, readStoryboard, sceneFrames, sceneStarts, totalFrames, withAspect, type Meta, type Scene, type SceneType, type Storyboard,
} from "../schema";
import { addUpload, isMissing } from "../media";
import { loadWorld } from "../geo";
import { download, loadStudioFonts, slug } from "../exportVideo";
import { VideoComposition } from "../VideoComposition";
import { button, CheckField, FileButton, iconButton, SelectField, TextField } from "./fields";
import { SceneForm } from "./SceneForm";
import { ExportPanel } from "./ExportPanel";

const STORE = "storystudio:v1";
const kinds: Record<SceneType, { name: string; icon: typeof Globe2 }> = {
  map: { name: "Map", icon: Globe2 },
  framedClip: { name: "Framed clip", icon: FilePlay },
  dataCallout: { name: "Data callout", icon: ChartLine },
};

function restore(): Storyboard {
  try {
    const res = parseStoryboard(JSON.parse(localStorage.getItem(STORE) ?? "null"));
    if (res.ok) return res.storyboard;
  } catch {}
  return demoStoryboard;
}

const titleOf = (s: Scene) =>
  (s.type === "framedClip" ? s.caption || s.sourceLabel : s.headline) || s.narrationText || kinds[s.type].name;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export default function StudioApp() {
  const [storyboard, setStoryboard] = useState(restore);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"scenes" | "json">("scenes");
  // Text being typed in the JSON tab; null shows the storyboard itself.
  const [draft, setDraft] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ text: string; undo?: Storyboard } | null>(null);
  const [voiceLength, setVoiceLength] = useState<{ url: string; seconds: number } | null>(null);
  const [current, setCurrent] = useState(0);
  const player = useRef<PlayerRef>(null);

  const { meta, scenes } = storyboard;
  const frames = totalFrames(storyboard);
  const seconds = frames / meta.fps;
  const starts = useMemo(() => sceneStarts(storyboard), [storyboard]);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORE, JSON.stringify(storyboard));
      } catch {} // private browsing or a full disk: Export JSON still works
    }, 300);
    return () => clearTimeout(t);
  }, [storyboard]);
  useEffect(() => {
    // Lets scripts/studio-shot.mjs seek to an exact frame. Development only.
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __studioPlayer: player });
    void loadStudioFonts();
    void Promise.allSettled([loadWorld("110m"), loadWorld("50m")]);
  }, []);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onFrame = (e: { detail: { frame: number } }) => {
      let i = starts.length - 1;
      while (i > 0 && starts[i] > e.detail.frame) i--;
      setCurrent(i);
    };
    p.addEventListener("frameupdate", onFrame);
    return () => p.removeEventListener("frameupdate", onFrame);
  }, [starts]);

  const commit = useCallback((next: Storyboard) => {
    setStoryboard(next);
    setDraft(null);
    setErrors([]);
  }, []);
  const setMeta = (p: Partial<Meta>) => commit({ ...storyboard, meta: { ...meta, ...p } });
  const setScenes = (next: Scene[]) => commit({ ...storyboard, scenes: next });
  const setScene = (s: Scene) => setScenes(scenes.map((x) => (x.id === s.id ? s : x)));

  // Show a scene after its entrance has finished, unless the video is playing.
  function select(i: number, open = true) {
    if (open) setSelected((id) => (id === scenes[i].id ? null : scenes[i].id));
    const p = player.current;
    p?.seekTo(starts[i] + (p.isPlaying() ? 0 : Math.floor(sceneFrames(scenes[i], meta.fps) * 0.7)));
  }
  function add(type: SceneType) {
    const s = blankScene(type);
    setScenes([...scenes, s]);
    setSelected(s.id);
    setTimeout(() => player.current?.seekTo(frames + Math.floor(sceneFrames(s, meta.fps) * 0.7)), 60);
  }
  function duplicate(i: number) {
    const s = { ...structuredClone(scenes[i]), id: blankScene(scenes[i].type).id };
    setScenes([...scenes.slice(0, i + 1), s, ...scenes.slice(i + 1)]);
    setSelected(s.id);
  }
  function move(i: number, by: number) {
    const next = [...scenes];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setScenes(next);
  }
  function remove(i: number) {
    setNotice({ text: "Scene deleted.", undo: storyboard });
    setScenes(scenes.filter((_, j) => j !== i));
  }
  function editJson(text: string) {
    setDraft(text);
    const res = readStoryboard(text);
    setErrors(res.ok ? [] : res.errors);
    if (res.ok) setStoryboard(res.storyboard);
  }
  async function importJson(file: File) {
    const res = readStoryboard(await file.text());
    if (!res.ok) return setNotice({ text: `${file.name} was not imported. ${res.errors[0]}` });
    setNotice({ text: `Imported ${file.name}.`, undo: storyboard });
    commit(res.storyboard);
    setSelected(null);
  }

  const jsonText = draft ?? JSON.stringify(storyboard, null, 2);
  const voice = meta.voiceoverUrl;
  const portrait = meta.aspectRatio === "9:16";
  const inputProps = useMemo(() => ({ storyboard }), [storyboard]);
  const tabClass = (on: boolean) =>
    `flex-1 border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-amber-500 ${on ? "border-amber-500 text-slate-50" : "border-transparent text-slate-400 hover:text-slate-200"}`;

  return (
    <main className="flex min-h-dvh flex-col bg-slate-950 text-slate-100 lg:h-dvh lg:flex-row">
      <section aria-label="Editor" className="order-2 flex min-h-0 w-full flex-col border-slate-800 bg-slate-900/60 lg:order-1 lg:w-[420px] lg:shrink-0 lg:border-r">
        <header className="space-y-3 p-4 pb-3">
          <h1 className="font-display text-xl font-semibold">Sinon Story Studio</h1>
          <div className="flex flex-wrap gap-2">
            <FileButton label="Import JSON" accept="application/json,.json,.txt" onFile={importJson}>
              <Upload size={14} /> Import
            </FileButton>
            <button type="button" className={button} onClick={() => download(new Blob([JSON.stringify(storyboard, null, 2)], { type: "application/json" }), `${slug(meta.title)}.json`)}>
              <Download size={14} /> Export JSON
            </button>
            <button type="button" className={button} aria-label={`Switch to ${portrait ? "16:9" : "9:16"}`} onClick={() => commit(withAspect(storyboard, portrait ? "16:9" : "9:16"))}>
              {portrait ? <RectangleVertical size={14} /> : <RectangleHorizontal size={14} />} {meta.aspectRatio}
            </button>
          </div>
        </header>
        <div role="tablist" className="flex border-b border-slate-800 px-2">
          <button type="button" role="tab" aria-selected={tab === "scenes"} className={tabClass(tab === "scenes")} onClick={() => setTab("scenes")}>
            Scenes
          </button>
          <button type="button" role="tab" aria-selected={tab === "json"} className={tabClass(tab === "json")} onClick={() => setTab("json")}>
            JSON
          </button>
        </div>
        {notice && (
          <div role="status" className="flex items-center gap-2 border-b border-slate-800 bg-slate-800/70 px-4 py-2 text-sm">
            <span className="min-w-0 flex-1">{notice.text}</span>
            {notice.undo && (
              <button type="button" className="font-semibold text-amber-400 hover:text-amber-300" onClick={() => { commit(notice.undo!); setNotice(null); }}>
                Undo
              </button>
            )}
            <button type="button" className={iconButton} aria-label="Dismiss" onClick={() => setNotice(null)}>
              <X size={16} />
            </button>
          </div>
        )}
        {tab === "json" ? (
          <div role="tabpanel" className="flex min-h-[60dvh] flex-1 flex-col gap-2 p-4 lg:min-h-0">
            <textarea
              aria-label="Storyboard JSON"
              aria-invalid={errors.length > 0}
              spellCheck={false}
              value={jsonText}
              onChange={(e) => editJson(e.target.value)}
              className={`min-h-0 flex-1 resize-none rounded-md border bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none focus:ring-1 ${errors.length ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-amber-500 focus:ring-amber-500"}`}
            />
            {errors.length > 0 ? (
              <div role="alert" className="text-sm text-red-300">
                <p>The preview keeps the last working version until this is fixed:</p>
                <ul className="mt-1 list-disc pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Paste a script here and the preview updates straight away.</p>
            )}
          </div>
        ) : (
          <div role="tabpanel" className="min-h-0 flex-1 space-y-4 p-4 lg:overflow-y-auto">
            <section aria-label="Episode" className="space-y-3">
              <TextField label="Episode title" value={meta.title} onChange={(title) => setMeta({ title })} />
              <div className="flex items-end gap-4">
                <SelectField label="Map land" value={meta.landStyle} options={[["charcoal", "Charcoal"], ["parchment", "Parchment"]]} onChange={(landStyle) => setMeta({ landStyle })} />
                <div className="flex-1 pb-1.5">
                  <CheckField label="Show narration" checked={meta.showCaptions} onChange={(showCaptions) => setMeta({ showCaptions })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <FileButton label="Upload voiceover" accept="audio/*,.mp3,.wav" onFile={(f) => setMeta({ voiceoverUrl: addUpload(f), voiceoverName: f.name })}>
                  <Music size={14} /> {voice ? "Replace voiceover" : "Upload voiceover"}
                </FileButton>
                {voice && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{meta.voiceoverName ?? voice}</span>
                    <button type="button" className={iconButton} aria-label="Remove voiceover" onClick={() => setMeta({ voiceoverUrl: undefined, voiceoverName: undefined })}>
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
              {isMissing(voice) && <p className="text-xs text-amber-400">Uploads last until the tab closes. Upload {meta.voiceoverName ?? "the voiceover"} again to use it.</p>}
              {voice && !isMissing(voice) && (
                <>
                  <audio className="hidden" preload="metadata" src={voice} onLoadedMetadata={(e) => setVoiceLength({ url: voice, seconds: e.currentTarget.duration })} />
                  {voiceLength?.url === voice && Number.isFinite(voiceLength.seconds) && (
                    <p className={`text-xs ${voiceLength.seconds > seconds + 0.5 ? "text-amber-400" : "text-slate-400"}`}>
                      Voiceover {clock(voiceLength.seconds)}, scenes {clock(seconds)}.
                      {voiceLength.seconds > seconds + 0.5 && " The end of the voiceover will be cut off."}
                    </p>
                  )}
                </>
              )}
            </section>
            <ol aria-label="Scenes" className="space-y-2">
              {scenes.map((s, i) => {
                const { icon: Icon, name } = kinds[s.type];
                const open = selected === s.id;
                return (
                  <li key={s.id} className={`rounded-lg border bg-slate-900 ${open ? "border-amber-500/70" : "border-slate-700"}`}>
                    <button type="button" aria-expanded={open} onClick={() => select(i)} className="flex w-full items-center gap-2.5 rounded-lg px-3 pb-1 pt-2.5 text-left focus-visible:outline-2 focus-visible:outline-amber-500">
                      <Icon size={18} className="shrink-0 text-amber-500" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{titleOf(s)}</span>
                      {open ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                    </button>
                    <div className="flex items-center pb-1 pl-10 pr-1.5">
                      <span className="flex-1 text-xs text-slate-400">{name}, {s.durationInSeconds} s</span>
                      <button type="button" className={iconButton} disabled={i === 0} aria-label={`Move scene ${i + 1} up`} onClick={() => move(i, -1)}><MoveUp size={15} /></button>
                      <button type="button" className={iconButton} disabled={i === scenes.length - 1} aria-label={`Move scene ${i + 1} down`} onClick={() => move(i, 1)}><MoveDown size={15} /></button>
                      <button type="button" className={iconButton} aria-label={`Duplicate scene ${i + 1}`} onClick={() => duplicate(i)}><Copy size={15} /></button>
                      <button type="button" className={iconButton} disabled={scenes.length === 1} aria-label={`Delete scene ${i + 1}`} onClick={() => remove(i)}><Trash2 size={15} /></button>
                    </div>
                    {open && <SceneForm key={s.id} scene={s} onChange={setScene} />}
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(kinds) as SceneType[]).map((t) => (
                <button key={t} type="button" className={button} onClick={() => add(t)}>
                  <Plus size={14} /> {kinds[t].name}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="text-xs text-slate-400 underline hover:text-slate-200"
              onClick={() => {
                setNotice({ text: "Demo episode loaded.", undo: storyboard });
                commit(demoStoryboard);
                setSelected(null);
              }}
            >
              Load the demo episode
            </button>
          </div>
        )}
      </section>

      <section aria-label="Preview" className="order-1 flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3 lg:order-2 lg:p-5">
        {/* The box is measured with container units, so the player always fits it. */}
        <div className="relative h-[56dvh] min-h-0 lg:h-auto lg:flex-1" style={{ containerType: "size" }}>
          <div className="absolute inset-0 flex items-center justify-center">
            <Player
              ref={player}
              component={VideoComposition}
              inputProps={inputProps}
              durationInFrames={frames}
              fps={meta.fps}
              compositionWidth={meta.width}
              compositionHeight={meta.height}
              controls
              alwaysShowControls={false}
              initialFrame={Math.min(frames - 1, Math.floor(sceneFrames(scenes[0], meta.fps) * 0.7))}
              errorFallback={({ error }) => <div style={{ padding: 40, color: "#FCA5A5", fontSize: 32 }}>This scene could not be drawn: {error.message}</div>}
              style={{
                width: `min(100cqw, 100cqh * ${meta.width / meta.height})`,
                aspectRatio: `${meta.width} / ${meta.height}`,
                borderRadius: 10,
                overflow: "hidden",
                boxShadow: "0 0 0 1px #334155",
              }}
            />
          </div>
        </div>
        <nav aria-label="Jump to scene" className="flex gap-1">
          {scenes.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={i === current}
              title={titleOf(s)}
              onClick={() => select(i, false)}
              style={{ flexGrow: s.durationInSeconds, flexBasis: 0 }}
              className={`min-w-6 truncate rounded px-2 py-1.5 text-left text-xs focus-visible:outline-2 focus-visible:outline-amber-500 ${i === current ? "bg-amber-500 font-semibold text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`}
            >
              {i + 1}. {titleOf(s)}
            </button>
          ))}
        </nav>
        <ExportPanel storyboard={storyboard} onStart={() => player.current?.pause()} />
      </section>
    </main>
  );
}
