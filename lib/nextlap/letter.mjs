// The email to a college coach. The student writes the part about the team in their own words; the rest is laid out from their marks. Pure.
import { inOrder, nameOf, show } from "./marks.mjs";
const DO = { HJ: "high jump", PV: "pole vault", LJ: "long jump", TJ: "triple jump", SP: "throw the shot", DT: "throw the discus", HT: "throw the hammer", JT: "throw the javelin", HH: "run the high hurdles", "300H": "run the 300 hurdles", "400H": "run the 400 hurdles", XC: "run cross country", MU: "do the multi events" };
export const doing = (ev) => DO[ev] ?? `run the ${ev}`;
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
/** What to call somebody by the year they finish, on a given day. School years turn over in July. */
export function gradeOf(grad, now) { const [y, m] = now.split("-").map(Number), left = grad - (m >= 7 ? y + 1 : y); return ["senior", "junior", "sophomore", "freshman"][left] ?? null; }
/** Division I and II coaches may write back from June 15 after the sophomore year. */
export const mayReply = (grad, now) => !grad || now >= `${grad - 2}-06-15`;
export const words = (s) => (String(s ?? "").trim().match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
export const ready = (own) => words(own) >= 12;
/** @param {{me: any, school: string, coach?: {name: string}, own?: string, home: any, now: string, ask?: string, kind?: string, old?: Record<string, number>}} x */
export function letter({ me, school, coach, own, home, now, ask, kind = "first", old }) {
  const ev = inOrder(me), last = (coach?.name ?? "").trim().split(/\s+/).pop(), best = ev[0], hi = `Dear Coach${last ? ` ${last}` : ""},`, rows = ev.map(([k, v]) => `${nameOf(k, me.sex)}: ${show(k, v)}`), grade = gradeOf(me.grad, now), bye = ["Thank you,", me.name || "Your name", me.coachName ? `My coach: ${me.coachName}${me.coachEmail ? `, ${me.coachEmail}` : ""}` : ""].filter(Boolean).join("\n");
  const top = best ? `${nameOf(best[0], me.sex)} ${show(best[0], best[1])}` : "track and field";
  if (kind === "better") { const up = ev.filter(([k]) => old?.[k] !== undefined && old[k] !== me.marks[k]), n = up[0] ?? best; return { subject: `New best: ${me.name}, class of ${me.grad}, ${nameOf(n[0], me.sex)} ${show(n[0], n[1])}`, body: [hi, `I wrote to you earlier this year and I have a new best to share. ${up.map(([k, v]) => `My ${nameOf(k, me.sex).toLowerCase()} is now ${show(k, v)}. It was ${show(k, old[k])} when I last wrote.`).join(" ")}`, own?.trim(), `I am still very interested in ${school}. Is there a good time for us to talk?`, bye].filter(Boolean).join("\n\n") }; }
  if (kind === "again") return { subject: `Following up: ${me.name}, class of ${me.grad}, ${top}`, body: [hi, `I wrote to you a little while ago about joining your team at ${school}, and I know this is a busy time of year. I wanted to send my marks again in case they got buried.`, rows.join("\n"), own?.trim(), "Would you have a few minutes to talk, or is there another coach on your staff I should write to?", bye].filter(Boolean).join("\n\n") };
  return { subject: `${me.name || "Your name"}, class of ${me.grad || "____"}, ${top}`, body: [hi, `My name is ${me.name || "____"}. I am a ${grade ?? "student"} at ${home.name} in ${home.city}${ev.length ? `, and I ${list(ev.slice(0, 3).map(([k]) => doing(k)))}` : ""}.`, rows.length ? `My best marks:\n${rows.join("\n")}` : "", own?.trim(), [me.gpa ? `My GPA is ${me.gpa}.` : "", me.major ? `I want to study ${me.major}.` : ""].filter(Boolean).join(" "), me.film ? `Film: ${me.film}` : "", ask || "What marks do you look for in my events, and would you have a few minutes to talk?", bye].filter(Boolean).join("\n\n") };
}
export const mailto = (to, l, cc) => `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?${[cc ? `cc=${encodeURIComponent(cc)}` : "", `subject=${encodeURIComponent(l.subject)}`, `body=${encodeURIComponent(l.body.replace(/\n/g, "\r\n"))}`].filter(Boolean).join("&")}`;
export const gmail = (to, l, cc) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}${cc ? `&cc=${encodeURIComponent(cc)}` : ""}&su=${encodeURIComponent(l.subject)}&body=${encodeURIComponent(l.body)}`;
