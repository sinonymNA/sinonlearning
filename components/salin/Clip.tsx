"use client";
import { useEffect, useRef, useState } from "react";
import { CLIP, VOICES, wordOf, wordsIn } from "../../lib/salin/course.mjs";
import { knows, share } from "../../lib/salin/engine.mjs";
import type { Go, Store } from "./Salin";
import { hush, play, ready } from "./sound";

/** A sentence with the words you know in ink and the rest as marks of the same length, the way it sounds to you. */
export function Lit({ tl, store, tap }: { tl: string; store: Store; tap?: (id: string) => void }) {
  const text = tl.replace(/walang anuman/gi, (t) => t.replace(" ", "\u00a0")).replace(/Taga-Amerika/g, "Taga- Amerika");
  return <>{text.split(" ").map((t, i) => { const id = wordsIn(t.replace("\u00a0", " "))[0] as string | undefined, sure = !id || knows(store, id), w = id && wordOf(id); return <span key={i}>{i > 0 && !(t === "Amerika." || t === "Amerika") ? " " : ""}{!w ? t : tap ? <button type="button" className={sure ? "lit" : "dark"} aria-label={sure ? t : `A word you don't know yet. Tap to meet it: ${w.en}`} onClick={() => tap(id!)}>{t}</button> : <span className={sure ? "lit" : "dark"}>{t}</span>}</span>; })}</>;
}

export default function Clip({ store, go }: { store: Store; go: Go }) {
  const [at, setAt] = useState(-1), [english, setEnglish] = useState(false), [met, setMet] = useState<string | null>(null), run = useRef(0), pct = share(store), w = met ? wordOf(met) : null;
  useEffect(() => { void ready(CLIP.map((l) => [l.id, l.who])); const r = run; return () => { r.current++; hush(); }; }, []);
  const stop = () => { run.current++; hush(); setAt(-1); };
  const all = async (from = 0) => { const me = ++run.current; setMet(null); for (let i = from; i < CLIP.length; i++) { if (run.current !== me) return; setAt(i); if (!(await play(CLIP[i].id, CLIP[i].who)) || run.current !== me) return; await new Promise((r) => setTimeout(r, 180)); } setAt(-1); };
  return (
    <div className="talk"><div className="say"><div><h1>{pct ? `You know ${pct}% of this` : "This is noise today"}</h1><p className="lead">{pct ? "The dark words are yours. The blurred ones are still on their way, and you can tap any of them." : "One evening with a Filipino family, at the speed people talk. Listen once and don't try to follow. In ten days you'll come back and know every word."}</p></div>
      <div className="doors"><button type="button" onClick={() => (at < 0 ? all() : stop())}>{at < 0 ? "Play it" : "Stop"}</button><button type="button" className="second" aria-pressed={english} onClick={() => setEnglish(!english)}>{english ? "Hide the English" : "Show the English"}</button></div></div>
      <ol lang="tl">{CLIP.map((l, i) => <li key={l.id} className={`${l.who} ${i === at ? "now" : ""}`}><button type="button" className="who" aria-label={`Play what ${l.who === "jun" ? "Sam" : VOICES[l.who as keyof typeof VOICES]} says`} onClick={() => { stop(); void play(l.id, l.who); }}>{l.who === "jun" ? "Sam" : l.who === "lola" ? "Lola" : "Ana"}</button><div><p className="line"><Lit tl={l.tl} store={store} tap={(id) => { stop(); setMet(id); void play(`w-${id}`); }} /></p>{english && <p lang="en" className="lead small">{l.en}</p>}</div></li>)}</ol>
      {w && <div className="met" role="status"><b lang="tl">{w.tl}</b><span>{w.en}</span><small>{w.day ? `Day ${w.day}` : ""}</small><button type="button" className="plain" onClick={() => setMet(null)}>Close</button></div>}
      {pct === 0 && <div className="more"><button type="button" onClick={() => go("day")}>Start day 1</button></div>}</div>
  );
}
