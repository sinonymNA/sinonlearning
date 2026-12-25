// What a careful friend would say about an acted scene.
import { grave } from "../table/check.ts";
import type { Play } from "./stage.ts";

export function playNotes(s: Play): { kind: "Missing" | "Pace" | "Flow" | "Proof"; text: string }[] {
  const out: ReturnType<typeof playNotes> = [];
  if (grave.test(`${s.narrationText} ${s.cuts.map((c) => c.line).join(" ")}`)) out.push({ kind: "Flow", text: "Little figures make light of this. Tell it with a map, a document, a photograph or somebody’s own words." });
  if (!s.cuts.length) out.push({ kind: "Missing", text: "Nobody is doing anything here yet. Add a shot, such as “the merchant counts money”." });
  const still = s.cuts.filter((c) => c.acts.length && c.acts.every((a) => a.does === "stand" || a.does === "talk")).length;
  if (s.cuts.length > 1 && still === s.cuts.length) out.push({ kind: "Pace", text: "Everybody only stands and talks. Let somebody give, hide, grab or drop something." });
  return out;
}
