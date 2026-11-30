// Concept packs for Pass the Pencil. Each concept is the I do / We do / You do lesson for one idea:
//   idea + story + a 3-step approach + a worked example   (I do: the teacher walks through it, everyone's screen follows)
//   one question with an explanation for every choice       (We do: the class answers, live counts, the teacher unpacks it)
//   three questions                                         (You do: each student on their own)
// The default packs are built from the Economics and Personal Finance review lessons (lib/finalreview), one pack per course unit.
import { LESSONS, UNITS } from "../../lib/finalreview/taxonomy.mjs";
import { BANK } from "../../lib/finalreview/bank.mjs";
import { LESSON_CONTENT, ideaFigure, figureInWorked } from "../../lib/finalreview/lessons.mjs";

const toQ = (q) => ({
  id: q.id, q: q.stem.replace(/^Mixed check:\s*/i, ""), fig: q.fig || null,
  choices: q.choices.map((c) => c.text), answer: q.choices.findIndex((c) => c.id === q.key),
  why: q.choices.map((c) => (c.id === q.key ? q.explain : (q.feedback[c.id] || "Not this one."))), explain: q.explain,
});
const mc = (lesson, roles) => BANK.filter((q) => q.lesson === lesson && q.kind === "mc" && roles.includes(q.role));

export function conceptFromLesson(id) {
  const meta = LESSONS.find((l) => l.id === id), c = LESSON_CONTENT[id]; if (!meta || !c) return null;
  const we = mc(id, ["guided"])[0] || mc(id, ["indep"])[0]; if (!we) return null;
  const you = [...mc(id, ["indep"]), ...mc(id, ["mixed"]), ...mc(id, ["follow"]), ...mc(id, ["diag"])].filter((q) => q.id !== we.id).slice(0, 3);
  if (you.length < 3) return null;
  return {
    id, title: meta.name, unit: UNITS.find((u) => u.id === meta.unit)?.name || "", idea: c.reteach.big, story: { title: c.reteach.story.title, text: c.reteach.story.beats.join(" ") }, approach: c.approach, worked: c.worked,
    fig: figureInWorked(c) ? c.fig : ideaFigure(c), figInWorked: figureInWorked(c), notice: c.reteach.notice || "", remember: c.reteach.remember,
    we: toQ(we), you: you.map(toQ),
  };
}

const build = (ids) => ids.map(conceptFromLesson).filter(Boolean);
export const PACKS = [
  { id: "quick", title: "Quick demo: 3 concepts", concepts: build(["L-C17d", "L-D32b", "L-G22c"]) },
  ...UNITS.map((u) => ({ id: `econ-${u.id}`, title: u.name, concepts: build(LESSONS.filter((l) => l.unit === u.id).map((l) => l.id)) })),
];
export const packById = (id) => PACKS.find((p) => p.id === id);
/** What the teacher's lobby needs: pack titles and the concepts in each (no questions or answers). */
export const packList = () => PACKS.map((p) => ({ id: p.id, title: p.title, concepts: p.concepts.map((c) => ({ id: c.id, title: c.title })) }));
