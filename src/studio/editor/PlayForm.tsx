// Everything about an acted scene, in plain words. A shot is a line of text:
// change the line and it is acted out again.
import { ArrowDown, ArrowUp, Dices, Plus, Trash2 } from "lucide-react";
import type { SceneOf } from "../schema";
import { lookOfTable } from "../table/labels";
import { looks } from "../table/looks";
import { lookIds, type LookId } from "../table/schema";
import { lineOf } from "../play/prompt";
import { builds, cuts as hairs, frames, hats, hours, places, skies, type FrameId, type Player, type PlayShot } from "../play/schema";
import { Company, readShot } from "../play/script";
import { SKIN } from "../play/figure.js";
import { cutTimes, solemn } from "../play/stage";
import { tones, type Tone } from "../play/tone";
import { dressedAs } from "../play/words";
import { CheckField, ColorField, Section, SelectField, SliderField, TextField } from "./fields";
import { useStudio } from "./store";
import { LookSwatches } from "./TableForm";

const title = (s: string) => s[0].toUpperCase() + s.slice(1), named = <T extends string>(list: readonly T[], special: Partial<Record<T, string>> = {}) => list.map((x) => [x, special[x] ?? title(x)] as const);
const note = "text-[12px] leading-snug text-[var(--ink-2)]", small = "flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 text-[12px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] disabled:opacity-40";
const views: Record<FrameId, string> = { auto: "Camera decides", close: "Close to a face", two: "Two people", wide: "The whole place", low: "From below", high: "From above", top: "Straight down", over: "Over a shoulder", thing: "Only the thing" };

