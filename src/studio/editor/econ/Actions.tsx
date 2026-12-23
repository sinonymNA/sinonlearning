// The things a teacher asks for in words. Each makes ordinary scenes, objects
// and moves that can then be changed like any others.
import { useState } from "react";
import { ArrowRightLeft, Eye, Hourglass, Route, Shuffle, SplitSquareHorizontal } from "lucide-react";
import { beforeAfter, before, changeOne, comeCloser, stepThrough, econOf, follow, hold, turnInto, whereNow, withEcon, type EScene } from "../../econ/edit";
import { BASE, booksOf, dependsOn, namesIn } from "../../econ/model";
import { cashNames, flowNames, growNames, loanNames, peopleNames, planNames, thingName, viewNames, xrayNames } from "../../econ/names";
import { type Obj } from "../../econ/schema";
import { withScene } from "../../actions";
import type { Scene } from "../../schema";
import { button, note, primary, SelectField, TextField } from "../fields";
import { useStudio } from "../store";
import { useSeconds } from "./ObjectForm";
import { Amount } from "./values";

const chip = button + " !justify-start !gap-1 !px-2 !text-xs";
type What = "change" | "follow" | "compare" | "graph" | null;
export function Actions({ scene, o }: { scene: EScene; o?: Obj }) {
  const s = useStudio(), { sb } = s, e = econOf(sb), books = booksOf(e), t = useSeconds(scene), [what, setWhat] = useState<What>(null);
  const here = scene.scenario, reached = new Set<string>(), dig = (id: string) => { if (reached.has(id)) return; reached.add(id); const v = e.variables.find((x) => x.id === id); if (v) dependsOn(v).forEach(dig); };
  namesIn(o ? [o] : scene.objects).forEach(dig);
  const typed = e.variables.filter((v) => reached.has(v.id) && !v.formula), any = [...e.variables].sort((a, b) => Number(reached.has(b.id)) - Number(reached.has(a.id)));
  const [pick, setPick] = useState(""), one = typed.find((v) => v.id === pick) ?? typed[0], now = one ? books.get(one.id, here) : null;
  const current = one ? (e.scenarios.find((x) => x.id === here)?.set[one.id] ?? one.value ?? 0) : 0, [to, setTo] = useState<number | null>(null), [name, setName] = useState("");
  const [part, setPart] = useState(""), lines = o?.kind === "breakdown" ? o.lines : o?.kind === "flow" ? o.moves : [], result = any.find((v) => v.id === pick) ?? any.find((v) => v.formula) ?? any[0], [other, setOther] = useState(e.scenarios[0]?.id ?? "");
  const shapes: Record<string, string> = o && "view" in o ? ({ people: peopleNames, breakdown: viewNames, cash: cashNames, loan: loanNames, grow: growNames, plan: planNames, flow: flowNames, xray: xrayNames } as Record<string, Record<string, string>>)[o.kind] ?? {} : {};
  const done = () => { setWhat(null); setTo(null); setName(""); };
  const tab = (k: What, label: string, Icon: typeof Eye, off = false) => <button type="button" aria-expanded={what === k} disabled={off} className={chip + (what === k ? " !border-[var(--act)]" : "")} onClick={() => setWhat(what === k ? null : k)}><Icon size={14} className="shrink-0" /> {label}</button>;
  return (
    <div className="mb-3 space-y-2" data-testid="actions">
      <div className="grid grid-cols-2 gap-1.5">
        {tab("change", "Change one thing", Shuffle, !typed.length)}
        {(o?.kind === "breakdown" || o?.kind === "flow") && tab("follow", "Follow a payment", Route, !lines.length)}
        {tab("compare", "Before and after", SplitSquareHorizontal, !e.scenarios.length || !any.length)}
        {o && "view" in o && tab("graph", "Turn into…", ArrowRightLeft)}
        {o?.kind === "causes" && <button type="button" className={chip} disabled={!o.links.length} title="A scene for each arrow, before the scene that shows it" onClick={() => { const [next, id] = stepThrough(sb, scene.id, o.id); s.go(next, id, [o.id]); s.say(`${o.links.length} new scenes, one arrow lit in each.`); }}><Route size={14} className="shrink-0" /> Step through it</button>}
        {o?.kind === "flow" && o.view === "town" && <select aria-label="Come closer to" className={chip + " min-w-0"} value="" onChange={(e) => { if (!e.target.value) return; const [next, id] = comeCloser(sb, scene.id, o.id, e.target.value === "all" ? "" : e.target.value); s.go(next, id, [o.id], 1.6); }}><option value="">Come closer to…</option>{o.places.map((p) => <option key={p.id} value={p.id}>{p.name || "A place"}</option>)}{o.near && <option value="all">The whole town</option>}</select>}
        {o && <button type="button" className={chip} title="The camera closes in on it, from the playhead" onClick={() => { const p = whereNow(sb, scene, o, t), zoom = Math.round(Math.min(3, Math.max(1.25, 0.62 / Math.max(p.w, p.h * 0.9))) * 100) / 100; s.setScene({ shots: [...scene.shots, { at: Math.round(Math.min(t, scene.durationInSeconds - 0.8) * 10) / 10, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000, zoom, glide: 1.1 }] }, ""); s.peek(t - 0.4, 2.4); }}><Eye size={14} /> Focus here</button>}
        <button type="button" className={chip} title="Everything after the playhead waits two seconds longer" onClick={() => { s.update((x) => withScene(x, scene.id, (y) => hold(y as EScene, t, 2, before(x, scene.id)) as Scene)); s.say("Two more seconds here. Everything after the playhead waits."); }}><Hourglass size={14} /> Hold to explain</button>
      </div>
      {what === "change" && one && (
        <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5">
          <SelectField label="Change only" value={one.id} options={typed.map((v) => [v.id, v.name] as const)} onChange={(v) => { setPick(v); setTo(null); }} />
          <div className="flex items-end gap-2"><Amount key={one.id} label={`From ${now?.ok ? books.say(one.id, here) : "no value"} to`} value={to ?? current} onChange={(v) => setTo(v)} /></div>
          <TextField label="Call it" value={name} placeholder={`${one.name} changes`} onChange={setName} />
          <button type="button" className={primary + " w-full"} disabled={to === null || to === current} onClick={() => { const [next, id] = changeOne(sb, scene.id, one.id, to!, name.trim() || `${one.name} changes`); done(); s.go(next, id, o ? [o.id] : []); s.say("The next scene has that one change. Everything else is as it was."); }}>Make the scene</button>
          <p className={note}>The scene is copied, this one number is different, and the original stays behind as an outline.</p>
        </div>
      )}
      {what === "follow" && o && (
        <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5">
          <SelectField label="Which one" value={part || lines[0].id} options={[...lines.map((l) => [l.id, books.text(l.name, here)] as const), ...(o.kind === "breakdown" ? [["rest", "What is left over"] as const] : [])]} onChange={setPart} />
          <button type="button" className={primary + " w-full"} onClick={() => { const [next, id] = follow(sb, scene.id, o.id, part || lines[0].id); done(); s.go(next, id, [o.id]); }}>Make the scene</button>
        </div>
      )}
      {what === "graph" && o && "view" in o && (
        <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5">
          <div className="flex flex-wrap gap-1.5">{Object.keys(shapes).filter((v) => v !== o.view).map((v) => <button key={v} type="button" className={button} onClick={() => { const [next, id] = turnInto(sb, scene.id, o.id, v); done(); s.go(next, id, [o.id], 1.6); setTimeout(() => s.player.current?.play(), 200); }}>{shapes[v]}</button>)}</div>
          <p className={note}>The next scene has the same {thingName(o).toLowerCase()} in a new shape, and one turns into the other.</p>
        </div>
      )}
      {what === "compare" && result && (
        <div className="space-y-2 rounded-lg bg-[var(--sunk)] p-2.5">
          <SelectField label="Compare" value={result.id} options={any.map((v) => [v.id, v.name] as const)} onChange={setPick} />
          <SelectField label="The original beside" value={other} options={e.scenarios.map((x) => [x.id, x.name] as const)} onChange={setOther} />
          <button type="button" className={primary + " w-full"} disabled={!other} onClick={() => { const [next, id] = beforeAfter(withEcon(sb, (x) => x), scene.id, result.id, BASE, other, ["Before", e.scenarios.find((x) => x.id === other)?.name ?? "After"]); done(); s.go(next, id); }}>Make the scene</button>
        </div>
      )}
    </div>
  );
}
