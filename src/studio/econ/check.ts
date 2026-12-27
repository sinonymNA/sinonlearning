// What a careful reader would ask about an economics scene. Pure.
import type { Storyboard } from "../schema.ts";
import { problemsIn, partsOf } from "./breakdown.ts";
import { before, econOf, type EScene } from "./edit.ts";
import { yearOf } from "./chart.ts";
import { datesIn, lastDate } from "./dates.ts";
import { ledgerOf } from "./ledger.ts";
import { isDiagram, layoutOf } from "./diagram.ts";
import { BASE, booksOf, dataIn, eachBind, namesIn } from "./model.ts";
import { thingName } from "./names.ts";
import { arrivesAt, scenariosOf } from "./stage.ts";

export type Remark = { kind: "Pace" | "Proof" | "Missing"; text: string };
export function econNotes(sb: Storyboard, s: EScene): Remark[] {
  const e = econOf(sb), now = lastDate(s.dates), books = booksOf(e, now), out: Remark[] = [], prev = before(sb, s.id), said = new Set<string>();
  const add = (kind: Remark["kind"], text: string) => { if (!said.has(text)) { said.add(text); out.push({ kind, text }); } };
  if (!s.objects.length && !s.layers.length) add("Missing", "Nothing is on this scene yet. Open Add and pick something.");
  for (const o of s.objects) {
    const name = thingName(o), scenario = o.scenario ?? s.scenario;
    eachBind(o, (text, _, words, key) => {
      if (key === "formula") return; // a curve: read against its own axes, below
      const list = words ? [...text.matchAll(/\{([^{}|]+)/g)].map((m) => m[1]) : [text];
      for (const f of list) { const a = books.value(f, scenario); if (!a.ok) add("Missing", `${name}: ${a.why}`); }
    });
    if (o.kind === "breakdown") for (const w of problemsIn(o, partsOf(o, books, scenario))) add("Proof", w);
    if (isDiagram(o)) for (const w of layoutOf(o, books, scenario, { W: 1600, H: 900, u: 1, tall: false, wide: (t, size) => t.length * size * 0.55 }).why) add("Missing", `${name}: ${w}`);
    if (arrivesAt(s, prev, o) > s.durationInSeconds - 0.4) add("Pace", `${name} comes in just as the scene ends. Give it time, or bring it forward.`);
  }
  if (["counter", "table", "street"].includes(s.ground)) for (const o of s.objects) if ((o.kind === "graph" || o.kind === "chart" || o.kind === "causes") && o.y + o.h / 2 > 0.75) add("Pace", `${thingName(o)} stands over the ${s.ground}, where its lines are hard to read. Set the scene on plain paper.`);
  for (const o of s.objects) {
    if (o.kind === "flow") { const l = ledgerOf(o, booksOf(e, now), o.scenario ?? s.scenario); if (!("why" in l)) for (const w of l.wrong) add("Proof", w); if (o.places.length > 9) add("Pace", "A town with more than nine places is hard to take in. Leave out whoever pays nobody here."); }
    if (o.kind === "world" && s.durationInSeconds < o.legs.filter((l) => !prev?.objects.some((x) => x.id === o.id && x.kind === "world" && x.legs.some((y) => y.id === l.id))).length * 1.4) add("Pace", "The ways on the map come faster than anybody can follow. Give the scene longer, or show fewer.");
    if (o.kind === "date" && !datesIn(s.dates).length) add("Missing", "There is a date on this scene, but the scene has none yet. Add one under “When it is”.");
    if (o.kind === "chart" && o.follow && !datesIn(s.dates).length) add("Missing", `${thingName(o)} follows the date of the scene, and the scene has none yet.`);
  }
  for (const d of s.dates) if (yearOf(d.to) === null) add("Missing", `“${d.to}” is not a date. Write 1932, or 1932-07.`);
  for (const id of namesIn(s.objects)) for (const sc of scenariosOf(s)) {
    const v = e.variables.find((x) => x.id === id), a = books.get(id, sc);
    if (v && (v.evidence === "observed" || v.evidence === "estimate") && !v.formula && !e.sources.some((x) => x.id === v.source)) add("Proof", `${v.name} is marked as real, but no source is named. Add one under Numbers.`);
    if (v && a.evidence === "unknown" && sc === BASE) add("Proof", `Where ${v.name} comes from has not been checked, and the picture says so.`);
  }
  for (const d of e.datasets) if (dataIn(s.objects).has(d.id) || s.objects.some((o) => o.kind === "chart" && o.series.some((x) => x.data === d.id))) {
    if ((d.evidence === "observed" || d.evidence === "estimate") && !e.sources.some((x) => x.id === d.source)) add("Proof", `${d.name} is marked as real, but no source is named. Choose one under Numbers.`);
    if (d.evidence === "unknown") add("Proof", `Where ${d.name} comes from has not been checked, and the picture says so.`);
  }
  return out;
}
