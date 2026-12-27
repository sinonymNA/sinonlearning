// The settings of what is picked on an economics scene: what it says, how it
// looks, when it comes and how it moves.
import { useState } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, ArrowDown, ArrowUp, Copy, Lock, LockOpen, Plus, Trash2, Ungroup, Group } from "lucide-react";
import { artIds, artNames, type ArtId } from "../../econ/art";
import { problemsIn, partsOf } from "../../econ/breakdown";
import { addMove, aligned, before, econOf, everywhere, grouped, mates, placed, reordered, restack, scenesWith, shifted, swapProduct, whereNow, withObject, withObjects, type Align, type EScene } from "../../econ/edit";
import { BASE, booksOf } from "../../econ/model";
import { easeNames, thingName, viewNames } from "../../econ/names";
import { eases, enters, exits, views, type Bind, type Key, type Obj, type ObjOf } from "../../econ/schema";
import { arriving, withPartAt } from "../../econ/parts";
import { arrivesAt, ENTER, partTimes } from "../../econ/stage";
import { sceneAt } from "../../actions";
import { button, CheckField, ChoiceField, ColorField, iconButton, note, NumberField, Section, SelectField, SliderField, TextField, warn } from "../fields";
import { KeepButton } from "../Pieces";
import { useFrame, useStudio } from "../store";
import { Actions } from "./Actions";
import { CashForm, ChoiceForm, GrowForm, LoanForm, PlanForm, XrayForm } from "./MoneyForms";
import { CausesForm, ChartForm, GraphForm, GraphMoves, PeopleForm } from "./MoreForms";
import { ScenarioPicker } from "./NumbersPanel";
import { DateForm, FlowForm, WorldForm } from "./WorldForms";
import { Amount, BindField, small } from "./values";

const enterNames: Record<(typeof enters)[number], string> = { auto: "Its usual way", none: "Already there", fade: "Fades in", rise: "Rises", drop: "Drops", pop: "Pops", flip: "Flips in", draw: "Is drawn", slide: "Slides" };
const exitNames: Record<(typeof exits)[number], string> = { fade: "Fades", none: "Just goes", drop: "Drops", shrink: "Shrinks" };
const aligns: [Align, string, typeof Copy][] = [["left", "Line up left edges", AlignStartVertical], ["center", "Line up centres", AlignCenterVertical], ["right", "Line up right edges", AlignEndVertical], ["top", "Line up tops", AlignStartHorizontal], ["middle", "Line up middles", AlignCenterHorizontal], ["bottom", "Line up bottoms", AlignEndHorizontal], ["across", "Space evenly across", AlignHorizontalDistributeCenter], ["down", "Space evenly down", AlignVerticalDistributeCenter]];

export function useSeconds(scene: EScene) {
  const { sb, player } = useStudio(), now = sceneAt(sb, useFrame(player));
  return sb.scenes[now.index].id === scene.id ? now.seconds : 0;
}

