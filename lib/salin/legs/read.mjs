// Turns the written legs into days, words and gates.
//   # title | goal | one thing worth knowing        starts a day
//   w word | sound guide | meaning | hook | verb     a word. The verb part says how it changes, see `tenses`
//   l Tagalog = English                              a line to say
//   s who: Tagalog = English                         a line of the day's story
//   ? question | right | wrong | wrong
//   G who: Tagalog = English                         the gate at the end of the leg: they speak...
//   > right reply = English / wrong / wrong          ...and you answer
import { beat, inside } from "../verbs.mjs";

/** The forms of a verb: [to do it, done, going on, still to come]. "um:bili", "mag:linis", "ma:tulog", "in:gawa:gawin", "an:tingnan", "i:bigay", or "=:" and all four by hand. */
export function tenses(spec) {
  const [way, r, to] = spec.split(":"), b = beat(r).replace(/^tr/, "t"), dash = /^[aeiou]/.test(r) ? "-" : "", lead = (w) => (/^[lr]/.test(w) ? `ni${w}` : inside("in", w));
  if (way === "=") return r.split(",");
  if (way === "um") return [inside("um", r), inside("um", r), inside("um", b + r), b + r];
  if (way === "mag") return [`mag${dash}${r}`, `nag${dash}${r}`, `nag${dash}${b}${r}`, `mag${dash}${b}${r}`];
  if (way === "ma") return [`ma${r}`, `na${r}`, `na${b}${r}`, `ma${b}${r}`];
  if (way === "in") return [to, lead(r), lead(b + r), b + to];
  if (way === "an") return [r, lead(r), lead(b + r), b + r];
  return [`i${r}`, `i${lead(r)}`, `i${lead(b + r)}`, `i${b}${r}`];
}
const two = (s) => { const i = s.indexOf(" = "); return [s.slice(0, i).trim(), s.slice(i + 3).trim()]; };
export function readLeg(text, leg) {
  const words = [], days = [], gate = []; let n = (leg - 1) * 10, day;
  for (const raw of text.split("\n")) {
    const kind = raw[0], rest = raw.slice(2).trim(), bits = rest.split("|").map((x) => x.trim());
    if (kind === "#") { day = { n: ++n, leg, title: bits[0], goal: bits[1], know: bits[2], lines: [], story: [], ask: null }; days.push(day); }
    else if (kind === "w") { const id = bits[0].toLowerCase().replace(/ /g, ""), forms = bits[4] ? tenses(bits[4]) : null; words.push({ id, tl: bits[0], say: bits[1], en: bits[2], hook: bits[3] ?? "", day: n, ...(forms ? { forms } : {}) }); }
    else if (kind === "l") { const [tl, en] = two(rest); day.lines.push({ id: `d${n}-${day.lines.length + 1}`, tl, en }); }
    else if (kind === "s") { const c = rest.indexOf(":"), [tl, en] = two(rest.slice(c + 1)); day.story.push({ id: `s${n}-${day.story.length + 1}`, who: rest.slice(0, c), tl, en }); }
    else if (kind === "?") day.ask = { q: bits[0], options: bits.slice(1) };
    else if (kind === "G") { const c = rest.indexOf(":"), [tl, en] = two(rest.slice(c + 1)); gate.push({ id: `g${leg}-${gate.length + 1}`, who: rest.slice(0, c), tl, en, replies: [] }); }
    else if (kind === ">") { const [a, ...no] = rest.split(" / "), [tl, en] = two(a), g = gate.at(-1); g.reply = { id: `${g.id}a`, tl, en }; g.replies = [tl, ...no.map((x) => x.trim())]; }
  }
  return { words, days, gate };
}
