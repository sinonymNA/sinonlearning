// The numbers of the episode: each has one home, and everything drawn from it
// follows. A scenario is the same set of numbers with some of them different.
import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, RotateCcw, Trash2 } from "lucide-react";
import { addScenario, addVariable, BASE, booksOf, changes, dependsOn, eachBind, loopIn, resetNumber, setNumber, withVariable } from "../../econ/model";
import { evidenceIds, type Econ, type Source, type Variable } from "../../econ/schema";
import { econOf, isEcon } from "../../econ/edit";
import { evidenceNames, thingName } from "../../econ/names";
import { currencies, perIds, perNames, unitIds, unitNames } from "../../econ/units";
import { titleOf } from "../Timeline";
import { button, iconButton, note, NumberField, primary, Section, SelectField, TextField, warn } from "../fields";
import { useStudio } from "../store";
import { DataSets } from "./DataPanel";
import { Amount, Answered, Formula, scenesOf, small } from "./values";

export function ScenarioPicker({ econ, value, onChange, label = "Numbers from" }: { econ: Econ; value: string; onChange: (id: string) => void; label?: string }) {
  return <SelectField label={label} value={value} options={[[BASE, "The original"], ...econ.scenarios.map((s) => [s.id, s.name] as const)]} onChange={onChange} />;
}

function Row({ v, econ, scenario }: { v: Variable; econ: Econ; scenario: string }) {
  const { sb, setEcon, select, pickThings, say } = useStudio(), [open, setOpen] = useState(false), books = booksOf(econ);
  const set = econ.scenarios.find((s) => s.id === scenario)?.set[v.id], own = set !== undefined, uses = scenesOf(sb, v.id), feeds = econ.variables.filter((x) => dependsOn(x).includes(v.id));
  const patch = (p: Partial<Variable>, key = Object.keys(p).join()) => setEcon((e) => withVariable(e, v.id, p), v.id + key);
  const loop = v.formula ? loopIn(econ, v.id, v.formula) : null, a = books.get(v.id, scenario), base = books.get(v.id);
  const remove = () => {
    if (feeds.length || sb.scenes.some((s) => isEcon(s) && s.objects.some((o) => { let hit = false; eachBind(o, (t) => { hit ||= new RegExp(`\\b${v.id}\\b`).test(t); }); return hit; }))) return say(`${v.name} is still in use, so it stays. Its uses are listed under it.`, true);
    setEcon((e) => ({ ...e, variables: e.variables.filter((x) => x.id !== v.id), scenarios: e.scenarios.map((s) => ({ ...s, set: Object.fromEntries(Object.entries(s.set).filter(([k]) => k !== v.id)) })) }));
  };
  const changed = own || (scenario === BASE && v.start !== undefined && v.start !== v.value && !v.formula);
  return (
    <li className={`rounded-lg border ${own ? "border-[var(--act)] bg-[var(--tint)]" : "border-[var(--line)]"} p-2`}>
      <div className="flex items-end gap-1">
        <button type="button" aria-expanded={open} aria-label={`${v.name}: ${open ? "fewer" : "more"} settings`} className={iconButton + " !size-9 lg:!size-7"} onClick={() => setOpen(!open)}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
        {v.formula && !own ? (
          <div className="min-w-0 flex-1"><div className="text-xs font-semibold text-[var(--ink-2)]">{v.name}</div>{a.ok ? <div className="text-[13px] font-bold tabular-nums">{books.say(v.id, scenario)}</div> : <p className={warn}>{a.why}</p>}</div>
        ) : <Amount label={v.name} value={own ? set : v.value} empty onChange={(n) => setEcon((e) => setNumber(e, v.id, n, scenario), v.id + scenario)} />}
        {!v.formula && <span className="pb-2 text-xs text-[var(--ink-2)] lg:pb-1.5">{v.unit === "money" ? (v.code ?? econ.code) : v.unit === "percent" ? "%" : unitNames[v.unit].toLowerCase()}</span>}
        {changed && <button type="button" className={iconButton} aria-label={`Put ${v.name} back`} title={own ? "Back to the original" : `Back to ${v.start}`} onClick={() => setEcon((e) => resetNumber(e, v.id, scenario))}><RotateCcw size={14} /></button>}
      </div>
      {own && base.ok && <p className={note + " mt-1"}>The original is {books.say(v.id)}.</p>}
      {!v.formula && !a.ok && <p role="alert" className={warn}>{a.why}</p>}
      {scenario !== BASE && v.formula && !own && <button type="button" className={small} onClick={() => setEcon((e) => setNumber(e, v.id, a.ok ? Number(a.n.toPrecision(10)) : 0, scenario))}>Set it by hand here</button>}
      {open && (
        <div className="mt-2 space-y-2.5 border-t border-[var(--line)] pt-2.5">
          <TextField label="Name" value={v.name} onChange={(name) => patch({ name: name.slice(0, 80) })} />
          {v.formula !== undefined ? <Formula label={`Worked out from (${v.name})`} not={v.id} value={v.formula} onChange={(formula) => patch({ formula })} /> : null}
          {loop && <p role="alert" className={warn}>{loop}</p>}
          {v.formula !== undefined && !loop && <Answered books={books} value={v.formula || 0} scenario={scenario} />}
          <button type="button" className={small} onClick={() => patch(v.formula === undefined ? { formula: "" } : { formula: undefined, value: a.ok ? Number(a.n.toPrecision(12)) : v.value }, "")}>{v.formula === undefined ? "Work it out from other numbers" : "Type it in instead"}</button>
          <div className="flex gap-2">
            <SelectField label="It counts" value={v.unit} options={unitIds.map((u) => [u, unitNames[u]] as const)} onChange={(unit) => patch({ unit })} />
            <SelectField label="For each" value={v.per} options={perIds.map((u) => [u, perNames[u]] as const)} onChange={(per) => patch({ per })} />
          </div>
          {v.unit === "money" && <SelectField label="Currency" value={v.code ?? ""} options={[["", `The episode's (${econ.code})`], ...currencies.map((c) => [c, c] as const)]} onChange={(code) => patch({ code: code || undefined })} />}
          <SelectField label="Where it comes from" value={v.evidence} options={evidenceIds.map((x) => [x, evidenceNames[x]] as const)} onChange={(evidence) => patch({ evidence })} />
          {(v.evidence === "observed" || v.evidence === "estimate") && (
            <SelectField label="Source" value={v.source ?? ""} options={[["", econ.sources.length ? "Choose a source" : "Add one under Sources"], ...econ.sources.map((x) => [x.id, x.title] as const)]} onChange={(source) => patch({ source: source || undefined })} />
          )}
          <div className="flex items-end gap-2">
            <Amount label="No lower than" value={v.min ?? null} empty onChange={(n) => patch({ min: n ?? undefined })} />
            <Amount label="No higher than" value={v.max ?? null} empty onChange={(n) => patch({ max: n ?? undefined })} />
            {v.formula !== undefined && <NumberField label="Round to places" min={-6} max={8} value={v.round ?? 8} onChange={(n) => patch({ round: n === 8 ? undefined : n })} />}
          </div>
          <TextField label="Note to yourself" value={v.note} onChange={(x) => patch({ note: x.slice(0, 500) })} />
          <div>
            <div className="text-xs font-semibold text-[var(--ink-2)]">Changing it changes</div>
            {uses.length || feeds.length ? (
              <ul className="mt-1 space-y-0.5">
                {feeds.map((x) => <li key={x.id} className="text-xs">{x.name}</li>)}
                {uses.map((u, i) => { const s = sb.scenes.find((x) => x.id === u.scene)!; return <li key={i}><button type="button" className={small} onClick={() => { select(u.scene); setTimeout(() => pickThings([u.object.id]), 0); }}>{thingName(u.object)} in “{titleOf(s)}”</button></li>; })}
              </ul>
            ) : <p className={note}>Nothing yet. Pick it in any amount box.</p>}
          </div>
          <div className="flex items-center justify-between gap-2"><code className="text-[11px] text-[var(--ink-2)]" title="Its name in a formula or in {curly brackets}">{`{${v.id}}`}</code><button type="button" className={button} onClick={remove}><Trash2 size={14} /> Delete</button></div>
        </div>
      )}
    </li>
  );
}

