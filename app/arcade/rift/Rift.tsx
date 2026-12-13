"use client";
import { useEffect, useRef } from "react";
import "@fontsource/saira-condensed/600.css";
import "@fontsource/saira-condensed/800.css";
import "./rift.css";

export default function Rift() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    import("@/components/arcade/rift/engine/game")
      .then(({ start }) => {
        if (active && root.current) dispose = start(root.current);
      })
      .catch(() => {
        if (active && root.current)
          root.current.innerHTML =
            '<div class="rr-load"><div class="rr-logo">RIFT<b>RUNNER</b></div><p>Could not load the game. Turn on hardware acceleration (WebGL 2) and reload.</p><a class="rr-back" href="/arcade">← Arcade</a></div>';
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, []);
  return (
    <div className="rift" ref={root}>
      <div className="rr-load">
        <div className="rr-logo">
          RIFT<b>RUNNER</b>
        </div>
      </div>
    </div>
  );
}
