"use client";
import { useState } from "react";
import { LEGS, TESTS, didListen, hours, known, passed, sign, span, spoken, whole } from "../../lib/salin/road.mjs";
import Ride from "./Ride";
import { today, type Go, type Store } from "./Salin";

type Save = (f: (s: Store) => Store) => void;
/** The last leg. The app has no say here: each test is signed by a Filipino holding the phone. */
export function Tests({ store, save, go }: { store: Store; save: Save; go: Go }) {
  const signed = store.road.signed as Record<string, number>, [ask, setAsk] = useState<string | null>(null), t = TESTS.find((x) => x.id === ask), n = Object.keys(signed).length;
  if (t) return <div className="ask"><p className="lead">For the Filipino holding this phone</p><h1 className="less">&ldquo;{t.sign}&rdquo;</h1><p className="lead">Is that true? Please don&rsquo;t be polite. A no is more useful than a kind yes.</p><div className="doors"><button type="button" onClick={() => { save((s) => sign(s, t.id, today()) as Store); setAsk(null); }}>Oo, totoo</button><button type="button" className="second" onClick={() => setAsk(null)}>Hindi pa</button></div></div>;
  if (n === TESTS.length) return <div className="ask won"><Ride store={store} /><p className="lead">A Filipino says so, five times over</p><h1>You&rsquo;re ready to speak</h1><p className="lead">The road ends at the table where it began. You can walk up to anybody who speaks Tagalog and start, and every conversation from here makes the next one easier.</p><div className="doors"><button type="button" onClick={() => go("road")}>See the whole road</button></div></div>;
  return (
    <div className="kept"><h1>{n ? `${n} of five signed` : "Five tests we can't mark"}</h1><p className="lead">An app that told you that you were ready would be guessing. A Filipino who isn&rsquo;t being polite would know, so do each of these with one, then hand them your phone.</p>
      <ol className="tests3">{TESTS.map((x) => <li key={x.id} className={signed[x.id] !== undefined ? "past" : ""}><div><h3>{x.title}</h3><p className="lead">{x.ask}</p></div>{signed[x.id] !== undefined ? <b>Signed</b> : <button type="button" className="second" onClick={() => setAsk(x.id)}>Hand them the phone</button>}</li>)}</ol></div>
  );
}

/** What is behind you, in counts and hours, and what is honestly ahead. */
export function Log({ store, save, go }: { store: Store; save: Save; go: Go }) {
  const h = hours(store), behind = whole(store), t = store.road.time, bot = spoken(store, true) - spoken(store), [add, setAdd] = useState(false), prizes = LEGS.filter((l) => passed(store, l.n)), rows: [string, string][] = [["Lessons and practice here", span2(t.app)], ["Talking with people", span2(spoken(store))], ["Talking with a chatbot", span2(bot)], ["Reading", span2(t.read)], ["Films, music and radio", span2(t.listen)]];
  return (
    <div className="kept"><h1>{h < 1 ? "The road is long and you're on it" : `${Math.floor(h)} ${Math.floor(h) === 1 ? "hour" : "hours"} of Tagalog`}</h1><p className="lead">The bar is how much of the road is behind you. At the end of it you&rsquo;re ready to speak.</p>
      <div className="far3" role="img" aria-label={`${behind}% of the road`}><i style={{ width: `${Math.max(behind, 0.6)}%` }} /></div>
      <dl className="rows3">{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}<div><dt>Words you got right last time</dt><dd>{known(store).toLocaleString("en-US")}</dd></div><div><dt>Words read on real pages</dt><dd>{store.road.read.toLocaleString("en-US")}</dd></div></dl>
      <div className="doors left"><button type="button" onClick={() => setAdd(!add)}>I watched or listened to something</button><button type="button" className="second" onClick={() => go("talk")}>I talked</button></div>
      {add && <div className="doors left">{[30, 60, 120].map((v) => <button key={v} type="button" className="second" onClick={() => { save((s) => didListen(s, v) as Store); setAdd(false); }}>{span(v)}</button>)}</div>}
      {prizes.length > 0 && <section><Ride store={store} /><h3>On your jeepney</h3><p className="lead">{prizes.map((l) => l.got).join(", ")}.</p></section>}
      <section><h3>What each part of the road is for</h3><p className="lead">The first six legs teach 480 words, the ones that come up most, with the grammar that holds them together. That carries everyday talk with patient people. The last four legs are real voices, pages and people, and every word you meet there goes into the same memory as the first eight. Ready to speak means you can start a conversation, keep it going and get out of trouble. You&rsquo;ll still miss things, and people will still help you.</p></section></div>
  );
}
const span2 = (m: number) => (m ? (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`) : "none yet");
