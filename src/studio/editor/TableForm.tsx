// Everything about a tabletop scene, in plain words.
import { Plus, Trash2 } from "lucide-react";
import type { SceneOf } from "../schema";
import { figure, partsLand, sharesOf, turns } from "../table/acts";
import { lookOfTable } from "../table/labels";
import { looks } from "../table/looks";
import { boats, stopAt } from "../table/chart";
import { tableExamples } from "../table/examples";
import { fighterOf, mounted, musterOf, winnerOf } from "../table/history";
import { acts, lookIds, tablePartSchema, type Act, type LookId, type TableGround, type TableRide } from "../table/schema";
import { folkIds, things, type FolkId } from "../table/things";
import { CheckField, ChoiceField, NumberField, Section, SelectField, TextField } from "./fields";
import { countryList, PlaceFinder } from "./forms";
import { placeNamed } from "../places";
import { savedHost } from "../host";
import { OwnThing, ThingField } from "./Maker";
import { useStudio } from "./store";
import { PosePicker } from "./You";

export const actNames: Record<Act, [string, string]> = {
  show: ["Show it", "One thing, with a big number or people around it"], split: ["Cut it up", "A whole cut into its true shares: who gets what"], stacks: ["Stack it", "Piles side by side, each as high as its number"],
  price: ["Change the price", "One thing and a pile that grows or shrinks"], pass: ["Pass it on", "From hand to hand, with what each one adds"], crowd: ["Crowd and shelf", "Many people want it and there is only so much"], scale: ["Weigh it", "Two things on a scale, and it tips"],
  voyage: ["Sail or travel", "A journey over a raised map, from stop to stop"], clash: ["Two sides meet", "Two armies or two fleets march in and collide"],
};
const rides: readonly (readonly [TableRide, string])[] = [["auto", "Ship at sea, camel on land"], ["sailship", "Sailing ship"], ["junk", "Chinese junk"], ["steamship", "Steamship"], ["ship", "Container ship"], ["camel", "Camel"], ["horse", "Horse"], ["wagon", "Wagon"], ["train", "Train"]];
const grounds: readonly (readonly [TableGround, string])[] = [["field", "A green field"], ["sand", "Desert"], ["snow", "Snow"], ["sea", "At sea"], ["wall", "A city wall, defended from the right"]];
const note = "text-[12px] leading-snug text-[var(--ink-2)]", small = "flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 text-[12px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)]";
const people = folkIds.map((id) => [id, id[0].toUpperCase() + id.slice(1)] as const);

