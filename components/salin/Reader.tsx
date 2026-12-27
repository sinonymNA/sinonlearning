"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { wordOf } from "../../lib/salin/course.mjs";
import { find, flow, pivot } from "../../lib/salin/engine.mjs";
import { didRead, feel, keepWords, page, readList, readStory, storyPrompt, tally } from "../../lib/salin/road.mjs";
import { today, type Go, type Store } from "./Salin";
import { copy } from "./Talk";
import { play } from "./sound";

const since = (t: number) => Date.now() - t;
type Token = { t: string; k: "sure" | "met" | "new" | "name" | "gap"; id?: string };
/** Any Tagalog at all. The words you know are quiet, the ones you don't can be tapped, and what you read is counted. */
export default function Reader({ store, save, go }: { store: Store; save: (f: (s: Store) => Store) => void; go: Go }) {
  const [draft, setDraft] = useState(""), [text, setText] = useState(""), [about, setAbout] = useState(""), [got, setGot] = useState(""), from = useRef(0), [met, setMet] = useState<Token | null>(null), [mean, setMean] = useState(""), [list, setList] = useState(""), [more, setMore] = useState(false), [rush, setRush] = useState(false), [said, setSaid] = useState("");
  const tokens = page(text, store) as Token[], sum = tally(tokens), found = readList(list) as { tl: string; en: string }[], fresh = [...new Set(tokens.filter((t) => t.k === "new").map((t) => t.t.toLowerCase()))], quick = tally(page(draft, store));
  const start = () => { const r = readStory(draft) as { story: string; words: { tl: string; en: string }[] }; if (r.words.length) save((s) => keepWords(s, r.words, today()) as Store); setText(r.story); from.current = Date.now(); setSaid(""); scrollTo(0, 0); };
  const end = () => { const min = Math.min(Math.round(since(from.current) / 60000), Math.ceil(sum.n / 25)); save((s) => didRead(s, sum.n, min) as Store); setSaid(`${sum.n.toLocaleString("en-US")} words read.`); setText(""); setDraft(""); setMet(null); scrollTo(0, 0); };
  const w = met?.id ? (find(store, met.id) as { tl: string; en: string } | undefined) : null;
  if (rush) return <Rush text={text} done={() => setRush(false)} />;
  if (!text) return (
    <div className="kept"><h1>{said || "Read something real"}</h1><p className="lead">{said ? `${store.road.read.toLocaleString("en-US")} in all. The eighth leg is forty thousand.` : "Song lyrics, a cousin's post, the news, a page of the Tagalog Wikipedia. Paste it here and see how much of it is already yours."}</p>
      <label className="sr" htmlFor="page3">Tagalog text</label><textarea id="page3" rows={8} lang="tl" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste Tagalog here" />
      <p className="lead small">{draft.trim() ? `${quick.n} words, and you know ${quick.pct}% of them. ${feel(quick.pct)}` : "It stays on this device."}</p><div className="doors left"><button type="button" disabled={quick.n < 3} onClick={start}>Read it</button></div>
      <section><h3>Nothing at your level?</h3><p className="lead">Have a chatbot write a story out of the words you know, with a few new ones in it. Copy the prompt, then paste what it writes into the box above.</p><label className="lead" htmlFor="about3">What should it be about?</label><input id="about3" type="text" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="a goat that eats homework" />
        <div className="doors left"><button type="button" className="second" onClick={async () => setGot((await copy(storyPrompt(store, about))) ? "Copied. Paste it into your chatbot, then bring the story back." : "This browser would not copy it.")}>Copy the story prompt</button></div><p role="status" className="lead small">{got || "\u00a0"}</p></section></div>
  );
  return (
    <div className="kept sheet3"><p className="lead"><b>{sum.pct}%</b> yours. {feel(sum.pct)}</p>
      <div className="page3" lang="tl">{tokens.map((t, i) => (t.k === "gap" ? <span key={i}>{t.t}</span> : t.k === "name" ? <span key={i}>{t.t}</span> : <button key={i} type="button" className={`${t.k}${met && met.t.toLowerCase() === t.t.toLowerCase() ? " on" : ""}`} onClick={() => { setMet(t); setMean(""); if (t.id && wordOf(t.id)) void play(`w-${t.id}`); }}>{t.t}</button>))}</div>
      {met && <div className="met" role="status"><b lang="tl">{met.t}</b>{w ? <span>{w.en}{w.tl.toLowerCase() !== met.t.toLowerCase() ? `, from ${w.tl}` : ""}</span> : <form onSubmit={(e) => { e.preventDefault(); if (!mean.trim()) return; save((s) => keepWords(s, [{ tl: met.t.toLowerCase(), en: mean }], today()) as Store); setMet(null); }}><label className="sr" htmlFor="mean3">What it means</label><input id="mean3" type="text" autoComplete="off" value={mean} onChange={(e) => setMean(e.target.value)} placeholder="What it means" /><button type="submit" disabled={!mean.trim()}>Keep it</button></form>}<button type="button" className="plain" onClick={() => setMet(null)}>Close</button></div>}
      <div className="doors left"><button type="button" onClick={end}>I read it all</button><button type="button" className="second" onClick={() => setRush(true)}>Rush it</button><button type="button" className="plain" onClick={() => { setText(""); setMet(null); }}>Put it away</button></div>
      {fresh.length > 0 && <section><h3>{fresh.length} {fresh.length === 1 ? "word" : "words"} you haven&rsquo;t met</h3><p className="lead">Tap one to write down what it means, or have a chatbot explain all of them and paste its list back.</p><div className="doors left"><button type="button" className="second" onClick={async () => { setMore(true); setGot((await copy(`Explain these Tagalog words as they are used in the text below. Give one line for each, exactly like this, with a meaning of at most six words and nothing else: salita = word\n\nWords: ${fresh.slice(0, 40).join(", ")}\n\nText:\n${text.slice(0, 6000)}`)) ? "Copied. Paste its answer below." : "This browser would not copy it."); }}>Copy them for a chatbot</button></div><p role="status" className="lead small">{got || "\u00a0"}</p>
        {more && <><label className="sr" htmlFor="list3">Its answer</label><textarea id="list3" rows={5} value={list} onChange={(e) => setList(e.target.value)} placeholder="salita = word" /><div className="doors left"><button type="button" disabled={!found.length} onClick={() => { save((s) => keepWords(s, found, today()) as Store); setList(""); setMore(false); setGot(`${found.length} words kept. They come up when you look back.`); }}>{found.length ? `Keep ${found.length} words` : "Keep them"}</button></div></>}</section>}
      <p className="note">Words in the course are recognised, and so are their common forms. A page can hold a word you know in a shape this doesn&rsquo;t recognise, so your real share is often a little higher. <button type="button" className="plain" onClick={() => go("words")}>Your words</button></p></div>
  );
}
function Rush({ text, done }: { text: string; done: () => void }) {
  const [wpm, setWpm] = useState(0), [i, setI] = useState(0), words = useMemo(() => (wpm ? (flow(text.split(/\n+|(?<=[.!?])\s+/).map((tl) => ({ tl: tl.replace(/\s+/g, " ").trim() })).filter((l) => l.tl), wpm) as { text: string; ms: number }[]) : []), [text, wpm]), w = words[i];
  useEffect(() => { if (!wpm) return; if (!w) { done(); return; } const t = setTimeout(() => setI((x) => x + 1), w.ms); return () => clearTimeout(t); }, [i, wpm]); // eslint-disable-line react-hooks/exhaustive-deps -- the clock moves with the word
  if (!wpm || !w) return <div className="ask"><h1>How fast?</h1><div className="doors">{[150, 220, 300, 400].map((v) => <button key={v} type="button" className={v === 220 ? "" : "second"} onClick={() => setWpm(v)}>{v}</button>)}</div><p className="lead">words a minute</p></div>;
  const p = pivot(w.text); return <button type="button" className="pour" data-kind="rush" aria-label="Stop" onClick={done}><i className="juice" aria-hidden="true" style={{ transform: `translateY(${100 - (i / words.length) * 100}%)` }} /><span className="drop"><span className="word orp" lang="tl"><span>{w.text.slice(0, p)}</span><em>{w.text[p]}</em><span>{w.text.slice(p + 1)}</span></span></span></button>;
}
