"use client";
import { useEffect, useState } from "react";
import { legacy } from "@/lib/marginalia/model";
import { begin, life, settings, today, useStudy } from "@/lib/marginalia/store";
import Cabinet from "./Cabinet";
import Desk from "./Desk";
import Door from "./Door";
import Library from "./Library";
import { go, useWhere, type Room } from "./nav";
import Settings from "./Settings";
import { Awards, BookPage, Shelf, VolumePage } from "./Shelf";
import Study from "./Study";
import { play } from "./sounds";

const ROOMS: [Room, string][] = [["study", "Study"], ["cabinet", "Cabinet"], ["library", "Library"], ["shelf", "Shelf"]];
export const Top = ({ on }: { on: Room }) => <nav className="mg-top" aria-label="Rooms"><button type="button" className="mg-brand" onClick={() => go("study")}>Marginalia</button><span>{ROOMS.map(([r, n]) => <button type="button" key={r} aria-current={on === r ? "page" : undefined} onClick={() => go(r)}>{n}</button>)}</span><button type="button" className="mg-gear" aria-current={on === "settings" ? "page" : undefined} onClick={() => go("settings")} aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></svg></button></nav>;
export const Legacy = () => { const l = life(), t = legacy(l, today()); return <p className="mg-legacy"><span>Your legacy so far</span> {t.join(". ")}.</p>; };

export default function App() {
  const s = useStudy(), at = useWhere(), [inside, setInside] = useState(false); useEffect(() => { void begin(); return () => play("", 0); }, []);
  useEffect(() => { document.documentElement.dataset.mg = s.set.light; return () => { delete document.documentElement.dataset.mg; }; }, [s.set.light]); useEffect(() => { document.title = at.room === "study" ? "Marginalia" : `${{ desk: "Writing Desk", cabinet: "Curiosity Cabinet", library: "Library", shelf: "Bookshelf", volume: "Bookshelf", book: "Book", settings: "Settings", awards: "Milestones", study: "" }[at.room]} | Marginalia`; }, [at.room]);
  if (!s.ready) return <div className="mg-wait" aria-busy="true"><p>Marginalia</p></div>;
  const fresh = ![...s.items.values()].some((i) => i.kind === "essay" || i.kind === "idea" || i.kind === "source" || i.kind === "book" || (i.kind === "profile" && i.name));
  if (fresh && !inside && at.room !== "settings") return <Door onIn={() => setInside(true)} />;
  return <>
    {s.error && <p className="mg-error" role="alert">{s.error}</p>}
    {at.room === "study" ? <Study /> : at.room === "desk" ? <Desk key={at.id} id={at.id} /> : <><Top on={at.room === "volume" || at.room === "book" || at.room === "awards" ? "shelf" : at.room} /><div className="mg-room">{at.room === "cabinet" ? <Cabinet open={at.id} /> : at.room === "library" ? <Library open={at.id} /> : at.room === "shelf" ? <Shelf /> : at.room === "volume" ? <VolumePage key={at.id} id={at.id} /> : at.room === "book" ? <BookPage key={at.id} id={at.id} /> : at.room === "awards" ? <Awards /> : <Settings />}</div></>}
    {at.room !== "desk" && at.room !== "settings" && <Legacy />}
  </>;
}
export const setLight = (light: "auto" | "light" | "dark") => settings({ light });
