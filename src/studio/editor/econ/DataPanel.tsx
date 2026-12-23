// Datasets: bringing in a file, seeing it before it is kept, putting a newer
// one in its place. The file stays on this device, inside the episode.
import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardPaste, FileSpreadsheet, LineChart, RefreshCw, Trash2, X } from "lucide-react";
import { BadFile, build, commas, compare, gridOf, guess, planFor, type Comma, type Grid, type Plan, type Read } from "../../econ/data";
import { econOf } from "../../econ/edit";
import { dataIn, slugId } from "../../econ/model";
import { evidenceNames } from "../../econ/names";
import { notesOf } from "../../econ/report";
import { evidenceIds, type Dataset, type Econ } from "../../econ/schema";
import { unitIds, unitNames } from "../../econ/units";
import { button, CheckField, FileButton, iconButton, note, primary, Section, SelectField, TextField, warn } from "../fields";
import { useStudio } from "../store";
import { small } from "./values";

type Open = { text: string; name: string; was?: Dataset };
const shown = (v: string | number | null) => (v === null ? "" : typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 6 }) : v);

function Bring({ open, onClose }: { open: Open; onClose: () => void }) {
  const { sb, setEcon, say } = useStudio(), e = econOf(sb), box = useRef<HTMLDialogElement>(null), { text, was } = open;
  const start = useMemo((): { plan: Plan; grid: Grid } | { why: string } => { try { return guess(text, open.name, was); } catch (x) { if (x instanceof BadFile) return { why: x.message }; throw x; } }, [text, open.name, was]);
  const [plan, setPlan] = useState<Plan | null>("why" in start ? null : start.plan), [grid, setGrid] = useState<Grid | null>("why" in start ? null : start.grid), [name, setName] = useState(was?.name ?? (open.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " ").trim() || "Pasted data")), [evidence, setEvidence] = useState(was?.evidence ?? "unknown"), [source, setSource] = useState(was?.source ?? "");
  useEffect(() => box.current?.showModal(), []);
  const got = useMemo((): Read | { why: string } => { if (!plan || !grid) return { why: "why" in start ? start.why : "" }; try { return build(text, grid, plan, { id: was?.id ?? slugId(name || "data", e.datasets.map((d) => d.id)), name, evidence, source: source || undefined }); } catch (x) { if (x instanceof BadFile) return { why: x.message }; throw x; } }, [plan, grid, text, was, name, evidence, source, e.datasets, start]);
  // Another way of cutting it up means looking at the columns afresh.
  const again = (more: Partial<Plan>) => { if (!plan || !grid) return; try { const g = more.comma ? { rows: gridOf(text, more.comma), heads: null } : grid; setGrid(g); setPlan(planFor(g, { format: plan.format, comma: plan.comma, header: plan.header, twice: plan.twice, ...more }, was)); } catch (x) { if (x instanceof BadFile) say(x.message); else throw x; } };
  const put = (i: number, more: Partial<Plan["columns"][number]>) => setPlan((p) => p && { ...p, columns: p.columns.map((c, k) => (k === i ? { ...c, ...more } : c)) });
  const diff = was && !("why" in got) ? compare(was, got.dataset) : null, ok = !("why" in got);
  const keep = () => {
    if ("why" in got) return;
    setEcon((x) => ({ ...x, datasets: was ? x.datasets.map((d) => (d.id === was.id ? got.dataset : d)) : [...x.datasets, got.dataset] }));
    say(was ? `${got.dataset.name} is up to date everywhere it is used.` : `${got.dataset.name} is ready. A chart can read it, and so can look(${got.dataset.id}, …).`);
    box.current?.close();
  };
  return (
    <dialog ref={box} aria-label={was ? `Replace ${was.name}` : "Bring in data"} onClose={onClose} className="m-auto max-h-[92dvh] w-[min(860px,96vw)] overflow-y-auto rounded-2xl bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[var(--ink)]/55">
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold">{was ? `A newer file for ${was.name}` : "Bring in data"}</h2><button type="button" className={iconButton} aria-label="Close" onClick={() => box.current?.close()}><X size={18} /></button></div>
        {plan && grid && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextField label="Call it" value={name} onChange={(v) => setName(v.slice(0, 80))} />
              {plan.format === "csv" && <SelectField label="Cells end at" value={plan.comma} options={commas.map((c) => [c, { ",": "A comma", ";": "A semicolon", "\t": "A tab", "|": "A bar" }[c]] as const)} onChange={(comma: Comma) => again({ comma })} />}
              {plan.format === "csv" && <SelectField label="Decimals" value={plan.decimal} options={[[".", "1,234.5"], [",", "1.234,5"]]} onChange={(decimal) => again({ decimal, dates: plan.dates })} />}
              <SelectField label="Dates" value={plan.dates} options={[["ymd", "Year first"], ["mdy", "Month, day, year"], ["dmy", "Day, month, year"]]} onChange={(dates) => again({ dates, decimal: plan.decimal })} />
            </div>
            <div className="flex flex-wrap items-end gap-4">
              {!grid.heads && <CheckField label="The first row holds the names" checked={plan.header} onChange={(header) => again({ header })} />}
              <div className="w-56"><TextField label="Means “no reading”" value={plan.missing.filter(Boolean).join(" ")} onChange={(v) => setPlan({ ...plan, missing: ["", ...v.split(/\s+/).filter(Boolean)].slice(0, 30) })} /></div>
              {ok && got.twice > 0 && <div className="w-56"><SelectField label={`${got.twice} rows come twice`} value={plan.twice} options={[["all", "Keep them all"], ["first", "Keep the first"], ["last", "Keep the last"]]} onChange={(twice) => setPlan({ ...plan, twice })} /></div>}
            </div>
            <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
              <table className="w-full border-collapse text-xs" aria-label="Columns">
                <thead><tr className="bg-[var(--sunk)] text-left">{["Keep", "Name", "It is", "Unit", "Multiply by", "First readings"].map((h) => <th key={h} className="px-2 py-1.5 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {plan.columns.map((c, i) => {
                    const cell = "h-8 rounded border border-[var(--line)] bg-[var(--paper)] px-1.5";
                    return (
                      <tr key={i} className={`border-t border-[var(--line)] ${c.use ? "" : "opacity-50"}`}>
                        <td className="px-2"><input type="checkbox" aria-label={`Keep ${c.name}`} checked={c.use} onChange={(x) => put(i, { use: x.target.checked })} className="size-4 accent-[var(--act-ink)]" /></td>
                        <td className="p-1"><input aria-label={`Name of column ${i + 1}`} value={c.name} onChange={(x) => put(i, { name: x.target.value.slice(0, 80) })} className={cell + " w-36"} /></td>
                        <td className="p-1"><select aria-label={`${c.name} is`} value={c.kind} onChange={(x) => put(i, { kind: x.target.value as typeof c.kind })} className={cell}><option value="number">A number</option><option value="date">A date</option><option value="text">Words</option></select></td>
                        <td className="p-1">{c.kind === "number" && <select aria-label={`Unit of ${c.name}`} value={c.unit} onChange={(x) => put(i, { unit: x.target.value as typeof c.unit })} className={cell}>{unitIds.map((u) => <option key={u} value={u}>{unitNames[u]}</option>)}</select>}</td>
                        <td className="p-1">{c.kind === "number" && <input aria-label={`Multiply ${c.name} by`} defaultValue={c.times} inputMode="decimal" onChange={(x) => { const n = Number(x.target.value); if (Number.isFinite(n) && n !== 0) put(i, { times: n }); }} className={cell + " w-20"} />}</td>
                        <td className="max-w-52 truncate px-2 tabular-nums text-[var(--ink-2)]">{(plan.header ? grid.rows.slice(1) : grid.rows).slice(0, 4).map((r) => String(r[c.from] ?? "—")).join(" · ")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField label="These numbers are" value={evidence} options={evidenceIds.map((v) => [v, evidenceNames[v]] as const)} onChange={setEvidence} />
              <SelectField label="They come from" value={source} options={[["", "No source named yet"], ...e.sources.map((s) => [s.id, s.title] as const)]} onChange={setSource} />
            </div>
          </>
        )}
        {"why" in got ? <p role="alert" className={warn}>{got.why}</p> : (
          <div data-testid="read" className="space-y-2">
            <p className="text-[13px] font-semibold">{got.dataset.rows.length} rows, {got.dataset.columns.length} columns{got.missing ? `, ${got.missing} with no reading` : ""}</p>
            {got.problems.length > 0 && <div role="alert" className={warn}><p>These could not be read, and will be missing:</p><ul className="list-disc pl-5">{got.problems.slice(0, 6).map((p, i) => <li key={i}>Row {p.row}, {p.column}: {p.says}</li>)}</ul>{got.problems.length > 6 && <p>And {got.problems.length - 6} more.</p>}</div>}
            {diff && (
              <div data-testid="diff" className="rounded-lg bg-[var(--sunk)] p-2.5 text-xs">
                <b>{diff.changed.length || diff.added.length || diff.gone.length || diff.columnsGone.length ? "What will change" : "Every reading is the same"}</b>
                <ul className="mt-1 space-y-0.5">
                  {diff.changed.slice(0, 8).map((c, i) => <li key={i}>{c.key}, {c.column}: {shown(c.was) || "missing"} → {shown(c.now) || "missing"}</li>)}{diff.changed.length > 8 && <li>And {diff.changed.length - 8} more readings.</li>}
                  {diff.added.length > 0 && <li>New rows: {diff.added.slice(0, 6).join(", ")}{diff.added.length > 6 && ` and ${diff.added.length - 6} more`}</li>}{diff.gone.length > 0 && <li>Rows no longer there: {diff.gone.slice(0, 6).join(", ")}{diff.gone.length > 6 && ` and ${diff.gone.length - 6} more`}</li>}
                  {diff.columnsGone.length > 0 && <li className={warn}>Columns no longer there: {diff.columnsGone.join(", ")}. Whatever reads them will say so.</li>}
                </ul>
              </div>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => box.current?.close()}>Cancel</button><button type="button" className={primary} disabled={!ok} onClick={keep}>{was ? "Put it in place" : "Keep it"}</button></div>
      </div>
    </dialog>
  );
}

export function DataSets({ econ }: { econ: Econ }) {
  const { sb, setEcon, addThing, say } = useStudio(), [open, setOpen] = useState<Open | null>(null), [pasting, setPasting] = useState<string | null>(null);
  const used = (d: Dataset) => dataIn([sb.scenes, econ.variables]).has(d.id) || JSON.stringify(sb.scenes).includes(`"data":"${d.id}"`);
  const take = async (files: File[], was?: Dataset) => { const f = files[0]; if (!f) return; if (/\.(xlsx?|ods|numbers)$/i.test(f.name)) return say("That is a spreadsheet file. Save the sheet as CSV, then bring in the CSV."); setOpen({ text: await f.text(), name: f.name, was }); };
  const put = (d: Dataset, more: Partial<Dataset>) => setEcon((e) => ({ ...e, datasets: e.datasets.map((x) => (x.id === d.id ? { ...x, ...more } : x)) }), d.id + Object.keys(more).join());
  const chart = (d: Dataset) => { const xs = d.columns.find((c) => c.kind === "date") ?? d.columns[0], ys = d.columns.filter((c) => c !== xs && c.kind === "number").slice(0, 3), money = ys[0]?.unit === "money", pct = ys[0]?.unit === "percent"; addThing("chart", { name: d.name, form: xs.kind === "text" ? "bars" : "line", zero: true, evidence: d.evidence, across: {}, up: { unit: money ? "money" : pct ? "percent" : "number" }, series: ys.map((c, i) => ({ id: `s${i + 1}`, name: c.name, data: d.id, xs: xs.id, ys: c.id })) }); };
  return (
    <Section title="Data" open={econ.datasets.length > 0}>
      {econ.datasets.map((d) => (
        <details key={d.id} className="rounded-lg border border-[var(--line)] p-2">
          <summary className="min-h-9 cursor-pointer text-[13px] font-bold lg:min-h-0">{d.name} <span className="font-normal text-[var(--ink-2)]">({d.rows.length} rows)</span></summary>
          <div className="mt-2 space-y-2">
            <TextField label="Name" value={d.name} onChange={(name) => put(d, { name: name.slice(0, 80) })} />
            <SelectField label="These numbers are" value={d.evidence} options={evidenceIds.map((v) => [v, evidenceNames[v]] as const)} onChange={(evidence) => put(d, { evidence })} />
            <SelectField label="They come from" value={d.source ?? ""} options={[["", "No source named yet"], ...econ.sources.map((s) => [s.id, s.title] as const)]} onChange={(s) => put(d, { source: s || undefined })} />
            <div className="max-h-52 overflow-auto rounded border border-[var(--line)]"><table className="w-full text-[11px] tabular-nums"><thead className="sticky top-0 bg-[var(--sunk)]"><tr>{d.columns.map((c) => <th key={c.id} className="px-1.5 py-1 text-left" title={`look(${d.id}, ${c.id}, …)`}>{c.name}</th>)}</tr></thead><tbody>{d.rows.slice(0, 60).map((r, i) => <tr key={i} className="border-t border-[var(--sunk)]">{r.map((v, k) => <td key={k} className="px-1.5 py-0.5">{v === null ? <span className="text-[var(--warn)]">missing</span> : shown(v)}</td>)}</tr>)}</tbody></table></div>
            {d.rows.length > 60 && <p className={note}>The first 60 of {d.rows.length} rows.</p>}
            <details><summary className={small + " cursor-pointer"}>What was done to it</summary><ul className="mt-1 list-disc pl-4 text-xs">{d.steps.map((s, i) => <li key={i}>{s}</li>)}</ul></details>
            <p className={note}>In a formula: <code>look({d.id}, {d.columns.find((c) => c.kind === "number")?.id ?? "column"}, {String(d.rows[0]?.[0] ?? "1932").slice(0, 4)})</code></p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => chart(d)}><LineChart size={14} /> Make a chart</button>
              <FileButton label={`A newer file for ${d.name}`} accept=".csv,.tsv,.txt,.json,text/csv,application/json" onFiles={(f) => void take(f, d)}><RefreshCw size={14} /> Newer file</FileButton>
              <button type="button" className={button} disabled={used(d)} title={used(d) ? "Something still reads it" : undefined} onClick={() => setEcon((e) => ({ ...e, datasets: e.datasets.filter((x) => x.id !== d.id) }))}><Trash2 size={14} /> Delete</button>
            </div>
          </div>
        </details>
      ))}
      <div className="flex flex-wrap gap-2"><FileButton label="Bring in a CSV or JSON file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" onFiles={(f) => void take(f)}><FileSpreadsheet size={14} /> Bring in a file</FileButton><button type="button" className={button} onClick={() => setPasting(pasting === null ? "" : null)}><ClipboardPaste size={14} /> Paste a table</button></div>
      {pasting !== null && <div className="space-y-2"><TextField label="Paste rows from a spreadsheet" rows={5} value={pasting} onChange={setPasting} /><button type="button" className={primary} disabled={!pasting.trim()} onClick={() => { setOpen({ text: pasting, name: "" }); setPasting(null); }}>Look at it</button></div>}
      <p className={note}>The file stays in this episode on this device. A reading that is missing stays missing.</p>
      {(econ.datasets.length > 0 || econ.variables.length > 0) && <button type="button" className={button} onClick={() => { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([notesOf(sb)], { type: "text/plain" })); a.href = url; a.download = `${sb.meta.title.replace(/[^\w ]+/g, "").trim() || "episode"} numbers.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }}>Save a page of sources and assumptions</button>}
      {open && <Bring open={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}
