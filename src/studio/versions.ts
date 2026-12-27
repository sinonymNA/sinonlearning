// Earlier versions of an episode, kept in this browser beside the episode
// itself: one every few minutes of work, and any the author names.
import { keep } from "./keep.ts";
import { upToDate, type Storyboard } from "./schema.ts";

export type Version = { id: string; project: string; at: number; name?: string; storyboard: Storyboard };
const EVERY = 4 * 60_000, KEEP = 40;

const files = keep("storystudio-versions", (d) => void d.createObjectStore("versions", { keyPath: "id" }).createIndex("project", "project"));

export async function listVersions(project: string): Promise<Version[]> {
  if (!(await files.ready())) return [];
  return ((await files.use("versions", "readonly", (s) => s.index("project").getAll(project))) as Version[]).map((v) => ({ ...v, storyboard: upToDate(v.storyboard) })).sort((a, b) => b.at - a.at);
}
export async function putVersion(v: Version) {
  if (await files.ready()) await files.use("versions", "readwrite", (s) => s.put(v));
}
export async function dropVersions(ids: string[]) {
  if (await files.ready()) await Promise.all(ids.map((id) => files.use("versions", "readwrite", (s) => s.delete(id))));
}
// Makes room when the browser is full: earlier versions nobody named go first.
export async function makeRoom(): Promise<number> {
  if (!(await files.ready())) return 0;
  const old = ((await files.use("versions", "readonly", (s) => s.getAll())) as Version[]).filter((v) => !v.name).map((v) => v.id);
  await dropVersions(old);
  return old.length;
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
