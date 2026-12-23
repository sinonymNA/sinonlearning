// What YouTube last said about each film, kept so that the editor can show it
// over the scenes without asking again.
import { useSyncExternalStore } from "react";
import type { Sent, Storyboard } from "../schema";
import { whoStayed, signIn, type Watched } from "./youtube";

const KEY = "studio:stayed", heard = new Set<() => void>();
export type Known = Watched & { when: number };
let all: Record<string, Known> | null = null;
const read = () => (all ??= (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Known>; } catch { return {}; } })());
export function keepWatched(id: string, w: Watched) {
  const next = { ...read(), [id]: { ...w, when: Date.now() } };
  all = Object.fromEntries(Object.entries(next).sort((a, b) => b[1].when - a[1].when).slice(0, 60));
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  heard.forEach((f) => f());
}
export const useWatched = () => useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), read);
export const onYouTube = (sb: Storyboard): Sent[] => (sb.sent ?? []).filter((s) => s.to === "youtube" && s.id && s.cuts.length);
export async function askWho(id: string): Promise<void> { await signIn(); keepWatched(id, await whoStayed(id)); }