export function LookSwatches({ value, onPick, auto }: { value: LookId | "auto"; onPick: (v: LookId | "auto") => void; auto: string }) {
  return (
    <div role="group" aria-label="How it is made" className="grid grid-cols-2 gap-1.5">
      {(["auto", ...lookIds] as const).map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)} title={id === "auto" ? auto : looks[id].about} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border-2 bg-[var(--paper)] px-2 text-left text-[12px] font-bold leading-tight focus-visible:outline-2 focus-visible:outline-[var(--act)] ${value === id ? "border-[var(--act)]" : "border-[var(--line)]"}`}>
          <span aria-hidden className="size-5 shrink-0 rounded-full border border-black/15" style={{ background: id === "auto" ? "conic-gradient(#8FC2BA,#E9C6B6,#16365F,#17483A,#C8322A,#FFD23C)" : `linear-gradient(135deg, ${looks[id].back[0]} 50%, ${looks[id].accent} 50%)` }} />
          {id === "auto" ? auto : looks[id].name}
        </button>
      ))}
    </div>
  );
}

export function TableForm({ scene }: { scene: SceneOf<"tabletop"> }) {
  const { sb, setScene: set, setMeta, peek } = useStudio(), { act } = scene, parts = scene.parts, whole = sharesOf(scene).sum, story = act === "voyage" || act === "clash";
  const part = (i: number, p: object, key: string) => set({ parts: parts.map((x, k) => (k === i ? { ...x, ...p } : p && "keep" in p && p.keep ? { ...x, keep: false } : x)) }, `part${i}${key}`);
  // An example to start from. The words that are said stay, and so does the length they need.
  const example = (e: (typeof tableExamples)[number]) => { const { durationInSeconds, ...x } = e.scene; set({ number: "", unit: "$", after: "", source: "", tips: "auto", ride: "auto", ground: "field", from: undefined, to: undefined, goodsThen: undefined, buyersThen: undefined, turnAt: undefined, invented: true, ...x, parts: (x.parts ?? []).map((p) => tablePartSchema.parse(p)), ...(scene.narrationText.trim() ? {} : { durationInSeconds }) } as Partial<SceneOf<"tabletop">>); peek(0, 6); };
  const change = (next: Act) => {
    // Shares and prices say nothing on a map or a battlefield, so those two open with an example.
    const fits = next === "voyage" ? parts.filter((p) => stopAt(p, countryList())).length > 1 : next !== "clash" || parts.length === 2, e = fits ? undefined : tableExamples.find((x) => x.scene.act === next);
    if (e) return example(e);
    set({ act: next, ...(next === "price" && scene.from === undefined ? { from: 2, to: 4 } : {}), ...(next === "crowd" && scene.buyersThen === undefined ? { buyersThen: Math.min(20, scene.buyers * 2) } : {}) }); peek(0, Math.min(6, scene.durationInSeconds - 0.2));
  };
  const many = act === "scale" ? 2 : 8, inUse = act === "price" ? [] : act === "crowd" ? parts.slice(0, 2) : parts;
  return (
    <>
      <Section title="What happens">
        <div role="group" aria-label="What happens" className="grid grid-cols-2 gap-1.5">
          {acts.map((a) => (
            <button key={a} type="button" aria-pressed={act === a} onClick={() => change(a)} className={`cursor-pointer rounded-lg border-2 px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-[var(--act)] ${act === a ? "border-[var(--act)] bg-[var(--sunk)]" : "border-[var(--line)] bg-[var(--paper)]"}`}>
              <span className="block text-[13px] font-bold leading-tight">{actNames[a][0]}</span><span className="mt-0.5 block text-[11px] leading-snug text-[var(--ink-2)]">{actNames[a][1]}</span>
            </button>
          ))}
        </div>
        <SelectField label="Start from an example" value="" options={[["", "Choose one"], ...tableExamples.map((e) => [e.id, `${e.name}: ${e.about.toLowerCase()}`] as const)]} onChange={(id) => { const e = tableExamples.find((x) => x.id === id); if (e) example(e); }} />
        {act !== "stacks" && !story && <><ThingField label={act === "scale" ? "On the left, if not chosen below" : "The thing"} value={scene.thing} /><OwnThing id={scene.thing} /></>}
        <TextField label="Headline" value={scene.headline} placeholder="*Star* words to highlight them" onChange={(headline) => set({ headline })} />
        {act === "show" && <TextField label="Big number" value={scene.number} placeholder="$15" onChange={(number) => set({ number })} />}
      </Section>
      <Section title="Look">
        <LookSwatches value={sb.meta.table} auto="Suits the theme" onPick={(table) => setMeta({ table })} />
        <p className={note}>This is for every tabletop scene in the film. This scene alone:</p>
        <SelectField label="Only this scene" value={scene.look} options={[["auto", `Like the film (${looks[lookOfTable({ look: "auto" }, sb.meta)].name})`], ...lookIds.map((l) => [l, looks[l].name] as const)]} onChange={(look) => set({ look: look as LookId | "auto" })} />
      </Section>
      {(act === "price" || act === "crowd") && (
        <Section title={act === "price" ? "The price" : "The market"}>
          {act === "crowd" && <><div className="flex gap-2"><NumberField label="For sale" value={scene.goods} min={0} max={12} onChange={(goods) => set({ goods })} /><NumberField label="Later" value={scene.goodsThen ?? scene.goods} min={0} max={12} onChange={(goodsThen) => set({ goodsThen })} /></div>
            <div className="flex gap-2"><NumberField label="Buyers" value={scene.buyers} min={0} max={20} onChange={(buyers) => set({ buyers })} /><NumberField label="Later" value={scene.buyersThen ?? scene.buyers} min={0} max={20} onChange={(buyersThen) => set({ buyersThen })} /></div></>}
          <div className="flex gap-2"><NumberField label="Price before" value={scene.from ?? 0} min={0} max={1e12} step={0.5} onChange={(from) => set({ from })} /><NumberField label="Price after" value={scene.to ?? scene.from ?? 0} min={0} max={1e12} step={0.5} onChange={(to) => set({ to })} /></div>
        </Section>
      )}
      {act === "voyage" && (
        <Section title="The journey">
          <SelectField label="Travels by" value={scene.ride} options={rides} onChange={(ride) => set({ ride: ride as TableRide })} />
          {parts.map((p, i) => {
            const at = stopAt(p, countryList());
            return (
              <div key={i} className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-2.5">
                <div className="flex items-end gap-2">
                  <TextField label={i ? `Stop ${i + 1}` : "Sets out from"} value={p.label} onChange={(label) => { const known = placeNamed(label, countryList())?.coords; part(i, known ? { label, coords: known } : { label }, "l"); }} />
                  <button type="button" aria-label={`Remove ${p.label || `stop ${i + 1}`}`} className={small} onClick={() => set({ parts: parts.filter((_, k) => k !== i) })}><Trash2 aria-hidden size={14} /></button>
                </div>
                {!at && p.label.trim() && <p className="text-[12px] font-bold leading-snug text-[var(--act-ink)]">“{p.label}” is not on my list of places, so it is left out until you say where it is.</p>}
                {(!at && p.label.trim()) || p.coords ? <PlaceFinder label={p.coords ? "Move it to" : "It is near"} lost="Not in the list either. Type the nearest large city." onPick={(q) => part(i, { coords: q.coords }, "c")} /> : null}
                <TextField label="What happens here" value={p.note} placeholder="Opium comes aboard" onChange={(n) => part(i, { note: n }, "n")} />
                <ThingField label="Picks up" value={p.thing} part={i} empty="Nothing" /><OwnThing id={p.thing} />
                <CheckField label="This is the one that matters" checked={p.keep} onChange={(keep) => part(i, { keep }, "k")} />
              </div>
            );
          })}
          {parts.length < 8 && <button type="button" className={`${small} w-full`} onClick={() => set({ parts: [...parts, tablePartSchema.parse({})] })}><Plus aria-hidden size={15} />Add a stop</button>}
          <p className={note}>Ships keep to the water and find their own way round. Set when each stop is reached under “When things land”, or tap along with your voice.</p>
        </Section>
      )}
      {act === "clash" && (
        <Section title="The two sides">
          <SelectField label="Where they meet" value={scene.ground} options={grounds} onChange={(ground) => set({ ground: ground as TableGround })} />
          {[0, 1].map((i) => {
            const p = parts[i] ?? tablePartSchema.parse({}), both = [parts[0] ?? tablePartSchema.parse({}), parts[1] ?? tablePartSchema.parse({})], put = (q: object, key: string) => set({ parts: both.map((x, k) => (k === i ? { ...x, ...q } : x)) }, `part${i}${key}`);
            return (
              <div key={i} className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-2.5">
                <div className="flex gap-2"><TextField label={i ? "On the right" : "On the left"} value={p.label} onChange={(label) => put({ label }, "l")} /><NumberField label="How many" value={p.amount} min={0} max={1e9} step={1} onChange={(amount) => put({ amount }, "a")} /></div>
                {scene.ground === "sea" ? <SelectField label="Ships" value={(boats as readonly string[]).includes(p.thing ?? "") ? p.thing! : ""} options={[["", things.sailship.name], ...boats.filter((b) => b !== "sailship").map((b) => [b, things[b].name] as const)]} onChange={(v) => put({ thing: v || undefined }, "t")} />
                  : <><SelectField label="Dressed as" value={p.who ?? ""} options={[["", `From the name (${fighterOf(scene, i)})`], ...people]} onChange={(v) => put({ who: (v || undefined) as FolkId | undefined }, "w")} />
                    <CheckField label="On horseback" checked={mounted(scene, i)} onChange={(on) => put({ thing: on ? "horse" : undefined, ...(!on && fighterOf(scene, i) === "rider" ? { who: "soldier" } : {}) }, "h")} /></>}
                <TextField label="A few words about them" value={p.note} placeholder="Tired from a long march" onChange={(n) => put({ note: n }, "n")} />
              </div>
            );
          })}
          <ChoiceField label="Who wins" value={winnerOf(scene) < 0 ? "even" : winnerOf(scene) ? "right" : "left"} options={[["left", parts[0]?.label || "Left"], ["right", parts[1]?.label || "Right"], ["even", "Nobody"]]} onChange={(tips) => set({ tips })} />
          <p className={note}>{musterOf(scene, sb.meta.width / sb.meta.height).each > 1 ? "The two sides stand in true proportion, and the picture says how many each figure stands for." : "Leave “How many” at 0 when nobody knows. Both sides are then drawn alike."} Set when they collide under “When things land”.</p>
        </Section>
      )}
      {act !== "price" && !story && (
        <Section title={act === "split" ? "Who gets what" : act === "pass" ? "Who holds it" : act === "crowd" ? "Words" : act === "show" ? "People around it" : "What is compared"}>
          {inUse.map((p, i) => (
            <div key={i} className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-2.5">
              <div className="flex items-end gap-2">
                <TextField label={act === "crowd" ? (i ? "Under the number of buyers" : "Under the number for sale") : `Name ${i + 1}`} value={p.label} onChange={(label) => part(i, { label }, "l")} />
                <button type="button" aria-label={`Remove ${p.label || `part ${i + 1}`}`} className={small} onClick={() => set({ parts: parts.filter((_, k) => k !== i) })}><Trash2 aria-hidden size={14} /></button>
              </div>
              {act !== "crowd" && <>
                <div className="flex gap-2">
                  <NumberField label={act === "pass" ? "Price at this point" : "Amount"} value={p.amount} min={0} max={1e12} step={0.5} onChange={(amount) => part(i, { amount }, "a")} />
                  {act === "scale" || act === "stacks" ? <ThingField label="Thing" value={p.thing} part={i} empty={act === "scale" ? "The same" : "A person"} /> : null}
                  {act !== "scale" && !p.thing && <SelectField label="Person" value={p.who ?? ""} options={[["", "From the name"], ...people]} onChange={(v) => part(i, { who: (v || undefined) as FolkId | undefined }, "w")} />}
                </div>
                {(act === "scale" || act === "stacks") && <OwnThing id={p.thing} />}
                {act === "split" && whole > 0 && p.amount > 0 && <p className={note}>{Math.round((p.amount / whole) * 1000) / 10}% of {figure(whole, scene)}. The slice is cut to this size.</p>}
                <CheckField label="This is the one that matters" checked={p.keep} onChange={(keep) => part(i, { keep }, "k")} />
              </>}
            </div>
          ))}
          {parts.length < (act === "crowd" ? 2 : many) && <button type="button" className={`${small} w-full`} onClick={() => set({ parts: [...parts, tablePartSchema.parse({ label: "", amount: act === "crowd" ? 0 : 1 })] })}><Plus aria-hidden size={15} />{act === "crowd" ? "Add words" : "Add another"}</button>}
          {act === "scale" && <SelectField label="It tips" value={scene.tips} options={[["auto", "Towards the larger number"], ["left", "To the left"], ["right", "To the right"], ["even", "Not at all"]]} onChange={(tips) => set({ tips })} />}
          {(partsLand(scene) || turns(scene)) && <p className={note}>Set when each one lands under “When things land”, or tap along with your voice.</p>}
        </Section>
      )}
      <Section title="You at the table" open={!!sb.meta.host}>
        <CheckField label="Stand at the table in this film" checked={!!sb.meta.host} onChange={(on) => setMeta({ host: on ? savedHost() : undefined })} />
        {sb.meta.host && <><ChoiceField label="Where in this scene" value={scene.you} options={[["auto", "Best side"], ["left", "Left"], ["right", "Right"], ["off", "Not here"]]} onChange={(you) => set({ you })} />
          {scene.you !== "off" && <PosePicker value={scene.pose} host={sb.meta.host} auto="React to what happens" onPick={(pose) => set({ pose })} />}</>}
      </Section>
      {story ? (
        <Section title="Source"><TextField label="Where you know this from" value={scene.source} placeholder="A book, a museum, an article" onChange={(source) => set({ source, invented: false })} /></Section>
      ) : <Section title="Numbers">
        <div className="flex gap-2"><TextField label="Before a number" value={scene.unit} placeholder="$" onChange={(unit) => set({ unit: unit.slice(0, 4) })} /><TextField label="After it" value={scene.after} placeholder="%, hours, tons" onChange={(after) => set({ after: after.slice(0, 16) })} /></div>
        <ChoiceField label="Where they come from" value={scene.invented ? "made" : "real"} options={[["real", "A source"], ["made", "My own example"]]} onChange={(v) => set({ invented: v === "made" })} />
        {scene.invented ? <p className={note}>The picture says “Illustrative example”.</p> : <TextField label="Source" value={scene.source} placeholder="Bureau of Labor Statistics, 2024" onChange={(source) => set({ source })} />}
      </Section>}
    </>
  );
}
