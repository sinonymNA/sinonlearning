// Your own atlas: territories kept to use again in any episode, with the
// lines they were cut along and the source they came from. Pure.
import { z } from "zod";
import type { Cut } from "./cut.ts";
import { areaSchema, cutSchema, type Area } from "./schema.ts";

const plateSchema = z.object({ area: areaSchema, cuts: z.array(cutSchema).default([]) });
export type Plate = z.infer<typeof plateSchema>;
export function readAtlas(text: string | null): Plate[] {
  try {
    const all: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(all) ? all.flatMap((x) => { const p = plateSchema.safeParse(x); return p.success ? [p.data] : []; }) : [];
  } catch { return []; }
}
// Kept without its moments: another scene has another clock.
export const plateOf = (area: Area, cuts: Cut[]): Plate => ({ area: { ...area, at: undefined, until: undefined, steps: area.steps.map((s) => ({ ...s, at: undefined })) }, cuts: [area.lands, ...area.steps.flatMap((s) => [s.add, s.drop])].flat().some((n) => / \([a-z, ]+\)/.test(n)) ? cuts : [] });
export const withPlate = (all: Plate[], p: Plate): Plate[] => [p, ...all.filter((x) => x.area.label !== p.area.label || x.area.year !== p.area.year)].slice(0, 200);
const same = (a: Cut, b: Cut) => JSON.stringify(a) === JSON.stringify(b);
export const withCuts = (had: Cut[], more: Cut[]): Cut[] => [...had, ...more.filter((c) => !had.some((x) => same(x, c)))].slice(0, 24);
