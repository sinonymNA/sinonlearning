// An economics scene: where it is set, which numbers it reads, and what is on it.
import { Copy } from "lucide-react";
import { before, copyWithOwnNumbers, econOf, type EScene } from "../../econ/edit";
import { groundNames, thingName } from "../../econ/names";
import { grounds } from "../../econ/schema";
import { arrivesAt } from "../../econ/stage";
import { button, CheckField, ChoiceField, note, Section, TextField } from "../fields";
import { useStudio } from "../store";
import { Actions } from "./Actions";
import { ScenarioPicker } from "./NumbersPanel";
import { Dates } from "./WorldForms";

export function EconSceneForm({ scene }: { scene: EScene }) {
  const { sb, setScene: set, pickThings, go, say } = useStudio(), e = econOf(sb), prev = before(sb, scene.id);
  const list = scene.objects.map((o) => ({ o, at: arrivesAt(scene, prev, o), had: !!prev?.objects.some((x) => x.id === o.id) })).sort((a, b) => a.at - b.at);
  return (
    <>
      {scene.objects.length > 0 && <Actions scene={scene} />}
      <Section title="On this scene, in order">
        {list.length ? (
          <ol aria-label="Things on this scene" className="space-y-1">
            {list.map(({ o, at, had }) => <li key={o.id}><button type="button" className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--line)] px-2.5 text-left text-[13px] font-semibold hover:border-[var(--act)] lg:min-h-8" onClick={() => pickThings([o.id], true)}><span className="truncate">{thingName(o)}</span><span className="shrink-0 text-xs font-normal tabular-nums text-[var(--ink-2)]">{had ? "changes " : ""}{at.toFixed(1)} s</span></button></li>)}
          </ol>
        ) : <p className={note}>Nothing yet. Open Add and pick a price tag, a receipt or a prop.</p>}
      </Section>
      <Section title="When it is" open={scene.dates.length > 0 || scene.objects.some((o) => o.kind === "chart" || o.kind === "world" || o.kind === "date")}><Dates /></Section>
      <Section title="The scene">
        <TextField label="What you call it" value={scene.headline} onChange={(headline) => set({ headline: headline.slice(0, 120) })} />
        <ChoiceField label="Set on" value={scene.ground} options={grounds.map((g) => [g, groundNames[g]] as const)} onChange={(ground) => set({ ground })} />
        <ScenarioPicker econ={e} label="Reads its numbers from" value={scene.scenario} onChange={(scenario) => set({ scenario })} />
        <CheckField label="Say what kind of numbers these are" checked={scene.basis === "auto"} onChange={(on) => set({ basis: on ? "auto" : "off" })} />
        {scene.basis === "auto" && <TextField label="In your own words" placeholder="It writes “Illustrative example” by itself" value={scene.basisText} onChange={(basisText) => set({ basisText: basisText.slice(0, 120) })} />}
        <button type="button" className={button} onClick={() => { const [next, id] = copyWithOwnNumbers(sb, scene.id); go(next, id); say("The copy has its own numbers. Changing them leaves this scene alone."); }}><Copy size={14} /> Copy with its own numbers</button>
        <p className={note}>An ordinary copy shares these numbers, so a change shows in both.</p>
      </Section>
    </>
  );
}
