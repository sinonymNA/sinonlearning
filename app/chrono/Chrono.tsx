"use client";
import { useEffect, useRef } from "react";
import "./chrono.css";

export default function Chrono() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    import("@/components/chrono/engine/game")
      .then(({ start }) => {
        if (active && root.current) dispose = start(root.current);
      })
      .catch(() => {
        if (active && root.current)
          root.current.innerHTML =
            '<section><h1>Graphics unavailable</h1><p>Enable WebGL 2 or hardware acceleration to enter CHRONO.</p><a href="/chrono">Retry</a> · <a href="/">Return to website</a></section>';
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, []);
  return (
    <div className="chrono" ref={root}>
      <section>Loading CHRONO…</section>
    </div>
  );
}
