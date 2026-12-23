// The settings of a town and its payments, a map of the world, and the date.
import { useRef } from "react";
import { MapPin, ScanSearch } from "lucide-react";
import { artIds, artNames } from "../../econ/art";
import { econOf, isEcon } from "../../econ/edit";
import { zero } from "../../econ/exact";
import { carriesMoney, follow, ledgerOf } from "../../econ/ledger";
import { booksOf } from "../../econ/model";
import { carrierNames, cargoNames, flowNames, moveNames, placeNames } from "../../econ/names";
import { cargoes, carriers, flowViews, moveKinds, placeKinds, type DateStop, type Move, type ObjOf, type TownPlace, type WorldLeg, type WorldStop } from "../../econ/schema";
import { frameFor } from "../../econ/trade";
import { yearOf } from "../../econ/chart";
import { MOST } from "../../econ/town";
import { cash } from "../../scenes/econ/Flow";
import { CheckField, ChoiceField, ColorField, note, NumberField, SelectField, SliderField, TextField, warn, button } from "../fields";
import { countryList, PlaceFinder } from "../forms";
import { useStudio } from "../store";
import { Rows } from "./ObjectForm";
import { Amount, BindField, small } from "./values";

const Fold = ({ name, children, open }: { name: string; children: React.ReactNode; open?: boolean }) => <details className="rounded-lg border border-[var(--line)] p-2" open={open}><summary className="min-h-9 cursor-pointer text-[13px] font-bold lg:min-h-0">{name}</summary><div className="mt-2 space-y-2.5">{children}</div></details>;
const art = [["", "Its usual one"], ...artIds.map((a) => [a, artNames[a]] as const)] as const;
const nice = (v: number, n = 100) => Math.round(v * n) / n;
const Lit = ({ id, focus, set }: { id: string; focus: string[]; set: (p: { focus: string[] }) => void }) => <CheckField label="Light it, and quieten the rest" checked={focus.includes(id)} onChange={(on) => set({ focus: on ? [...focus, id] : focus.filter((x) => x !== id) })} />;

// A plan of the town, or of the web of payments: drag a dot to move a place.
function Pad({ places, tall, onMove }: { places: TownPlace[]; tall: boolean; onMove: (id: string, x: number, y: number) => void }) {
  const box = useRef<HTMLDivElement>(null), held = useRef<string | null>(null);
  const spot = (p: TownPlace) => (tall && p.tallAt ? p.tallAt : [p.px, p.py]);
  return (
    <div ref={box} role="group" aria-label="Where the places stand" className="relative h-40 touch-none rounded-lg border border-[var(--line)] bg-[var(--tint)]"
      onPointerMove={(e) => { const b = box.current!.getBoundingClientRect(); if (held.current) onMove(held.current, nice(Math.min(1, Math.max(0, (e.clientX - b.left - 14) / (b.width - 28)))), nice(Math.min(1, Math.max(0, (e.clientY - b.top - 14) / (b.height - 28))))); }} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}>
      {places.map((p) => { const [x, y] = spot(p); return <button key={p.id} type="button" aria-label={`${p.name || placeNames[p.is]}: drag it, or use the arrow keys`} className="absolute size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] text-[10px] font-bold" style={{ left: `calc(14px + ${x} * (100% - 28px))`, top: `calc(14px + ${y} * (100% - 28px))` }} title={p.name}
        onPointerDown={(e) => { e.preventDefault(); held.current = p.id; box.current!.setPointerCapture(e.pointerId); }} onKeyDown={(e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); onMove(p.id, nice(Math.min(1, Math.max(0, x + d[0] * 0.1))), nice(Math.min(1, Math.max(0, y + d[1] * 0.1)))); }}>{(p.name || "?").slice(0, 2)}</button>; })}
    </div>
  );
}

