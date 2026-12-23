// The author's own things, kept in this browser for the next film. The picture
// on each lies in the media library, like every other picture.
import { useSyncExternalStore } from "react";
import { keep } from "../keep";
import { ownSchema, type Own } from "./own";

const files = keep("storystudio-things", (d) => void d.createObjectStore("things", { keyPath: "id" })), none: Own[] = [], watchers = new Set<() => void>();
let mine = none, opening: Promise<void> | null = null;
const show = (next: Own[]) => { mine = next; watchers.forEach((f) => f()); };
const open = () => (opening ??= (async () => {
  if (!(await files.ready())) return;
  const rows = (await files.use("things", "readonly", (s) => s.getAll())) as (Own & { made?: number })[];
  show([...rows].sort((a, b) => (b.made ?? 0) - (a.made ?? 0)).flatMap((r) => { const p = ownSchema.safeParse(r); return p.success ? [p.data] : []; }));
})().catch((e) => { opening = null; console.error("Your own things did not open", e); }));
export const useMine = () => useSyncExternalStore((f) => { watchers.add(f); void open(); return () => void watchers.delete(f); }, () => mine, () => none);
export async function keepMine(o: Own) {
  await open(); const had = mine.some((x) => x.id === o.id); show(had ? mine.map((x) => (x.id === o.id ? o : x)) : [o, ...mine]);
  if (await files.ready()) await files.use("things", "readwrite", (s) => s.put({ ...o, made: Date.now() }));
}
export async function dropMine(id: string) { show(mine.filter((x) => x.id !== id)); if (await files.ready()) await files.use("things", "readwrite", (s) => s.delete(id)); }
