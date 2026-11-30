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
