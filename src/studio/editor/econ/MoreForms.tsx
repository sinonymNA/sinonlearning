// The settings of graphs, people, causes and charts of data.
import { useState } from "react";
import { artIds, artNames } from "../../econ/art";
import { crossing, crossingWords, areaNames, solve, stretchAt, stretchWords } from "../../econ/graph";
import { linesOf, yearOf } from "../../econ/chart";
import { econOf, moveAlong, shiftCurve, type EScene } from "../../econ/edit";
import { BASE, booksOf } from "../../econ/model";
import { formNames, peopleNames, proofNames } from "../../econ/names";
import { chartForms, peopleViews, priceRules, proofIds, shadeKinds, type Axis, type Curve, type ObjOf, type Series } from "../../econ/schema";
import { spread } from "../../econ/spread";
import { axisSay } from "../../scenes/econ/Graph";
import { button, CheckField, ChoiceField, ColorField, note, primary, SelectField, SliderField, TextField, warn } from "../fields";
import { useStudio } from "../store";
import { titleOf } from "../Timeline";
import { Rows } from "./ObjectForm";
import { Amount, BindField, numberIn, small } from "./values";

const fold = "rounded-lg border border-[var(--line)] p-2", head = "min-h-9 cursor-pointer text-[13px] font-bold lg:min-h-0", box = "w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2 font-mono text-base lg:py-1.5 lg:text-[13px]";
const Fold = ({ name, children, open }: { name: string; children: React.ReactNode; open?: boolean }) => <details className={fold} open={open}><summary className={head}>{name}</summary><div className="mt-2 space-y-2.5">{children}</div></details>;

// Two columns typed or pasted from a sheet. A line that cannot be read is named.
export function TableField<X extends string | number>({ label, value, words, onChange }: { label: string; value: [X, number | null][]; words: boolean; onChange: (rows: [X, number | null][]) => void }) {
  const [draft, setDraft] = useState<string | null>(null), [bad, setBad] = useState("");
  const read = (text: string) => {
    const rows: [X, number | null][] = []; let wrong = "";
    text.split("\n").forEach((l, i) => {
      if (!l.trim()) return;
      const cut = l.includes("\t") ? l.split("\t") : l.includes(";") ? l.split(";") : (/^(.*?),\s*([^,]*(?:,\d{3})*(?:\.\d+)?)$/.exec(l)?.slice(1) ?? [l]), a = cut[0]?.trim() ?? "", b = cut[1]?.trim() ?? "", x = numberIn(a), y = b === "" || /^(n\/?a|\.|-)$/i.test(b) ? null : numberIn(b);
      if (cut.length < 2 || (b !== "" && y === null && !/^(n\/?a|\.|-)$/i.test(b)) || (!words && (x === null || y === null))) wrong ||= `Line ${i + 1} could not be read: “${l.trim().slice(0, 40)}”`;
      else rows.push([(words ? (x !== null && /^-?\d+(\.\d+)?$/.test(a) ? x : a) : x) as X, y]);
    });
    setBad(wrong);
    if (!wrong && rows.length) onChange(rows);
  };
  return (
    <label className="block text-xs font-semibold text-[var(--ink-2)]">{label}
      <textarea rows={Math.min(10, Math.max(4, value.length + 1))} spellCheck={false} className={box + " mt-1 text-[var(--ink)]"} value={draft ?? value.map(([a, b]) => `${a}, ${b ?? ""}`).join("\n")} onFocus={() => setDraft(value.map(([a, b]) => `${a}, ${b ?? ""}`).join("\n"))} onBlur={() => { if (!bad) setDraft(null); }} onChange={(e) => { setDraft(e.target.value); read(e.target.value); }} />
      {bad && <span role="alert" className={warn}>{bad}. The picture keeps what it had.</span>}
    </label>
  );
}

