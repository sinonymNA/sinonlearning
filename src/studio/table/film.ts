// The example film for the table: what comes out when a chatbot's file is
// pasted. It goes through the same reader as anybody's.
import { readAnswer } from "../mend.ts";
import { moneyExample } from "../prompt.ts";
import { goesWith } from "./labels.ts";
import type { LookId } from "./schema.ts";
import type { Storyboard } from "../schema.ts";

export function tableFilm(table: LookId): Storyboard {
  const scenes = moneyExample.scenes.filter((s) => s.type !== "framedClip").map((s) => ({ ...s, ...(s.type === "tabletop" ? { source: "", invented: true } : s.type === "credits" ? { sources: ["Every number in this film is an example"] } : {}) }));
  const got = readAnswer(JSON.stringify({ meta: { ...moneyExample.meta, table }, scenes }));
  if (!got.ok) throw new Error(got.error);
  return got.storyboard;
}
export const filmTheme = (table: LookId) => goesWith[table];
