"use client";
import { useCallback, useEffect, useState } from "react";
import { MPH } from "../../lib/throwlab/flight.mjs";
import { goal as asks, sayFeet, tidy } from "../../lib/throwlab/plan.mjs";
import Film from "./Film";
import Home, { type Go } from "./Home";
import Result, { type DiscId, type Reading } from "./Result";
import Timer from "./Timer";
import Walk, { type Stride, type Walked } from "./Walk";

type Kept = { id: string; when: number; speed: number; angle: number; give: number; feet: number | null; disc: DiscId; how: "clock" | "film" };
type Store = { disc: DiscId; goal: number; away: number; stride: Stride; throws: Kept[] };
type Page = Parameters<Go>[0];
const KEY = "throwlab:v1", PAGES: Page[] = ["home", "time", "film", "walk", "throws"];
const open = (): Store => { try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "null")) as Store; } catch { return tidy(null) as Store; } };

export default function ThrowLab() {
  const [page, setPage] = useState<Page>("home"), [store, setStore] = useState<Store>(() => tidy(null) as Store), [r, setR] = useState<Reading | null>(null), [kept, setKept] = useState(false), [round, setRound] = useState(0), [full, setFull] = useState(false), [walk, setWalk] = useState<Walked | null>(null);
  const read = useCallback(() => { const p = location.hash.slice(1) as Page; setPage(PAGES.includes(p) ? p : "home"); setR(null); setKept(false); setRound((n) => n + 1); scrollTo(0, 0); }, []);
  useEffect(() => {
    setStore(open()); // eslint-disable-line react-hooks/set-state-in-effect -- the browser's store is only there after the first draw
    read(); addEventListener("popstate", read); addEventListener("hashchange", read); return () => { removeEventListener("popstate", read); removeEventListener("hashchange", read); };
  }, [read]);
  // pushState, never location.hash: the site's router keeps its own copy of the address and would put the old one back.
  const go = useCallback<Go>((p) => { history.pushState(null, "", p === "home" ? location.pathname : `#${p}`); read(); }, [read]);
  const save = (s: Partial<Store>) => setStore((o) => { const n = { ...o, ...s }; try { localStorage.setItem(KEY, JSON.stringify(n)); setFull(false); } catch { setFull(true); } return n; });
  const done = (x: Reading) => { setR(x); setKept(false); scrollTo(0, 0); };
  const keep = () => { if (!r || kept) return; const when = Date.now(); save({ throws: [...store.throws, { id: `${when}`, when, speed: r.speed, angle: r.angle, give: r.give, feet: r.feet, disc: r.disc, how: r.how }] }); setKept(true); };
  const again = () => { setR(null); setWalk(null); setKept(false); setRound((n) => n + 1); };

  if (page === "home") return <main className="tl"><Home go={go} /></main>;
  return (
    <main className="tl"><div className={`tool${page === "film" && !r ? " film-tool" : ""}`}>
      <header className="bar"><button type="button" onClick={() => go("home")}>Throw Lab</button>{page !== "throws" ? <button type="button" onClick={() => go("throws")}>Your throws</button> : <button type="button" onClick={() => go("time")}>Time a throw</button>}</header>
      {full && <p className="oops" role="alert" style={{ padding: "0 var(--pad)" }}>This browser would not save that. Private windows and full storage do this.</p>}
      {page === "throws" ? <Throws store={store} drop={(id) => save({ throws: store.throws.filter((t) => t.id !== id) })} go={go} />
        : r ? <Result r={r} goal={store.goal} setGoal={(goal) => save({ goal })} keep={keep} kept={kept} again={again} setFeet={(feet) => setR({ ...r, ...r.taped?.(feet), feet })} />
        : page === "time" ? <Timer key={round} walk={walk} stride={store.stride} setStride={(stride) => save({ stride })} disc={store.disc} setDisc={(disc) => save({ disc })} done={done} />
        : page === "walk" ? <Walk key={round} stride={store.stride} setStride={(stride) => save({ stride })} use="Add the film" done={(w) => { setWalk(w); go("film"); }} />
        : null}
      {/* The film stays open behind its answer, so that the circle can be added without starting again. */}
      {page === "film" && <Film key={round} walk={walk} stride={store.stride} setStride={(stride) => save({ stride })} hidden={!!r} reopen={() => { setR(null); setKept(false); scrollTo(0, 0); }} disc={store.disc} setDisc={(disc) => save({ disc })} away={store.away} setAway={(away) => save({ away })} done={done} />}
    </div></main>
  );
}

function Throws({ store, drop, go }: { store: Store; drop: (id: string) => void; go: Go }) {
  const list = [...store.throws].sort((a, b) => b.when - a.when);
  if (!list.length) return <div className="ask"><h1>No throws yet</h1><p className="lead">Time one and keep it. They are saved in this browser, with no names.</p><button type="button" onClick={() => go("time")}>Time a throw</button></div>;
  const mph = (t: Kept) => t.speed * MPH, top = Math.max(...list.map(mph)), { need } = asks({ feet: store.goal, now: 0, disc: store.disc });
  const lo = Math.min(...list.map(mph), need) - 1.5, hi = Math.max(top, need) + 1, at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="kept">
      <h1>Your fastest is {Math.round(top)} mph</h1>
      <p className="lead">Newest first. The red line is {Math.round(need)} mph, the speed {store.goal} feet needs. Saved only in this browser.</p>
      <ol>{list.map((t) => <li key={t.id}><b>{t.feet ? sayFeet(t.feet) : "Film"}</b><span className="rail" aria-hidden="true"><i style={{ left: at(mph(t)) }} /><s style={{ left: at(need) }} /></span><span className="mph">{Math.round(mph(t))} mph<small>{Math.round(t.angle)}&deg;</small></span><time dateTime={new Date(t.when).toISOString()}>{new Date(t.when).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time><button type="button" aria-label={`Delete the throw of ${t.feet ? sayFeet(t.feet) : `${Math.round(mph(t))} miles an hour`}`} onClick={() => drop(t.id)}>&times;</button></li>)}</ol>
    </div>
  );
}