export function FlowForm({ o, scenario }: { o: ObjOf<"flow">; scenario: string }) {
  const { sb, setThing: set } = useStudio(), e = econOf(sb), books = booksOf(e), l = ledgerOf(o, books, scenario), tall = sb.meta.height > sb.meta.width, names = o.places.map((p) => [p.id, p.name || placeNames[p.is]] as const), nameOf = (id: string) => names.find(([k]) => k === id)?.[1] ?? "?";
  const more = (x: TownPlace, put: (p: Partial<TownPlace>) => void) => (
    <>
      <TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 60) })} />
      <SelectField label="It is" value={x.is} options={placeKinds.map((k) => [k, placeNames[k]] as const)} onChange={(is) => put({ is })} />
      <BindField label="Money at the start" name={`${x.name} money`} value={x.cash} scenario={scenario} onChange={(v) => put({ cash: v })} />
      <TextField label="Owner, if two places have the same" value={x.owner} onChange={(owner) => put({ owner: owner.slice(0, 60) })} />
      {x.gauge ? (
        <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2">
          <TextField label="What is counted" value={x.gauge.name} onChange={(name) => put({ gauge: { ...x.gauge!, name: name.slice(0, 60) } })} />
          <BindField label="How many" name={x.gauge.name} value={x.gauge.value} scenario={scenario} onChange={(value) => put({ gauge: { ...x.gauge!, value } })} />
          <BindField label="Out of" name={`Most ${x.gauge.name}`} value={x.gauge.max} scenario={scenario} onChange={(max) => put({ gauge: { ...x.gauge!, max } })} />
          <ChoiceField label="This is" value={x.gauge.how} options={[["measured", "Measured"], ["supposed", "A link I suppose"]]} onChange={(how) => put({ gauge: { ...x.gauge!, how } })} />
          <TextField label="In your own words" value={x.gauge.says} onChange={(says) => put({ gauge: { ...x.gauge!, says: says.slice(0, 120) } })} />
          <p className={note}>A bar over the roof. It never opens or closes the building.</p>
          <button type="button" className={small} onClick={() => put({ gauge: undefined })}>Take the bar away</button>
        </div>
      ) : <button type="button" className={small + " block"} onClick={() => put({ gauge: { name: "People at work", value: 90, max: 100, how: "supposed", says: "" } })}>Count something here</button>}
      <Amount label="Closes at (seconds into the scene)" value={x.shutAt ?? null} empty onChange={(v) => put({ shutAt: v === null ? undefined : Math.min(600, Math.max(0, v)) })} />
      {x.shutAt !== undefined && <TextField label="The sign says" value={x.shutWords} onChange={(shutWords) => put({ shutWords: shutWords.slice(0, 60) })} />}
      <Lit id={x.id} focus={o.focus} set={set} />
    </>
  );
  const row = (m: Move, put: (p: Partial<Move>) => void) => (
    <>
      <SelectField label="It is" value={m.what} options={moveKinds.map((k) => [k, moveNames[k]] as const)} onChange={(what) => put({ what })} />
      <TextField label="Name" value={m.name} onChange={(name) => put({ name: name.slice(0, 60) })} />
      <div className="flex gap-2"><SelectField label="From" value={m.from} options={names} onChange={(from) => put({ from })} /><SelectField label="To" value={m.to} options={names} onChange={(to) => put({ to })} /></div>
      <BindField label={carriesMoney(m.what) ? "Amount" : "How many"} name={m.name} value={m.amount} scenario={scenario} onChange={(amount) => put({ amount })} />
      {!carriesMoney(m.what) && <TextField label="Of what" value={m.units} placeholder="pairs, hours" onChange={(units) => put({ units: units.slice(0, 30) })} />}
      <div className="flex gap-2"><NumberField label="Repeats every (days, 0 for once)" min={0} max={366} value={m.every ?? 0} onChange={(every) => put({ every: every || undefined })} /><Amount label="On the way for (seconds)" value={m.takes} onChange={(v) => v !== null && put({ takes: Math.min(20, Math.max(0.2, v)) })} /></div>
      <BindField label="On day" name={`Day of ${m.name}`} value={m.day} scenario={scenario} onChange={(day) => put({ day })} />
      {carriesMoney(m.what) && <SelectField label="Paid out of" value={m.of} options={[["", "Not said"], ...o.moves.filter((x) => x.id !== m.id && x.to === m.from && carriesMoney(x.what)).map((x) => [x.id, x.name || "A payment"] as const)]} onChange={(of) => put({ of })} />}
      <ColorField label="Colour" value={m.color} onChange={(color) => put({ color })} />
      <button type="button" className={small + " block"} onClick={() => set({ focus: follow(o.moves, m.id) })}>Light it, and what was paid out of it</button>
    </>
  );
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={flowViews.map((v) => [v, flowNames[v]] as const)} onChange={(view) => set({ view })} />
      {"why" in l ? <p role="alert" className={warn}>{l.why}</p> : <div data-testid="ledger" className="space-y-1 rounded-lg bg-[var(--sunk)] p-2.5 text-xs">{[...l.accounts.values()].filter((a) => l.entries.some((x) => x.from === a.id || x.to === a.id)).map((a) => <div key={a.id} className="flex justify-between gap-3"><span>{a.name}</span><b className="text-right tabular-nums">{cash(a.end, e.code)}{a.owes.n !== zero.n ? `, owes ${cash(a.owes, e.code)}` : ""}</b></div>)}{l.wrong.map((w) => <p key={w} role="alert" className={warn}>{w}</p>)}</div>}
      <Pad places={o.places} tall={tall} onMove={(id, x, y) => set({ places: o.places.map((p) => (p.id !== id ? p : tall ? { ...p, tallAt: [x, y] as [number, number] } : { ...p, px: x, py: y })) }, `pad${id}`)} />
      <p className={note}>{o.view === "town" ? "In the town each place takes the nearest free lot." : "Drag a dot to move its card."}</p>
      <Rows list={o.places} name={(p) => p.name || placeNames[p.is]} add="Add a place" onChange={(places, key) => set({ places: places.slice(0, MOST), moves: o.moves.filter((m) => places.some((p) => p.id === m.from) && places.some((p) => p.id === m.to)) }, "places" + (key ?? Math.random()))} make={(id): TownPlace => ({ id: `place-${id}`, name: "New place", is: "shop", px: 0.5, py: 0.5, owner: "", cash: 0, shutWords: "Closed" })} row={more} />
      <Fold name={`What moves (${o.moves.length})`} open>
        <Rows list={o.moves} name={(m) => `${m.name || moveNames[m.what]}: ${nameOf(m.from)} → ${nameOf(m.to)}`} add="Add a payment or goods" onChange={(moves, key) => set({ moves }, "moves" + (key ?? Math.random()))} make={(id): Move => ({ id: `move-${id}`, name: "Payment", from: o.places[0]?.id ?? "", to: o.places[1]?.id ?? "", what: "pay", amount: 10, units: "", day: 1, of: "", takes: 1.5 })} row={row} />
      </Fold>
      {o.focus.length > 0 && <button type="button" className={button} onClick={() => set({ focus: [] })}>Light everything again</button>}
      {o.view === "town" && <SelectField label="Come closer to" value={o.near} options={[["", "The whole town"], ...names]} onChange={(near) => set({ near })} />}
      {o.view === "web" && <CheckField label="Only the difference, where two pay each other" checked={o.net} onChange={(net) => set({ net })} />}
      <NumberField label="Days counted" min={1} max={366} value={o.days} onChange={(days) => set({ days })} />
      <CheckField label="Names" checked={o.names} onChange={(v) => set({ names: v })} />
      <TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
    </>
  );
}

