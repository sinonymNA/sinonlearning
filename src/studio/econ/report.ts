// What stands behind the numbers of an episode, for the credits and for a page
// of notes: only what is really on a scene, in the words of whoever wrote it
// down. Nothing is looked up and no source is ever made up. Pure.
import type { Storyboard } from "../schema.ts";
import { isDiagram, termsOf } from "./diagram.ts";
import { econOf, isEcon, type EScene } from "./edit.ts";
import { booksOf, dataIn, dependsOn, namesIn } from "./model.ts";
import { noEcon, type Dataset, type Econ, type Evidence, type Source, type Variable } from "./schema.ts";
import { unitNames } from "./units.ts";

export const evidenceWords: Record<Evidence, string> = { observed: "Observed", estimate: "Estimate from a source", projection: "Projection", illustrative: "Illustrative, chosen for this film", unknown: "Not checked" };
// The numbers and the data on the scenes, with everything they are worked out from.
export function usedIn(sb: Storyboard): { variables: Variable[]; datasets: Dataset[]; sources: Source[] } {
  return usedBy(econOf(sb), sb.scenes.filter(isEcon));
}
export function usedBy(e: Econ | undefined = noEcon, scenes: EScene[]): { variables: Variable[]; datasets: Dataset[]; sources: Source[] } {
  const ids = new Set<string>(), sets = new Set<string>(), dig = (id: string) => { if (ids.has(id)) return; ids.add(id); const v = e.variables.find((x) => x.id === id); if (v) { dependsOn(v).forEach(dig); dataIn(v).forEach((d) => sets.add(d)); } };
  for (const s of scenes) { namesIn(s.objects).forEach(dig); dataIn(s.objects).forEach((d) => sets.add(d)); for (const o of s.objects) if (o.kind === "chart") o.series.forEach((x) => x.data && sets.add(x.data)); }
  const variables = e.variables.filter((v) => ids.has(v.id)), datasets = e.datasets.filter((d) => sets.has(d.id)), named = new Set([...variables.filter((v) => !v.formula), ...datasets].map((x) => x.source));
  return { variables, datasets, sources: e.sources.filter((s) => named.has(s.id)) };
}
const list = (parts: (string | false | undefined)[], by = ", ") => parts.filter(Boolean).join(by);
export const sourceLine = (s: Source) => list([list([s.publisher, s.title]), s.series && `series ${s.series}`, list([s.place, s.units, s.year && `in ${s.year} money`, s.adjusted]), s.released, s.got && `retrieved ${s.got}`, s.url, s.licence, s.edits && `changed: ${s.edits}`].map((x) => (x ? String(x).trim().replace(/\.$/, "") : "")), ". ") + ".";
export function econCredits(sb: Storyboard): string[] {
  const { variables, datasets, sources } = usedIn(sb);
  if (!variables.length && !datasets.length) return [];
  const invented = [...variables.filter((v) => !v.formula), ...datasets].some((x) => x.evidence === "illustrative");
  return [...sources.map((s) => `Data: ${sourceLine(s)}`), ...(invented ? [`${sources.length ? "Some numbers are" : "The numbers are"} illustrative, chosen for this film`] : [])];
}
// What still has to be settled before anybody else sees it.
export function sourceGaps(sb: Storyboard): string[] {
  const { variables, datasets, sources } = usedIn(sb), out: string[] = [], e = econOf(sb);
  for (const x of [...variables.filter((v) => !v.formula), ...datasets]) {
    if ((x.evidence === "observed" || x.evidence === "estimate") && !e.sources.some((s) => s.id === x.source)) out.push(`${x.name} is marked as real, but no source is named.`);
    if (x.evidence === "unknown") out.push(`${x.name} has not been checked.`);
  }
  for (const s of sources) {
    if (!s.licence.trim()) out.push(`${s.title}: say what its licence allows.`);
    if (!s.url.trim() && !s.publisher.trim()) out.push(`${s.title}: say who published it, or where it can be found.`);
    if (variables.concat(datasets as never[]).some((v) => v.source === s.id) && !s.released.trim()) out.push(`${s.title}: say which period or release it covers.`);
  }
  for (const v of [...variables, ...sb.scenes.filter(isEcon)] as unknown[]) for (const id of taxed(v, e)) { const d = e.datasets.find((x) => x.id === id), s = e.sources.find((x) => x.id === d?.source); if (d && (!s?.year.trim() && !s?.released.trim() || !s?.place.trim()) && d.evidence !== "illustrative") out.push(`${d.name} is used as a tax table. Its source has to name the year and the place.`); }
  return [...new Set(out)];
}
const taxed = (o: unknown, e: Econ) => { const text = JSON.stringify(o); return e.datasets.filter((d) => new RegExp(`\\btax\\([^"]*,\\s*${d.id}\\s*\\)`).test(text)).map((d) => d.id); };

export function notesOf(sb: Storyboard): string {
  const e = econOf(sb), books = booksOf(e), { variables, datasets, sources } = usedIn(sb), name = (id: string) => e.variables.find((v) => v.id === id)?.name ?? id, out: string[] = [sb.meta.title, "Numbers, sources and assumptions", ""];
  const part = (title: string, lines: string[]) => { if (lines.length) out.push(title.toUpperCase(), ...lines.map((l) => `- ${l}`), ""); };
  const value = (id: string, s?: string) => { const a = books.get(id, s); return a.ok ? books.say(id, s) : `no value (${a.why})`; };
  part("Sources", sources.map(sourceLine));
  part("Still to settle", sourceGaps(sb));
  part("Numbers put in", variables.filter((v) => !v.formula).map((v) => list([`${v.name}: ${value(v.id)}`, evidenceWords[v.evidence], v.note.trim().replace(/\.$/, "")], ". ") + "."));
  part("Numbers worked out", variables.filter((v) => v.formula).map((v) => `${v.name} = ${v.formula!.replace(/[A-Za-z_]\w*(?!\w*\()/g, (id) => (e.variables.some((x) => x.id === id) ? name(id) : id))} = ${value(v.id)}`));
  part("Versions compared", e.scenarios.map((s) => `${s.name}: ${Object.keys(s.set).map((id) => `${name(id)} is ${value(id, s.id)} in place of ${value(id)}`).join("; ") || "nothing is different"}`));
  part("Assumptions on screen", [...new Set(sb.scenes.filter(isEcon).flatMap((s) => s.objects.filter(isDiagram).flatMap((o) => (o.terms ? termsOf(o, books, o.scenario ?? s.scenario) || [] : []))))]);
  for (const d of datasets) part(`Data: ${d.name}`, [`${d.rows.length} rows of ${d.columns.map((c) => (c.kind === "number" ? `${c.name} (${unitNames[c.unit].toLowerCase()})` : c.name)).join(", ")}`, evidenceWords[d.evidence], ...d.steps, d.original ? "The file as it came is kept in the episode." : "Typed in by hand."]);
  return out.join("\n").trimEnd() + "\n";
}