function Sources({ econ }: { econ: Econ }) {
  const { setEcon } = useStudio();
  const put = (id: string, p: Partial<Source>) => setEcon((e) => ({ ...e, sources: e.sources.map((s) => (s.id === id ? { ...s, ...p } : s)) }), id + Object.keys(p).join());
  const add = () => setEcon((e) => { let n = 1; while (e.sources.some((s) => s.id === `source${n}`)) n++; return { ...e, sources: [...e.sources, { id: `source${n}`, title: "New source", publisher: "", series: "", url: "", released: "", got: new Date().toISOString().slice(0, 10), units: "", year: "", place: "", adjusted: "", licence: "", edits: "" }] }; });
  const used = (id: string) => econ.variables.filter((v) => v.source === id).length + econ.datasets.filter((d) => d.source === id).length;
  return (
    <Section title="Sources" open={econ.sources.length > 0}>
      {econ.sources.map((s) => (
        <details key={s.id} className="rounded-lg border border-[var(--line)] p-2">
          <summary className="min-h-9 cursor-pointer text-[13px] font-bold lg:min-h-0">{s.title} <span className="font-normal text-[var(--ink-2)]">({used(s.id)} number{used(s.id) === 1 ? "" : "s"})</span></summary>
          <div className="mt-2 space-y-2">
            {([["title", "Title"], ["publisher", "Publisher"], ["series", "Series or table"], ["url", "Web address"], ["released", "Released or covers"], ["got", "Date you got it"], ["units", "Units"], ["year", "Money of which year"], ["place", "Place"], ["adjusted", "Seasonal adjustment"], ["licence", "Licence"], ["edits", "What you changed"]] as const).map(([k, name]) => <TextField key={k} label={name} value={s[k]} onChange={(x) => put(s.id, { [k]: x.slice(0, k === "url" || k === "edits" ? 500 : 80) })} />)}
            <button type="button" className={button} disabled={used(s.id) > 0} title={used(s.id) ? "Numbers still point at it" : undefined} onClick={() => setEcon((e) => ({ ...e, sources: e.sources.filter((x) => x.id !== s.id) }))}><Trash2 size={14} /> Delete</button>
          </div>
        </details>
      ))}
      <button type="button" className={button} onClick={add}><Plus size={14} /> Add a source</button>
      <p className={note}>Write down only what you have checked. The credits scene can list them.</p>
    </Section>
  );
}

