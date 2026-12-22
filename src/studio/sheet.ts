// The one-page sheet that goes with an episode. Every word on it is already in
// the video; nothing is written for the author. Returns a whole HTML page.
import { creditsOf } from "./credits.ts";
import type { Scene, Storyboard } from "./schema.ts";
import { unstar } from "./text.ts";
import { spoken } from "./type.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const clean = (s: string | undefined) => esc(unstar(spoken(s)).trim());

export function sheetHtml(sb: Storyboard, answers = false): string {
  const { scenes, meta } = sb;
  const of = <T extends Scene["type"]>(type: T) => scenes.filter((s): s is Extract<Scene, { type: T }> => s.type === type);
  const asked = of("question").filter((s) => s.question.trim());
  // The question the video itself opens with.
  const big = scenes.slice(0, 3).flatMap((s) => s.narrationText.match(/[^.!?]*\?/g) ?? [])[0]?.trim();
  const dates = of("timeline").flatMap((s) => s.events).map((e) => [clean(e.date), clean(e.label)]).filter((d) => d[0] && d[1]).slice(0, 10);
  const places = [...new Set(of("map").flatMap((s) => [...s.pins.map((p) => p.label), ...s.highlights.map((h) => h.label ?? h.country)]).map(clean).filter(Boolean))].slice(0, 12);
  const numbers = of("dataCallout").filter((s) => s.metric?.trim()).map((s) => [clean(s.metric), clean(s.sublabel) || clean(s.headline)]).slice(0, 5);
  const quotes = of("quote").filter((s) => s.quote.trim() && s.speaker.trim()).slice(0, 2);
  // The whole story to read again, where it leaves room to write.
  const told = scenes.filter((s) => s.type !== "question").map((s) => s.narrationText.trim()).filter(Boolean), short = told.join(" ").split(/\s+/).length <= 330;
  const people = scenes.flatMap((s) => (s.type === "credits" ? s.people : [])).filter((p) => p.name.trim());
  const typed = of("credits").flatMap((s) => s.sources).map((s) => s.trim()).filter(Boolean), sources = typed.length ? typed : creditsOf(sb);
  const list = (items: string[], tag = "ul") => `<${tag}>${items.map((x) => `<li>${x}</li>`).join("")}</${tag}>`;
  const box = (title: string, body: string) => (body ? `<section><h2>${title}</h2>${body}</section>` : "");
  const lines = (n: number) => '<div class="line"></div>'.repeat(n);
  const question = (q: (typeof asked)[number]) => {
    const choices = q.choices.map((c) => c.trim()).filter(Boolean), right = q.answer.trim().toLowerCase();
    return `${clean(q.question)}${choices.length ? `<div class="choices">${choices.map((c, i) => `<span class="${answers && c.toLowerCase() === right ? "right" : ""}"><b>${"ABCD"[i]}</b> ${esc(c)}</span>`).join("")}</div>` : ""}${answers ? (right && !choices.some((c) => c.toLowerCase() === right) ? `<p class="answer">${esc(q.answer.trim())}</p>` : "") : choices.length ? "" : lines(2)}`;
  };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(meta.title)}, ${answers ? "answers" : "sheet"}</title><style>
@page{size:letter;margin:0}*{box-sizing:border-box;margin:0}html{font-size:15px}body{font:1rem/1.38 Georgia,"Times New Roman",serif;color:#1d1712;background:#fff}
.page{width:8.5in;min-height:10.98in;padding:.55in .6in;display:flex;flex-direction:column;gap:1rem}
header{border-bottom:3px solid #1d1712;padding-bottom:.6rem}h1{font-size:2.1rem;line-height:1.08}.by{color:#64492b;margin-top:.25rem}.name{display:flex;gap:1.5rem;margin-top:.7rem}.name span{flex:1;border-bottom:1px solid #1d1712;padding-bottom:.15rem}
.big{font-size:1.3rem;font-style:italic;border-left:5px solid #9b2c22;padding-left:.8rem}.cols{columns:2;column-gap:2rem}section{break-inside:avoid;margin-bottom:1rem}h2{font-size:1.1rem;color:#9b2c22;margin-bottom:.3rem}
.story p{columns:2;column-gap:2rem}.free{flex:1 1 7rem;min-height:7rem;height:0;overflow:hidden}
ul,ol{padding-left:1.15rem}li{margin-bottom:.35rem}dl{display:grid;grid-template-columns:auto 1fr;gap:.2rem .7rem}dt{font-weight:bold;white-space:nowrap}dd{margin:0}
.line{border-bottom:1px solid #a08150;height:1.75rem}.choices{display:grid;grid-template-columns:1fr 1fr;gap:.15rem 1rem;margin-top:.2rem}.right{font-weight:bold;text-decoration:underline}.answer{font-weight:bold;color:#9b2c22}
footer{margin-top:auto;font-size:.8rem;border-top:1px solid #a08150;padding-top:.5rem;columns:2;column-gap:2rem}footer h2{font-size:.95rem}
</style></head><body><div class="page"><header><h1>${esc(meta.title)}</h1>${people.length ? `<p class="by">${people.map((p) => `${esc(p.role ? p.role + " " : "")}${esc(p.name)}`).join(". ")}</p>` : ""}${answers ? '<p class="by"><b>Answers</b></p>' : '<div class="name"><span>Name</span><span>Date</span></div>'}</header>
${big ? `<p class="big">${esc(big)}</p>${answers ? "" : `<div>${lines(2)}</div>`}` : ""}
<div class="cols">${box("Stop and think", asked.length ? list(asked.map(question), "ol") : "")}${box("When", dates.length ? `<dl>${dates.map(([d, l]) => `<dt>${d}</dt><dd>${l}</dd>`).join("")}</dl>` : "")}${box("Where", places.length ? `<p>${places.join(", ")}</p>` : "")}${box("Numbers", numbers.length ? `<dl>${numbers.map(([d, l]) => `<dt>${d}</dt><dd>${l}</dd>`).join("")}</dl>` : "")}${box("In their words", quotes.map((q) => `<p>“${clean(q.quote)}”<br>${esc(q.speaker)}${q.role ? `, ${esc(q.role)}` : ""}</p>`).join(""))}</div>
${!answers && told.length && short ? `<div class="story"><h2>The story</h2><p>${told.map(esc).join(" ")}</p></div>` : ""}
${answers ? "" : `<div class="free"><h2>What I still want to know</h2>${lines(14)}</div>`}
${sources.length ? `<footer><h2>Where it comes from</h2>${list(sources.map(esc))}</footer>` : ""}</div></body></html>`;
}
