// The battlefield's own form. The playhead says which phase is being worked
// on: whatever is dragged on the field, or changed here, belongs to it.
import { ArrowDown, Eye, PenLine, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { sceneAt } from "../actions";
import { engine, fieldAt, phaseNow, plans, planned, restOf, vesselOf, withMove, withoutPhase, withoutSide, withoutUnit, type Battle, type Move } from "../battle";
import { groundKinds, lights, soils, unitKinds, vessels } from "../schema";
import { button, CheckField, ChoiceField, ColorField, iconButton, note, NumberField, Section, SelectField, SliderField, TextField } from "./fields";
import { MainMedia, PlaceFinder } from "./forms";
import { useFrame, useStudio } from "./store";

const vesselNames = { galley: "Galley, with oars", warship: "Sailing warship", steamer: "Paddle steamer", junk: "Chinese junk", carrier: "Aircraft carrier", destroyer: "Modern warship, with guns" } as const;
const kindNames = { foot: "Foot", horse: "Horse", guns: "Guns", tanks: "Tanks", ships: "Ships", planes: "Planes", command: "Command" } as const;
const groundNames = { river: "River", road: "Road", wall: "Wall", hill: "Hill", wood: "Wood", town: "Town", marsh: "Marsh", sea: "Sea or lake", island: "Island", chain: "Chain" } as const;
const lightNames = { day: "Day", dawn: "Early morning", dusk: "Evening", night: "Night", storm: "Storm clouds" } as const, soilNames = { grass: "Green grass", dry: "Dry grass", desert: "Sand", snow: "Snow", mud: "Mud" } as const;
const states = [["stands", "Stands"], ["fights", "Fights"], ["breaks", "Breaks"], ["gone", "Is destroyed"]] as const;
const at = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x));
const tab = (on: boolean) => button + (on ? " !border-[var(--strong)] !bg-[var(--accent)]" : "");

// How many, or nobody knows.
function MenField({ label, value, onChange }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void }) {
  return <TextField label={label} value={value === undefined ? "" : value.toLocaleString("en-US")} placeholder="Unknown" onChange={(v) => { const d = v.replace(/\D/g, ""); onChange(d ? Math.min(1e8, Number(d)) : undefined); }} />;
}