export function NumbersPanel() {
  const { sb, scene, setEcon } = useStudio(), econ = econOf(sb), books = booksOf(econ), [picked, setPicked] = useState<string | null>(null), [seek, setSeek] = useState("");
  const around = isEcon(scene) ? scene.scenario : BASE, scenario = [BASE, ...econ.scenarios.map((s) => s.id)].includes(picked ?? around) ? (picked ?? around) : BASE, now = econ.scenarios.find((s) => s.id === scenario), diff = now ? changes(econ, BASE, scenario) : [];
  const list = econ.variables.filter((v) => (v.name + v.id).toLowerCase().includes(seek.toLowerCase()));
  return (
    <>
      <h2 className="text-[15px] font-bold">Numbers</h2>
      <p className={note + " mb-3"}>Each number lives here once. Change it, and every scene that shows it follows.</p>
      <div className="flex items-end gap-2">
        <ScenarioPicker econ={econ} label="Look at" value={scenario} onChange={setPicked} />
        <button type="button" className={button} title="The same numbers, with some of them different" onClick={() => { const name = `What if ${econ.scenarios.length + 1}`; setEcon((e) => addScenario(e, name, scenario)[0]); setPicked(addScenario(econ, name, scenario)[1]); }}><Plus size={14} /> What if</button>
      </div>
      {now && (
        <div className="mt-3 space-y-2 rounded-lg bg-[var(--sunk)] p-2.5">
          <TextField label="Name of this version" value={now.name} onChange={(name) => setEcon((e) => ({ ...e, scenarios: e.scenarios.map((s) => (s.id === now.id ? { ...s, name: name.slice(0, 80) } : s)) }), "sname")} />
          {diff.length ? (
            <ul aria-label="What is different" className="space-y-1">
              {diff.map((c) => <li key={c.id} className="flex justify-between gap-2 text-xs"><span className={c.chosen ? "font-bold" : ""}>{c.name}{c.chosen ? "" : " follows"}</span><span className="whitespace-nowrap tabular-nums">{c.from.ok ? books.say(c.id) : "none"} → {c.to.ok ? books.say(c.id, now.id) : "none"}</span></li>)}
            </ul>
          ) : <p className={note}>Nothing is different yet. Change a number below.</p>}
          <div className="flex gap-2">
            <button type="button" className={button} disabled={!Object.keys(now.set).length} onClick={() => setEcon((e) => ({ ...e, scenarios: e.scenarios.map((s) => (s.id === now.id ? { ...s, set: {} } : s)) }))}><RotateCcw size={14} /> Same as original</button>
            <button type="button" className={iconButton} aria-label={`Delete ${now.name}`} onClick={() => { setPicked(BASE); setEcon((e) => ({ ...e, scenarios: e.scenarios.filter((s) => s.id !== now.id) })); }}><Trash2 size={15} /></button>
          </div>
        </div>
      )}
      <div className="mt-3 space-y-2">
        {econ.variables.length > 8 && <TextField label="Find a number" value={seek} onChange={setSeek} />}
        <ul aria-label="Shared numbers" className="space-y-1.5">{list.map((v) => <Row key={v.id} v={v} econ={econ} scenario={scenario} />)}</ul>
        <button type="button" className={primary + " w-full"} onClick={() => setEcon((e) => addVariable(e, { name: `Number ${e.variables.length + 1}`, value: 0, start: 0 })[0])}><Plus size={14} /> Add a number</button>
      </div>
      <DataSets econ={econ} />
      <Sources econ={econ} />
      <Section title="Currency" open={false}><SelectField label="Money is in" value={econ.code} options={(currencies.includes(econ.code) ? currencies : [econ.code, ...currencies]).map((c) => [c, c] as const)} onChange={(code) => setEcon((e) => ({ ...e, code }))} /><p className={note}>This changes the name of the money, not the amounts.</p></Section>
    </>
  );
}
