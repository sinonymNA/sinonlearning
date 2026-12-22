// Earlier versions of an episode, kept in this browser beside the episode
// itself: one every few minutes of work, and any the author names.
import { upToDate, type Storyboard } from "./schema.ts";

export type Version = { id: string; project: string; at: number; name?: string; storyboard: Storyboard };
const EVERY = 4 * 60_000, KEEP = 40;

let opening: Promise<IDBDatabase | null> | null = null;
const open = () =>
  (opening ??= new Promise((ok) => {
    try {
      const req = indexedDB.open("storystudio-versions", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("versions", { keyPath: "id" }).createIndex("project", "project");
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  }));
const done = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const store = async (mode: IDBTransactionMode) => (await open())?.transaction("versions", mode).objectStore("versions") ?? null;

export async function listVersions(project: string): Promise<Version[]> {
  const s = await store("readonly");
  return s ? ((await done(s.index("project").getAll(project))) as Version[]).map((v) => ({ ...v, storyboard: upToDate(v.storyboard) })).sort((a, b) => b.at - a.at) : [];
}
export async function putVersion(v: Version) {
  const s = await store("readwrite");
  if (s) await done(s.put(v));
}
export async function dropVersions(ids: string[]) {
  const s = await store("readwrite");
  if (s) await Promise.all(ids.map((id) => done(s.delete(id))));
}
export const forgetProject = async (project: string) => dropVersions((await listVersions(project)).map((v) => v.id));

// Which unnamed versions have had their day: the newest forty stay.
export const spare = (list: Version[], keep = KEEP) => list.filter((v) => !v.name).sort((a, b) => b.at - a.at).slice(keep).map((v) => v.id);
// Whether this moment is worth keeping: something changed, and it has been a while.
export const due = (last: Version | undefined, now: number, sb: Storyboard) => !last || (now - last.at >= EVERY && JSON.stringify(last.storyboard) !== JSON.stringify(sb));

// Right now, whatever the clock says: before something large happens.
export const snapshot = (project: string, storyboard: Storyboard) => {
  const at = Date.now();
  return putVersion({ id: `${project}-${at}`, project, at, storyboard });
};

const newest = new Map<string, Version>();
export async function remember(project: string, sb: Storyboard, name?: string, now = Date.now()): Promise<boolean> {
  const list = newest.has(project) && !name ? null : await listVersions(project);
  const last = newest.get(project) ?? list?.[0];
  if (last) newest.set(project, last);
  if (!name && !due(last, now, sb)) return false;
  const v: Version = { id: `${project}-${now}`, project, at: now, storyboard: sb, ...(name ? { name } : {}) };
  await putVersion(v);
  newest.set(project, v);
  await dropVersions(spare(await listVersions(project)));
  return true;
}
