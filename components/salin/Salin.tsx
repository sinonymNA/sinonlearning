"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { answer, dayOf, dueNow, finish, fresh, tidy } from "../../lib/salin/engine.mjs";
import Booth from "./Booth";
import Clip from "./Clip";
import Day, { Back } from "./Day";
import Wild, { Ears } from "./Ears";
import Gate from "./Gate";
import Home from "./Home";
import { Log, Tests } from "./Last";
import Machine from "./Machine";
import Reader from "./Reader";
import Road from "./Road";
import Talk from "./Talk";
import Words from "./Words";
import { LEGS, minute, nextStop, passed, stateOf, STOPS } from "../../lib/salin/road.mjs";
import { hush, loadTakes, wake } from "./sound";

export type Store = Omit<ReturnType<typeof fresh>, "mine"> & { first: number | null; mine: { id: string; tl: string; en: string }[] };
export type Page = "home" | "about" | "road" | "back" | "gate" | "talk" | "read" | "ears" | "tests" | "log" | "day" | "clip" | "verbs" | "wild" | "words" | "booth";
export type Go = (page: Page, day?: number) => void;
const KEY = "salin:v1", PAGES: Page[] = ["home", "about", "road", "back", "gate", "talk", "read", "ears", "tests", "log", "day", "clip", "verbs", "wild", "words", "booth"];
export const today = () => { const d = new Date(); return dayOf(d.getTime(), d.getTimezoneOffset()); };
const open = (): Store => { try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "null")) as Store; } catch { return tidy(null) as Store; } };

export default function Salin() {
  const [page, setPage] = useState<Page>("home"), [day, setDay] = useState(1), [store, setStore] = useState<Store>(() => fresh() as Store), [full, setFull] = useState(false), [round, setRound] = useState(0), [begun, setMet] = useState(false), here = useRef<string | null>(null);
  const read = useCallback(() => {
    if (location.hash === here.current) return; here.current = location.hash; const [p, n] = location.hash.slice(1).split("-"); hush();
    setPage(PAGES.includes(p as Page) ? (p as Page) : "home"); const st = open(), most = p === "day" ? 60 : p === "gate" ? 6 : 10; setDay(n && +n >= 1 && +n <= most ? Math.round(+n) : p === "day" ? (STOPS.find((s) => s.kind === "day" && !["done", "over"].includes(stateOf(st, s))) as { n: number } | undefined)?.n ?? 60 : p === "gate" ? LEGS.find((l) => l.n <= 6 && !passed(st, l.n))?.n ?? 6 : 0); setMet(Object.keys(st.words).length > 0 || Object.keys(st.road.gates).length > 0); /* settled when the page opens, so finishing a day does not swap it for the next one */ setRound((r) => r + 1); scrollTo(0, 0);
  }, []);
  useEffect(() => {
    setStore(open()); // eslint-disable-line react-hooks/set-state-in-effect -- the browser's store is only there after the first draw
    void loadTakes(); read(); addEventListener("popstate", read); addEventListener("hashchange", read); addEventListener("pointerdown", wake);
    return () => { hush(); removeEventListener("popstate", read); removeEventListener("hashchange", read); removeEventListener("pointerdown", wake); };
  }, [read]);
  // pushState, never location.hash: the site's router keeps its own copy of the address and would put the old one back.
  const go = useCallback<Go>((p, n) => { try { const at = nextStop(open()); if (at && !sessionStorage.getItem("salin:at")) sessionStorage.setItem("salin:at", at.id); } catch { /* private windows */ } history.pushState(null, "", p === "home" ? location.pathname : `#${p}${n ? `-${n}` : ""}`); read(); }, [read]);
  const save = useCallback((change: (s: Store) => Store) => setStore((o) => { const n = change(o); try { localStorage.setItem(KEY, JSON.stringify(n)); setFull(false); } catch { setFull(true); } return n; }), []);

  // Time is counted a minute at a time, and only while somebody is really here.
  useEffect(() => { let last = Date.now(); const here = () => { last = Date.now(); }; addEventListener("pointerdown", here); addEventListener("keydown", here); const t = setInterval(() => { if (!document.hidden && Date.now() - last < 90000) save((s) => minute(s) as Store); }, 60000); return () => { clearInterval(t); removeEventListener("pointerdown", here); removeEventListener("keydown", here); }; }, [save]);

  if (page === "about" || (page === "home" && !begun)) return <main className="tl sa"><Home key={round} go={go} store={store} /></main>;
  if (page === "home" || page === "road") return <main className="tl sa"><Road key={round} go={go} store={store} /></main>;
  const n = day, act = { store, save, go };
  return (
    <main className="tl sa"><div className="tool" key={round}>
      <header className="bar"><button type="button" onClick={() => go("road")}>The road</button>{page === "words" ? <button type="button" onClick={() => go("log")}>Your hours</button> : <button type="button" onClick={() => go("words")}>Your words</button>}</header>
      {full && <p className="oops" role="alert" style={{ padding: "0 var(--pad)" }}>This browser would not save that. Private windows and full storage do this.</p>}
      {page === "day" ? <Day n={n} store={store} save={save} done={() => save((s) => finish(s, n, today()) as Store)} go={go} />
        : page === "gate" ? <Gate n={n} {...act} />
        : page === "tests" ? <Tests {...act} />
        : page === "talk" ? <Talk leg={n || (nextStop(store)?.leg ?? 10)} {...act} />
        : page === "read" ? <Reader {...act} />
        : page === "ears" ? <Ears n={n || 1} {...act} />
        : page === "log" ? <Log {...act} />
        : page === "back" ? <Look store={store} save={save} go={go} />
        : page === "clip" ? <Clip store={store} go={go} />
        : page === "verbs" ? <Machine />
        : page === "wild" ? <Wild leg={n} {...act} />
        : page === "booth" ? <Booth />
        : <Words store={store} save={save} go={go} />}
    </div></main>
  );
}
/** Every word that is due, in helpings of twenty. */
function Look({ store, save, go }: { store: Store; save: (f: (s: Store) => Store) => void; go: Go }) {
  const [ids] = useState(() => dueNow(store, today()).slice(0, 20));
  return <Back ids={ids} store={store} mark={(id, right) => save((s) => answer(s, id, right, today()) as Store)} next={() => go("road")} end="Back to the road" />;
}
