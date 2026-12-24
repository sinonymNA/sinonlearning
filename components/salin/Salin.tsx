"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { dayOf, finish, fresh, nextDay, tidy } from "../../lib/salin/engine.mjs";
import Booth from "./Booth";
import Clip from "./Clip";
import Day from "./Day";
import Home from "./Home";
import Machine from "./Machine";
import Wild from "./Wild";
import Words from "./Words";
import { hush, loadTakes, wake } from "./sound";

export type Store = ReturnType<typeof fresh> & { first: number | null };
export type Page = "home" | "day" | "clip" | "verbs" | "wild" | "words" | "booth";
export type Go = (page: Page, day?: number) => void;
const KEY = "salin:v1", PAGES: Page[] = ["home", "day", "clip", "verbs", "wild", "words", "booth"];
export const today = () => { const d = new Date(); return dayOf(d.getTime(), d.getTimezoneOffset()); };
const open = (): Store => { try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "null")) as Store; } catch { return tidy(null) as Store; } };

export default function Salin() {
  const [page, setPage] = useState<Page>("home"), [day, setDay] = useState(1), [store, setStore] = useState<Store>(() => fresh() as Store), [full, setFull] = useState(false), [round, setRound] = useState(0), here = useRef("");
  const read = useCallback(() => {
    if (location.hash === here.current) return; here.current = location.hash; const [p, n] = location.hash.slice(1).split("-"); hush();
    setPage(PAGES.includes(p as Page) ? (p as Page) : "home"); setDay(n && +n >= 1 && +n <= 10 ? +n : nextDay(open()) ?? 10); /* settled when the page opens, so finishing a day does not swap it for the next one */ setRound((r) => r + 1); scrollTo(0, 0);
  }, []);
  useEffect(() => {
    setStore(open()); // eslint-disable-line react-hooks/set-state-in-effect -- the browser's store is only there after the first draw
    void loadTakes(); read(); addEventListener("popstate", read); addEventListener("hashchange", read); addEventListener("pointerdown", wake);
    return () => { hush(); removeEventListener("popstate", read); removeEventListener("hashchange", read); removeEventListener("pointerdown", wake); };
  }, [read]);
  // pushState, never location.hash: the site's router keeps its own copy of the address and would put the old one back.
  const go = useCallback<Go>((p, n) => { history.pushState(null, "", p === "home" ? location.pathname : `#${p}${n ? `-${n}` : ""}`); read(); }, [read]);
  const save = useCallback((change: (s: Store) => Store) => setStore((o) => { const n = change(o); try { localStorage.setItem(KEY, JSON.stringify(n)); setFull(false); } catch { setFull(true); } return n; }), []);

  if (page === "home") return <main className="tl sa"><Home key={round} go={go} store={store} /></main>;
  const n = day;
  return (
    <main className="tl sa"><div className="tool">
      <header className="bar"><button type="button" onClick={() => go("home")}>Salin</button>{page === "words" ? <button type="button" onClick={() => go("clip")}>The conversation</button> : <button type="button" onClick={() => go("words")}>Your words</button>}</header>
      {full && <p className="oops" role="alert" style={{ padding: "0 var(--pad)" }}>This browser would not save that. Private windows and full storage do this.</p>}
      {page === "day" ? <Day key={`${n}-${round}`} n={n} store={store} save={save} done={() => save((s) => finish(s, n, today()) as Store)} go={go} />
        : page === "clip" ? <Clip store={store} go={go} />
        : page === "verbs" ? <Machine />
        : page === "wild" ? <Wild store={store} go={go} />
        : page === "booth" ? <Booth />
        : <Words store={store} save={save} go={go} />}
    </div></main>
  );
}
