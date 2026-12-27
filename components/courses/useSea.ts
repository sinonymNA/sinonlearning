"use client";
import { useEffect, useRef } from "react";

type Stage = { turn(at: [number, number] | null): void; end(): void };
type Kit = { (kit: never): Record<string, () => { userData: { pop?: () => void } }> };

/** The waves and the floating objects of a course page. `pop` bursts the soap bubble. three.js is only fetched here. */
export function useSea<T extends HTMLElement>(floating = true) {
  const root = useRef<T>(null), pop = useRef<() => void>(() => {});
  useEffect(() => {
    const el = root.current; if (!el) return;
    let off = false; const ends: (() => void)[] = [];
    void import("./sea").then((m) => { if (!off) ends.push(m.sea(el)); });
    if (floating) void Promise.all([import("@/components/apworld/stage"), import("./objects")]).then(([s, o]) => {
      if (off) return;
      const kit: Kit = (k) => { const made = o.objects(k); const here = Object.fromEntries(Object.entries(made).filter(([name]) => el.querySelector(`[data-o=${name}]`))); return { ...here, bubble: () => { const b = made.bubble(); pop.current = () => b.userData.pop?.(); return b; } } as ReturnType<Kit>; };
      const st = (s.stage as unknown as (r: HTMLElement, k: Kit) => Stage)(el, kit); ends.push(() => st.end());
    }).catch(() => el.classList.add("flat"));
    return () => { off = true; ends.forEach((f) => f()); };
  }, [floating]);
  return { root, pop };
}
