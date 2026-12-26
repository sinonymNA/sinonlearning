// The narrator: pick or mix a voice, teach it names, and have it read. It
// never touches a scene somebody recorded.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, Check, Download, Pause, Play, Plus, Square, Trash2, X } from "lucide-react";
import { addMedia, refOf } from "../media";
import { fitTake } from "../moments";
import { isStale, madeFrom, readerIds, readers, readingOf, unread, type ReaderId } from "../readers";
import { knownIn, soundsOf } from "../say";
import type { Scene } from "../schema";
import { button, CheckField, iconButton, lime, note, primary, SelectField, SliderField, TextField, tile, warn } from "./fields";
import { canBest, forget, look, openNarrator, readAloud, set, SIZE, stop, useNarrator, wake, wantBest, wantsBest } from "./reading";
import { useStudio } from "./store";

const about = (id: ReaderId) => `${readers[id].from}, ${readers[id].pitch.toLowerCase()}`;
const pick = (id: ReaderId) => [id, `${readers[id].name} (${about(id)})`] as const;
// Stopping is not a mistake. The rest is said in the window: it covers the page's own notices.
const complain = (e: unknown) => (e as Error).name !== "AbortError" && set({ error: (e as Error).message });

let start: (scenes: string[], fetch?: boolean) => void = () => {};
// Has the narrator read these scenes. Without the voice, shows how to get it, or
// just gets it (`fetch`) where the page has already said that it will.
export const readScenes = (scenes: string[], fetch = false) => start(scenes, fetch);

// Always there while an episode is open, so that reading goes on with the
// window closed.
export function NarratorDesk() {
  const s = useStudio(), n = useNarrator();
  const now = useRef(s);
  useEffect(() => {
    now.current = s;
  });
  const run = useCallback(async (ids: string[], fetch = false) => {
    if (!ids.length) return;
    if (!(await look()) && !fetch) return openNarrator();
    let done = 0;
    try {
      for (const id of ids) {
        const { sb } = now.current, scene = sb.scenes.find((x) => x.id === id);
        if (!scene?.narrationText.trim()) continue;
        set({ job: { scene: id, done, all: ids.length, part: 0 } });
        const voiceBy = madeFrom(scene, sb.meta), was = scene.voiceUrl;
        const take = await readAloud(scene.narrationText, readingOf(scene, sb.meta), sb.meta.sayAs, (part) => set({ job: { scene: id, done, all: ids.length, part } }));
        const m = await addMedia(take.blob, `Narrator, ${scene.narrationText.trim().split(/\s+/).slice(0, 5).join(" ").replace(/[^\p{L}\p{N} ]/gu, "")}.wav`);
        now.current.update((x) => ({ ...x, scenes: x.scenes.map((y) => (y.id !== id || y.voiceUrl !== was ? y : { ...fitTake(y, refOf(m), take.seconds, take.speech.length ? take.speech : undefined).scene, voiceBy })) }));
        done++;
        await new Promise((ok) => setTimeout(ok, 30)); // the next one starts from this edit
      }
      if (done > 1) now.current.say(`${done} scenes read. Each is as long as its reading, and things appear on their words.`);
    } catch (e) {
      complain(e);
      if ((e as Error).name !== "AbortError") now.current.say((e as Error).message, true);
    }
    set({ job: null });
  }, []);
  useEffect(() => {
    start = (ids, fetch) => void run(ids, fetch);
    return () => {
      start = () => {};
      stop();
      set({ job: null, open: false });
    };
  }, [run]);
  return (
    <>
      {n.open && <Narrator />}
      {!n.open && n.job && (
        <div role="status" className="fixed bottom-60 right-4 z-30 flex items-center gap-3 rounded-xl bg-[var(--strong)] px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl">
          <Working /> <button type="button" className={button} onClick={stop}><Square size={12} fill="currentColor" /> Stop</button>
        </div>
      )}
    </>
  );
}
function Working() {
  const { job, waking, stored, loaded, total } = useNarrator();
  return job && <span>{waking ? (stored === false && total ? `Getting the voice, ${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB` : "Waking the voice…") : `Reading ${job.all > 1 ? `scene ${job.done + 1} of ${job.all}` : "this scene"}, ${Math.round(job.part * 100)}%`}</span>;
}

