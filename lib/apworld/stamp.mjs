// Says whether a finished PDF still holds the words of the guides. Used by scripts/apworld-files.mjs and the tests, never by the site.
import { createHash } from "node:crypto";
import { topicIds } from "./course.mjs"; import { guideHtml } from "./paper.mjs";
export const unitTopics = (u) => topicIds.filter((t) => t.startsWith(`${u}.`));
export const stampOf = (u) => createHash("sha256").update(guideHtml(unitTopics(u), true)).digest("hex").slice(0, 16);
