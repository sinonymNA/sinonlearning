"use client";
import { useEffect, useRef } from "react";
/** The floating objects of a front page. `go` makes the lights on the track sprint. three.js is only fetched here. */
export function useStage<T extends HTMLElement>() {
  const root = useRef<T>(null), bus = useRef({ go: false });
  useEffect(() => {
    const el = root.current; if (!el) return; let off = false, end = () => {};
    void Promise.all([import("@/components/apworld/stage"), import("./objects")]).then(([s, o]) => { if (off) return; type Kit = (k: never) => Record<string, unknown>; const kit: Kit = (k) => Object.fromEntries(Object.entries(o.objects(k, bus.current)).filter(([n]) => n === "track" || el.querySelector(`[data-o=${n}]`))); const st = (s.stage as unknown as (r: HTMLElement, k: Kit) => { end(): void })(el, kit); end = () => st.end(); }).catch(() => el.classList.add("flat"));
    return () => { off = true; end(); };
  }, []);
  return { root, sprint: () => { bus.current.go = true; } };
}
