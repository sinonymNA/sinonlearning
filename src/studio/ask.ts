// Reading what somebody types into the command box. Plain rules, no AI: words
// are matched to commands, and places and numbers are picked out. Pure.
import { searchPlaces, type CountryInfo, type Place } from "./places.ts";

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ’']/g, "").replace(/[^a-z0-9.:]+/g, " ").trim();
const FILL = new Set("a an the please to of on in at my this that it make add put show me some with for go change set turn use get let lets can you i want would like".split(" "));
const words = (s: string) => plain(s).split(" ").filter(Boolean);
export const keywords = (s: string) => {
  const all = words(s), kept = all.filter((w) => !FILL.has(w));
  return kept.length ? kept : all;
};

// How well a command answers: every word asked for has to be found in it.
// Its name counts for more than the other words it goes by.
export function score(query: string, name: string, also = ""): number {
  const ask = keywords(query);
  if (!ask.length) return 0;
  const names = words(name), others = words(also);
  let total = 0;
  for (const w of ask) {
    const at = (list: string[]) => list.reduce((best, x) => Math.max(best, x === w ? 3 : x.startsWith(w) ? 2 + w.length / x.length / 2 : w.length > 3 && w.startsWith(x) && x.length > 3 ? 1.4 : w.length > 2 && x.includes(w) ? 1 : 0), 0);
    const best = Math.max(at(names), at(others) * 0.7);
    if (!best) return 0;
    total += best;
  }
  // A short name that is all asked for beats a long one that mentions it.
  return total / ask.length + ask.length / (names.filter((n) => !FILL.has(n)).length + 2) + (plain(name).startsWith(ask.join(" ")) ? 0.5 : 0);
}

export type Wish =
  | { kind: "map"; place: Place }
  | { kind: "pin"; place: Place }
  | { kind: "length"; by?: number; to?: number }
  | { kind: "scene"; n: number }
  | { kind: "text"; text: string };

// Wishes with something in them: a place, a length, words to put on screen.
export function wishes(query: string, countries: CountryInfo[]): Wish[] {
  const q = query.trim(), low = plain(q), out: Wish[] = [];
  const said = /^(?:please )?(?:write|type|say|text|add (?:the )?(?:text|words|title|label))[: ]+["“']?(.+?)["”']?$/i.exec(q);
  if (said) return [{ kind: "text", text: said[1] }];
  const n = /(\d+(?:\.\d+)?)/.exec(low)?.[1];
  if (/^(?:go to )?(?:scene )(\d+)$/.test(low) || /^\d+$/.test(low)) out.push({ kind: "scene", n: Number(n) });
  const more = /\b(longer|slower|slow down|more time|lengthen)\b/.test(low), less = /\b(shorter|faster|speed up|quicker|less time|shorten)\b/.test(low);
  if (/\d+(\.\d+)? ?(s|sec|secs|second|seconds)\b/.test(low) && !more && !less && !/\bat\b/.test(low)) out.push({ kind: "length", to: Number(n) });
  else if (more || less) out.push({ kind: "length", by: (n ? Number(n) : 1.5) * (less ? -1 : 1) });
  const where = low.replace(/\b(add|put|show|make|go|fly|zoom|take|me|us|a|an|the|new|map|maps|of|to|in|on|at|scene|globe|pin|pins|for|please|with|here|this)\b/g, " ").replace(/\s+/g, " ").trim();
  if (where.length > 2 && !/^\d/.test(where)) {
    const wantsPin = /\bpins?\b/.test(low), found = searchPlaces(where, countries, 3).filter((p) => plain(p.name).startsWith(where) || (p.country && plain(p.country).startsWith(where)) || where.length > 4);
    for (const place of found) out.push({ kind: wantsPin ? "pin" : "map", place });
    if (found[0]) out.push({ kind: wantsPin ? "map" : "pin", place: found[0] });
  }
  return out;
}
