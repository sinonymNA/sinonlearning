// What can be put on an economics scene, each shown by the real thing. Hold the
// pointer over one and it plays.
import { useMemo, useState } from "react";
import { Player } from "@remotion/player";
import { blankScene, type Meta, type Scene, type Storyboard } from "../../schema";
import { starter } from "../../econ/edit";
import { artIds, artNames } from "../../econ/art";
import { breakdownPresets, cashPresets, causePresets, chartPresets, choicePresets, datePresets, flowPresets, graphPresets, growPresets, loanPresets, peoplePresets, planPresets, worldPresets, xrayPresets, type Preset } from "../../econ/presets";
import type { Econ, ObjKind } from "../../econ/schema";
import { SceneContent } from "../../VideoComposition";
import { StyleProvider } from "../../scenes/shared";
import { EconContext } from "../../scenes/econ/context";
import { note, Section, TextField, tile } from "../fields";
import { SceneStill } from "../Timeline";
import { YourPieces } from "../Pieces";
import { useStudio } from "../store";

export type Item = { id: string; name: string; about: string; words: string; kind: ObjKind; more?: Record<string, unknown> };
const presetItems = (kind: ObjKind, list: Preset[]): Item[] => list.map((p) => ({ id: `${kind}-${p.id}`, name: p.name, about: p.about, words: `${p.words} ${kind}`, kind, more: { preset: p.id } }));
export const library: Item[] = [
  { id: "tag", name: "Price tag", about: "One price", words: "label cost amount", kind: "tag" },
  { id: "receipt", name: "Receipt", about: "What was bought, and the total", words: "bill till shop list", kind: "breakdown", more: { view: "receipt", w: 0.3, h: 0.7 } },
  { id: "split", name: "Where the money goes", about: "A total opens into its parts", words: "ribbons sankey allocation costs breakdown", kind: "breakdown", more: { view: "split" } },
  { id: "waterfall", name: "Waterfall", about: "Down from the total, cost by cost", words: "steps chart profit", kind: "breakdown", more: { view: "waterfall" } },
  { id: "stack", name: "Stack", about: "Parts of one bar", words: "stacked bar share", kind: "breakdown", more: { view: "stack", w: 0.5 } },
  { id: "figure", name: "Big number", about: "An amount and its name", words: "figure stat total", kind: "figure" },
  { id: "bars", name: "Compare amounts", about: "Bars from zero", words: "chart columns before after", kind: "bars" },
  { id: "words", name: "Words", about: "A label, with numbers in it", words: "text caption note", kind: "note" },
  { id: "headline", name: "Headline", about: "A few big words", words: "title text", kind: "note", more: { look: "headline", text: "A few big words", size: 92, w: 0.7, h: 0.2 } },
  { id: "slip", name: "Paper slip", about: "What just changed", words: "note sticky label", kind: "note", more: { look: "slip", text: "What changed" } },
  { id: "basket", name: "Basket of goods", about: "How many of each, times its price", words: "groceries shopping cpi inflation cost", kind: "breakdown", more: { view: "basket" } },
  ...presetItems("graph", graphPresets), ...presetItems("people", peoplePresets), ...presetItems("causes", causePresets), ...presetItems("chart", chartPresets),
  ...presetItems("flow", flowPresets), ...presetItems("world", worldPresets), ...presetItems("date", datePresets), ...presetItems("cash", cashPresets), ...presetItems("loan", loanPresets), ...presetItems("grow", growPresets), ...presetItems("plan", planPresets), ...presetItems("xray", xrayPresets), ...presetItems("choice", choicePresets), ...presetItems("breakdown", breakdownPresets),
  ...artIds.map((a): Item => ({ id: `prop-${a}`, name: artNames[a], about: "Prop", words: "picture drawing object prop", kind: "prop", more: { art: a, x: 0.5, y: 0.55, w: 0.4, h: 0.6 } })),
];

