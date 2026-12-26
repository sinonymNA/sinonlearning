"use client";
import { useState } from "react";
import Link from "next/link";
import { namesIn, readDocx, split } from "../../lib/outloud/book.mjs";
import { accountBooks, bring, create, fromAccount, newId, now, open, useOutLoud } from "../../lib/outloud/store";
import type { Chapter } from "../../lib/outloud/types";
import { Bar, go } from "./nav";

/** Bring a book in: paste it, open a file, fetch it from the account, or start with only a title. */
export default function Begin() {
  const { book, account } = useOutLoud(), [title, setTitle] = useState(""), [text, setText] = useState(""), [names, setNames] = useState<string[] | null>(null), [who, setWho] = useState<string[]>([]), [more, setMore] = useState(""), [no, setNo] = useState(""), [mine, setMine] = useState<{ id: string; title: string; words: number }[] | null>(null);
  const read = async (f?: File) => {
    if (!f) return; setNo(""); try {
      if (/\.json$/i.test(f.name)) { await bring(JSON.parse(await f.text())); return go({ at: "home" }, true); }
      const t = /\.docx$/i.test(f.name) ? ((await readDocx(await f.arrayBuffer(), (await import("jszip")).default)) as string) : /\.(txt|md|text)$/i.test(f.name) || f.type.startsWith("text/") ? await f.text() : null;
      if (t === null) throw new Error("It can open Word files, text files and books saved from here. From Google Docs, use File, Download, Microsoft Word."); if (!t.trim()) throw new Error("There were no words in that file."); setText(t); if (!title) setTitle(split(t).title || f.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "));
    } catch (e) { setNo(e instanceof SyntaxError ? "That file is not a book saved from here." : (e as Error).message); }
  };
  const next = () => { const s = split(text); if (!title.trim() && !s.title) return setNo("Give it a name first. You can change it later."); setNo(""); if (!title.trim()) setTitle(s.title); const found = namesIn(text) as string[]; setNames(found); setWho(found.slice(0, 5)); scrollTo(0, 0); };
  const make = async () => { const s = split(text) as { title: string; chapters: { title: string; text: string }[] }, b = create(title.trim() || s.title); b.chapters = s.chapters.map((c): Chapter => ({ id: newId(), at: now(), title: c.title, text: c.text, marks: [] })); b.people = [...who, ...more.split(",")].map((w) => w.trim()).filter(Boolean).map((name) => ({ name, also: "" })); await open(b); go({ at: "home" }, true); };
  if (names) return (
    <div className="tool ol-work"><Bar to="Out Loud" /><div className="ol-narrow"><h1>Who is in it?</h1><p className="lead">You can walk as any of them, and their names will be spelled right.</p>
      {names.length > 0 && <div className="ol-chips" role="group" aria-label="Names found in your book">{names.map((w) => <button key={w} aria-pressed={who.includes(w)} onClick={() => setWho(who.includes(w) ? who.filter((x) => x !== w) : [...who, w])}>{w}</button>)}</div>}
      <label>{names.length ? "Anybody else?" : "Names, with commas between them"}<input type="text" value={more} onChange={(e) => setMore(e.target.value)} placeholder="Ana, Mr. Boone" /></label>
      <div className="doors left"><button onClick={() => void make()}>Open my book</button><button className="plain" onClick={() => setNames(null)}>Go back</button></div></div></div>
  );
  return (
    <div className="tool ol-work"><Bar to="Out Loud" /><div className="ol-narrow"><h1>Bring your book</h1>
      <label>What is it called?<input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="It can change later" /></label>
      <label>What you have so far<textarea className="ol-paste" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste it here, or leave this empty and start from nothing" /></label>
      {no && <p className="no" role="alert">{no}</p>}
      <div className="doors left"><button onClick={next}>Next</button><label className="btn second ol-file">Open a file<input type="file" accept=".docx,.txt,.md,.json,text/plain,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} /></label></div>
      {account === "in" && (mine ? <ul className="ol-list">{mine.length ? mine.map((b) => <li key={b.id}><button onClick={() => fromAccount(b.id).then(() => go({ at: "home" }, true), (e) => setNo(e.message))}><strong>{b.title}</strong><span>{b.words.toLocaleString("en-US")} words</span></button></li>) : <li>There is no book in your account yet.</li>}</ul> : <button className="plain" onClick={async () => setMine(await accountBooks())}>Get a book from my account</button>)}
      {account === "out" && <p className="ol-soft">Is it on your other device? <Link href="/margins/login?next=/outloud">Sign in</Link> to get it.</p>}
      {book && <button className="plain" onClick={() => go({ at: "home" })}>Back to {book.title}</button>}</div></div>
  );
}
