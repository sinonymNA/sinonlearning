// Which scholarships fit what a student ticked. Everything here runs on the student's own phone. Pure.
/** "fit" when every rule is met, "open" when there is nothing to tick for it, "one" when one thing is missing, null otherwise. */
export function match(s, me) {
  const t = new Set(me.tick ?? []), gpa = parseFloat(me.gpa) || null; if (t.has("nurse")) t.add("health"); if (t.has("engineer")) t.add("stem"); if (t.has("korean")) t.add("asian"); if (t.has("top1")) t.add("top5"); if (t.has("build")) t.add("trade"); if (t.has("vet")) t.add("ag"); if (me.sex === "m") t.add("boy"); if (me.sex === "w") t.add("girl"); if (t.has("girl") && !t.has("boy") && s.must.includes("boy")) return null; if (t.has("boy") && !t.has("girl") && s.must.includes("girl")) return null;
  const miss = s.must.filter((x) => !t.has(x)), any = !s.any || s.any.some((x) => t.has(x)); if (!any) miss.push(s.any[0]);
  if (gpa && ((s.g && gpa < s.g) || (s.gx && gpa > s.gx))) return null;
  if (!miss.length) return s.must.length || s.any ? "fit" : "open"; return miss.length === 1 && s.must.length > 1 ? "one" : null;
}
const day = (d) => Date.parse(`${d}T12:00:00Z`) / 864e5;
export const daysTo = (from, d) => Math.round(day(d) - day(from));
/** Soonest first, then the ones with no date, then the ones that have closed. */
export const byDate = (now) => (a, b) => { const r = (s) => (!s.d ? 5000 : daysTo(now, s.d) < 0 ? 9000 - daysTo(now, s.d) : daysTo(now, s.d)); return r(a) - r(b); };
export function when(s, now) { if (!s.d) return s.dn ?? "No date"; const n = daysTo(now, s.d); return n < 0 ? "Closed" : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : n < 60 ? `${n} days left` : `${Math.round(n / 7)} weeks left`; }
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const date = (d, year) => { const [y, m, n] = d.split("-"); return `${M[m - 1]} ${+n}${year ? `, ${y}` : ""}`; };
export const month = (d) => M[d.split("-")[1] - 1].slice(0, 3);
/** Words for a search that finds small, odd scholarships instead of the famous ones. */
export function hunt(words, year, state = "Georgia") { const w = words.map((x) => x.replace(/["]/g, "").trim()).filter(Boolean); return [w.length ? `scholarship ${w.map((x) => `"${x}"`).join(" ")} high school senior ${year}` : null, w.length ? `"${w[0]}" foundation OR association OR club scholarship ${state} application ${year} filetype:pdf` : null, `"memorial scholarship" ${state} high school senior ${year} ${w[0] ? `"${w[0]}"` : "track"} -university`].filter(Boolean); }
