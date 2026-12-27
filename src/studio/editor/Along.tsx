// The panels for what runs beside the pictures: captions, and sounds.
import { Plus, Trash2, Upload } from "lucide-react";
import { addMedia, isMissing, refOf } from "../media";
import { captionRows, change, freshId, laid, lengthOf, ownCaptions, placeCaptions, putAt, readCaptions, without, writeCaptions } from "../strips";
import { hasMusic } from "../music";
import { button, FileButton, iconButton, note, NumberField, Section, SliderField, warn } from "./fields";
import { Wave } from "./Strips";
import { useStudio } from "./store";

const save = (text: string, name: string) => { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
const time = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const now = (s: ReturnType<typeof useStudio>) => (s.player.current?.getCurrentFrame() ?? 0) / s.sb.meta.fps;

export function CaptionsSection() {
  const s = useStudio(), { sb, update, say, player } = s, own = ownCaptions(sb), list = own ? laid(sb, "captions").sort((a, b) => a.from - b.from) : [], file = sb.meta.title.replace(/[^\w ]+/g, "").trim() || "episode", any = captionRows(sb).length > 0;
  async function read(f: File) {
    const got = readCaptions(await f.text());
    if (!got.ok) return say(got.why, true);
    const late = got.rows.filter((r) => r.from >= lengthOf(sb)).length;
    update((x) => ({ ...placeCaptions(x, got.rows), meta: { ...x.meta, captions: x.meta.captions === "off" ? "bar" : x.meta.captions } }));
    say([`${got.rows.length} caption${got.rows.length > 1 ? "s" : ""} from ${f.name}.`, ...got.notes, late ? `${late} start${late > 1 ? "" : "s"} after the film ends; ${late > 1 ? "they are" : "it is"} kept with the last scene.` : ""].filter(Boolean).join(" "), late > 0);
  }
  return (
    <Section title="Captions" open={own}>
      <p className={note}>{own ? "These are shown in place of the narration’s words. Drag them on the timeline, or type here." : any ? "Made from the narration, and timed to the voice. Take them over to change the words or the times." : "Bring in a captions file, or type narration and they appear by themselves."}</p>
      <div className="flex flex-wrap gap-2">
        <FileButton label="Bring in captions, SRT or VTT" accept=".srt,.vtt,text/vtt" onFiles={(f) => void read(f[0])}><Upload size={14} /> SRT or VTT</FileButton>
        {!own && any && <button type="button" className={button} onClick={() => update((x) => placeCaptions(x, captionRows(x)))}>Edit them myself</button>}
        <button type="button" className={button} onClick={() => { const t = now(s); update((x) => putAt(own ? x : placeCaptions(x, captionRows(x)), "captions", [{ from: t, it: { id: "c1", at: t, to: Math.min(lengthOf(x), t + 2), text: "New caption" } }], true)); }}><Plus size={14} /> One here</button>
        {any && <><button type="button" className={button} onClick={() => save(writeCaptions(sb, "srt"), `${file}.srt`)}>Save SRT</button><button type="button" className={button} onClick={() => save(writeCaptions(sb, "vtt"), `${file}.vtt`)}>Save VTT</button></>}
      </div>
      {own && (
        <>
          <ol className="space-y-1.5">
            {list.map(({ scene, from, it }) => (
              <li key={scene + it.id} className="rounded-lg border border-[var(--line)] p-1.5">
                <div className="flex items-center gap-1">
                  <button type="button" className="min-h-10 cursor-pointer rounded px-1 text-[11px] font-bold tabular-nums text-[var(--act-ink)] hover:underline lg:min-h-0" onClick={() => player.current?.seekTo(Math.round((from + 0.05) * sb.meta.fps))}>{time(from)} to {time(from + it.to - it.at)}</button>
                  <span className="flex-1" />
                  <button type="button" className={iconButton} aria-label={`Remove the caption at ${time(from)}`} onClick={() => update((x) => without(x, "captions", scene, it.id))}><Trash2 size={14} /></button>
                </div>
                <textarea aria-label={`Caption at ${time(from)}`} rows={2} maxLength={400} value={it.text} className="w-full resize-none rounded border border-[var(--line)] px-2 py-1 text-base focus:border-[var(--act)] focus:outline-none lg:text-[13px]" onChange={(e) => update((x) => change(x, "captions", scene, it.id, { text: e.target.value }), "cap" + scene + it.id)} />
              </li>
            ))}
          </ol>
          <button type="button" className={button} onClick={() => { update((x) => ({ ...x, scenes: x.scenes.map((y) => ({ ...y, captions: [] })) })); say("Back to the narration’s words. Undo brings your captions back."); }}>Go back to the narration’s words</button>
        </>
      )}
    </Section>
  );
}

const percent = (v: number) => `${Math.round(v * 100)}%`, secs = (v: number) => `${v.toFixed(1)} s`;
export function SoundsSection() {
  const s = useStudio(), { sb, update, say, player } = s, list = laid(sb, "sounds").sort((a, b) => a.from - b.from);
  async function add(files: File[]) {
    for (const f of files) try {
      const m = await addMedia(f, f.name), from = now(s), long = Math.min(3600, Math.max(0.1, m.seconds ?? 2));
      update((x) => putAt(x, "sounds", [{ from, it: { id: freshId("n", x.scenes.flatMap((y) => y.sounds.map((c) => c.id))), url: refOf(m), name: m.name.replace(/\.\w+$/, ""), at: from, seconds: long, skip: 0, volume: 0.8, fadeIn: 0, fadeOut: 0 } }], true));
    } catch (e) { say((e as Error).message, true); }
  }
  return (
    <Section title="Your own sounds" open={list.length > 0}>
      <p className={note}>A till, a street, a second piece of music. It starts where the playhead is, and moves on the timeline.</p>
      <FileButton label="Add a sound here" accept="audio/*" onFiles={(f) => void add(f)}><Upload size={14} /> Add a sound here</FileButton>
      <ol className="space-y-2">
        {list.map(({ scene, from, it }) => {
          const put = (p: Partial<typeof it>) => update((x) => change(x, "sounds", scene, it.id, p), "sound" + it.id + Object.keys(p).join());
          return (
            <li key={scene + it.id} className="space-y-2 rounded-xl border border-[var(--line)] p-2">
              <div className="flex items-center gap-1">
                <button type="button" className="min-h-10 min-w-0 flex-1 cursor-pointer truncate text-left text-[13px] font-bold hover:underline lg:min-h-0" onClick={() => player.current?.seekTo(Math.round(from * sb.meta.fps))}>{it.name} <span className="font-normal text-[var(--ink-2)]">at {time(from)}</span></button>
                <button type="button" className={iconButton} aria-label={`Remove ${it.name}`} onClick={() => update((x) => without(x, "sounds", scene, it.id))}><Trash2 size={14} /></button>
              </div>
              {isMissing(it.url) ? <p className={warn}>This sound is not in this browser. Add it again.</p> : <div className="relative h-8 overflow-hidden rounded bg-[var(--tint)]"><Wave url={it.url} from={it.skip} seconds={it.seconds} color="#3E7C66" /></div>}
              <SliderField label="Volume" min={0} max={2} step={0.05} value={it.volume} show={percent} onChange={(volume) => put({ volume })} />
              <div className="flex gap-2"><NumberField label="Fade in, s" min={0} max={30} step={0.1} value={it.fadeIn} onChange={(fadeIn) => put({ fadeIn })} /><NumberField label="Fade out, s" min={0} max={30} step={0.1} value={it.fadeOut} onChange={(fadeOut) => put({ fadeOut })} /></div>
              <div className="flex gap-2"><NumberField label="Plays for, s" min={0.1} max={3600} step={0.1} value={it.seconds} onChange={(seconds) => put({ seconds })} /><NumberField label="Skip its first, s" min={0} max={3600} step={0.1} value={it.skip} onChange={(skip) => put({ skip })} /></div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
export function MixSection() {
  const { sb, setMeta } = useStudio(), { mix } = sb.meta, put = (p: Partial<typeof mix>) => setMeta({ mix: { ...mix, ...p } }, "mix" + Object.keys(p).join());
  return (
    <Section title="Volumes and fades" open={false}>
      <SliderField label="Voice" min={0} max={2} step={0.05} value={mix.voice} show={percent} onChange={(voice) => put({ voice })} />
      <SliderField label="Sound effects" min={0} max={2} step={0.05} value={mix.effects} show={percent} onChange={(effects) => put({ effects })} />
      {hasMusic(sb) && <>
        <SliderField label="Music comes in over" min={0} max={10} step={0.1} value={mix.musicIn} show={secs} onChange={(musicIn) => put({ musicIn })} />
        <SliderField label="Music goes out over" min={0} max={10} step={0.1} value={mix.musicOut} show={secs} onChange={(musicOut) => put({ musicOut })} />
      </>}
      <p className={note}>The music’s own volume is above, under Soundtrack. To export with no sound at all, choose it in the export window.</p>
    </Section>
  );
}