export function BattleForm({ scene }: { scene: Battle }) {
  const { sb, player, setScene, unit, pickUnit, showPhase, startSketch, say } = useStudio(), frame = useFrame(player), [side, setSide] = useState(0);
  const here = sceneAt(sb, frame), k = sb.scenes[here.index]?.id === scene.id ? phaseNow(scene, here.seconds) : -1, phase = scene.phases[k];
  const put = (s: Battle, key = "") => setScene({ units: s.units, phases: s.phases, ground: s.ground, sides: s.sides }, key);
  const u = scene.units.find((x) => x.id === unit), i = u ? scene.units.indexOf(u) : -1, now = u && fieldAt(scene, restOf(scene, k)).find((n) => n.unit.id === u.id), move = u && phase?.moves.find((m) => m.unit === u.id);
  const own = (p: Partial<NonNullable<typeof u>>, key: string) => setScene({ units: at(scene.units, i, p) }, `u${i}${key}`);
  const step = (p: Partial<Omit<Move, "unit">>, key: string) => u && put(withMove(scene, u.id, k, p), `m${k}${i}${key}`);
  const sideName = (n: number) => scene.sides[n]?.name || `Side ${n + 1}`, unitName = (x: Battle["units"][number]) => x.name || `${sideName(x.side)}, ${kindNames[x.kind].toLowerCase()} ${scene.units.filter((y) => y.side === x.side && y.kind === x.kind).indexOf(x) + 1}`;
  const mine = Math.min(side, scene.sides.length - 1);
  return (
    <>
      <Section title="The battle">
        <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => setScene({ headline: v || undefined })} />
        <TextField label="It begins" value={scene.opens} placeholder="Morning, 2 August 216 BCE" onChange={(opens) => setScene({ opens })} />
        <TextField label="Who is fighting, and why" value={scene.intro} placeholder="Hannibal has invaded Italy, so Rome sends a huge army to stop him." onChange={(intro) => setScene({ intro })} />
        <p className={note}>One sentence, for somebody who has never heard of this battle.</p>
        <ChoiceField label="They carry" value={scene.dress} options={[["shields", "Shields"], ["muskets", "Muskets"], ["modern", "Modern arms"]] as const} onChange={(dress) => setScene({ dress }, "")} />
        <ChoiceField label="Drawn as" value={scene.troops === "blocks" ? "blocks" : scene.look} options={[["model", "Scale model"], ["flat", "Drawing"], ["blocks", "Map maker’s blocks"]] as const} onChange={(v) => setScene(v === "blocks" ? { troops: "blocks" } : { troops: "men", look: v }, "")} />
        {scene.troops === "men" && scene.look === "model" && (
          <>
            {!engine.works && <p className={note}>This browser cannot draw in 3D, so you see the drawing. The model comes back in one that can.</p>}
            {engine.works && !!scene.mediaUrl && scene.mapShown > 0 && <p className={note}>The model shows once the traced map is faded out.</p>}
            <div className="flex gap-2">
              <SelectField label="The ground" value={scene.soil} options={soils.map((v) => [v, soilNames[v]] as const)} onChange={(soil) => setScene({ soil }, "")} />
              <SelectField label="The light" value={scene.light} options={lights.map((v) => [v, lightNames[v]] as const)} onChange={(light) => setScene({ light }, "")} />
            </div>
            <p className={note}>The soldiers show who stood where. Put how many there really were in the numbers.</p>
          </>
        )}
        <TextField label="Whose account this follows" value={scene.source} placeholder="Polybius, Histories, book 3" onChange={(source) => setScene({ source })} />
        <p className={note}>{scene.units.length ? "Start again from a plan. It replaces the units, phases and ground:" : "Start from a plan, then pull it about:"}</p>
        <div className="flex flex-wrap gap-1.5">{Object.entries(plans).map(([id, p]) => <button key={id} type="button" className={button} title={p.about} onClick={() => { put(planned(scene, id)); pickUnit(null); say(`${p.about}. Undo brings the old one back.`); }}>{p.name}</button>)}</div>
      </Section>

      <Section title="What happens">
        <div role="group" aria-label="Phases" className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={k < 0} className={tab(k < 0)} onClick={() => showPhase(-1)}>Start</button>
          {scene.phases.map((_, n) => <button key={n} type="button" aria-pressed={k === n} className={tab(k === n)} onClick={() => showPhase(n)}>{n + 1}</button>)}
          {scene.phases.length < 12 && <button type="button" className={button} onClick={() => {
            const phases = [...scene.phases, { time: "", title: "", moves: [], focus: [] }];
            setScene({ phases, durationInSeconds: Math.min(120, Math.max(scene.durationInSeconds, 4 + phases.length * 2.8)) }, "");
            setTimeout(() => document.querySelector<HTMLButtonElement>(`[aria-label="Phases"] button:nth-child(${phases.length + 1})`)?.click(), 120);
          }}><Plus size={14} /> Add a phase</button>}
        </div>
        <p className={note}>{k < 0 ? "How they stood before it began. Drag units on the field to place them." : "Drag a unit to where it went in this phase. The start and the other phases stay as they are."}</p>
        {phase && (
          <>
            <div className="flex gap-2">
              <TextField label="Time" value={phase.time} placeholder="Noon" onChange={(time) => setScene({ phases: at(scene.phases, k, { time }) }, `pt${k}`)} />
              <TextField label="What happens" value={phase.title} placeholder="The centre gives way" onChange={(title) => setScene({ phases: at(scene.phases, k, { title }) }, `pn${k}`)} />
            </div>
            {scene.troops === "men" && scene.look === "model" && <SelectField label="The light" value={phase.light ?? "same"} options={[["same", "Stays as it was"], ...lights.map((v) => [v, lightNames[v]] as const)] as const} onChange={(v) => setScene({ phases: at(scene.phases, k, { light: v === "same" ? undefined : v }) }, "")} />}
            <div className="flex flex-wrap gap-2">
              {u && <button type="button" aria-pressed={phase.focus.includes(u.id)} className={tab(phase.focus.includes(u.id))} onClick={() => setScene({ phases: at(scene.phases, k, { focus: phase.focus.includes(u.id) ? phase.focus.filter((f) => f !== u.id) : [...phase.focus, u.id] }) }, "")}><Eye size={14} /> All eyes on {unitName(u)}</button>}
              {phase.focus.length > 0 && <button type="button" className={button} onClick={() => setScene({ phases: at(scene.phases, k, { focus: [] }) }, "")}>Show everyone again</button>}
              <button type="button" className={button} onClick={() => { put(withoutPhase(scene, k)); }}><Trash2 size={14} /> Remove this phase</button>
            </div>
            {!phase.focus.length && <p className={note}>The moment that decided it: pick a unit and choose “All eyes on”. The others step back.</p>}
          </>
        )}
      </Section>

      <Section title="How it ended">
        <TextField label="Who won" value={scene.outcome} placeholder="Hannibal wins" onChange={(outcome) => setScene({ outcome })} />
        <TextField label="What it cost, or changed" value={scene.outcomeNote} onChange={(outcomeNote) => setScene({ outcomeNote })} />
      </Section>

      <Section title={`Units (${scene.units.length})`}>
        {scene.sides.length > 1 && <ChoiceField label="Add to" value={String(mine)} options={scene.sides.map((_, n) => [String(n), sideName(n)] as const)} onChange={(v) => setSide(Number(v))} />}
        {scene.units.length < 40 && <div className="flex flex-wrap gap-1.5">{unitKinds.map((kind) => (
          <button key={kind} type="button" className={button} onClick={() => {
            const n = scene.units.filter((x) => x.side === mine).length, id = `u${Math.max(0, ...scene.units.map((x) => Number(x.id.slice(1)) || 0)) + 1}`;
            setScene({ units: [...scene.units, { id, side: mine, kind, name: "", commander: "", x: 0.3 + (n % 4) * 0.14, y: mine % 2 ? 0.3 + Math.floor(n / 4) * 0.1 : 0.72 - Math.floor(n / 4) * 0.1, angle: mine % 2 ? 180 : 0, w: kind === "guns" || kind === "command" ? 0.07 : kind === "foot" ? 0.12 : 0.09, sure: true, enters: Math.max(0, k + 1) }] }, "");
            pickUnit(id);
          }}><Plus size={13} /> {kindNames[kind]}</button>))}</div>}
        {k >= 0 && <p className={note}>Added now, it arrives in phase {k + 1}.</p>}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Units">{scene.units.map((x) => <button key={x.id} type="button" aria-pressed={x.id === unit} className={tab(x.id === unit)} onClick={() => pickUnit(x.id === unit ? null : x.id)}>{unitName(x)}</button>)}</div>
        {u && now && (
          <div className="space-y-2.5 rounded-xl border border-[var(--line)] p-2.5" data-testid="unit">
            <div className="flex items-end gap-1">
              <TextField label="Name" value={u.name} placeholder="Gallic infantry" onChange={(name) => own({ name }, "n")} />
              <TextField label="Led by" value={u.commander} onChange={(commander) => own({ commander }, "c")} />
              <button type="button" className={iconButton} aria-label={`Remove ${unitName(u)}`} onClick={() => { put(withoutUnit(scene, u.id)); pickUnit(null); }}><Trash2 size={15} /></button>
            </div>
            <SelectField label="Kind" value={u.kind} options={unitKinds.map((x) => [x, kindNames[x]] as const)} onChange={(kind) => own({ kind }, "k")} />
            {u.kind === "ships" && <SelectField label="Ship" value={vesselOf(scene, u)} options={vessels.map((x) => [x, vesselNames[x]] as const)} onChange={(vessel) => own({ vessel }, "k")} />}
            {scene.sides.length > 1 && <SelectField label="Side" value={String(u.side)} options={scene.sides.map((_, n) => [String(n), sideName(n)] as const)} onChange={(v) => own({ side: Number(v) }, "s")} />}
            <SliderField label="Width of its front" min={0.03} max={0.4} step={0.005} value={u.w} show={(v) => `${Math.round(v * 100)}%`} onChange={(w) => own({ w }, "w")} />
            <p className="pt-1 text-[13px] font-bold">{k < 0 ? "At the start" : `In phase ${k + 1}`}</p>
            <MenField label="How many" value={now.men} onChange={(men) => step({ men }, "m")} />
            <SliderField label="Facing" min={0} max={359} step={1} value={((Math.round(now.angle) % 360) + 360) % 360} show={(v) => `${v}°`} onChange={(angle) => step({ angle }, "a")} />
            {k >= 0 && (
              <>
                <ChoiceField label="How it fares" value={now.status} options={states} onChange={(status) => step({ status }, "f")} />
                {move && <SliderField label="Goes round to one side" min={-1} max={1} step={0.05} value={move.bend} show={(v) => (Math.abs(v) < 0.03 ? "Straight" : v > 0 ? "One way" : "The other")} onChange={(bend) => step({ bend: Math.abs(bend) < 0.03 ? 0 : bend }, "b")} />}
                {move && <button type="button" className={button} onClick={() => setScene({ phases: at(scene.phases, k, { moves: phase!.moves.filter((m) => m !== move) }) }, "")}>It does nothing in this phase</button>}
              </>
            )}
            <CheckField label="Nobody knows exactly where" checked={!u.sure} onChange={(on) => own({ sure: !on }, "")} />
            {scene.phases.length > 0 && <SelectField label="Arrives" value={String(u.enters)} options={[["0", "There from the start"], ...scene.phases.map((p, n) => [String(n + 1), `Phase ${n + 1}${p.title ? `: ${p.title}` : ""}`] as const)]} onChange={(v) => own({ enters: Number(v) }, "e")} />}
          </div>
        )}
      </Section>

      <Section title="Sides">
        {scene.sides.map((s, n) => (
          <div key={n} className="flex items-end gap-2">
            <TextField label={`Side ${n + 1}`} value={s.name} onChange={(name) => setScene({ sides: at(scene.sides, n, { name }) }, `s${n}`)} />
            <TextField label="In a few words" value={s.note} placeholder="About 50,000 soldiers" onChange={(note) => setScene({ sides: at(scene.sides, n, { note }) }, `sn${n}`)} />
            <ColorField label="Colour" value={s.color} onChange={(color) => setScene({ sides: at(scene.sides, n, { color }) }, `sc${n}`)} />
            {scene.sides.length > 1 && <button type="button" className={iconButton} aria-label={`Remove side ${n + 1} and its units`} onClick={() => put(withoutSide(scene, n))}><X size={15} /></button>}
          </div>
        ))}
        {scene.sides.length < 4 && <button type="button" className={button} onClick={() => setScene({ sides: [...scene.sides, { name: "", note: "" }] }, "")}><Plus size={14} /> Another side</button>}
      </Section>

      <Section title={`The ground (${scene.ground.length})`} open={scene.ground.length > 0}>
        <div className="flex flex-wrap gap-1.5">{groundKinds.map((g, n) => <button key={g} type="button" className={button} disabled={scene.ground.length >= 40} onClick={() => startSketch("ground", null, n)}><PenLine size={13} /> {groundNames[g]}</button>)}</div>
        {scene.ground.map((g, n) => (
          <div key={n} className="flex items-end gap-1">
            <TextField label={groundNames[g.kind]} value={g.label} placeholder="Name on the field" onChange={(label) => setScene({ ground: at(scene.ground, n, { label }) }, `g${n}`)} />
            <button type="button" className={iconButton} aria-label={`Draw ${groundNames[g.kind].toLowerCase()} ${n + 1} again`} onClick={() => startSketch("ground", n, groundKinds.indexOf(g.kind))}><PenLine size={15} /></button>
            <button type="button" className={iconButton} aria-label={`Remove ${groundNames[g.kind].toLowerCase()} ${n + 1}`} onClick={() => setScene({ ground: scene.ground.filter((_, j) => j !== n) }, "")}><Trash2 size={15} /></button>
          </div>
        ))}
      </Section>

      <Section title="An old map to trace" open={!!scene.mediaUrl}>
        <MainMedia scene={scene} />
        {scene.mediaUrl && <SliderField label="How strongly it shows" min={0} max={1} step={0.05} value={scene.mapShown} show={(v) => (v === 0 ? "Hidden" : `${Math.round(v * 100)}%`)} onChange={(mapShown) => setScene({ mapShown })} />}
        <p className={note}>Lay a plan of the battle under the field, draw the ground and place the units over it, then hide it, or let the old map show.</p>
      </Section>

      <Section title="Down from the map" open={!!scene.coords}>
        <PlaceFinder label="Where it was fought" onPick={(p) => setScene({ coords: p.coords, place: p.name, durationInSeconds: Math.max(scene.durationInSeconds, 8) }, "")} />
        {scene.coords ? (
          <>
            <TextField label="Name on the map" value={scene.place} onChange={(place) => setScene({ place })} />
            <div className="flex gap-2">
              <NumberField label="Longitude" min={-180} max={180} step={0.05} value={scene.coords[0]} onChange={(v) => setScene({ coords: [v, scene.coords![1]] }, "lon")} />
              <NumberField label="Latitude" min={-85} max={85} step={0.05} value={scene.coords[1]} onChange={(v) => setScene({ coords: [scene.coords![0], v] }, "lat")} />
            </div>
            <CheckField label="Go back up to the map at the end" checked={scene.back} onChange={(back) => setScene({ back })} />
            <button type="button" className={button} onClick={() => setScene({ coords: undefined, back: false }, "")}>Start on the field instead</button>
          </>
        ) : <p className={note}><ArrowDown size={13} className="mr-1 inline" />The camera finds the place on the map, then comes down to the field. Pick the nearest city; you can set the exact spot after.</p>}
      </Section>
    </>
  );
}