function AxisForm({ name, a, onChange, open }: { name: string; a: Axis; onChange: (p: Partial<Axis>) => void; open?: boolean }) {
  return (
    <Fold name={`${name}: ${a.name || "no name"}, ${a.lo} to ${a.hi}`} open={open}>
      <TextField label="Name" value={a.name} onChange={(v) => onChange({ name: v.slice(0, 60) })} />
      <div className="flex gap-2"><Amount label="From" value={a.unit === "percent" ? a.lo * 100 : a.lo} onChange={(v) => { const lo = v! / (a.unit === "percent" ? 100 : 1); if (lo < a.hi) onChange({ lo }); }} /><Amount label="To" value={a.unit === "percent" ? a.hi * 100 : a.hi} onChange={(v) => { const hi = v! / (a.unit === "percent" ? 100 : 1); if (hi > a.lo) onChange({ hi }); }} /><Amount label="A line every" value={a.step ?? null} empty onChange={(v) => onChange({ step: v && v > 0 ? v : undefined })} /></div>
      <ChoiceField label="Counted in" value={a.unit} options={[["number", "Numbers"], ["money", "Money"], ["percent", "Percent"]]} onChange={(unit) => onChange({ unit })} />
      <CheckField label="Show the numbers along it" checked={a.ticks} onChange={(ticks) => onChange({ ticks })} />
    </Fold>
  );
}

