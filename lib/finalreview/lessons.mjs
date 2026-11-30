// The lesson library: instructional content for every tested standard. Guided practice, independent questions and mixed checks come from the bank.
import { LESSONS_FUND } from "./lessons-fund.mjs";
import { LESSONS_MICRO } from "./lessons-micro.mjs";
import { LESSONS_MACRO } from "./lessons-macro.mjs";
import { LESSONS_TRADE } from "./lessons-trade.mjs";
import { LESSONS_EARN } from "./lessons-earn.mjs";
import { LESSONS_CREDIT } from "./lessons-credit.mjs";
import { LESSONS_PROTECT } from "./lessons-protect.mjs";

export const LESSON_CONTENT = { ...LESSONS_FUND, ...LESSONS_MICRO, ...LESSONS_MACRO, ...LESSONS_TRADE, ...LESSONS_EARN, ...LESSONS_CREDIT, ...LESSONS_PROTECT };

import { APPROACH } from "./approaches.mjs";
for (const [id, steps] of Object.entries(APPROACH)) if (LESSON_CONTENT[id]) LESSON_CONTENT[id].approach = steps;

// The plain-language opening of each lesson (see reteach.mjs). A reteach figure replaces the lesson figure so the story and the picture always agree.
import { RETEACH } from "./reteach.mjs";
for (const [id, r] of Object.entries(RETEACH)) if (LESSON_CONTENT[id]) { LESSON_CONTENT[id].reteach = r; if (r.fig) LESSON_CONTENT[id].fig = r.fig; }
const FIG_WORDS = /\b(table|diagram|paystub|graph|map|chart|shown here|picture)\b/i;
/** Which figure belongs to the opening of a lesson: the reteach figure, or the lesson figure unless the worked example uses it (or the reteach says none). */
export const ideaFigure = (c) => (c.reteach && c.reteach.fig === null ? null : c.fig && (c.reteach?.notice || !FIG_WORDS.test(c.worked.problem)) ? c.fig : null);
export const figureInWorked = (c) => !!c.fig && FIG_WORDS.test(c.worked.problem);
