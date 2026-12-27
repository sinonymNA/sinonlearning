"use client";
import { useEffect, useRef, useState } from "react";
import { WORDS, voicesOf } from "../../lib/salin/course.mjs";
import { dueNow, share } from "../../lib/salin/engine.mjs";
import { LEGS, nextStop } from "../../lib/salin/road.mjs";
import { today, type Go, type Store } from "./Salin";
import { play, ready, wake } from "./sound";

const TASTE = ["kumusta", "salamat", "pamilya", "kain", "masarap", "bahay", "bukas", "mahal"];

/** The front door. stage.js moves the objects; the boxes marked data-o say where they go. */
export default function Home({ go, store }: { go: Go; store: Store }) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<{ pour: (rate: number) => void; end: () => void } | null>(null), n = nextStop(store), begun = Object.keys(store.words).length > 0, pct = share(store), [due, setDue] = useState(0);
  const [pace, setPace] = useState(55), [at, setAt] = useState(-1), w = at >= 0 ? WORDS.find((x) => x.id === TASTE[at % 8]) : null;
  useEffect(() => { setDue(dueNow(store, today()).length); }, [store]); // eslint-disable-line react-hooks/set-state-in-effect -- today is only known in the browser
  useEffect(() => { let gone = false; const el = root.current!; import("./stage.js").then((m) => { if (!gone) stage.current = m.stage(el); }).catch(() => el.classList.add("flat")); return () => { gone = true; stage.current?.end(); stage.current = null; }; }, []);
  useEffect(() => { stage.current?.pour(at >= 0 ? pace / 8 : 0); if (at < 0) return; void play(`w-${TASTE[at % 8]}`, voicesOf(TASTE[at % 8])[at >= 8 ? 1 : 0]); const t = setTimeout(() => setAt(at === 23 ? -1 : at + 1), 60000 / pace); return () => clearTimeout(t); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps -- a new pace starts with the next word
  const taste = async () => { wake(); if (at >= 0) { setAt(-1); return; } await ready(TASTE.map((id) => [`w-${id}`, voicesOf(id)[0]])); setAt(0); };
  return (
    <div ref={root}>
      <header className="bar up"><strong>Salin</strong><button type="button" onClick={() => go("words")}>Your words</button></header>
      <section className="hero"><div className="up"><h1>Pour a language into your head</h1><p className="lead" style={{ marginInline: "auto" }}>{pct ? `You know ${pct}% of an evening with a Filipino family.${due ? ` ${due} words are ready to look back at.` : ""}` : "Tagalog, twelve minutes a day. In ten days you can sit down to dinner with a Filipino family and keep up."}</p>
        <div className="doors"><button type="button" onClick={() => (begun ? go("road") : go("day", 1))}>{begun || n?.id !== "d1" ? "Back on the road" : "Start day 1"}</button><button type="button" className="second" onClick={() => go(begun ? "clip" : "road")}>{begun ? "The conversation" : "See the road"}</button></div></div>
        <div className="slot disc" data-o="pitcher" data-r="10,-14,6" role="img" aria-label="An enamel pitcher pouring letters" /><div className="slot watch" data-o="mango" data-r="8,20,-18" /><div className="slot tape" data-o="parol" data-r="0,-18,6" /><div className="slot phone" data-o="mic" data-r="6,20,28" /><div className="slot cone" data-o="jeepney" data-r="14,-38,0" /></section>

      <section className="throw"><div className="top up"><h2>Too fast to translate,<br />so you stop translating</h2><p className="lead">Each word comes with its sound, faster every time round. Then the word hides, and you have to say it first.</p></div>
        <div className="field spill"><div className="slot spout" data-o="pitcher" data-r="8,-10,0" /><div className="flash up" aria-live="off">{w ? <><span className="word" lang="tl" key={at}>{w.tl}</span><span className="mean">{at < 16 ? w.en : "\u00a0"}</span></> : <span className="word quiet" lang="tl">salin</span>}{!w && <span className="mean">to translate, and to pour from one thing into another</span>}</div></div>
        <div className="turf"><div className="dials up"><div><label htmlFor="pace">Speed <output htmlFor="pace">{pace} words a minute</output></label><input id="pace" type="range" min="30" max="90" step="5" value={pace} onChange={(e) => setPace(+e.target.value)} /></div><button type="button" onClick={taste}>{at >= 0 ? "Stop" : "Try eight words"}</button></div></div></section>

      <section className="look"><h2 className="up">Hearing it and saying it are half the work</h2>
        <div className="four"><article><div className="slot" data-o="parol" data-r="0,16,-6" /><h3 className="up">Train your ear</h3><p className="up">BU-kas is tomorrow and bu-KAS is open. You learn to hear it in four voices, then catch words from real people.</p><button type="button" className="plain up" onClick={() => go("wild")}>Real voices</button></article>
          <article><div className="slot" data-o="mic" data-r="4,-16,20" /><h3 className="up">See your voice</h3><p className="up">Say a line and your voice is drawn over theirs, so you can see where you rushed. It never leaves your device.</p></article>
          <article><div className="slot" data-o="jeepney" data-r="14,34,0" /><h3 className="up">Build your own verbs</h3><p className="up">Kain is eat. Snap on a piece and it is ate, is eating or will eat.</p><button type="button" className="plain up" onClick={() => go("verbs")}>The Verb Machine</button></article>
          <article><div className="slot" data-o="mango" data-r="6,-20,14" /><h3 className="up">Keep it</h3><p className="up">Words come back after a day, then three, then a week. The ones you miss come back at once.</p><button type="button" className="plain up" onClick={() => go("words")}>Your words</button></article></div></section>

      <section className="film ten"><div className="up"><h2>Then a road, until you&rsquo;re ready to speak</h2><p className="lead ink">You drive a jeepney from Manila, across six islands and back. Every stop is something you do, and at the end of each leg somebody talks to you and you have to answer.</p><div className="doors left"><button type="button" className="second" onClick={() => go("road")}>See the road</button></div><div className="slot rest" data-o="jeepney" data-r="16,-34,0" /></div>
        <ol className="up">{LEGS.map((l) => <li key={l.n}><b>{l.n}</b><div><h3>{l.place}</h3><p>{l.goal}</p></div></li>)}</ol>
        <p className="note up">Six of the ten legs are lessons. The last four are real voices, real pages and real people, because you get ready to speak by speaking. The four teaching voices are computer-made and still need a native speaker&rsquo;s ear. <button type="button" className="plain" onClick={() => go("booth")}>Record real ones</button></p></section>
    </div>
  );
}