const Years = ({ x, put }: { x: { since?: string; till?: string }; put: (p: { since?: string; till?: string }) => void }) => <div className="flex gap-2"><TextField label="There from" value={x.since ?? ""} placeholder="1920" onChange={(v) => put({ since: v.slice(0, 12) || undefined })} /><TextField label="Until" value={x.till ?? ""} placeholder="1933-03" onChange={(v) => put({ till: v.slice(0, 12) || undefined })} /></div>;
export function WorldForm({ o, scenario }: { o: ObjOf<"world">; scenario: string }) {
  const { sb, setThing: set, say } = useStudio(), tall = sb.meta.height > sb.meta.width, names = o.stops.map((s) => [s.id, s.name || "A place"] as const), nameOf = (id: string) => names.find(([k]) => k === id)?.[1] ?? "?", dated = sb.scenes.some((s) => isEcon(s) && s.dates.length > 0);
  const maybe = (label: string, add: string, value: WorldStop["value"], start: number, put: (v: WorldStop["value"]) => void) => (value === undefined ? <button type="button" className={small + " block"} onClick={() => put(start)}>{add}</button> : <div><BindField label={label} value={value} scenario={scenario} onChange={put} /><button type="button" className={small} onClick={() => put(undefined)}>Leave this out</button></div>);
  const countries = countryList().map((c) => c.name).sort();
  return (
    <>
      <PlaceFinder label="Add a place by name" onPick={(p) => { let n = o.stops.length + 1; while (o.stops.some((s) => s.id === `stop${n}`)) n++; const id = `stop${n}`, last = o.stops[o.stops.length - 1]; set({ stops: [...o.stops, { id, name: p.name, says: "", lon: p.coords[0], lat: p.coords[1], side: "auto" as const }], legs: last ? [...o.legs, { id: `way${n}`, from: last.id, to: id, name: "", what: "goods" as const, by: "sea" as const, units: "", known: false, via: [], bend: 0.2, takes: 1.6 }] : o.legs }); say(last ? `${p.name} is joined to ${last.name}.` : `${p.name} is on the map.`); }} />
      <button type="button" className={button} disabled={!o.stops.length} onClick={() => { const f = frameFor(o.stops, sb.meta.width * (tall ? (o.tall?.w ?? 1) : o.w), sb.meta.height * (tall ? (o.tall?.h ?? 0.7) : o.h)); set(tall ? { tallZoom: f.zoom } : { lon: f.lon, lat: f.lat, zoom: f.zoom }); }}><ScanSearch size={14} /> Fit it to these places</button>
      <Rows list={o.stops} name={(s) => s.name || "A place"} add="Add a place by its position" onChange={(stops, key) => set({ stops, legs: o.legs.filter((l) => stops.some((s) => s.id === l.from) && stops.some((s) => s.id === l.to)) }, "stops" + (key ?? Math.random()))} make={(id): WorldStop => ({ id: `stop-${id}`, name: "New place", says: "", lon: nice(o.lon), lat: nice(o.lat), side: "auto" })}
        row={(s, put) => (
          <>
            <TextField label="Name" value={s.name} onChange={(name) => put({ name: name.slice(0, 60) })} /><TextField label="What it is" value={s.says} onChange={(says) => put({ says: says.slice(0, 80) })} />
            <div className="flex gap-2"><Amount label="Longitude" value={s.lon} onChange={(v) => v !== null && put({ lon: Math.min(180, Math.max(-180, v)) })} /><Amount label="Latitude" value={s.lat} onChange={(v) => v !== null && put({ lat: Math.min(90, Math.max(-90, v)) })} /></div>
            <SelectField label="Picture beside it" value={s.prop ?? ""} options={[["", "None"], ...art.slice(1)]} onChange={(p) => put({ prop: p || undefined })} />
            {maybe("Amount here", "Draw a circle as large as an amount", s.value, 50, (value) => put({ value }))}
            <SelectField label="Name stands" value={s.side} options={[["auto", "Where there is room"], ["right", "Right"], ["left", "Left"], ["above", "Above"], ["below", "Below"]]} onChange={(side) => put({ side })} />
            {dated && <Years x={s} put={put} />}<ColorField label="Colour" value={s.color} onChange={(color) => put({ color })} /><Lit id={s.id} focus={o.focus} set={set} />
          </>
        )} />
      <Fold name={`Ways between them (${o.legs.length})`} open>
        <Rows list={o.legs} name={(l) => `${l.name || cargoNames[l.what]}: ${nameOf(l.from)} → ${nameOf(l.to)}`} add="Add a way" onChange={(legs, key) => set({ legs }, "legs" + (key ?? Math.random()))} make={(id): WorldLeg => ({ id: `way-${id}`, from: o.stops[0]?.id ?? "", to: o.stops[1]?.id ?? "", name: "", what: "goods", by: "sea", units: "", known: false, via: [], bend: 0.2, takes: 1.6 })}
          row={(l, put) => (
            <>
              <ChoiceField label="What goes" value={l.what} options={cargoes.map((c) => [c, cargoNames[c]] as const)} onChange={(what) => put({ what })} />
              <TextField label="Name" value={l.name} onChange={(name) => put({ name: name.slice(0, 60) })} />
              <div className="flex gap-2"><SelectField label="From" value={l.from} options={names} onChange={(from) => put({ from })} /><SelectField label="To" value={l.to} options={names} onChange={(to) => put({ to })} /></div>
              {l.what === "goods" && <><SelectField label="How" value={l.by} options={carriers.map((c) => [c, carrierNames[c]] as const)} onChange={(by) => put({ by })} /><SelectField label="Picture that travels" value={l.prop ?? ""} options={art} onChange={(p) => put({ prop: p || undefined })} /></>}
              {maybe(l.what === "pay" ? "Amount" : "How many", l.what === "pay" ? "Say how much" : "Say how many", l.amount, 100, (amount) => put({ amount }))}{l.amount !== undefined && l.what !== "pay" && <TextField label="Of what" placeholder="tonnes, pairs" value={l.units} onChange={(units) => put({ units: units.slice(0, 30) })} />}
              {maybe("Days on the way", "Say how many days it takes", l.days, 14, (days) => put({ days }))}
              <CheckField label="I know this is the way it really went" checked={l.known} onChange={(known) => put({ known })} />{!l.known && <p className={note}>It is drawn broken, and the map says it only joins two places.</p>}
              <TextField label="Passing by (longitude, latitude; one a line)" rows={2} value={l.via.map((v) => v.join(", ")).join("\n")} onChange={(v) => put({ via: v.split("\n").flatMap((r) => { const [a, b] = r.split(/[,;\s]+/).filter(Boolean).map(Number); return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 180 && Math.abs(b) <= 90 ? [[a, b] as [number, number]] : []; }).slice(0, 30) })} />
              <SliderField label="Curve" min={-0.6} max={0.6} step={0.05} value={l.bend} show={(v) => (v ? `${Math.round(v * 100)}%` : "straight")} onChange={(bend) => put({ bend })} />
              {dated && <Years x={l} put={put} />}<ColorField label="Colour" value={l.color} onChange={(color) => put({ color })} /><Lit id={l.id} focus={o.focus} set={set} />
            </>
          )} />
      </Fold>
      <Fold name={`Countries (${o.lands.length})`}>
        <Rows list={o.lands} name={(l) => l.country} add="Colour a country" onChange={(lands, key) => set({ lands }, "lands" + (key ?? Math.random()))} make={(id) => ({ id: `land-${id}`, country: countries.find((c) => !o.lands.some((x) => x.country === c)) ?? "France", name: "" })}
          row={(l, put) => <><SelectField label="Country" value={l.country} options={(countries.includes(l.country) ? countries : [l.country, ...countries]).map((c) => [c, c] as const)} onChange={(country) => put({ country })} />{maybe("Amount", "Shade it by an amount", l.value, 50, (value) => put({ value }))}{dated && <Years x={l} put={put} />}<ColorField label="Colour" value={l.color} onChange={(color) => put({ color })} /></>} />
        <TextField label="What the shading means" value={o.valueName} onChange={(valueName) => set({ valueName: valueName.slice(0, 80) })} />
        <p className={note}>Borders are today&apos;s. For borders of another time, use a map scene and its territories.</p>
      </Fold>
      <Fold name="The view">
        <SelectField label="Shape of the map" value={o.projection} options={[["naturalEarth1", "Whole world"], ["mercator", "Close map"], ["orthographic", "Globe"]]} onChange={(projection) => set({ projection })} />
        <div className="flex gap-2"><Amount label="Longitude" value={o.lon} onChange={(v) => v !== null && set({ lon: Math.min(180, Math.max(-180, v)) })} /><Amount label="Latitude" value={o.lat} onChange={(v) => v !== null && set({ lat: Math.min(90, Math.max(-90, v)) })} /></div>
        <SliderField label={tall ? "Closer, in this shape" : "Closer"} min={0} max={4} step={0.05} value={Math.log(tall ? (o.tallZoom ?? o.zoom) : o.zoom)} show={() => `${nice(tall ? (o.tallZoom ?? o.zoom) : o.zoom)}×`} onChange={(v) => set(tall ? { tallZoom: nice(Math.exp(v)) } : { zoom: nice(Math.exp(v)) })} />
        <CheckField label="A frame, for a small map over something else" checked={o.frame} onChange={(frame) => set({ frame })} />
        {dated && <CheckField label="What is over stays, faintly" checked={o.past} onChange={(past) => set({ past })} />}
        <CheckField label="Names" checked={o.names} onChange={(v) => set({ names: v })} /><TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
      </Fold>
      {o.focus.length > 0 && <button type="button" className={button} onClick={() => set({ focus: [] })}><MapPin size={14} /> Light everything again</button>}
    </>
  );
}

