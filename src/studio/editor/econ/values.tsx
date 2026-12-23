// Typing a number. A number on screen is either written there, or read from the
// episode's shared numbers; either way it is changed in the same box, and the
// box says where else the change will be seen.
import { useId, useState } from "react";
import { Link2, Link2Off } from "lucide-react";
import type { Storyboard } from "../../schema";
import { addVariable, asTyped, BASE, booksOf, dependsOn, plainIn, resetNumber, setNumber, slugId, typed, usedIn, type Books } from "../../econ/model";
import type { Bind, Econ, Variable } from "../../econ/schema";
import { econOf, isEcon } from "../../econ/edit";
import { functions } from "../../econ/formula";
import { unitNames } from "../../econ/units";
import { note, warn } from "../fields";
import { useStudio } from "../store";

const box = "w-full min-w-0 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2 text-base tabular-nums text-[var(--ink)] lg:py-1.5 lg:text-[13px] focus:border-[var(--act)] focus:outline-none focus:ring-2 focus:ring-[var(--act)]/25 disabled:bg-[var(--sunk)] disabled:text-[var(--ink-2)]";
export const small = "min-h-10 cursor-pointer text-left text-xs font-semibold text-[var(--act-ink)] underline decoration-[var(--line)] underline-offset-2 hover:decoration-current lg:min-h-0 focus-visible:outline-2 focus-visible:outline-[var(--act)]";
// "$1,250.50", "6 %" and "−3" are all just numbers.
export const numberIn = (text: string): number | null => {
  const t = text.replace(/[\s,$€£¥₹%]/g, "").replace(/[\u2212–]/g, "-");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) && Number.isFinite(Number(t)) ? Number(t) : null;
};
// What is half typed stays in the box. Emptying it means there is no value yet, where that is allowed.
export function Amount({ label, value, onChange, empty = false, hideLabel, disabled }: { label: string; value: number | null; onChange: (v: number | null) => void; empty?: boolean; hideLabel?: boolean; disabled?: boolean }) {
  const id = useId(), [draft, setDraft] = useState<string | null>(null), bad = draft !== null && (draft.trim() ? numberIn(draft) === null : !empty);
  return (
    <div className="min-w-0 flex-1">
      {!hideLabel && <label htmlFor={id} className="mb-1 block text-xs font-semibold text-[var(--ink-2)]">{label}</label>}
      <input id={id} inputMode="decimal" disabled={disabled} aria-label={hideLabel ? label : undefined} aria-invalid={bad} className={box + (bad ? " !border-[#E5383B]" : "")} value={draft ?? (value === null ? "" : String(value))} placeholder={empty ? "No value" : undefined}
        onFocus={(e) => e.target.select()} onBlur={() => setDraft(null)}
        onChange={(e) => { setDraft(e.target.value); const n = numberIn(e.target.value); if (n !== null) onChange(n); else if (empty && !e.target.value.trim()) onChange(null); }} />
    </div>
  );
}

// Where a number is changed from this spot: in the scenario being looked at if
// that scenario has its own value for it, and otherwise in the original.
export const homeOf = (e: Econ, id: string, scenario: string) => (e.scenarios.find((s) => s.id === scenario)?.set[id] !== undefined ? scenario : BASE);
export const valueIn = (e: Econ, v: Variable, home: string) => { const set = e.scenarios.find((s) => s.id === home)?.set[v.id]; return set !== undefined ? set : v.value; };
export const scenesOf = (sb: Storyboard, id: string) => usedIn(econOf(sb), sb.scenes.filter(isEcon), id);
const places = (n: number) => (n === 1 ? "1 place" : `${n} places`);

// Pieces of a formula to press, for those who do not want to type one.
function Pieces({ econ, not, onAdd }: { econ: Econ; not?: string; onAdd: (text: string) => void }) {
  const chip = "min-h-9 cursor-pointer rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 text-xs font-semibold hover:border-[var(--act)] lg:min-h-0 lg:py-0.5";
  return (
    <div className="space-y-1.5">
      <div role="group" aria-label="Signs" className="flex flex-wrap gap-1">{["+", "−", "×", "÷", "(", ")"].map((x) => <button key={x} type="button" className={chip + " min-w-8 text-sm"} onClick={() => onAdd(x)}>{x}</button>)}</div>
      <select aria-label="Add a number to the formula" className={box} value="" onChange={(e) => e.target.value && onAdd(e.target.value)}>
        <option value="">Put in a number…</option>
        {econ.variables.filter((v) => v.id !== not).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
      <select aria-label="Add a calculation to the formula" className={box} value="" onChange={(e) => e.target.value && onAdd(`${e.target.value}(`)}>
        <option value="">Put in a calculation…</option>
        {Object.entries(functions).map(([f, d]) => <option key={f} value={f}>{f}: {d.about}</option>)}
      </select>
    </div>
  );
}
const joined = (a: string, b: string) => (a.trim() ? `${a.trimEnd()} ${b}` : b);
export function Formula({ label, value, onChange, not }: { label: string; value: string; onChange: (v: string) => void; not?: string }) {
  const { sb } = useStudio(), id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--ink-2)]">{label}</label>
      <textarea id={id} rows={2} spellCheck={false} className={box + " font-mono !text-[13px]"} value={value} onChange={(e) => onChange(e.target.value.slice(0, 500))} />
      <Pieces econ={econOf(sb)} not={not} onAdd={(t) => onChange(joined(value, t))} />
    </div>
  );
}