export function PlayForm({ scene }: { scene: SceneOf<"play"> }) {
  const { sb, setScene: set, setMeta, peek } = useStudio(), times = cutTimes(scene);
  const shots = (cuts: PlayShot[], cast: Player[] = scene.cast, key?: string) => set({ cuts, cast }, key);
  // The words are read just as they are in a chatbot's answer.
  const write = (i: number, line: string) => {
    const who = new Company(); who.place = scene.where; who.list = [...scene.cast];
    const { shot } = readShot(line, who, scene.cuts.slice(0, i).flatMap((c) => c.acts.map((a) => a.who)).reverse()), was = scene.cuts[i], next: PlayShot = { ...shot, line, carry: false, at: was.at, frame: shot.frame === "auto" && !was.line.includes("|") ? was.frame : shot.frame, big: shot.big || (/\bbig\b/i.test(was.line) ? "" : was.big) };
    // The shots that only look again at this one follow it.
    let held = true; const list = scene.cuts.map((c, k) => (k === i ? next : k > i && held && (held = c.carry) ? { ...c, acts: next.acts, thing: next.thing } : c));
    shots(list, who.list.slice(0, 12), `line${i}`);
  };
  const change = (i: number, p: Partial<PlayShot>, key?: string) => shots(scene.cuts.map((c, k) => (k === i ? { ...c, ...p } : c)), undefined, key);
  const swap = (i: number, j: number) => { const l = [...scene.cuts]; [l[i], l[j]] = [l[j], l[i]]; shots(l.map((c) => ({ ...c, at: undefined }))); };
  const dress = (i: number, p: Partial<Player>, key: string) => set({ cast: scene.cast.map((x, k) => (k === i ? { ...x, ...p } : x)) }, `cast${i}${key}`);
  return (
    <>
      <Section title="The shots">
        <p className={note}>Say who does what: “Liu gives James a book”. Add “| close” or “| BIG: $20” at the end, and put spoken words in quotes.</p>
        <ol className="space-y-2">
          {scene.cuts.map((c, i) => (
            <li key={i} className="rounded-xl border border-[var(--line)] p-2" onFocus={() => peek(times[i], times[i + 1] ?? scene.durationInSeconds)}>
              {c.carry ? <p className={note + " mb-1"}>{i + 1}. The same moment, seen again from somewhere else</p> : <TextField label={`Shot ${i + 1}, at ${times[i].toFixed(1)} s`} rows={2} value={lineOf(c)} onChange={(v) => write(i, v)} />}
              <div className="mt-1.5 flex flex-wrap items-end gap-1.5">
                <div className="min-w-[130px] flex-1"><SelectField label="Camera" value={c.frame} options={named(frames, views)} onChange={(frame) => change(i, { frame, line: c.line.split("|").filter((x, n) => !n || /big/i.test(x)).join("|").trim() })} /></div>
                <button type="button" className={small} aria-label={`Move shot ${i + 1} earlier`} disabled={!i} onClick={() => swap(i, i - 1)}><ArrowUp size={14} /></button>
                <button type="button" className={small} aria-label={`Move shot ${i + 1} later`} disabled={i === scene.cuts.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown size={14} /></button>
                <button type="button" className={small} aria-label={`Delete shot ${i + 1}`} disabled={scene.cuts.length < 2} onClick={() => shots(scene.cuts.filter((_, k) => k !== i).map((x) => ({ ...x, at: undefined })))}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className={small} disabled={scene.cuts.length >= 16} onClick={() => { const n = scene.cast[0]?.name ?? "The merchant", who = new Company(); who.list = [...scene.cast]; const { shot } = readShot(`${n} thinks`, who, []); shots([...scene.cuts.map((c) => ({ ...c, at: undefined })), shot], who.list.slice(0, 12)); }}><Plus size={14} /> Add a shot</button>
      </Section>
      <Section title="How it is told">
        <SelectField label="How crazy the whole film is" value={!scene.wild ? "calm" : scene.mild ? "fun" : "wild"} options={(Object.keys(tones) as Tone[]).map((id) => [id, `${tones[id].name}: ${tones[id].about.toLowerCase()}`] as const)} onChange={(to) => sb.scenes.forEach((s) => s.type === "play" && set({ wild: to !== "calm", mild: to === "fun" }, "tone", s.id))} />
        {scene.wild && <CheckField label="The goose drops by in this scene" checked={scene.goose} onChange={(goose) => set({ goose })} />}
        {scene.wild && solemn(scene) && <p className={note}>Somebody dies or is badly hurt here, so this scene is told straight.</p>}
      </Section>
      <Section title="The place">
        <SelectField label="Where" value={scene.place} options={named(places)} onChange={(place) => set({ place })} />
        <SelectField label="How it is built" value={scene.build} options={named(builds, { mesoamerican: "Aztec and Maya", islamic: "Middle Eastern", city: "American city, 1890 to 1945" })} onChange={(build) => set({ build })} />
        <div className="grid grid-cols-2 gap-2">
          <SelectField label="Time of day" value={scene.hour} options={named(hours)} onChange={(hour) => set({ hour })} />
          <SelectField label="Weather" value={scene.sky} options={named(skies)} onChange={(sky) => set({ sky })} />
        </div>
        <SliderField label="People in the background" value={scene.crowd} min={0} max={14} step={1} onChange={(crowd) => set({ crowd }, "crowd")} />
        <button type="button" className={small} onClick={() => set({ seed: (scene.seed * 7 + 131) % 10000 })}><Dices size={14} /> Another one like it</button>
        <TextField label="A new chapter begins here" value={scene.chapter} placeholder="2. One Man With a Key" onChange={(v) => set({ chapter: v.slice(0, 60) }, "chapter")} />
        <TextField label="New word on a card" value={scene.word?.term ?? ""} placeholder="reserves" onChange={(v) => set({ word: v ? { term: v.slice(0, 40), means: scene.word?.means ?? "" } : undefined }, "word")} />
        {scene.word && <TextField label="What it means" value={scene.word.means} placeholder="the money a bank keeps ready" onChange={(v) => set({ word: { term: scene.word!.term, means: v.slice(0, 140) } }, "word")} />}
        <TextField label="What leads to what, with > between" value={scene.steps.join(" > ")} placeholder="rates go up > loans cost more > prices slow down" onChange={(v) => set({ steps: v ? v.split(/\s?>\s?/).slice(0, 5).map((x) => x.slice(0, 40)) : [] }, "steps")} />
        <TextField label="Place and year on the picture" value={scene.sign} placeholder="Canton, 1800" onChange={(v) => set({ sign: v.slice(0, 60) }, "sign")} />
      </Section>
      <Section title="The people" open={false}>
        {scene.cast.map((p, i) => (
          <div key={p.name} className="space-y-2 rounded-xl border border-[var(--line)] p-2">
            <TextField label={p.name} value={p.about} placeholder="old merchant, green robe, gray beard" onChange={(about) => dress(i, { ...dressedAs(p.name, about, scene.where), about, joke: p.joke }, "about")} />
            <div className="grid grid-cols-2 gap-2">
              <ColorField label="Top" value={p.top} fallback={p.top} onChange={(top) => top && dress(i, { top }, "top")} />
              <ColorField label="Trousers" value={p.bottom} fallback={p.bottom} onChange={(bottom) => bottom && dress(i, { bottom }, "bottom")} />
              <SelectField label="Hat" value={p.hat} options={named(hats, { none: "No hat", cone: "Cone hat", skull: "Skullcap", hard: "Hard hat", police: "Police cap", steel: "Steel helmet", beanie: "Knitted hat", top: "Top hat", official: "Official’s hat" })} onChange={(hat) => dress(i, { hat }, "hat")} />
              <SelectField label="Hair" value={p.cut} options={named(hairs, { queue: "Long braid" })} onChange={(cut) => dress(i, { cut }, "cut")} />
            </div>
            <div role="group" aria-label={`Skin of ${p.name}`} className="flex gap-1.5">{SKIN.map((c: string, n: number) => <button key={c} type="button" aria-label={`Skin ${n + 1}`} aria-pressed={p.skin === n} onClick={() => dress(i, { skin: n }, "skin")} className={`size-7 cursor-pointer rounded-full border-[3px] ${p.skin === n ? "border-[var(--act)]" : "border-transparent"}`} style={{ backgroundColor: c }} />)}</div>
            <div className="flex flex-wrap gap-x-4"><CheckField label="Robe" checked={p.robe} onChange={(robe) => dress(i, { robe }, "robe")} /><CheckField label="Beard" checked={p.beard} onChange={(beard) => dress(i, { beard }, "beard")} /><CheckField label="Glasses" checked={p.glasses} onChange={(glasses) => dress(i, { glasses }, "glasses")} /></div>
          </div>
        ))}
        {scene.cast.length > 0 && <button type="button" className={small} onClick={() => sb.scenes.forEach((s) => s.type === "play" && s.id !== scene.id && set({ cast: s.cast.map((x) => scene.cast.find((p) => p.name === x.name) ?? x) }, undefined, s.id))}>Dress them like this in the whole film</button>}
      </Section>
      <Section title="Look" open={false}>
        <LookSwatches value={sb.meta.table} auto="Suits the theme" onPick={(table) => setMeta({ table })} />
        <SelectField label="Only this scene" value={scene.look} options={[["auto", `Like the film (${looks[lookOfTable({ look: "auto" }, sb.meta)].name})`], ...lookIds.map((l) => [l, looks[l].name] as const)]} onChange={(look) => set({ look: look as LookId | "auto" })} />
      </Section>
    </>
  );
}