function Tools({ scene, ids }: { scene: EScene; ids: string[] }) {
  const { update, duplicate, remove, setThing, thing } = useStudio(), t = useSeconds(scene), group = ids.length > 1 && mates(scene, ids[0]).length === ids.length && !!scene.objects.find((o) => o.id === ids[0])?.group;
  return (
    <>
      <div role="group" aria-label="Arrange" className="flex flex-wrap items-center gap-0.5">
        {aligns.filter((a) => ids.length > 2 || (a[0] !== "across" && a[0] !== "down")).map(([how, name, Icon]) => <button key={how} type="button" className={iconButton} aria-label={ids.length > 1 ? name : name.replace("Line up", "Move to").replace("edges", "edge").replace(/s$/, "")} title={name} onClick={() => update((x) => aligned(x, scene.id, ids, how, t))}><Icon size={16} /></button>)}
      </div>
      <div role="group" aria-label="Order and copies" className="flex flex-wrap items-center gap-0.5 pb-3">
        {thing && <>
          <button type="button" className={iconButton} aria-label="Bring forward" title="Bring forward" onClick={() => update((x) => restack(x, scene.id, thing.id, 1))}><ArrowUp size={16} /></button>
          <button type="button" className={iconButton} aria-label="Send back" title="Send back" onClick={() => update((x) => restack(x, scene.id, thing.id, -1))}><ArrowDown size={16} /></button>
          <button type="button" className={iconButton} aria-label={thing.locked ? "Unlock it" : "Lock it in place"} aria-pressed={thing.locked} title={thing.locked ? "Unlock" : "Lock in place"} onClick={() => setThing({ locked: !thing.locked })}>{thing.locked ? <Lock size={16} /> : <LockOpen size={16} />}</button>
        </>}
        {ids.length > 1 && <button type="button" className={iconButton} aria-label={group ? "Take the group apart" : "Group them"} title={group ? "Ungroup" : "Group"} onClick={() => update((x) => (group ? withObjects(x, scene.id, (l) => l.map((o) => (ids.includes(o.id) ? { ...o, group: undefined } : o))) : grouped(x, scene.id, ids)))}>{group ? <Ungroup size={16} /> : <Group size={16} />}</button>}
        <button type="button" className={iconButton} aria-label="Duplicate" title="Duplicate (Ctrl+D)" onClick={duplicate}><Copy size={16} /></button>
        <button type="button" className={iconButton} aria-label="Delete" title="Delete" onClick={remove}><Trash2 size={16} /></button>
      </div>
    </>
  );
}