const ruleNames: Record<(typeof priceRules)[number], string> = { none: "No, it settles by itself", price: "One price is charged", ceiling: "A ceiling: no higher", floor: "A floor: no lower" };
export function GraphForm({ o, scenario }: { o: ObjOf<"graph">; scenario: string }) {
  const { sb, setThing: set } = useStudio(), e = econOf(sb), books = booksOf(e), s = solve(o, books, scenario), m = s.market, curves = [["", "Choose…"], ...o.curves.map((c) => [c.id, c.name || c.id] as const)] as const;
  const sayX = (v: number | null) => (v === null ? "none" : axisSay(v, o.across, e.code)), sayY = (v: number | null) => (v === null ? "none" : axisSay(v, o.up, e.code)), D = s.runs.get(o.demand), S = s.runs.get(o.supply), meet = o.demand && o.supply ? crossing(D, S, o) : null;
  const curve = (c: Curve, put: (p: Partial<Curve>) => void) => {
    const run = s.runs.get(c.id), v = c.of === "y" ? "P" : "x";
    return (
      <>
        <TextField label="Name" value={c.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
        <ChoiceField label="Made from" value={c.points ? "table" : "sum"} options={[["sum", "An equation"], ["table", "A table"]]} onChange={(k) => put({ points: k === "table" ? (run?.pts.filter((_, i, l) => i % Math.ceil(l.length / 6) === 0).slice(0, 8).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as [number, number]) ?? [[0, 0], [1, 1]]) : undefined })} />
        {c.points ? <TableField label={`${o.across.name || "Across"}, ${(o.up.name || "up").toLowerCase()}`} words={false} value={c.points} onChange={(points) => put({ points: points as [number, number][] })} /> : (
          <>
            <label className="block text-xs font-semibold text-[var(--ink-2)]">{c.of === "y" ? `${o.across.name || "Across"} at each ${(o.up.name || "height").toLowerCase()} P` : `${o.up.name || "Height"} at each ${(o.across.name || "distance").toLowerCase()} x`}<input className={box + " mt-1 text-[var(--ink)]"} spellCheck={false} value={c.formula} placeholder={`200 - 2 * ${v}`} onChange={(x) => put({ formula: x.target.value.slice(0, 300) })} /></label>
            <ChoiceField label="It answers" value={c.of} options={[["y", "How many at each price"], ["x", "How high at each point"]]} onChange={(of) => put({ of })} />
          </>
        )}
        {run?.why && <p role="alert" className={warn}>{run.why}</p>}
        <BindField label="Moved by" name={`${c.name} moved by`} value={c.shift} scenario={scenario} onChange={(shift) => put({ shift })} />
        <ColorField label="Colour" value={c.color} onChange={(color) => put({ color })} />
        <div className="flex flex-wrap gap-x-4"><CheckField label="Dashed" checked={c.dash} onChange={(dash) => put({ dash })} /><CheckField label="Leave it out of the picture" checked={c.hidden} onChange={(hidden) => put({ hidden })} /></div>
      </>
    );
  };
  return (
    <>
      {(meet || m) && (
        <dl data-testid="market" aria-label="What the graph works out to" className="grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-lg bg-[var(--sunk)] p-2.5 text-xs">
          {meet && <><dt>Where they meet</dt><dd className="text-right font-bold">{meet.kind === "one" ? `${sayX(meet.at[0])} at ${sayY(meet.at[1])}` : crossingWords(meet, (p) => `${sayX(p[0])} at ${sayY(p[1])}`)}</dd></>}
          {m && m.demanded !== null && o.rule !== "none" && <><dt>Wanted</dt><dd className="text-right font-bold">{sayX(m.demanded)}</dd><dt>Offered</dt><dd className="text-right font-bold">{sayX(m.supplied)}</dd><dt>Actually sold</dt><dd className="text-right font-bold">{sayX(m.traded)}</dd><dt>{(m.gap ?? 0) < 0 ? "Surplus" : "Shortage"}</dt><dd className="text-right font-bold">{sayX(Math.abs(m.gap ?? 0))}</dd></>}
          {m && m.tax !== 0 && <><dt>Buyers pay</dt><dd className="text-right font-bold">{sayY(m.pays)}</dd><dt>Sellers keep</dt><dd className="text-right font-bold">{sayY(m.gets)}</dd></>}
          {m && stretchAt(D, [m.traded ?? 0, m.pays ?? m.price ?? 0]) !== null && <><dt>Demand there is</dt><dd className="text-right font-bold">{stretchWords(stretchAt(D, [m.traded ?? 0, m.pays ?? m.price ?? 0])!)}</dd></>}
        </dl>
      )}
      <Rows list={o.curves} name={(c) => c.name} add="Add a curve" make={(id) => ({ id, name: "New curve", of: "x" as const, formula: `${o.up.lo} + ${(o.up.hi - o.up.lo) / (o.across.hi - o.across.lo)} * x`, shift: 0, dash: false, hidden: false })} onChange={(l, key) => set({ curves: l }, "curves" + (key ?? Math.random()))} row={curve} />
      <p className={note}>Drag the dot on a curve in the picture to shift it. Curves can use your shared numbers by name.</p>
      <AxisForm name="Across" a={o.across} onChange={(p) => set((x) => ({ ...x, across: { ...(x as typeof o).across, ...p } }) as typeof o, "across" + Object.keys(p).join())} />
      <AxisForm name="Up" a={o.up} onChange={(p) => set((x) => ({ ...x, up: { ...(x as typeof o).up, ...p } }) as typeof o, "up" + Object.keys(p).join())} />
      <Fold name="The market" open={o.rule !== "none" || o.tax !== undefined}>
        <div className="flex gap-2"><SelectField label="Demand is" value={o.demand} options={curves} onChange={(demand) => set({ demand })} /><SelectField label="Supply is" value={o.supply} options={curves} onChange={(supply) => set({ supply })} /></div>
        <SelectField label="Is the price held somewhere?" value={o.rule} options={priceRules.map((r) => [r, ruleNames[r]] as const)} onChange={(rule) => set({ rule, ...(rule !== "none" && o.price === undefined ? { price: Math.round((o.up.lo + (o.up.hi - o.up.lo) * 0.4) * 100) / 100 } : {}) })} />
        {o.rule !== "none" && <><BindField label="The price" value={o.price ?? 0} scenario={scenario} onChange={(price) => set({ price })} /><TextField label="Name of that price" value={o.priceName} onChange={(priceName) => set({ priceName: priceName.slice(0, 60) })} /></>}
        {o.tax === undefined ? <button type="button" className={small} onClick={() => set({ tax: Math.round((o.up.hi - o.up.lo) * 15) / 100 })}>Add a tax on each sale</button> : <><BindField label="Tax on each one (below zero: a subsidy)" value={o.tax} scenario={scenario} onChange={(tax) => set({ tax })} /><button type="button" className={small} onClick={() => set({ tax: undefined })}>No tax</button></>}
        {o.rule !== "none" && <CheckField label="Whoever values it most buys first" checked={o.best} onChange={(best) => set({ best })} />}
        {o.rule !== "none" && !o.best && <p className={note}>With a shortage, a graph cannot say who gets the units, so buyers’ gains are not shaded until you say this.</p>}
      </Fold>
      <Fold name={`Points (${o.marks.length})`}>
        <Rows list={o.marks} name={(k) => k.name || (k.kind === "cross" ? "Where two curves cross" : k.kind === "on" ? "A point on a curve" : "A point")} add="Add a point" make={(id) => ({ id, name: "", kind: "cross" as const, a: o.curves[0]?.id ?? "", b: o.curves[1]?.id ?? "", drop: true, values: true, stretch: false })} onChange={(l, key) => set({ marks: l }, "marks" + (key ?? Math.random()))}
          row={(k, put) => (
            <>
              <TextField label="Name" value={k.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
              <SelectField label="It is" value={k.kind} options={[["cross", "Where two curves cross"], ["on", "On a curve"], ["spot", "Anywhere"]]} onChange={(kind) => put({ kind, ...(kind !== "cross" && k.px === undefined ? { px: Math.round((o.across.lo + o.across.hi) / 2) } : {}), ...(kind === "spot" && k.py === undefined ? { py: Math.round(((o.up.lo + o.up.hi) / 2) * 100) / 100 } : {}) })} />
              {k.kind !== "spot" && <SelectField label="Curve" value={k.a} options={curves} onChange={(a) => put({ a })} />}{k.kind === "cross" && <SelectField label="And curve" value={k.b} options={curves} onChange={(b) => put({ b })} />}
              {k.kind !== "cross" && <BindField label="Distance along" value={k.px ?? 0} scenario={scenario} onChange={(px) => put({ px })} />}{k.kind === "spot" && <BindField label="Height" value={k.py ?? 0} scenario={scenario} onChange={(py) => put({ py })} />}
              <div className="flex flex-wrap gap-x-4"><CheckField label="Lines to the axes" checked={k.drop} onChange={(drop) => put({ drop })} /><CheckField label="Its numbers" checked={k.values} onChange={(values) => put({ values })} /><CheckField label="Say how elastic it is there" checked={k.stretch} onChange={(stretch) => put({ stretch })} /></div>
            </>
          )} />
      </Fold>
      <Fold name={`Shaded areas (${o.shades.length})`}>
        <Rows list={o.shades} name={(k) => k.name || areaNames[k.kind]} add="Shade an area" make={(id) => ({ id, name: "", kind: "consumer" as const, a: o.curves[0]?.id ?? "", b: o.curves[1]?.id ?? "" })} onChange={(l, key) => set({ shades: l }, "shades" + (key ?? Math.random()))}
          row={(k, put) => (
            <>
              <SelectField label="It is" value={k.kind} options={shadeKinds.map((x) => [x, areaNames[x]] as const)} onChange={(kind) => put({ kind })} /><TextField label="Name" value={k.name} placeholder={areaNames[k.kind]} onChange={(name) => put({ name: name.slice(0, 80) })} />
              {(k.kind === "between" || k.kind === "under") && <><SelectField label="Curve" value={k.a} options={curves} onChange={(a) => put({ a })} />{k.kind === "between" && <SelectField label="And curve" value={k.b} options={curves} onChange={(b) => put({ b })} />}<BindField label="From" value={k.start ?? o.across.lo} scenario={scenario} onChange={(start) => put({ start })} /><BindField label="To" value={k.stop ?? o.across.hi} scenario={scenario} onChange={(stop) => put({ stop })} /></>}
              <ColorField label="Colour" value={k.color} onChange={(color) => put({ color })} />
            </>
          )} />
      </Fold>
      <SelectField label="Keep the old lines from" value={o.ghost ?? ""} options={[["", "Nothing"], [BASE, "The original"], ...e.scenarios.map((x) => [x.id, x.name] as const)]} onChange={(g) => set({ ghost: g || undefined })} />
      <TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
      <CheckField label="These curves were measured, with a source" checked={o.measured} onChange={(measured) => set({ measured })} />
      {!o.measured && <p className={note}>It is a teaching model, and the picture says “Illustrative example”.</p>}
    </>
  );
}

// Two different questions, and two different answers on the graph.
export function GraphMoves({ o, scene }: { o: ObjOf<"graph">; scene: EScene }) {
  const s = useStudio(), books = booksOf(econOf(s.sb)), now = solve(o, books, o.scenario ?? scene.scenario), here = now.market?.price ?? now.market?.free?.[1] ?? null, [what, setWhat] = useState<"along" | "shift" | null>(null);
  const [to, setTo] = useState<number | null>(null), [by, setBy] = useState<number | null>(null), [which, setWhich] = useState(o.demand || o.curves[0]?.id || ""), [name, setName] = useState(""), c = o.curves.find((x) => x.id === which);
  const go = (made: [typeof s.sb, string]) => { setWhat(null); setTo(null); setBy(null); setName(""); s.go(made[0], made[1], [o.id]); s.say("The next scene shows that one change. The first one is as it was."); };
  if (!o.curves.length) return null;
  return (
    <div className="mb-3 space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className={button + " !px-2 !text-xs"} aria-expanded={what === "along"} disabled={!o.demand || !o.supply} onClick={() => setWhat(what === "along" ? null : "along")}>The price changes</button>
        <button type="button" className={button + " !px-2 !text-xs"} aria-expanded={what === "shift"} onClick={() => setWhat(what === "shift" ? null : "shift")}>A curve shifts</button>
      </div>
      {what === "along" && <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5"><Amount label="The new price" value={to ?? (here === null ? 0 : Math.round(here * 100) / 100)} onChange={setTo} /><button type="button" className={primary + " w-full"} disabled={to === null} onClick={() => go(moveAlong(s.sb, scene.id, o.id, to!))}>Make the scene</button><p className={note}>Neither curve moves. Buyers and sellers move along their own curves to the new price.</p></div>}
      {what === "shift" && <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5"><SelectField label="Which curve" value={which} options={o.curves.map((x) => [x.id, x.name || x.id] as const)} onChange={setWhich} /><Amount label={c?.of === "x" ? "Up by (below zero: down)" : "More at every price (below zero: fewer)"} value={by ?? 0} onChange={setBy} /><TextField label="Because" value={name} placeholder={`${c?.name || "The curve"} shifts`} onChange={setName} /><button type="button" className={primary + " w-full"} disabled={!by} onClick={() => go(shiftCurve(s.sb, scene.id, o.id, which, by!, name.trim() || `${c?.name || "The curve"} shifts`))}>Make the scene</button><p className={note}>The whole curve moves, and the old one stays behind as a faint line.</p></div>}
    </div>
  );
}

export function PeopleForm({ o, scenario }: { o: ObjOf<"people">; scenario: string }) {
  const { sb, setThing: set } = useStudio(), e = econOf(sb), books = booksOf(e), got = spread(o.list.map((x) => { const a = books.value(x.value, scenario); return { v: a.ok ? a.n : null }; }));
  const say = (v: number | null) => (v === null ? "no value" : axisSay(v, { name: "", lo: 0, hi: 1, unit: o.list.some((x) => { const a = books.value(x.value, scenario); return a.ok && Object.keys(a.u.dims).length > 0; }) ? "money" : "number", ticks: true }, e.code));
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={peopleViews.map((v) => [v, peopleNames[v]] as const)} onChange={(view) => set({ view })} />
      <p className={note}>The same people in another shape. Use “Turn into…” to see one become the other.</p>
      <p data-testid="spread" className="rounded-lg bg-[var(--sunk)] p-2.5 text-xs">Mean <b>{say(got.mean)}</b>, median <b>{say(got.median)}</b>{got.missing > 0 && <span className={warn}>. {got.missing} without a value, left out of both.</span>}{got.below > 0 && <span className={warn}>. {got.below} below zero, so shares of the whole can mislead.</span>}</p>
      <Rows list={o.list} name={(l) => `${books.text(l.name, scenario)}  ${books.say(l.value, scenario)}`} add="Add a person" onChange={(list, key) => set({ list }, "list" + (key ?? Math.random()))} make={(id) => ({ id, name: `Person ${o.list.length + 1}`, value: "$10" })}
        row={(l, put) => <><TextField label="Name" value={l.name} onChange={(name) => put({ name: name.slice(0, 60) })} /><BindField label="Amount" name={l.name} value={l.value} scenario={scenario} onChange={(value) => put({ value })} /><ColorField label="Colour" value={l.color} onChange={(color) => put({ color })} /><CheckField label="Light this one, and quieten the rest" checked={o.focus.includes(l.id)} onChange={(on) => set({ focus: on ? [...o.focus, l.id] : o.focus.filter((x) => x !== l.id) })} /></>} />
      {(o.view === "queue" || o.view === "schedule") && (o.price === undefined ? <button type="button" className={small} onClick={() => set({ price: "$50" })}>Set a price and see who buys</button> : <><BindField label="Price" value={o.price} scenario={scenario} onChange={(price) => set({ price })} /><button type="button" className={small} onClick={() => set({ price: undefined })}>No price</button></>)}
      {o.view === "ranked" && <div className="flex flex-wrap gap-x-4"><CheckField label="Mean" checked={o.mean} onChange={(mean) => set({ mean })} /><CheckField label="Median" checked={o.median} onChange={(median) => set({ median })} /></div>}
      {(o.view === "share" || o.view === "lorenz") && <SliderField label="Mark the share of the top" min={0} max={1} step={0.05} value={o.top} show={(v) => (v ? `${Math.round(v * 100)}%` : "None")} onChange={(top) => set({ top })} />}
      <CheckField label="Amounts" checked={o.numbers} onChange={(numbers) => set({ numbers })} />
      <TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
    </>
  );
}

export function CausesForm({ o }: { o: ObjOf<"causes"> }) {
  const { sb, select, setThing: set } = useStudio(), names = o.nodes.map((n) => [n.id, n.name || n.id] as const);
  const loop = (() => { const seen = new Set<string>(), on = new Set<string>(), go = (id: string): boolean => { if (on.has(id)) return true; if (seen.has(id)) return false; seen.add(id); on.add(id); const r = o.links.filter((l) => l.from === id).some((l) => go(l.to)); on.delete(id); return r; }; return o.nodes.some((n) => go(n.id)); })();
  return (
    <>
      <Rows list={o.nodes} name={(n) => n.name} add="Add a box" onChange={(nodes, key) => set({ nodes, links: o.links.filter((l) => nodes.some((n) => n.id === l.from) && nodes.some((n) => n.id === l.to)) }, "nodes" + (key ?? Math.random()))} make={(id) => ({ id, name: "Something", says: "", px: 0.5, py: 0.85 })}
        row={(n, put) => (
          <>
            <TextField label="What happens" value={n.name} onChange={(name) => put({ name: name.slice(0, 80) })} /><TextField label="More words, or a number in {brackets}" value={n.says} onChange={(says) => put({ says: says.slice(0, 120) })} />
            <SelectField label="Picture" value={n.prop ?? ""} options={[["", "None"], ...artIds.map((a) => [a, artNames[a]] as const)]} onChange={(p) => put({ prop: p || undefined })} />
            <div className="flex gap-2"><SliderField label="Across" min={0} max={1} step={0.01} value={n.px} show={(v) => `${Math.round(v * 100)}%`} onChange={(px) => put({ px })} /><SliderField label="Down" min={0} max={1} step={0.01} value={n.py} show={(v) => `${Math.round(v * 100)}%`} onChange={(py) => put({ py })} /></div>
          </>
        )} />
      <Fold name={`Arrows (${o.links.length})`} open>
        <Rows list={o.links} name={(l) => `${o.nodes.find((n) => n.id === l.from)?.name ?? "?"} → ${o.nodes.find((n) => n.id === l.to)?.name ?? "?"}`} add="Add an arrow" onChange={(links, key) => set({ links }, "links" + (key ?? Math.random()))} make={(id) => ({ id, from: o.nodes[0]?.id ?? "", to: o.nodes[1]?.id ?? "", how: "", only: "", later: "", scene: "", proof: "argued" as const, way: "" as const })}
          row={(l, put) => (
            <>
              <div className="flex gap-2"><SelectField label="From" value={l.from} options={names} onChange={(from) => put({ from })} /><SelectField label="To" value={l.to} options={names} onChange={(to) => put({ to })} /></div>
              <TextField label="How it works" placeholder="Shops pay more for flour" value={l.how} onChange={(how) => put({ how: how.slice(0, 120) })} />{!l.how.trim() && !l.only.trim() && <p className={warn}>Say how one leads to the other, or viewers have to take it on trust.</p>}
              <TextField label="Only if" value={l.only} onChange={(only) => put({ only: only.slice(0, 120) })} />
              <TextField label="After how long" value={l.later} onChange={(later) => put({ later: later.slice(0, 60) })} />
              <div className="flex items-end gap-2"><SelectField label="The scene that shows it" value={l.scene} options={[["", "None"], ...sb.scenes.map((s) => [s.id, titleOf(s)] as const)]} onChange={(scene) => put({ scene })} />{l.scene && <button type="button" className={button} onClick={() => select(l.scene)}>Go there</button>}</div>
              <SelectField label="How sure is it" value={l.proof} options={proofIds.map((p) => [p, proofNames[p]] as const)} onChange={(proof) => put({ proof })} />
              <ChoiceField label="It means" value={l.way} options={[["", "Not said"], ["more", "More"], ["less", "Less"]]} onChange={(way) => put({ way })} />
            </>
          )} />
      </Fold>
      {loop && <p className={note}>The arrows run in a circle. Nothing is worked out from it, so say in your own words when it stops.</p>}
      {o.focus.length > 0 && <button type="button" className={button} onClick={() => set({ focus: [] })}>Light everything again</button>}
      <SelectField label="Light one path" value="" options={[["", "Choose where it starts…"], ...names]} onChange={(from) => { if (!from) return; const seen = new Set<string>([from]); for (let k = 0; k < 30; k++) for (const l of o.links) if (seen.has(l.from)) { seen.add(l.id); seen.add(l.to); } set({ focus: [...seen] }); }} />
    </>
  );
}

export function ChartForm({ o, scenario }: { o: ObjOf<"chart">; scenario: string }) {
  const { sb, setThing: set } = useStudio(), e = econOf(sb), { lines } = linesOf(o, e), data = e.datasets;
  const row = (s: Series, put: (p: Partial<Series>) => void) => {
    const d = data.find((x) => x.id === s.data), why = lines.find((l) => l.s.id === s.id)?.why;
    return (
      <>
        <TextField label="Name" value={s.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
        <SelectField label="Numbers from" value={s.data ?? ""} options={[["", "Typed here"], ...data.map((x) => [x.id, x.name] as const)]} onChange={(id) => { const x = data.find((k) => k.id === id); put(x ? { data: id, xs: x.columns[0]?.id, ys: (x.columns.find((c, i) => i > 0 && x.rows.some((r) => typeof r[i] === "number")) ?? x.columns[1])?.id } : { data: undefined }); }} />
        {d ? <div className="flex gap-2"><SelectField label="Across" value={s.xs ?? ""} options={d.columns.map((c) => [c.id, c.name] as const)} onChange={(xs) => put({ xs })} /><SelectField label="Up" value={s.ys ?? ""} options={d.columns.map((c) => [c.id, c.name] as const)} onChange={(ys) => put({ ys })} /></div> : <TableField label="One line each: across, up" words value={s.rows ?? []} onChange={(rows) => put({ rows })} />}
        {why && <p role="alert" className={warn}>{why}</p>}
        <Amount label="A projection from (across)" value={s.ahead ?? null} empty onChange={(v) => put({ ahead: v ?? undefined })} />
        <ColorField label="Colour" value={s.color} onChange={(color) => put({ color })} />
        <CheckField label="Light it, and quieten the rest" checked={o.focus.includes(s.id)} onChange={(on) => set({ focus: on ? [...o.focus, s.id] : o.focus.filter((x) => x !== s.id) })} />
      </>
    );
  };
  return (
    <>
      <SelectField label="Drawn as" value={o.form} options={chartForms.map((f) => [f, formNames[f]] as const)} onChange={(form) => set({ form })} />
      <Rows list={o.series} name={(s) => s.name} add="Add a line" make={(id) => ({ id, name: "New line", dash: false, rows: [[1, 1], [2, 2], [3, 3]] as [number, number][] })} onChange={(l, key) => set({ series: l }, "series" + (key ?? Math.random()))} row={row} />
      <CheckField label="The marker follows this scene's date" checked={o.follow} onChange={(follow) => set({ follow })} />
      {o.follow && <CheckField label="Draw only up to it" checked={o.upTo} onChange={(upTo) => set({ upTo })} />}
      <TextField label="Compare with an earlier date" value={o.since ?? ""} placeholder="1929 or 1929-10" onChange={(v) => set({ since: v.slice(0, 12) || undefined })} />
      {o.since && (yearOf(o.since) === null ? <p role="alert" className={warn}>Write a year, or a year and a month like 1929-10.</p> : <TextField label="Call that date" value={o.sinceName} onChange={(v) => set({ sinceName: v.slice(0, 60) })} />)}
      {o.follow ? null : o.cursor === undefined ? <button type="button" className={small} onClick={() => set({ cursor: lines[0]?.pts[Math.floor(lines[0].pts.length / 2)]?.x ?? 0 })}>Put a marker on a moment</button> : <><BindField label="The marker stands at" value={o.cursor} scenario={scenario} onChange={(cursor) => set({ cursor })} /><CheckField label="Draw only up to it" checked={o.upTo} onChange={(upTo) => set({ upTo })} /><button type="button" className={small} onClick={() => set({ cursor: undefined, upTo: false })}>No marker</button></>}
      <Fold name={`Moments (${o.events.length})`}><Rows list={o.events} name={(x) => x.name} add="Name a moment" make={(id) => ({ id, name: "What happened", px: lines[0]?.pts[1]?.x ?? 0 })} onChange={(l, key) => set({ events: l }, "events" + (key ?? Math.random()))} row={(x, put) => <><TextField label="What happened" value={x.name} onChange={(name) => put({ name: name.slice(0, 80) })} /><Amount label="When (across)" value={x.px} onChange={(v) => v !== null && put({ px: v })} /></>} /></Fold>
      <Fold name="Axes"><TextField label="Name across" value={o.across.name} onChange={(name) => set({ across: { ...o.across, name: name.slice(0, 60) } })} /><TextField label="Name up" value={o.up.name} onChange={(name) => set({ up: { ...o.up, name: name.slice(0, 60) } })} /><ChoiceField label="Up is counted in" value={o.up.unit} options={[["number", "Numbers"], ["money", "Money"], ["percent", "Percent"]]} onChange={(unit) => set({ up: { ...o.up, unit } })} /><div className="flex gap-2"><Amount label="Lowest up" value={o.up.lo ?? null} empty onChange={(v) => set({ up: { ...o.up, lo: v ?? undefined } })} /><Amount label="Highest up" value={o.up.hi ?? null} empty onChange={(v) => set({ up: { ...o.up, hi: v ?? undefined } })} /></div><CheckField label="Begin at zero" checked={o.zero} onChange={(zero) => set({ zero })} />{!o.zero && <p className={note}>The chart says when it does not start at zero.</p>}</Fold>
      <CheckField label="Names at the ends of the lines" checked={o.ends} onChange={(ends) => set({ ends })} />
      <TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
    </>
  );
}
