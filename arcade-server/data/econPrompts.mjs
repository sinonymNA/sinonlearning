// Economics & Personal Finance prompt bank (econ-001 .. econ-100) in the same flat-list shape the other themed banks use.
// Lists are ordered most-common-first; that order IS the editorial rarity estimate (see abyss.mjs fromCategory). Edit the order to retune.
import { ECON_A } from "./econA.mjs";
import { ECON_B } from "./econB.mjs";
import { ECON_C } from "./econC.mjs";
import { ECON_D } from "./econD.mjs";
import { ECON_WHY } from "./econWhy.mjs";
import { ECON_TOPICS } from "./themeMeta.mjs";
import { parse } from "./apwhPrompts.mjs";

export const ECON_PROMPT_DATA = [...ECON_A, ...ECON_B, ...ECON_C, ...ECON_D].map(([id, topic, prompt, raw]) => {
  const { list, notes } = parse(raw);
  // unit = topic number (no fame cap: authored order decides the tier); single = one answer per submission, and small finite sets are kept, not padded
  return { id, theme: `econ${topic}`, cat: `Topic ${topic} · ${ECON_TOPICS[topic - 1].title}`, prompt, list, notes, unit: topic, why: ECON_WHY[id] ?? null, single: true, topicTag: ECON_TOPICS[topic - 1].title };
});