// One sound at a time, played from here.
function usePlayer() {
  const [on, setOn] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null), url = useRef("");
  const hush = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
    setOn(null);
  }, []);
  useEffect(() => hush, [hush]);
  function play(key: string, from: string | Blob) {
    hush();
    const src = typeof from === "string" ? from : (url.current = URL.createObjectURL(from)), a = new Audio(src);
    audio.current = a;
    a.onended = a.onerror = () => audio.current === a && hush();
    setOn(key);
    void a.play().catch(() => audio.current === a && hush());
  }
  return { on, play, hush };
}

function Narrator() {
  const { sb, scene, setMeta } = useStudio();
  const n = useNarrator(), { meta } = sb, voice = meta.narrator;
  const { on, play, hush } = usePlayer();
  const [busy, setBusy] = useState<string | null>(null);
  const [gpu, setGpu] = useState(false);
  const [word, setWord] = useState(""), [how, setHow] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    void canBest().then(setGpu);
  }, []);
  const change = (more: Partial<typeof voice>) => {
    hush();
    setMeta({ narrator: { ...voice, ...more } });
  };
  const all = sb.scenes.map((s) => s.narrationText).join("\n");
  const known = useMemo(() => knownIn(all, meta.sayAs), [all, meta.sayAs]);
  const todo = unread(sb.scenes, meta), mine = sb.scenes.filter((s) => s.voiceUrl && !s.voiceBy).length, told = sb.scenes.filter((s) => s.narrationText.trim()).length;
  const working = !!n.job || n.waking || !!busy;
  async function hear(key: string, text: string, sayAs = meta.sayAs) {
    if (on === key) return hush();
    setBusy(key);
    try {
      play(key, (await readAloud(text, readingOf(null, meta), sayAs)).blob);
    } catch (e) {
      complain(e);
    }
    setBusy(null);
  }
  const first = (scene.narrationText.trim() || sb.scenes.find((s) => s.narrationText.trim())?.narrationText || "In 1066, two men both said they were king of England. Only one of them would see Christmas.").split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
  const bad = how.trim() !== "" && !soundsOf(how);
  const add = () => {
    setMeta({ sayAs: [...meta.sayAs.filter((x) => x.word.toLowerCase() !== word.trim().toLowerCase()), { word: word.trim(), say: how.trim() }] });
    setWord("");
    setHow("");
  };
  return (
    <dialog ref={dialog} aria-label="Narrator" onClose={() => openNarrator(false)} onClick={(e) => e.target === e.currentTarget && openNarrator(false)}
      className="m-auto max-h-[92dvh] w-[min(720px,96vw)] overflow-hidden rounded-2xl bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[var(--strong)]/45">
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-lg font-bold">Narrator</h2>
          <button type="button" className={iconButton} aria-label="Close the narrator" onClick={() => openNarrator(false)}><X size={18} /></button>
        </div>
        <p className={note + " px-5 pb-3"}>A free computer voice (an AI model) that runs in this browser. Your script is never sent anywhere. Your own voice still beats it: use this to get the timing right, then record over it, or keep it.</p>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto border-t border-[var(--line)] px-5 py-4">
          <div role="radiogroup" aria-label="Voice" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {readerIds.map((id) => (
              <div key={id} className={`flex items-center gap-1 rounded-xl border p-1.5 ${voice.voice === id ? "border-[var(--act)] bg-[var(--tint)]" : "border-[var(--line)] bg-[var(--paper)]"}`}>
                <button type="button" className={iconButton} aria-label={on === id ? "Stop" : `Hear ${readers[id].name}`} onClick={() => (on === id ? hush() : play(id, `/studio/voices/${id}.mp3`))}>{on === id ? <Pause size={16} /> : <Play size={16} />}</button>
                <button type="button" role="radio" aria-checked={voice.voice === id} className="min-h-11 min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[var(--act)]" onClick={() => change({ voice: id, ...(voice.blend === id ? { blend: undefined } : {}) })}>
                  <span className="block text-[13px] font-bold">{readers[id].name}</span>
                  <span className="block text-[11px] leading-tight text-[var(--ink-2)]">{readers[id].about ?? about(id)}</span>
                </button>
              </div>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Mix in a second voice" value={voice.blend ?? ("none" as string)} options={[["none", "None"], ...readerIds.filter((id) => id !== voice.voice).map(pick)]} onChange={(v) => change({ blend: v === "none" ? undefined : (v as ReaderId) })} />
            {voice.blend ? <SliderField label={`How much ${readers[voice.blend].name}`} min={0.1} max={0.9} step={0.05} value={voice.mix} show={(v) => `${Math.round(v * 100)}%`} onChange={(mix) => change({ mix })} /> : <p className={note + " self-end"}>Two voices make a new one that is only yours.</p>}
            <SliderField label="Pace" min={0.7} max={1.3} step={0.05} value={voice.pace} show={(v) => `${Math.round(v * 100)}%`} onChange={(pace) => change({ pace })} />
            <SliderField label="Pauses" min={0.4} max={2} step={0.1} value={voice.rest} show={(v) => `${Math.round(v * 100)}%`} onChange={(rest) => change({ rest })} />
          </div>
          <div>
            <h3 className="mb-1 text-[13px] font-bold">How names are said</h3>
            <p className={note + " mb-2"}>Years, kings and over 150 names from history are already known. Add your own the way a textbook does, with the loud part in capitals.</p>
            {known.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-1.5">
                {known.map((k) => {
                  const own = meta.sayAs.some((x) => x.word === k.word), key = "say:" + k.word;
                  return (
                    <li key={k.word} className="flex items-center rounded-lg bg-[var(--sunk-2)] pl-2.5 text-xs">
                      <b className="mr-1.5">{k.word}</b> {k.say}
                      {n.stored && <button type="button" className={iconButton + " lg:!size-7"} aria-label={`Hear ${k.word}`} disabled={working} onClick={() => void hear(key, k.word)}>{on === key ? <Pause size={12} /> : <Play size={12} />}</button>}
                      {own ? <button type="button" className={iconButton + " lg:!size-7"} aria-label={`Forget how to say ${k.word}`} onClick={() => setMeta({ sayAs: meta.sayAs.filter((x) => x.word !== k.word) })}><Trash2 size={12} /></button> : !n.stored && <span className="w-2.5" />}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <TextField label="Name" value={word} placeholder="Tokugawa" onChange={setWord} />
              <TextField label="Said" value={how} placeholder="toh-koo-GAH-wuh" onChange={setHow} />
              {n.stored && <button type="button" className={button} disabled={!how.trim() || working} onClick={() => void hear("new", word.trim() || "name", [{ word: word.trim() || "name", say: how }])}><Play size={14} /> Hear it</button>}
              <button type="button" className={button} disabled={!word.trim() || !how.trim()} onClick={add}><Plus size={14} /> Add</button>
            </div>
            {bad && <p className={note + " mt-1"}>That will be read as ordinary words. For exact sounds, use syllables like GAH, koh, eye, uh.</p>}
          </div>
        </div>
        <div className="space-y-2.5 border-t border-[var(--line)] bg-[var(--sunk)] px-5 py-4">
          {n.error && <p role="alert" className={warn}>{n.error}</p>}
          {(n.waking || n.job) && (
            <div className="flex items-center gap-3 text-[13px] font-semibold" role="status">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--line)]"><div className="h-full bg-[var(--act)] transition-[width]" style={{ width: `${100 * (n.waking ? (n.total ? n.loaded / n.total : 0.03) : n.job ? (n.job.done + n.job.part) / n.job.all : 0)}%` }} /></div>
              {n.waking ? (n.stored ? "Waking the voice…" : `Fetching, ${Math.round(n.loaded / 1e6)} of ${Math.round(n.total / 1e6)} MB`) : <Working />}
              <button type="button" className={button} onClick={stop}><Square size={12} fill="currentColor" /> Stop</button>
            </div>
          )}
          {n.stored === false && !n.waking ? (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={lime} onClick={() => void wake().catch(complain)}><Download size={15} /> Get the voice</button>
              <p className={note + " min-w-52 flex-1"}>{wantsBest() ? SIZE.best : SIZE.small}, once, from Hugging Face. After that it works with no internet.</p>
            </div>
          ) : n.stored && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={button} disabled={working} onClick={() => void hear("mine", first)}>{on === "mine" ? <Pause size={14} /> : <Play size={14} />} {busy === "mine" ? "One moment…" : on === "mine" ? "Stop" : "Hear my script"}</button>
              <button type="button" className={primary} disabled={working || !todo.length} onClick={() => { hush(); readScenes(todo.map((s) => s.id)); }}><AudioLines size={15} /> {todo.length ? `Read ${todo.length} scene${todo.length > 1 ? "s" : ""}` : told ? "Everything is read" : "Write a script first"}</button>
              {mine > 0 && <span className={note + " flex items-center gap-1"}><Check size={13} /> {mine} with your own voice stay{mine > 1 ? "" : "s"} as {mine > 1 ? "they are" : "it is"}</span>}
              <span className="flex-1" />
              <button type="button" className="min-h-10 cursor-pointer text-xs font-semibold text-[var(--ink-2)] underline lg:min-h-0" disabled={working} onClick={() => void forget()}>Remove the voice</button>
            </div>
          )}
          {gpu && <CheckField label={`Finest sound, made on your graphics card (${SIZE.best})`} checked={wantsBest()} onChange={(v) => { wantBest(v); setGpu(true); }} />}
        </div>
      </div>
    </dialog>
  );
}

// In a scene's own settings.
export function ReadIt({ scene }: { scene: Scene }) {
  const { player } = useStudio(), n = useNarrator();
  const here = n.job?.scene === scene.id;
  return (
    <button type="button" className={button} disabled={!here && (!!n.job || !scene.narrationText.trim())} onClick={() => { if (here) return stop(); player.current?.pause(); readScenes([scene.id]); }}>
      {here ? <><Square size={12} fill="currentColor" /> {n.waking ? "Waking…" : `${Math.round(n.job!.part * 100)}%, stop`}</> : <><AudioLines size={14} /> {scene.voiceBy ? "Read again" : "Read it for me"}</>}
    </button>
  );
}
export function ReadNotes({ scene }: { scene: Scene }) {
  const { sb, setScene } = useStudio(), n = useNarrator();
  if (!scene.voiceBy || !scene.voiceUrl) return null;
  return (
    <>
      {isStale(scene, sb.meta) && n.job?.scene !== scene.id && <p className={warn}>The words or the voice have changed since this was read. <button type="button" className="min-h-10 cursor-pointer font-bold underline lg:min-h-0" onClick={() => readScenes([scene.id])}>Read it again</button></p>}
      <div className="flex items-end gap-2">
        <SelectField label="Read by" value={scene.reader ?? ("narrator" as string)} options={[["narrator", `The narrator (${readers[sb.meta.narrator.voice].name})`], ...readerIds.map(pick)]} onChange={(v) => setScene({ reader: v === "narrator" ? undefined : (v as ReaderId) })} />
        <button type="button" className={button} onClick={() => openNarrator()}>Voice settings</button>
      </div>
    </>
  );
}
export const NarratorButton = ({ wide = false }: { wide?: boolean }) => <button type="button" className={tile + ` flex min-h-11 items-center gap-2.5 px-3 py-2 text-[13px] font-bold ${wide ? "w-full" : ""}`} onClick={() => openNarrator()}><AudioLines size={16} className="text-[var(--act-ink)]" /> Have it read for you</button>;
