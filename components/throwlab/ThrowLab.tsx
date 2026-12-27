"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MPH, fly } from "../../lib/throwlab/flight.mjs";
import { goal as asks, sayFeet, tidy } from "../../lib/throwlab/plan.mjs";
import Film from "./Film";
import Home, { type Go } from "./Home";
import Path, { type Now, type Told } from "./Path";
import Result, { type DiscId, type Reading } from "./Result";
import Timer from "./Timer";
import Walk, { type Stride, type Walked } from "./Walk";

type Kept = { id: string; when: number; speed: number; angle: number; give: number; feet: number | null; disc: DiscId; how: "clock" | "film" };
type Store = { disc: DiscId; goal: number; away: number; stride: Stride; throws: Kept[]; told: Told | null };
type Page = Parameters<Go>[0];
const KEY = "throwlab:v1", PAGES: Page[] = ["home", "time", "film", "walk", "throws", "path"];
/** What the path starts from: the throw that was just read, or the longest one kept. */
const nowOf = (r: { speed: number; angle: number; angleGive?: number; feet: number | null; disc: DiscId; far?: number }): Now => ({ speed: r.speed, angle: r.angle, angleGive: r.angleGive ?? 12, disc: r.disc, feet: r.feet ?? r.far ?? fly({ speed: r.speed, angle: r.angle, disc: r.disc }).far / 0.3048 });
const open = (): Store => { try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "null")) as Store; } catch { return tidy(null) as Store; } };

export default function ThrowLab() {
  const [page, setPage] = useState<Page>("home"), [store, setStore] = useState<Store>(() => tidy(null) as Store), [r, setR] = useState<Reading | null>(null), [kept, setKept] = useState(false), [round, setRound] = useState(0), [full, setFull] = useState(false), [walk, setWalk] = useState<Walked | null>(null), [told, setTold] = useState<Told | null>(null), was = useRef<Page>("home");
  const read = useCallback(() => { const h = location.hash.slice(1) as Page, p = PAGES.includes(h) ? h : "home", from = was.current; if (p === from) return; was.current = p; setPage(p); scrollTo(0, 0); // going back is announced twice
    if ((p === "path" && (from === "film" || from === "time")) || (from === "path" && (p === "film" || p === "time"))) return; // the way there belongs to the throw it starts from, so going there and back keeps the throw
    setR(null); setTold(null); setKept(false); setRound((n) => n + 1);
  }, []);
  useEffect(() => {
    setStore(open()); // eslint-disable-line react-hooks/set-state-in-effect -- the browser's store is only there after the first draw
    read(); addEventListener("popstate", read); addEventListener("hashchange", read); return () => { removeEventListener("popstate", read); removeEventListener("hashchange", read); };
  }, [read]);
  // pushState, never location.hash: the site's router keeps its own copy of the address and would put the old one back.
  const go = useCallback<Go>((p) => { history.pushState(null, "", p === "home" ? location.pathname : `#${p}`); read(); }, [read]);
  const save = (s: Partial<Store>) => setStore((o) => { const n = { ...o, ...s }; try { localStorage.setItem(KEY, JSON.stringify(n)); setFull(false); } catch { setFull(true); } return n; });
  const done = (x: Reading) => { setR(x); setTold(null); setKept(false); scrollTo(0, 0); };
  const keep = () => { if (!r || kept) return; const when = Date.now(); save({ throws: [...store.throws, { id: `${when}`, when, speed: r.speed, angle: r.angle, give: r.give, feet: r.feet, disc: r.disc, how: r.how }] }); setKept(true); };
  const longest = store.throws.reduce<Kept | null>((a, t) => (nowOf(t).feet > (a ? nowOf(a).feet : 0) ? t : a), null);
  const again = () => { setR(null); setWalk(null); setKept(false); setRound((n) => n + 1); };

  if (page === "home") return <main className="tl"><Home go={go} /></main>;
  return (
    <main className="tl"><div className={`tool${page === "film" && !r ? " film-tool" : ""}`}>
      <header className="bar"><button type="button" onClick={() => go("home")}>Throw Lab</button>{page !== "throws" ? <button type="button" onClick={() => go("throws")}>Your throws</button> : <button type="button" onClick={() => go("time")}>Time a throw</button>}</header>
      {full && <p className="oops" role="alert" style={{ padding: "0 var(--pad)" }}>This browser would not save that. Private windows and full storage do this.</p>}
      {page === "throws" ? <Throws store={store} drop={(id) => save({ throws: store.throws.filter((t) => t.id !== id) })} go={go} />
        : page === "path" ? (r || longest ? <Path key={`path-${round}`} now={nowOf(r ?? longest!)} goal={store.goal} setGoal={(goal) => save({ goal })} told={r ? told : told ?? store.told} last={store.told} tell={(t) => { setTold(t); save({ told: t }); }} keep={r ? keep : undefined} kept={kept} />
          : <div className="ask"><h1>It starts with one throw</h1><p className="lead">Give it a film and the distance, or time a throw. The path is worked out from there.</p><div className="doors"><button type="button" onClick={() => go("film")}>Measure a film</button><button type="button" className="second" onClick={() => go("time")}>Time a throw</button></div></div>)
        : r ? <Result toPath={() => go("path")} r={r} goal={store.goal} setGoal={(goal) => save({ goal })} keep={keep} kept={kept} again={again} setFeet={(feet) => setR({ ...r, ...r.taped?.(feet), feet })} />
        : page === "time" ? <Timer key={round} walk={walk} stride={store.stride} setStride={(stride) => save({ stride })} disc={store.disc} setDisc={(disc) => save({ disc })} done={done} />
        : page === "walk" ? <Walk key={round} stride={store.stride} setStride={(stride) => save({ stride })} use="Add the film" done={(w) => { setWalk(w); go("film"); }} />
        : null}
      {/* The film stays open behind its answer and the path, so that the circle can be added without starting again. The two need keys of their own: with the same one, React left the old page standing. */}
      {(page === "film" || (page === "path" && r?.how === "film")) && <Film key={`film-${round}`} walk={walk} stride={store.stride} setStride={(stride) => save({ stride })} hidden={!!r} reopen={() => { setR(null); setKept(false); scrollTo(0, 0); }} disc={store.disc} setDisc={(disc) => save({ disc })} away={store.away} setAway={(away) => save({ away })} done={done} />}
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
      <button type="button" className="onward" onClick={() => go("path")}>The path to {store.goal} feet</button>
      <ol>{list.map((t) => <li key={t.id}><b>{t.feet ? sayFeet(t.feet) : "Film"}</b><span className="rail" aria-hidden="true"><i style={{ left: at(mph(t)) }} /><s style={{ left: at(need) }} /></span><span className="mph">{Math.round(mph(t))} mph<small>{Math.round(t.angle)}&deg;</small></span><time dateTime={new Date(t.when).toISOString()}>{new Date(t.when).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time><button type="button" aria-label={`Delete the throw of ${t.feet ? sayFeet(t.feet) : `${Math.round(mph(t))} miles an hour`}`} onClick={() => drop(t.id)}>&times;</button></li>)}</ol>
    </div>
  );
}