export function Answered({ books, value, scenario }: { books: Books; value: Bind | undefined; scenario: string }) {
  const a = books.value(value, scenario);
  return a.ok ? <p className={note}>Works out to <b className="text-[var(--ink)]">{books.say(value, scenario)}</b></p> : <p role="alert" className={warn}>{a.why}</p>;
}

export function BindField({ label, value, onChange, scenario = BASE, name }: { label: string; value: Bind | undefined; onChange: (v: Bind) => void; scenario?: string; name?: string }) {
  const { sb, setEcon } = useStudio(), e = econOf(sb), books = booksOf(e), [open, setOpen] = useState(false);
  const v = typeof value === "string" ? e.variables.find((x) => x.id === value.trim()) : undefined, home = v ? homeOf(e, v.id, scenario) : BASE, own = v && (!v.formula || home !== BASE), at = e.scenarios.find((s) => s.id === home);
  const uses = v ? scenesOf(sb, v.id).length : 0, bare = plainIn(value), linked = !bare;
  const share = () => {
    const n = bare?.n ?? 0, id = slugId(name || label, e.variables.map((x) => x.id));
    setEcon((x) => addVariable(x, { name: name || label, value: n, start: n })[0]);
    onChange(id);
  };
  return (
    <div className="rounded-lg border border-[var(--line)] p-2.5">
      {own ? <Amount label={v.name === label ? label : `${label}: ${v.name}`} value={valueIn(e, v, home)} empty onChange={(n) => setEcon((x) => setNumber(x, v.id, n, home), v.id + home)} />
        : typeof value === "string" && linked ? (v ? <><div className="mb-1 text-xs font-semibold text-[var(--ink-2)]">{label}: {v.name}</div><p className="text-[13px] font-bold">{books.say(value, scenario)}</p></> : <Formula label={label} value={value} onChange={onChange} />)
          : <Amount label={label} value={bare?.n ?? 0} onChange={(n) => n !== null && onChange(asTyped(n, !!bare?.money))} />}
      {linked && !books.value(value, scenario).ok && <Answered books={books} value={value} scenario={scenario} />}
      {linked && !v && books.value(value, scenario).ok && <Answered books={books} value={value} scenario={scenario} />}
      {v && <p className={note + " mt-1"}>{v.formula && home === BASE ? `Worked out from ${dependsOn(v).map((d) => e.variables.find((x) => x.id === d)?.name ?? d).join(", ")}. Change those instead.` : <>{at ? `Only in “${at.name}”. ` : ""}Shared: it shows in {places(uses)}.</>}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        {linked ? <button type="button" className={small} onClick={() => onChange(typed(books, value ?? 0, scenario))}><Link2Off size={12} className="mr-1 inline" />Only here</button>
          : <button type="button" className={small} aria-expanded={open} onClick={() => setOpen(!open)}><Link2 size={12} className="mr-1 inline" />Use a shared number</button>}
        {bare && <button type="button" className={small} onClick={() => onChange(asTyped(bare.n, !bare.money))}>{bare.money ? "Not money" : "It is money"}</button>}
        {linked && v && <button type="button" className={small} onClick={() => onChange(`${value} `)}>Write a formula</button>}
      </div>
      {open && !linked && (
        <div className="mt-2 space-y-2">
          <select aria-label={`Shared number for ${label.toLowerCase()}`} className={box} value="" onChange={(x) => { if (x.target.value === "+") share(); else if (x.target.value) onChange(x.target.value); setOpen(false); }}>
            <option value="">Choose…</option>
            {e.variables.map((x) => <option key={x.id} value={x.id}>{x.name} ({books.say(x.id, scenario)})</option>)}
            <option value="+">Share this number under a new name</option>
          </select>
        </div>
      )}
    </div>
  );
}
export { resetNumber, unitNames };
