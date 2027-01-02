"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { A, Ic } from "./Bits";
import Coach from "./Coach";
import Door from "./Door";
import Home from "./Home";
import Me from "./Me";
import Money from "./Money";
import Plan from "./Plan";
import Schools from "./Schools";
import { Lap, useLap } from "./store";
import Story from "./Story";
import Write from "./Write";

const TABS = [["/nextlap", "home", "Home"], ["/nextlap/schools", "school", "Schools"], ["/nextlap/money", "money", "Money"], ["/nextlap/plan", "plan", "My plan"]] as const;
function Tabs() { const { path } = useLap(), i = Math.max(0, path === "/nextlap" ? 0 : path.startsWith("/nextlap/money") ? 2 : path.startsWith("/nextlap/schools") || path.startsWith("/nextlap/write") ? 1 : 3); return <nav className="nl-tabs" aria-label="Next Lap" style={{ "--i": i } as CSSProperties}><i aria-hidden="true" />{TABS.map(([to, ic, t], k) => <A key={to} to={to} className={k === i ? "on" : ""}><Ic n={ic} /><span>{t}</span></A>)}</nav>; }
function Screens() {
  const { ready, team, path, book } = useLap(), at = path.replace(/^\/nextlap\/?/, "").split("/"), id = +at[1];
  if (!ready) return <div className="nl-wait" />;
  if (!team) return <Door />;
  const need = ["schools", "write", "plan", "coach", "story"].includes(at[0]) && !book;
  if (at[0] === "story" && !need) return <Story key={at[1]} ev={at[1] ?? ""} />;
  return <>{need ? <div className="nl-wait"><p role="status">Getting the schools…</p></div> : at[0] === "schools" ? <Schools open={id || null} /> : at[0] === "write" ? <Write id={id} /> : at[0] === "money" ? <Money /> : at[0] === "plan" ? <Plan /> : at[0] === "me" ? <Me /> : at[0] === "coach" ? <Coach /> : <Home />}<Tabs /></>;
}

export default function App() {
  const path = (usePathname() ?? "/nextlap").replace(/\/$/, ""), spots = useRef(new Map<string, number>()), now = useRef(path), back = useRef(false);
  const go = useCallback((to: string) => { if (to === location.pathname) { scrollTo({ top: 0, behavior: "smooth" }); return; } spots.current.set(now.current, scrollY); history.pushState(null, "", to); }, []);
  useEffect(() => { const pop = () => { back.current = true; }; addEventListener("popstate", pop); history.scrollRestoration = "manual"; return () => { removeEventListener("popstate", pop); history.scrollRestoration = "auto"; }; }, []);
  // A new page starts at the top, and going back returns to the same spot.
  useLayoutEffect(() => { if (now.current === path) return; const old = now.current, over = /\/schools(\/|$)/; now.current = path; if (over.test(old) && over.test(path)) { back.current = false; return; } const y = back.current ? (spots.current.get(path) ?? 0) : 0; back.current = false; scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); }, [path]);
  return <Lap path={path} go={go}><Screens /></Lap>;
}
