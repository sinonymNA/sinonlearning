"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { docx, plainText } from "../../lib/outloud/book.mjs";
import { askPrompt, readAsks } from "../../lib/outloud/chat.mjs";
import { change, copy, drop, forget, newId, now, openId, settings, useOutLoud } from "../../lib/outloud/store";
import type { Book, Card } from "../../lib/outloud/types";
import { hush, prime, speak, voices } from "../../lib/outloud/voice";
import { Bar, clip, download, go, plural } from "./nav";

/** One prompt out, one answer back. The chatbot only asks; what it asks waits here for the next walk. */
export function Questions({ book }: { book: Book }) {
  const [wish, setWish] = useState(""), [copied, setCopied] = useState(false), [paste, setPaste] = useState(""), got = paste.trim() ? (readAsks(paste) as { cards: Omit<Card, "id" | "at">[]; noticed: string[] }) : null, [done, setDone] = useState("");
  const keep = () => { if (!got) return; change((b) => ({ ...b, cards: [...got.cards.map((c) => ({ ...c, id: newId(), at: now() })), ...b.cards], notes: [...got.noticed.map((text) => ({ id: newId(), at: now(), text })), ...b.notes] })); setDone(`${plural(got.cards.length, "set")} of questions ${got.cards.length === 1 ? "is" : "are"} ready for your next walk${got.noticed.length ? `, and ${plural(got.noticed.length, "thing")} to check ${got.noticed.length === 1 ? "is" : "are"} in your notes` : ""}.`); setPaste(""); scrollTo(0, 0); };
  return (
    <div className="tool ol-work"><Bar /><div className="ol-wide"><h1>Questions about this book</h1>{done && <p className="lead" role="status">{done}</p>}
      {book.cards.map((c) => <details className="ol-card" key={c.id}><summary><b>{c.title}</b><span>{c.kind === "talk" ? "A talk" : "A scene"}{c.who && `, as ${c.who}`}, {plural(c.questions.length, "question")}</span></summary><ol>{c.questions.map((q, i) => <li key={i}>{q.q}</li>)}</ol><button className="plain" onClick={() => drop("cards", c.id)}>Delete these</button></details>)}
      <div className="ol-step"><h2>Get new ones</h2><p>Any chatbot can read what you have and ask about it. It is told to ask only, and never to write or suggest anything.</p>
        <label>What do you want to work on next? You can leave this empty.<input type="text" value={wish} onChange={(e) => setWish(e.target.value)} /></label>
        <div className="doors left"><button onClick={async () => setCopied(await clip(askPrompt(book, wish) as string))}>{copied ? "Copied. Now paste it into a chatbot" : "Copy the prompt"}</button></div><p className="ol-soft">The prompt has your chapters in it, so use a chatbot you trust with them.</p>
        <textarea className="ol-paste" value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="The chatbot's answer" placeholder="Paste its answer here" />
        {got && (got.cards.length ? <><p role="status">Found {plural(got.cards.reduce((t, c) => t + c.questions.length, 0), "question")}.</p><div className="doors left"><button onClick={keep}>Keep them</button></div></> : <p className="no" role="alert">There are no questions in that. Copy the chatbot’s whole answer and paste it again.</p>)}</div></div></div>
  );
}
export default function Settings({ book }: { book: Book }) {
  const { set, account, copy: state, why, shelf } = useOutLoud(), [list, setList] = useState<SpeechSynthesisVoice[]>([]), [sure, setSure] = useState(false), [name, setName] = useState(""), file = book.title.replace(/[^\p{L}\p{N} ]/gu, "").trim() || "My book";
  useEffect(() => { const get = () => setList(voices()); queueMicrotask(get); window.speechSynthesis?.addEventListener?.("voiceschanged", get); return () => { window.speechSynthesis?.removeEventListener?.("voiceschanged", get); hush(); }; }, []);
  const word = async () => download(`${file}.docx`, await docx(book, (await import("jszip")).default).generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const person = (i: number, also: string) => change((b) => ({ ...b, people: b.people.map((p, j) => (j === i ? { ...p, also } : p)) }));
  return (
    <div className="tool ol-work"><Bar /><div className="ol-wide ol-set"><h1>Settings</h1>
      <section><h2>Take it out</h2><p className="ol-soft">The Word file opens in Google Docs. The saved copy opens here on any device.</p><div className="doors left"><button onClick={() => void word()}>Word file</button><button className="second" onClick={() => download(`${file}.txt`, new Blob([plainText(book) as string], { type: "text/plain" }))}>Plain text</button><button className="second" onClick={() => download(`${file} (saved copy).json`, new Blob([JSON.stringify(book)], { type: "application/json" }))}>Saved copy</button></div></section>
      <section><h2>Phone and computer</h2>{account === "none" ? <p className="ol-soft">This site has no accounts right now. Use a saved copy to move your book.</p> : <><p className="ol-soft">Keep the words in your account, so you can talk on your phone and fix it on your computer. Your recordings stay on the device you said them on.</p>
        {set.account ? <><p role="status">{state === "saved" ? "Saved in your account." : state === "failed" ? why : "Saving to your account."}</p><div className="doors left">{account === "out" ? <Link className="btn" href="/margins/login?next=/outloud">Sign in</Link> : <button onClick={() => void copy()}>Save now</button>}<button className="plain" onClick={() => settings({ account: false })}>Stop saving there</button></div></> : <div className="doors left">{account === "out" ? <Link className="btn" href="/margins/login?next=/outloud">Sign in to turn it on</Link> : <button onClick={() => { settings({ account: true }); void copy(); }}>Keep it in my account</button>}</div>}
        {!set.account && <p className="ol-soft">Without it, the book is only on this device. An iPhone can clear a page’s storage after a week without a visit, so save a copy or turn this on.</p>}</>}</section>
      <section><h2>On a walk</h2><label className="tick"><input type="checkbox" checked={set.before} onChange={(e) => settings({ before: e.target.checked })} /><span><b>Read me my last lines first</b></span></label>
        <fieldset><legend>How long can you go quiet before it asks the next one?</legend><div className="ol-chips">{[4, 6, 10, 20].map((s) => <button key={s} aria-pressed={set.pause === s} onClick={() => settings({ pause: s })}>{s} seconds</button>)}</div></fieldset>
        {list.length > 1 && <label>Its voice<select value={set.voice || list[0]?.name} onChange={(e) => { settings({ voice: e.target.value }); prime(); void speak("Where are you, and what did you just walk in from?", { voice: e.target.value, rate: set.rate }); }}>{list.map((v) => <option key={v.voiceURI} value={v.name}>{v.name}</option>)}</select></label>}</section>
      <section><h2>People</h2><p className="ol-soft">If a name keeps coming out wrong, write what it hears instead.</p><ul className="ol-people">{book.people.map((p, i) => <li key={p.name}><b>{p.name}</b><input type="text" value={p.also} aria-label={`What it hears instead of ${p.name}`} placeholder="It hears…" onChange={(e) => person(i, e.target.value)} /><button className="plain" onClick={() => change((b) => ({ ...b, people: b.people.filter((_, j) => j !== i) }))}>Remove</button></li>)}</ul>
        <label>Add somebody<input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Type a name and press Enter" onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) { change((b) => ({ ...b, people: [...b.people, { name: name.trim(), also: "" }] })); setName(""); } }} /></label></section>
      <section><h2>The book</h2><label>Its name<input type="text" value={book.title} onChange={(e) => e.target.value && change((b) => ({ ...b, title: e.target.value }))} /></label><label>How many words long do you want it?<input type="number" inputMode="numeric" min={1000} step={1000} defaultValue={book.goal} onBlur={(e) => { const g = Math.round(+e.target.value); if (g >= 1000 && g <= 1e6) change((b) => ({ ...b, goal: g })); }} /></label>
        {shelf.length > 1 && <div className="ol-chips">{shelf.map((s) => <button key={s.id} aria-pressed={s.id === book.id} onClick={() => void openId(s.id).then(() => go({ at: "home" }))}>{s.title}</button>)}</div>}
        <div className="ol-row"><button className="plain" onClick={() => go({ at: "begin" })}>Start another book</button>{sure ? <><button className="plain no" onClick={() => void forget().then(() => go({ at: "home" }, true))}>Yes, remove it and its recordings</button><button className="plain" onClick={() => setSure(false)}>Keep it</button></> : <button className="plain" onClick={() => setSure(true)}>Remove it from this device</button>}</div></section></div></div>
  );
}