export function DateForm({ o }: { o: ObjOf<"date"> }) {
  const { setThing: set } = useStudio();
  return (
    <>
      <p className={note}>It shows the date this scene is at. Change the dates themselves in the scene&apos;s settings, or here.</p>
      <Dates />
      <SelectField label="Shown to the" value={o.show} options={[["auto", "Detail you gave"], ["year", "Year"], ["month", "Month"], ["day", "Day"]]} onChange={(show) => set({ show })} />
      <ChoiceField label="Lined up" value={o.align} options={[["left", "Left"], ["center", "Middle"], ["right", "Right"]]} onChange={(align) => set({ align })} />
      <NumberField label="Size" min={16} max={300} value={o.size} onChange={(size) => set({ size })} />
      <CheckField label="Say what happened, under it" checked={o.names} onChange={(names) => set({ names })} /><CheckField label="A line from the first date to the last" checked={o.line} onChange={(line) => set({ line })} />
    </>
  );
}
// When this scene is: the one place where film time and economic time meet.
export function Dates() {
  const { scene, setScene } = useStudio();
  if (!isEcon(scene)) return null;
  const put = (dates: DateStop[], key?: string) => setScene({ dates: [...dates].sort((a, b) => a.at - b.at) }, key);
  return (
    <div data-testid="dates" className="space-y-2">
      <Rows list={scene.dates} name={(d) => `${d.to}${d.name ? `: ${d.name}` : ""}`} add="Add a date" make={(id): DateStop => { const last = scene.dates[scene.dates.length - 1]; return { id: `date-${id}`, to: last ? String(Math.floor(yearOf(last.to) ?? 2000) + 1) : "2000", name: "", at: last ? nice(Math.min(scene.durationInSeconds - 0.5, last.at + last.over + 1)) : 0, over: 1 }; }} onChange={(l, key) => put(l as DateStop[], "dates" + (key ?? Math.random()))}
        row={(d, change) => (
          <>
            <TextField label="Date" value={d.to} placeholder="1932, 1932-07 or 1932-07-04" onChange={(to) => change({ to: to.slice(0, 12) })} />{yearOf(d.to) === null && <p role="alert" className={warn}>Write a year, or a year and a month like 1932-07.</p>}
            <TextField label="What happened" value={d.name} onChange={(name) => change({ name: name.slice(0, 80) })} />
            <div className="flex gap-2"><Amount label="Time moves on at (seconds)" value={d.at} onChange={(v) => v !== null && change({ at: Math.min(600, Math.max(0, v)) })} /><Amount label="And takes (seconds)" value={d.over} onChange={(v) => v !== null && change({ over: Math.min(60, Math.max(0, v)) })} /></div>
          </>
        )} />
      <p className={note}>Between two dates the scene stands still, and no time passes. Charts, maps and <code>look(…, now)</code> follow it.</p>
    </div>
  );
}
