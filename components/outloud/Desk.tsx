"use client";
import { useState } from "react";
import { roughText, roughWords, wordsOf } from "../../lib/outloud/book.mjs";
import { useEar } from "../../lib/outloud/hear";
import { add, useOutLoud } from "../../lib/outloud/store";
import { count } from "../../lib/outloud/tidy.mjs";
import type { Book, Scene } from "../../lib/outloud/types";
import { go, n, plural } from "./nav";

export const waiting = (s: Scene) => s.answers.filter((a) => a.state === "wait").length;
const DAY = 864e5, since = (t: number) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY); return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
const spoken = (b: Book, from: number) => b.scenes.filter((s) => s.made >= from).reduce((t, s) => t + s.answers.reduce((m, a) => m + count(a.raw), 0), 0);

/** The desk: one big thing to do, and the book beside it. */
export default function Desk({ book }: { book: Book }) {
  const { copy } = useOutLoud(), ear = useEar(), total = wordsOf(book) as number, rough = roughWords(book) as number, scenes = [...book.scenes].filter((s) => !s.placed && s.kind === "scene").sort((a, b) => b.made - a.made), last = book.log.at(-1), [opened] = useState(() => Date.now()), week = spoken(book, opened - 7 * DAY);
  const notes = book.notes.length + book.scenes.filter((s) => s.kind !== "scene").length, left = book.scenes.reduce((t, s) => t + waiting(s), 0);
  return (
    <div className="ol-desk"><div className="bar"><button className="plain" onClick={() => go({ at: "door" })}>Out Loud</button><div className="ol-bar">{copy && <span className="ol-soft" role="status">{copy === "saved" ? "Saved in your account" : copy === "failed" ? "Saved here only" : "Saving"}</span>}<button className="plain" onClick={() => go({ at: "settings" })}>Settings</button></div></div>
      <div className="ol-two"><section className="ol-do"><h1>{book.title}</h1>
        <p className="ol-count"><b>{n(total)}</b> words written{rough > 0 && <>, and <b>{n(rough)}</b> rough</>}</p>
        <div className="ol-road" role="img" aria-label={`${Math.min(100, Math.round((total / book.goal) * 100))} percent of the way to ${n(book.goal)} words`}><i style={{ width: `${Math.min(100, ((total + rough) / book.goal) * 100)}%` }} className="soft" /><i style={{ width: `${Math.min(100, (total / book.goal) * 100)}%` }} /></div>
        <p className="ol-soft">{last ? <>Your last walk was {since(last.t)}{week > 0 && <>. You have said {n(week)} words this week</>}.</> : <>The road is {n(book.goal)} words long. A 20 minute walk is a good first step.</>}</p>
        <div className="ol-big"><button onClick={() => go({ at: "setup", kind: "scene" })}><strong>Write the next scene</strong><span>You answer as somebody who is in it</span></button><button className="soft" onClick={() => go({ at: "setup", kind: "talk" })}><strong>Talk to a character</strong><span>Get to know them, for your notes</span></button><button className="soft" onClick={() => go({ at: "setup", kind: "find" })}><strong>Work out what happens next</strong><span>For when you’re stuck</span></button></div>
        <button className="plain" onClick={() => go({ at: "questions" })}>{book.cards.length ? `Questions about this book (${book.cards.reduce((t, c) => t + c.questions.length, 0)} waiting)` : "Get questions made for this book"}</button></section>
        <section className="ol-have">{scenes.length > 0 && <><h2>Rough scenes</h2><ul className="ol-list">{scenes.map((s) => <li key={s.id}><button onClick={() => go({ at: "scene", id: s.id })}><strong>{s.title}</strong><span>{waiting(s) ? (ear.busy ? "Writing it down" : "Not written down yet") : plural(count(roughText(s)), "word")}</span></button></li>)}</ul></>}
          {left > 0 && scenes.length === 0 && <p className="ol-soft">Writing down your last walk.</p>}
          <h2>Chapters</h2><ul className="ol-list">{book.chapters.map((c) => <li key={c.id}><button onClick={() => go({ at: "chapter", id: c.id })}><strong>{c.title || "No name yet"}</strong><span>{plural(count(c.text), "word")}{c.marks.length > 0 && `, ${c.marks.length} to fix`}</span></button></li>)}</ul>
          <div className="ol-row"><button className="plain" onClick={() => go({ at: "chapter", id: add("chapters", { title: `Chapter ${book.chapters.length + 1}`, text: "", marks: [] }) })}>New chapter</button>{notes > 0 && <button className="plain" onClick={() => go({ at: "notes" })}>Notes ({notes})</button>}</div></section></div></div>
  );
}