// A list whose rows can be added, moved and taken away, such as the costs in a breakdown.
export function Rows<T extends { id: string }>({ list, name, onChange, make, row, add }: { list: T[]; name: (x: T) => string; onChange: (l: T[], key?: string) => void; make: (id: string) => T; row: (x: T, put: (p: Partial<T>) => void) => React.ReactNode; add: string }) {
  const [open, setOpen] = useState<string | null>(null), move = (i: number, by: number) => { const l = [...list]; [l[i], l[i + by]] = [l[i + by], l[i]]; onChange(l); };
  const fresh = () => { let n = list.length + 1; while (list.some((x) => x.id === `row${n}`)) n++; return `row${n}`; };
  return (
    <div className="space-y-1.5">
      <ol className="space-y-1">
        {list.map((x, i) => (
          <li key={x.id} className="rounded-lg border border-[var(--line)]">
            <div className="flex items-center">
              <button type="button" aria-expanded={open === x.id} className="min-h-10 min-w-0 flex-1 cursor-pointer truncate px-2.5 text-left text-[13px] font-semibold lg:min-h-8" onClick={() => setOpen(open === x.id ? null : x.id)}>{name(x) || "No name"}</button>
              <button type="button" className={iconButton} aria-label={`Move ${name(x)} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
              <button type="button" className={iconButton} aria-label={`Move ${name(x)} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
              <button type="button" className={iconButton} aria-label={`Remove ${name(x)}`} onClick={() => onChange(list.filter((y) => y !== x))}><Trash2 size={14} /></button>
            </div>
            {open === x.id && <div className="space-y-2 border-t border-[var(--line)] p-2">{row(x, (p) => onChange(list.map((y) => (y === x ? { ...y, ...p } : y)), x.id + Object.keys(p).join()))}</div>}
          </li>
        ))}
      </ol>
      <button type="button" className={button} onClick={() => { const id = fresh(); onChange([...list, make(id)]); setOpen(id); }}><Plus size={14} /> {add}</button>
    </div>
  );
}

function ProductForm({ o }: { o: ObjOf<"prop"> }) {
  const { sb, update, setThing } = useStudio(), many = scenesWith(sb, o.id), name = artNames[o.art as ArtId] ?? o.art;
  const [all, setAll] = useState(true), pick = (art: ArtId) => (all && many > 1 ? update((x) => swapProduct(x, o.id, art, name, artNames[art])) : setThing({ art }));
  return (
    <>
      <SelectField label="Picture" value={o.art} options={artIds.map((a) => [a, artNames[a]] as const)} onChange={(a) => pick(a as ArtId)} />
      {many > 1 && <CheckField label={`In all ${many} scenes, and in the words`} checked={all} onChange={setAll} />}
      <TextField label="Words under it" value={o.label} onChange={(label) => setThing({ label })} />
      <SliderField label="Taken apart" min={0} max={1} step={0.05} value={o.apart} show={(v) => `${Math.round(v * 100)}%`} onChange={(apart) => setThing({ apart })} />
      <div className="flex flex-wrap gap-x-4"><CheckField label="Flip" checked={o.flip} onChange={(flip) => setThing({ flip })} /><CheckField label="Shadow" checked={o.shadow} onChange={(shadow) => setThing({ shadow })} /></div>
      {o.repeat === undefined ? <button type="button" className={small} onClick={() => setThing({ repeat: 6 })}>Show one for each…</button> : <><BindField label="How many are drawn" value={o.repeat} onChange={(repeat) => setThing({ repeat })} /><button type="button" className={small} onClick={() => setThing({ repeat: undefined })}>Just one</button></>}
    </>
  );
}

function BreakdownForm({ o, scenario }: { o: ObjOf<"breakdown">; scenario: string }) {
  const { sb, setThing } = useStudio(), e = econOf(sb), books = booksOf(e), wrong = problemsIn(o, partsOf(o, books, scenario));
  const bindTo = (put: (p: { value: Bind }) => void) => (value: Bind) => put({ value });
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={views.map((v) => [v, viewNames[v]] as const)} onChange={(view) => setThing({ view })} />
      <p className={note}>The same amounts in another shape. Put a different one in the next scene and it changes before your eyes.</p>
      <BindField label={o.totalName || "Total"} value={o.total} scenario={scenario} onChange={(total) => setThing({ total })} />
      {wrong.map((w) => <p key={w} role="alert" className={warn}>{w}</p>)}
      <Rows list={o.lines} name={(l) => `${books.text(l.name, scenario)}  ${books.say(l.value, scenario)}`} add="Add a part" onChange={(lines, key) => setThing({ lines }, "lines" + (key ?? Math.random()))} make={(id) => ({ id, name: "New part", value: "$1" })}
        row={(l, put) => (
          <>
            <TextField label="Name" value={l.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
            <BindField label="Amount" name={l.name} value={l.value} scenario={scenario} onChange={bindTo(put)} />
            {o.view === "basket" && <div className="space-y-2"><BindField label="How many" name={`${l.name} quantity`} value={l.qty ?? 1} scenario={scenario} onChange={(qty) => put({ qty })} /><BindField label="Price of one" name={`${l.name} price`} value={l.each ?? 0} scenario={scenario} onChange={(each) => put({ each })} /></div>}
            <SelectField label="Picture" value={l.prop ?? ""} options={[["", "None"], ...artIds.map((a) => [a, artNames[a]] as const)]} onChange={(p) => put({ prop: p || undefined })} />
            <ColorField label="Colour" value={l.color} onChange={(color) => put({ color })} />
            <CheckField label="Light it, and quieten the rest" checked={o.focus.includes(l.id)} onChange={(on) => setThing({ focus: on ? [...o.focus, l.id] : o.focus.filter((x) => x !== l.id) })} />
            <CheckField label="Leave it out of the picture" checked={o.hidden.includes(l.id)} onChange={(on) => setThing({ hidden: on ? [...o.hidden, l.id] : o.hidden.filter((x) => x !== l.id) })} />
          </>
        )} />
      <CheckField label="Show what is left over" checked={o.rest} onChange={(rest) => setThing({ rest })} />
      {o.rest && <div className="flex gap-2"><TextField label="When something is left" value={o.restName} onChange={(restName) => setThing({ restName })} /><TextField label="When it is short" value={o.lossName} onChange={(lossName) => setThing({ lossName })} /></div>}
      <SelectField label="A faint outline of" value={o.ghost ?? ""} options={[["", "Nothing"], [BASE, "The original"], ...e.scenarios.map((s) => [s.id, s.name] as const)]} onChange={(g) => setThing({ ghost: g || undefined })} />
      <div className="flex flex-wrap gap-x-4"><CheckField label="Amounts" checked={o.numbers} onChange={(numbers) => setThing({ numbers })} /><CheckField label="Shares in %" checked={o.share} onChange={(share) => setThing({ share })} /></div>
      <div className="flex gap-2"><TextField label="Name of the total" value={o.totalName} onChange={(totalName) => setThing({ totalName })} /><TextField label="Heading" value={o.title} onChange={(title) => setThing({ title })} /></div>
      {o.view === "receipt" && <TextField label="Show only what was bought" placeholder="Leave empty to list every part" value={o.item} onChange={(item) => setThing({ item })} />}
    </>
  );
}

function Content({ o, scenario }: { o: Obj; scenario: string }) {
  const { setThing: set, sb } = useStudio(), books = booksOf(econOf(sb));
  switch (o.kind) {
    case "prop": return <ProductForm o={o} />;
    case "tag": return <><BindField label="Amount" value={o.value} scenario={scenario} onChange={(value) => set({ value })} /><TextField label="Words on the tag" value={o.label} onChange={(label) => set({ label })} /></>;
    case "figure": return (
      <>
        <BindField label="Amount" value={o.value} scenario={scenario} onChange={(value) => set({ value })} />
        <TextField label="Words under it" value={o.label} onChange={(label) => set({ label })} />
        <TextField label="Words when it is below zero" value={o.lossLabel ?? ""} onChange={(l) => set({ lossLabel: l || undefined })} />
        {o.was === undefined ? <button type="button" className={small} onClick={() => set({ was: typeof o.value === "string" ? `${o.value.trim()}@base` : o.value })}>Show what it was before</button> : <><BindField label="Before" value={o.was} scenario={scenario} onChange={(was) => set({ was })} /><button type="button" className={small} onClick={() => set({ was: undefined })}>Leave out the old value</button></>}
        <ChoiceField label="Shown as" value={o.as} options={[["auto", "As it is"], ["percent", "Percent"], ["short", "Short"]]} onChange={(as) => set({ as })} />
        <ChoiceField label="Colour" value={o.tone} options={[["ink", "Ink"], ["good", "Good"], ["bad", "Bad"], ["accent", "Accent"], ["auto", "By its sign"]]} onChange={(tone) => set({ tone })} />
        <ChoiceField label="Lined up" value={o.align} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(align) => set({ align })} />
        <SliderField label="Size" min={40} max={300} step={2} value={o.size} show={(v) => String(v)} onChange={(size) => set({ size })} />
        <CheckField label="Always show + or −" checked={o.sign} onChange={(sign) => set({ sign })} />
      </>
    );
    case "note": return (
      <>
        <TextField label="Words" rows={2} value={o.text} onChange={(text) => set({ text: text.slice(0, 400) })} />
        <select aria-label="Put a number in the words" className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2 text-base lg:py-1.5 lg:text-[13px]" value="" onChange={(e) => e.target.value && set({ text: `${o.text}${/\s$|^$/.test(o.text) ? "" : " "}{${e.target.value}}` })}>
          <option value="">Put a number in the words…</option>
          {econOf(sb).variables.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        {o.text.includes("{") && <p className={note}>Reads: {books.text(o.text, scenario)}</p>}
        <ChoiceField label="Style" value={o.look} options={[["plain", "Plain"], ["headline", "Headline"], ["slip", "Paper slip"], ["stamp", "Stamp"], ["callout", "Callout"]]} onChange={(look) => set({ look })} />
        <ChoiceField label="Lined up" value={o.align} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(align) => set({ align })} />
        <SliderField label="Size" min={28} max={220} step={2} value={o.size} show={(v) => String(v)} onChange={(size) => set({ size })} />
      </>
    );
    case "graph": return <GraphForm o={o} scenario={scenario} />;
    case "people": return <PeopleForm o={o} scenario={scenario} />;
    case "causes": return <CausesForm o={o} />;
    case "chart": return <ChartForm o={o} scenario={scenario} />;
    case "cash": return <CashForm o={o} scenario={scenario} />;
    case "loan": return <LoanForm o={o} scenario={scenario} />;
    case "grow": return <GrowForm o={o} scenario={scenario} />;
    case "plan": return <PlanForm o={o} />;
    case "flow": return <FlowForm o={o} scenario={scenario} />;
    case "world": return <WorldForm o={o} scenario={scenario} />;
    case "date": return <DateForm o={o} />;
    case "xray": return <XrayForm o={o} scenario={scenario} />;
    case "choice": return <ChoiceForm o={o} scenario={scenario} />;
    case "breakdown": return <BreakdownForm o={o} scenario={scenario} />;
    case "bars": return (
      <>
        <Rows list={o.items} name={(l) => `${books.text(l.name, scenario)}  ${books.say(l.value, scenario)}`} add="Add an amount" onChange={(items, key) => set({ items }, "items" + (key ?? Math.random()))} make={(id) => ({ id, name: "New amount", value: "$1", tone: "auto" as const })}
          row={(l, put) => (
            <>
              <TextField label="Name" value={l.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
              <BindField label="Amount" name={l.name} value={l.value} scenario={scenario} onChange={(value) => put({ value })} />
              <ChoiceField label="Colour" value={l.tone} options={[["auto", "Own"], ["good", "Good"], ["bad", "Bad"]]} onChange={(tone) => put({ tone })} />
              <ColorField label="Own colour" value={l.color} onChange={(color) => put({ color })} />
            </>
          )} />
        <TextField label="Heading" value={o.title} onChange={(title) => set({ title })} />
        <CheckField label="Mark the difference between the first two" checked={o.diff} onChange={(diff) => set({ diff })} />
        {o.diff && <TextField label="Words after the difference" value={o.diffName} onChange={(diffName) => set({ diffName })} />}
        <CheckField label="Lying down" checked={o.sideways} onChange={(sideways) => set({ sideways })} />
        <p className={note}>Bars always start at zero.</p>
      </>
    );
  }
}

// The same times twice: in seconds and in words, or frame by frame.
function When({ o, scene }: { o: Obj; scene: EScene }) {
  const { sb, update, setThing: set, peek } = useStudio(), t = useSeconds(scene), prev = before(sb, scene.id), had = !!prev?.objects.some((x) => x.id === o.id), at = arrivesAt(scene, prev, o), [fine, setFine] = useState(false);
  const fps = sb.meta.fps, long = o.over ?? (had ? 1.1 : ENTER), max = scene.durationInSeconds, e = econOf(sb), tall = sb.meta.height > sb.meta.width;
  const key = (i: number, p: Partial<Key>) => set({ keys: o.keys.map((k, n) => (n === i ? { ...k, ...p } : k)) }, `key${i}${Object.keys(p).join()}`);
  const frames = (name: string, v: number, put: (v: number) => void) => <NumberField label={`${name} (frame)`} min={0} max={Math.round(max * fps)} value={Math.round(v * fps)} onChange={(f) => put(Math.round((f / fps) * 1000) / 1000)} />;
  const parts = arriving(o, prev?.objects.find((x) => x.id === o.id)), times = parts.length ? partTimes(scene, prev, o, parts) : [];
  return (
    <Section title={had ? "When it changes" : "When it comes"}>
      {had && <p className={note}>It was in the scene before, so it carries on from there. This is when it starts to change.</p>}
      <SliderField label={had ? "Starts to change" : "Comes in"} min={0} max={Math.max(0.5, max - 0.2)} step={0.05} value={Math.min(at, max)} show={(v) => `${v.toFixed(2)} s`} onChange={(v) => set((x) => shifted(x, at, v), "at")} />
      <SliderField label={had ? "Change takes" : "Arriving takes"} min={0.1} max={6} step={0.05} value={long} show={(v) => `${v.toFixed(2)} s`} onChange={(over) => set({ over })} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => update((x) => reordered(x, scene.id, o.id, -1))}><ArrowUp size={14} /> Earlier</button>
        <button type="button" className={button} onClick={() => update((x) => reordered(x, scene.id, o.id, 1))}><ArrowDown size={14} /> Later</button>
        <button type="button" className={button} onClick={() => peek(at - 0.4, long + 1.4)}>Play this bit</button>
      </div>
      {!had && <SelectField label="How it comes in" value={o.enter} options={enters.map((x) => [x, enterNames[x]] as const)} onChange={(enter) => set({ enter })} />}
      <CheckField label="Leaves before the scene ends" checked={o.until !== undefined} onChange={(on) => set({ until: on ? Math.round(Math.min(max - 0.5, Math.max(at + 1, t)) * 10) / 10 : undefined })} />
      {o.until !== undefined && <><SliderField label="Leaves" min={at + 0.2} max={max} step={0.05} value={o.until} show={(v) => `${v.toFixed(2)} s`} onChange={(until) => set({ until })} /><SelectField label="How it leaves" value={o.exit} options={exits.map((x) => [x, exitNames[x]] as const)} onChange={(exit) => set({ exit })} /></>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={() => update((x) => addMove(x, scene.id, o.id, t))}><Plus size={14} /> Move it from here</button>
        {o.keys.length > 0 && <span className={note}>{o.keys.length} move{o.keys.length > 1 ? "s" : ""}</span>}
      </div>
      <p className={note}>Press it, then drag it to where it should end up. The move starts at the playhead.</p>
      <button type="button" className={small} aria-expanded={fine} onClick={() => setFine(!fine)}>{fine ? "Hide the frames" : "Set it frame by frame"}</button>
      {fine && (
        <div className="space-y-3 rounded-lg bg-[var(--sunk)] p-2.5" data-testid="frames">
          <div className="flex gap-2">{frames(had ? "Change starts" : "Comes in", at, (v) => set({ at: v }))}{frames("Takes", long, (v) => set({ over: Math.max(0.05, v) }))}</div>
          <SelectField label="Easing" value={o.ease} options={eases.map((x) => [x, easeNames[x]] as const)} onChange={(ease) => set({ ease })} />
          {parts.map((p, i) => <div key={p.id} className="flex items-end gap-2">{frames(p.name.replace(/\{[^}]*\}/g, "…"), times[i], (v) => set((x) => withPartAt(x, p.id, v)))}</div>)}
          {o.keys.map((k, i) => {
            const spot = tall ? k.tall : k;
            return (
              <div key={i} className="space-y-2 border-t border-[var(--line)] pt-2">
                <div className="flex items-center justify-between text-xs font-bold">Move {i + 1}<button type="button" className={iconButton} aria-label={`Remove move ${i + 1}`} onClick={() => set({ keys: o.keys.filter((_, n) => n !== i) })}><Trash2 size={14} /></button></div>
                <div className="flex gap-2">{frames("Starts", k.at, (v) => key(i, { at: v }))}{frames("Takes", k.over, (v) => key(i, { over: v }))}</div>
                <SelectField label="Easing" value={k.ease} options={eases.map((x) => [x, easeNames[x]] as const)} onChange={(ease) => key(i, { ease })} />
                {spot?.x !== undefined && <div className="flex gap-2">{(["x", "y", "w", "h"] as const).map((c) => <NumberField key={c} label={{ x: "Across %", y: "Down %", w: "Width %", h: "Height %" }[c]} min={-90} max={300} step={0.5} value={(spot[c] ?? 0) * 100} onChange={(v) => key(i, tall ? { tall: { ...k.tall!, [c]: v / 100 } } : { [c]: v / 100 })} />)}</div>}
                <div className="flex gap-2"><Amount label="See-through (0 to 1)" value={k.opacity ?? null} empty onChange={(v) => key(i, { opacity: v === null ? undefined : Math.min(1, Math.max(0, v)) })} />{o.kind === "prop" && <Amount label="Taken apart (0 to 1)" value={k.apart ?? null} empty onChange={(v) => key(i, { apart: v === null ? undefined : Math.min(1, Math.max(0, v)) })} />}</div>
                <SelectField label="Its numbers move to" value={k.scenario ?? ""} options={[["", "No change"], [BASE, "The original"], ...e.scenarios.map((s) => [s.id, s.name] as const)]} onChange={(v) => key(i, { scenario: v || undefined })} />
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

function Place({ o, scene }: { o: Obj; scene: EScene }) {
  const { sb, update } = useStudio(), t = useSeconds(scene), tall = sb.meta.height > sb.meta.width, p = whereNow(sb, scene, o, t), put = (v: Partial<{ x: number; y: number; w: number; h: number; rotation: number }>) => update((x) => withObject(x, scene.id, o.id, (y) => placed(y, t, tall, v)), "place" + Object.keys(v).join() + o.id);
  const { setThing } = useStudio();
  return (
    <Section title="Place" open={false}>
      <div className="flex gap-2">{([["x", "Across %"], ["y", "Down %"]] as const).map(([c, name]) => <NumberField key={c} label={name} min={-90} max={190} step={0.5} value={p[c] * 100} onChange={(v) => put({ [c]: v / 100 })} />)}</div>
      <div className="flex gap-2">{([["w", "Width %"], ["h", "Height %"]] as const).map(([c, name]) => <NumberField key={c} label={name} min={1} max={300} step={0.5} value={p[c] * 100} onChange={(v) => put({ [c]: v / 100 })} />)}<NumberField label="Turn °" min={-720} max={720} value={p.rotation} onChange={(rotation) => put({ rotation })} /></div>
      <SliderField label="See-through" min={0} max={1} step={0.05} value={o.opacity} show={(v) => `${Math.round((1 - v) * 100)}%`} onChange={(opacity) => setThing({ opacity })} />
      {tall ? (o.tall ? <button type="button" className={small} onClick={() => setThing({ tall: undefined })}>Forget its place in tall videos</button> : <p className={note}>Moving it here changes only the tall version.</p>) : <p className={note}>Tall videos keep their own places. Switch the shape under Style to set them.</p>}
    </Section>
  );
}

export function ThingInspector({ scene }: { scene: EScene }) {
  const { sb, thing: o, things, setThing: set, select, update } = useStudio(), e = econOf(sb);
  const back = <button type="button" className="mb-2 min-h-10 cursor-pointer text-xs font-semibold text-[var(--act-ink)] hover:underline lg:min-h-0" onClick={() => select(scene.id, null, false)}>‹ Back to the scene</button>;
  if (!o) return <>{back}<h2 className="mb-2 text-[15px] font-bold">{things.length} things</h2><Tools scene={scene} ids={things} /><KeepButton scene={scene} ids={things} /><p className={note + " mt-3"}>Drag one and they all move. Shift and click adds or takes away.</p></>;
  const scenario = o.scenario ?? scene.scenario, many = scenesWith(sb, o.id);
  return (
    <div key={o.id}>
      {back}
      <h2 className="mb-1 text-[15px] font-bold">{thingName(o)}</h2>
      <Tools scene={scene} ids={[o.id]} />
      {o.kind === "graph" && <GraphMoves o={o} scene={scene} />}
      <Actions scene={scene} o={o} />
      <Section title="What it says"><Content o={o} scenario={scenario} />{(o.kind !== "prop" && e.scenarios.length > 0) && <ScenarioPicker econ={e} label="Reads its numbers from" value={scenario} onChange={(s) => set({ scenario: s === scene.scenario ? undefined : s })} />}</Section>
      <When o={o} scene={scene} />
      <Place o={o} scene={scene} />
      <div className="border-t border-[var(--line)] py-3"><KeepButton scene={scene} ids={[o.id]} /></div>
      <Section title="Name" open={false}>
        <TextField label="What you call it" value={o.name} placeholder={thingName({ ...o, name: "" } as Obj)} onChange={(name) => update((x) => everywhere(x, o.id, (y) => ({ ...y, name: name.slice(0, 80) })), "name" + o.id)} />
        <p className={note}>{many > 1 ? `It is the same thing in ${many} scenes, so it moves from one to the next.` : "Copy this scene and it carries on into the copy."}</p>
      </Section>
    </div>
  );
}
