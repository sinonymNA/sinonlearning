// Daylight or lights low, chosen for the first screen and for the editor
// apart: a film is best judged in a dark room, a shelf of films in daylight.
import { useSyncExternalStore } from "react";

export type Place = "home" | "film";
export type Lights = "day" | "low";
const KEY = "studio:lights", first: Record<Place, Lights> = { home: "day", film: "low" };
const heard = new Set<() => void>();
let now: Record<Place, Lights> | null = null;

function read(): Record<Place, Lights> {
  if (now) return now;
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Record<Place, string>>;
    now = { home: was.home === "low" ? "low" : was.home === "day" ? "day" : first.home, film: was.film === "day" ? "day" : was.film === "low" ? "low" : first.film };
  } catch {
    now = first; // a private window, or something else's words
  }
  return now;
}
export function useLights(place: Place): [Lights, () => void] {
  const lights = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), () => read()[place]);
  return [lights, () => {
    now = { ...read(), [place]: lights === "day" ? "low" : "day" };
    try { localStorage.setItem(KEY, JSON.stringify(now)); } catch {}
    heard.forEach((f) => f());
  }];
}
