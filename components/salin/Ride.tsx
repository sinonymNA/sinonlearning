"use client";
import { useEffect, useRef } from "react";
import { LEGS, passed } from "../../lib/salin/road.mjs";
import type { Store } from "./Salin";

/** The jeepney with everything it has won. */
export default function Ride({ store }: { store: Store }) {
  const box = useRef<HTMLDivElement>(null), won = LEGS.filter((l) => passed(store, l.n)).map((l) => l.prize).join(" ");
  useEffect(() => { let gone = false, end: (() => void) | null = null; import("./jeepney.js").then((m) => { if (!gone) end = m.show(box.current, won.split(" ")); }).catch(() => {}); return () => { gone = true; end?.(); }; }, [won]);
  return <div ref={box} className="ride" role="img" aria-label="Your jeepney" />;
}
