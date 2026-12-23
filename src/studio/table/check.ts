// What a careful friend would say about a tabletop scene before it is filmed.
import { things } from "./things.ts";
import { figure, sharesOf, turns, type Table } from "./acts.ts";

export function tableNotes(s: Table): { kind: "Missing" | "Proof" | "Pace"; text: string }[] {
  const out: ReturnType<typeof tableNotes> = [], miss = (text: string) => out.push({ kind: "Missing", text }), real = s.parts.filter((p) => p.amount > 0);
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
