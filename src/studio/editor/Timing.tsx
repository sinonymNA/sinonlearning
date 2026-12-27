// When things land: on the word that names them, on a tap while the scene
// plays, or at a chosen second. And where the camera looks meanwhile.
import { useEffect, useRef, useState } from "react";
import { Crosshair, Hand, LocateFixed, MessageSquareQuote, Play, RotateCcw, Trash2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { before as sceneBefore } from "../econ/edit";
import { withScene } from "../actions";
import { sceneStarts, type Scene } from "../schema";
import { EARLY, landOnWords, momentsOf, narrationTimes, retime, type Moment } from "../moments";
import { HIDDEN } from "../sound";
import { itemOf } from "../media";
import { captionChunks } from "../text";
import { tracks, trackIds } from "../tracks";
import { button, ChoiceField, iconButton, lime, note, NumberField, Section, SelectField, SliderField } from "./fields";
import { speechIn } from "./listen";
import { usePlaying, useStudio } from "./store";

const several = (names: string[]) => (names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`);
export const landedNote = (names: string[]) => `${several(names)} now ${names.length === 1 ? "appears" : "appear"} as you say ${names.length === 1 ? "it" : "them"}. Undo puts ${names.length === 1 ? "it" : "them"} back.`;

// Plays the scene from the top. Each tap brings in the next thing, right then.
function TapAlong({ before, onDone }: { before: Scene; onDone: () => void }) {
  const { sb, player, update, peek, say } = useStudio();
  const [queue] = useState<Moment[]>(() => momentsOf(before, sceneBefore(sb, before.id)).filter((m) => m.key !== "diveAt"));
  const [n, setN] = useState(0);
  const taps = useRef<Record<string, number>>({});
  const over = useRef(false), started = useRef(false);
  const playing = usePlaying(player);
  const put = (hide: boolean) => {
    const times = { ...taps.current };
    if (hide) for (const m of queue) times[m.key] ??= HIDDEN;
    const next = retime(before, times);
    update((x) => withScene(x, before.id, () => next), "tap" + before.id);
  };
  const finish = () => {
    if (over.current) return;
    over.current = true;
    put(false);
    const done = Object.keys(taps.current).length;
    say(done ? `${done} ${done > 1 ? "things land" : "thing lands"} where you tapped.` : "Nothing was tapped, so nothing moved.");
    onDone();
  };
  useEffect(() => {
    put(true);
    peek(0, before.durationInSeconds - 0.05);
    // Only once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (playing) started.current = true;
    else if (started.current) finish();
  });
  function tap() {
    const p = player.current;
    if (!p || over.current || !started.current || n >= queue.length) return;
    const i = sb.scenes.findIndex((s) => s.id === before.id);
    taps.current[queue[n].key] = Math.max(0, (p.getCurrentFrame() - sceneStarts(sb)[i]) / sb.meta.fps - EARLY);
    setN(n + 1);
    put(true);
  }
  const next = queue[n];
  return (
    <div className="space-y-2 rounded-xl bg-[var(--strong)] p-3 text-white">
      <button type="button" autoFocus disabled={!next} onPointerDown={tap} onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); e.stopPropagation(); tap(); } }}
        className="flex min-h-24 w-full cursor-pointer touch-manipulation flex-col items-center justify-center rounded-lg bg-[var(--accent)] px-3 text-[var(--on-accent)] active:bg-[#FFD98A] disabled:opacity-60">
        <span className="text-xs font-semibold">{next ? "Tap when it should appear" : "That was the last one"}</span>
        <span className="text-balance text-center text-lg font-bold leading-tight">{next?.name ?? "Listen to the end"}</span>
      </button>
      <p className="text-xs text-[var(--on-strong)]">{n} of {queue.length}{queue[n + 1] ? `. Then: ${queue[n + 1].name}` : ""}. The space bar works too.</p>
      <div className="flex gap-2">
        <button type="button" className={button} disabled={!next} onClick={() => setN(n + 1)}>Skip this one</button>
        <button type="button" className={button} onClick={() => { player.current?.pause(); finish(); }}>Stop</button>
      </div>
    </div>
  );
}

export function TimingForm({ scene }: { scene: Scene }) {
  const { update, peek, say, player, sb } = useStudio();
  const [tapping, setTapping] = useState<Scene | null>(null);
  const [busy, setBusy] = useState(false);
  const moments = momentsOf(scene, sceneBefore(sb, scene.id));
  const set = (key: string, at: number | undefined) => update((x) => withScene(x, scene.id, (s) => retime(s, { [key]: at })), "at" + key);
  const here = () => {
    const start = sceneStarts(sb)[sb.scenes.indexOf(scene)], now = ((player.current?.getCurrentFrame() ?? 0) - start) / sb.meta.fps;
    return Math.min(scene.durationInSeconds, Math.max(0, now));
  };
  async function byWords() {
    setBusy(true);
    // A take from before the app listened for pauses is heard now.
    const blob = scene.voiceUrl && !scene.speech ? itemOf(scene.voiceUrl)?.blob : undefined;
    const speech = blob ? await speechIn(blob) : undefined;
    const { scene: next, landed } = landOnWords(speech ? { ...scene, speech } : scene);
    setBusy(false);
    if (!landed.length) return say("Nothing here is named in the narration. Tap them in instead.");
    update((x) => withScene(x, scene.id, () => next));
    say(landedNote(landed));
    peek(0, scene.durationInSeconds - 0.05);
  }
  return (
    <Section title="When things land">
      {tapping ? <TapAlong before={tapping} onDone={() => setTapping(null)} /> : moments.length ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={lime + " !px-2"} disabled={busy || !scene.narrationText.trim()} onClick={() => void byWords()}><MessageSquareQuote size={15} /> When I say it</button>
            <button type="button" className={button + " !px-2"} onClick={() => { player.current?.pause(); setTapping(scene); }}><Hand size={15} /> Tap along</button>
          </div>
          <p className={note}>{scene.voiceUrl ? "Things appear on the word that names them, or on your tap as the recording plays." : "Works on a guess at your pace until you record. Then it follows your voice."}</p>
          <ul aria-label="Moments in this scene" className="space-y-1">
            {moments.map((m) => (
              <li key={m.key} className="flex items-center gap-0.5 rounded-lg border border-[var(--line)] py-0.5 pl-2.5 pr-0.5">
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{m.name}</span>
                <span className={`text-xs tabular-nums ${m.own ? "font-bold text-[var(--act-ink)]" : "text-[var(--ink-2)]"}`}>{m.at.toFixed(1)} s</span>
                {m.own && !/^(layer|shots|diveAt)/.test(m.key) && <button type="button" className={iconButton} aria-label={`Put ${m.name} back in its usual place`} title="Back to its usual time" onClick={() => set(m.key, undefined)}><RotateCcw size={14} /></button>}
                <button type="button" className={iconButton} aria-label={`Land ${m.name} at the playhead`} title="Land it at the playhead" onClick={() => set(m.key, here())}><LocateFixed size={15} /></button>
                <button type="button" className={iconButton} aria-label={`Play ${m.name}`} title="Play this moment" onClick={() => peek(m.at - 0.5, 2)}><Play size={14} /></button>
              </li>
            ))}
          </ul>
        </>
      ) : <p className={note}>Pins, pictures, dates and words you put on this scene are listed here, each with its moment.</p>}
    </Section>
  );
}

const glides = [["0.15", "Snap"], ["0.9", "Glide"], ["4", "Slow creep"]] as const;
export function CameraForm({ scene }: { scene: Scene }) {
  const { setScene: set, peek, aiming, setAiming, player, sb } = useStudio();
  const shots = scene.shots.map((s, i) => ({ s, i })).sort((a, b) => a.s.at - b.s.at);
  const change = (i: number, p: object, key: string) => set({ shots: scene.shots.map((s, k) => (k === i ? { ...s, ...p } : s)) }, key + i);
  return (
    <Section title="Camera" open={scene.shots.length > 0}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={aiming !== null ? lime : button} aria-pressed={aiming !== null} onClick={() => { player.current?.pause(); setAiming(aiming === null ? -1 : null); }}><ZoomIn size={15} /> {aiming !== null ? "Now click the spot" : "Close in on something"}</button>
        {shots.length > 0 && (
          <button type="button" className={button} onClick={() => {
            const start = sceneStarts(sb)[sb.scenes.indexOf(scene)], at = Math.min(scene.durationInSeconds - 0.5, Math.max(0, ((player.current?.getCurrentFrame() ?? 0) - start) / sb.meta.fps));
            set({ shots: [...scene.shots, { at: Math.round(at * 10) / 10, x: 0.5, y: 0.5, zoom: 1, glide: 0.9 }] }, "");
            peek(at - 0.4, 1.8);
          }}><ZoomOut size={15} /> Pull back</button>
        )}
      </div>
      <p className={note}>Stop the video at the word that matters, then click a face, a signature or a town. The camera goes there at that moment.</p>
      {shots.map(({ s, i }) => (
        <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
          <div className="flex items-end gap-0.5">
            <NumberField label={s.zoom > 1.01 ? "Close in at (seconds)" : "Pull back at (seconds)"} min={0} max={scene.durationInSeconds} step={0.1} value={s.at} onChange={(at) => change(i, { at }, "sa")} />
            {s.zoom > 1.01 && <button type="button" className={iconButton} aria-label="Aim it somewhere else" title="Aim it somewhere else" onClick={() => { player.current?.pause(); setAiming(i); }}><Crosshair size={15} /></button>}
            <button type="button" className={iconButton} aria-label="Play this camera move" onClick={() => peek(s.at - 0.4, s.glide + 1.4)}><Play size={14} /></button>
            <button type="button" className={iconButton} aria-label="Delete this camera move" onClick={() => set({ shots: scene.shots.filter((_, k) => k !== i) }, "")}><Trash2 size={15} /></button>
          </div>
          {s.zoom > 1.01 && <SliderField label="How close" min={1.1} max={5} step={0.1} value={s.zoom} show={(v) => `${v.toFixed(1)}×`} onChange={(zoom) => change(i, { zoom }, "sz")} />}
          <ChoiceField label="How" value={glides.reduce((a, b) => (Math.abs(Number(b[0]) - s.glide) < Math.abs(Number(a[0]) - s.glide) ? b : a))[0]} options={glides} onChange={(g) => { change(i, { glide: Number(g) }, "sg"); peek(s.at - 0.4, Number(g) + 1.4); }} />
        </div>
      ))}
    </Section>
  );
}

// The music from this scene on, and the line it falls silent for.
export function ScoreForm({ scene }: { scene: Scene }) {
  const { setScene: set, peek, sb } = useStudio();
  const said = narrationTimes(scene);
  const lines = captionChunks(scene.narrationText, 60).reduce<{ at: number; text: string; n: number }[]>((list, text) => {
    const n = list.length ? list[list.length - 1].n + list[list.length - 1].text.split(" ").length : 0;
    return said[n] ? [...list, { at: Math.round(said[n].from * 100) / 100, text, n }] : list;
  }, []);
  const current = scene.hushAt === undefined ? "" : String(lines.reduce((a, l, i) => (Math.abs(l.at - scene.hushAt!) < Math.abs(lines[a]?.at - scene.hushAt!) ? i : a), 0));
  const own = !!sb.meta.musicUrl;
  return (
    <Section title="Music here" open={scene.score !== "keep" || scene.hushAt !== undefined}>
      <SelectField label="From this scene on" value={scene.score} options={[["keep", "Carry on as it was"], ["none", "No music"], ...trackIds.map((id) => [id, tracks[id].name] as const)]} onChange={(score) => { set({ score }); peek(0, Math.min(5, scene.durationInSeconds - 0.05)); }} />
      {lines.length > 0 && (
        <SelectField label="Fall silent just before" value={current} options={[["", "Nothing, keep playing"], ...lines.map((l, i) => [String(i), l.text.length > 52 ? l.text.slice(0, 50) + "…" : l.text] as const)]}
          onChange={(v) => { const line = lines[Number(v)]; set({ hushAt: v === "" ? undefined : line.at }); if (v !== "") peek(Math.max(0, line.at - 1.6), 4); }} />
      )}
      <p className={note}><VolumeX size={12} className="mr-1 inline" />The music drops out, you say the line, and it comes back.{!own && sb.meta.score === "none" && scene.score === "keep" ? " Pick a soundtrack in Sound first." : ""}</p>
    </Section>
  );
}