const stage = (kind: ObjKind, more: Record<string, unknown> | undefined, sb: Storyboard): { scene: Scene; econ?: Econ; meta: Meta } => {
  const bare: Storyboard = { ...sb, econ: undefined, scenes: [], meta: { ...sb.meta, width: 1920, height: 1080, aspectRatio: "16:9", captions: "off", grain: false } };
  const [next, o] = starter(bare, kind, more), big = { tag: { w: 0.5, h: 0.62 }, figure: { w: 0.7, h: 0.5, size: 230 }, note: { w: 0.8, h: 0.4, size: 150 } }[kind as string] ?? {};
  return { econ: next.econ, meta: bare.meta, scene: blankScene("econ", { durationInSeconds: 4, basis: "off", dates: [{ id: "a", to: "2000", name: "", at: 0, over: 1 }, { id: "b", to: "2010", name: "", at: 1, over: 2 }], objects: [{ ...o, x: 0.5, y: 0.5, ...big, at: 0.2 }] }) };
};
function Moving({ scene, econ, meta }: { scene: Scene; econ?: Econ; meta: Meta }) {
  return <EconContext.Provider value={econ}><StyleProvider meta={meta} length={120}><SceneContent scene={scene} previous={null} /></StyleProvider></EconContext.Provider>;
}
const WIDE = 118;
function Card({ item }: { item: Item }) {
  const { sb, addThing } = useStudio(), [on, setOn] = useState(false), { theme, own, accent, fonts } = sb.meta;
  // Only the look of the episode matters here, not what is typed into it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => stage(item.kind, item.more, sb), [item, theme, own, accent, fonts]);
  return (
    <button type="button" aria-label={`Add ${item.name}`} title={item.about} draggable className={tile + " overflow-hidden p-1"} onClick={() => addThing(item.kind, item.more)} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(true)} onPointerLeave={() => setOn(false)} onFocus={() => setOn(true)} onBlur={() => setOn(false)}
      onDragStart={(e) => { setOn(false); e.dataTransfer.setData("application/x-studio-econ", JSON.stringify({ kind: item.kind, more: item.more ?? {} })); }}>
      <span className="block overflow-hidden rounded-md" style={{ height: (WIDE * 9) / 16 }}>
        {on ? <Player component={Moving} inputProps={shown} durationInFrames={120} fps={30} compositionWidth={1920} compositionHeight={1080} autoPlay loop style={{ width: WIDE, pointerEvents: "none" }} acknowledgeRemotionLicense /> : <SceneStill {...shown} width={WIDE} />}
      </span>
      <span className="mt-1 block truncate px-0.5 text-xs font-bold text-[var(--ink)]">{item.name}</span>
    </button>
  );
}

export function EconLibrary() {
  const [seek, setSeek] = useState(""), asked = seek.toLowerCase().split(/\s+/).filter(Boolean), hit = (i: Item) => { const all = `${i.name} ${i.about} ${i.words}`.toLowerCase(); return asked.every((w) => all.includes(w)); };
  const list = library.filter(hit), groups = [["Money on this scene", ["tag", "breakdown", "figure", "bars", "note"]], ["Your own money", ["cash", "loan", "grow", "plan", "xray", "choice"]], ["A town, the world, and time", ["flow", "world", "date"]], ["Graphs that work themselves out", ["graph"]], ["People and shares", ["people"]], ["Causes", ["causes"]], ["Charts of data", ["chart"]], ["Props", ["prop"]]] as const;
  return (
    <>
      <TextField label="Find something to add" value={seek} placeholder="Receipt, demand, burger…" onChange={setSeek} />
      {!seek.trim() && <YourPieces />}
      {groups.map(([title, kinds]) => { const l = list.filter((i) => (kinds as readonly string[]).includes(i.kind)); return l.length > 0 && <Section key={title} title={title} open={!!seek.trim() || title === groups[0][0] || title === "Props"}><div className="grid grid-cols-2 gap-2">{l.map((i) => <Card key={i.id} item={i} />)}</div></Section>; })}
      {!list.length && <p className={note}>Nothing here is called that.</p>}
      <p className={note}>Click to add, or drag it to its place. New things use the numbers your episode already has.</p>
    </>
  );
}
