// The Verb Machine: one root, and the pieces that snap on to it. The forms are worked out by rule and tested against a list written by hand.
const V = "aeiou";
/** The first beat of a word: its opening consonants and first vowel. */
export const beat = (w) => { let i = 0; while (i < w.length && !V.includes(w[i])) i++; return w.slice(0, i + 1); };
/** Puts a piece in after the opening consonant: kain and um make kumain. */
export const inside = (piece, w) => (V.includes(w[0]) ? piece + w : w[0] + piece + w.slice(1));
const gap = (w) => (V.includes(w[0]) ? "-" : "");

export const ROOTS = [
  { id: "kain", en: "eat", did: "ate", doing: "eating", way: "um", thing: ["manok", "chicken"], to: "kainin" },
  { id: "inom", en: "drink", did: "drank", doing: "drinking", way: "um", thing: ["tubig", "water"], to: "inumin" },
  { id: "luto", en: "cook", did: "cooked", doing: "cooking", way: "mag", thing: ["isda", "fish"], to: "lutuin" },
  { id: "punta", en: "go", did: "went", doing: "going", way: "um", place: true },
  { id: "alis", en: "leave", did: "left", doing: "leaving", way: "um" },
  { id: "laro", en: "play", did: "played", doing: "playing", way: "mag" },
  { id: "aral", en: "study", did: "studied", doing: "studying", way: "mag" },
  { id: "trabaho", en: "work", did: "worked", doing: "working", way: "mag" },
];
export const TIMES = ["did", "doing", "will"];
/** One form, and the pieces it is made of, so that they can be drawn snapping together. kind: "root", "piece" or "again" (the beat that repeats). */
export function form(root, time, about = "doer") {
  const r = root.id, b = beat(r).replace(/^tr/, "t"), P = (text, kind) => ({ text, kind });
  let parts;
  if (about === "thing") { // the sentence is about what was eaten
    if (time === "will") parts = [P(b, "again"), P(root.to.slice(0, -2), "root"), P("in", "piece")];
    else if (r[0] === "l") parts = [P("ni", "piece"), ...(time === "doing" ? [P(b, "again")] : []), P(r, "root")];
    else if (V.includes(r[0])) parts = [P("in", "piece"), ...(time === "doing" ? [P(b, "again")] : []), P(r, "root")];
    else parts = time === "doing" ? [P(b[0], "again"), P("in", "piece"), P(b.slice(1), "again"), P(r, "root")] : [P(r[0], "root"), P("in", "piece"), P(r.slice(1), "root")];
    if (time === "doing" && V.includes(r[0])) parts = [P("in", "piece"), P(b, "again"), P(r, "root")];
  } else if (root.way === "um") {
    if (time === "will") parts = [P(b, "again"), P(r, "root")];
    else if (V.includes(r[0])) parts = [P("um", "piece"), ...(time === "doing" ? [P(b, "again")] : []), P(r, "root")];
    else parts = time === "doing" ? [P(b[0], "again"), P("um", "piece"), P(b.slice(1), "again"), P(r, "root")] : [P(r[0], "root"), P("um", "piece"), P(r.slice(1), "root")];
  } else parts = [P((time === "will" ? "mag" : "nag") + gap(r), "piece"), ...(time === "did" ? [] : [P(b, "again")]), P(r, "root")];
  return { text: parts.map((p) => p.text).join(""), parts };
}
/** A whole sentence about it, in both languages. */
export function sentence(root, time, about = "doer") {
  const f = form(root, time, about).text, F = f[0].toUpperCase() + f.slice(1), en = { did: `I ${root.did}`, doing: `I'm ${root.doing}`, will: `I'll ${root.en}` }[time];
  if (about === "thing") return { tl: `${F} ko ang ${root.thing[0]}.`, en: `${en} the ${root.thing[1]}.` };
  if (root.thing) return { tl: `${F} ako ng ${root.thing[0]}.`, en: `${en} some ${root.thing[1]}.` };
  if (root.place) return { tl: `${F} ako sa bahay.`, en: `${en} to the house.` };
  return { tl: `${F} ako.`, en: `${en}.` };
}
export const verbKey = (root, time, about = "doer") => `v-${root.id}-${time}${about === "thing" ? "-thing" : ""}`;
