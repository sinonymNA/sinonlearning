// What a careful friend would say about a tabletop scene before it is filmed.
import { things } from "./things.ts";
import { figure, sharesOf, turns, type Table } from "./acts.ts";
import { fighterOf, winnerOf } from "./history.ts";

// What toys would make light of.
const grave = /\b(enslaved?|slaves?|slave (trade|ship)|slavery|middle passage|human cargo|genocide|holocaust|massacres?|famine|starvation|ethnic cleansing|trail of tears|lynch\w*|death (march|camp)|concentration camp)\b/i, mass = /\b(genocide|holocaust|massacres?|ethnic cleansing|lynch\w*)\b/i;
// Nothing of the kind was there before this year.
const since: Partial<Record<Table["ride"], [number, string]>> = { steamship: [1807, "Steamships"], train: [1825, "Railways for passengers"], ship: [1956, "Container ships"] }, armed: Partial<Record<ReturnType<typeof fighterOf>, [number, string]>> = { trooper: [1915, "Steel helmets like these"], redcoat: [1645, "Red coats"], musketeer: [1500, "Muskets"] };

export function tableNotes(s: Table & { narrationText?: string }, year?: number): { kind: "Missing" | "Proof" | "Pace" | "Flow"; text: string }[] {
  const out: ReturnType<typeof tableNotes> = [], miss = (text: string) => out.push({ kind: "Missing", text }), real = s.parts.filter((p) => p.amount > 0);
  const shown = [s.headline, ...s.parts.flatMap((p) => [p.label, p.note])].join(" "), told = `${shown} ${s.narrationText ?? ""}`;
  if (grave.test(shown) || (s.act === "voyage" ? grave : mass).test(told)) out.push({ kind: "Flow", text: "Toys on a table make light of this. Tell it with a map, a document, a photograph or somebody’s own words." });
  if (s.act === "voyage") {
    if (s.parts.filter((p) => p.label.trim() || p.coords).length < 2) miss("A journey needs at least two stops.");
    const [from, what] = since[s.ride] ?? []; if (from && year !== undefined && year < from) out.push({ kind: "Proof", text: `${what} came after ${from}, and this story is in ${year}. Pick something older to travel by.` });
  }
  if (s.act === "clash") {
    if (s.parts.filter((p) => p.label.trim()).length < 2) miss("Two sides meet here. Give both of them a name.");
    if (s.parts.length > 2) miss("Only the first two sides take the field. The others are left out.");
    if (winnerOf(s) < 0 && s.tips !== "even") miss("Who wins? Without an answer both sides step back.");
    if (s.parts.slice(0, 2).filter((p) => p.amount > 0).length === 1) out.push({ kind: "Proof", text: "One side has a number and the other does not, so both are drawn alike. Fill in the other, or take this one out." });
    if (s.ground !== "sea") for (const i of [0, 1]) { const [from, what] = armed[fighterOf(s, i)] ?? []; if (s.parts[i] && from && year !== undefined && year < from) { out.push({ kind: "Proof", text: `${what} came after ${from}, and this story is in ${year}. Dress ${s.parts[i].label || "this side"} as somebody older.` }); break; } }
  }
  if (s.act === "split") {
    const { list } = sharesOf(s);
    if (list.length < 2) miss("Nothing to share out yet. Give at least two parts an amount.");
    if (list.some((p) => p.share < 0.02)) out.push({ kind: "Pace", text: `“${list.find((p) => p.share < 0.02)!.label}” is under 2% of the whole, so its slice is nearly too thin to see. Join it with another part.` });
    if (list.length > 7) out.push({ kind: "Pace", text: "Eight slices are a lot to take in. Join the small ones under one name." });
    if (s.after.trim() === "%" && Math.abs(real.reduce((n, p) => n + p.amount, 0) - 100) > 0.6) out.push({ kind: "Proof", text: `These shares add up to ${figure(real.reduce((n, p) => n + p.amount, 0), s)}. Shares of one whole come to 100%.` });
  }
  if ((s.act === "stacks" || s.act === "pass" || s.act === "scale") && s.parts.length < 2) miss(s.act === "scale" ? "A scale needs something on both sides." : s.act === "pass" ? "Who hands it on? Add at least two people." : "One stack has nothing to stand next to. Add another.");
  if (s.act === "scale" && s.parts.length > 2) miss("Only the first two fit on the scale. The others are left out.");
  if (s.act === "scale" && s.tips !== "auto" && s.tips !== "even" && real.length > 1 && (s.tips === "left") !== s.parts[0].amount > s.parts[1].amount && s.parts[0].amount !== s.parts[1].amount) out.push({ kind: "Proof", text: "The scale tips towards the smaller number. If that is your point, say why out loud." });
  if (s.act === "price" && (s.from === undefined || s.to === undefined)) miss("A price change needs a price before and a price after.");
  if (s.act === "crowd" && !turns(s)) out.push({ kind: "Pace", text: "Nothing changes in this crowd. Say how many buyers or goods there are later, or what the price does." });
  if (s.parts.some((p) => p.amount > 0 && !p.label.trim())) miss("A number on the table has no name.");
  const numbers = real.length > 0 || s.from !== undefined || s.to !== undefined || /\d/.test(s.number);
  if (numbers && !s.invented && !s.source.trim()) out.push({ kind: "Proof", text: "Say where these numbers come from, or mark them as an example." });
  return out;
}
export const thingName = (id: keyof typeof things) => things[id].name;
