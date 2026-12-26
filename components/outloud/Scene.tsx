"use client";
import { useEffect, useRef, useState } from "react";
import { readScene, tidyPrompt } from "../../lib/outloud/chat.mjs";
import { roughText } from "../../lib/outloud/book.mjs";
import { useEar, writeDown } from "../../lib/outloud/hear";
import { add, change, drop, edit, now, soundOf } from "../../lib/outloud/store";
import { compare, count } from "../../lib/outloud/tidy.mjs";
import type { Answer, Book, Scene as S } from "../../lib/outloud/types";
import { waiting } from "./Desk";
import { Bar, Page, clip, go, plural } from "./nav";

/** Hear yourself say it again. Only on the device it was said on. */
function Play({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null), [on, setOn] = useState(false), el = useRef<HTMLAudioElement>(null);
  useEffect(() => { let u = ""; void soundOf(id).then((s) => { if (s) setUrl((u = URL.createObjectURL(s.blob))); }); return () => { if (u) URL.revokeObjectURL(u); }; }, [id]);
  if (!url) return null;
  return <><audio ref={el} src={url} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} /><button className="plain" onClick={() => (on ? el.current?.pause() : void el.current?.play())}>{on ? "Stop" : "Hear me"}</button></>;
}
export default function Scene({ book, scene }: { book: Book; scene: S }) {
  const ear = useEar(), text = roughText(scene) as string, left = waiting(scene), [step, setStep] = useState<"" | "tidy" | "place" | "drop">(""), [paste, setPaste] = useState(""), [copied, setCopied] = useState(false), isScene = scene.kind === "scene";
  const answer = (id: string, more: Partial<Answer>) => edit("scenes", scene.id, (s) => ({ answers: s.answers.map((a) => (a.id === id ? { ...a, ...more } : a)) }));
  const place = (to: string | null) => { const id = to ?? add("chapters", { title: scene.title.startsWith("Scene from") ? `Chapter ${book.chapters.length + 1}` : scene.title, text, marks: [] }); if (to) edit("chapters", to, (c) => ({ text: c.text.trim() ? `${c.text.trimEnd()}\n\n${text}` : text })); edit("scenes", scene.id, () => ({ placed: id })); go({ at: "chapter", id }, true); };
  const back = paste.trim() ? (readScene(paste) as string) : "", diff = back ? (compare(text, back) as { added: string[]; lost: string[]; same: number }) : null;
  return (
    <div className="tool ol-work"><Bar>{step !== "drop" ? <button className="plain" onClick={() => setStep("drop")}>Delete</button> : <><button className="plain no" onClick={() => { drop("scenes", scene.id); go({ at: "home" }, true); }}>Yes, delete it</button><button className="plain" onClick={() => setStep("")}>Keep it</button></>}</Bar><div className="ol-wide">
      <input className="ol-title" type="text" value={scene.title} aria-label="Name of the scene" onChange={(e) => edit("scenes", scene.id, () => ({ title: e.target.value }))} />
      <p className="ol-soft">{plural(count(text), "word")}{scene.who && `, as ${scene.who}`}</p>
      {left > 0 && <div className="ol-first" role="status"><p>{ear.busy || ear.ear === "waking" ? (ear.ear === "waking" && !ear.stored ? `Getting ready to listen: ${Math.min(99, Math.round((ear.got / 80e6) * 100))}%` : `Writing down what you said. ${plural(left, "answer")} to go.`) : ear.why || `${plural(left, "answer is", "answers are")} not written down yet. If you said it on another device, open it there.`}</p>{!ear.busy && ear.ear !== "waking" && <button className="second" onClick={() => void writeDown()}>Try again</button>}</div>}
      {scene.text !== null ? <Page value={scene.text} label="The scene" onChange={(v) => edit("scenes", scene.id, () => ({ text: v }))} /> : scene.answers.map((a, i) => (
        <article className="ol-answer" key={a.id}><header>{a.q !== scene.answers[i - 1]?.q ? <h2>{a.q}</h2> : <span />}<div><Play id={a.id} /><button className="plain" onClick={() => answer(a.id, { text: "", state: "done", ...(a.text ? {} : { text: a.raw }) })}>{a.text ? "Clear" : a.raw ? "Bring back" : ""}</button></div></header>
          {a.state === "wait" ? <p className="ol-soft">{ear.busy === a.id ? `Writing it down, ${Math.round(ear.part * 100)}%` : "Waiting to be written down"}</p> : a.state === "none" && !a.text ? <p className="ol-soft">No words were heard in this one.</p> : <Page value={a.text} label={`Your answer to: ${a.q}`} onChange={(v) => answer(a.id, { text: v })} />}</article>))}
      {scene.text !== null && <button className="plain" onClick={() => edit("scenes", scene.id, () => ({ text: null }))}>Go back to my answers</button>}
      {!text && !left && <p className="ol-soft">Nothing here yet.</p>}
      {text && left === 0 && <section className="ol-end">
        {isScene ? <div className="doors left"><button onClick={() => (book.chapters.length ? setStep(step === "place" ? "" : "place") : place(null))}>Put it in the book</button><button className="second" onClick={() => setStep(step === "tidy" ? "" : "tidy")}>Fix the punctuation</button></div> : <p className="ol-soft">This is for your notes. It isn’t counted as part of the book.</p>}
        {step === "place" && <div className="ol-step"><h2>Where does it go?</h2><div className="doors left"><button onClick={() => place(book.chapters.at(-1)!.id)}>At the end of {book.chapters.at(-1)!.title || "the last chapter"}</button><button className="second" onClick={() => place(null)}>As a new chapter</button></div></div>}
        {step === "tidy" && <div className="ol-step"><h2>Let a chatbot do the commas</h2><p>Copy this into any chatbot, then paste its answer here. Every word is checked against yours, so you’ll see it if it changed anything.</p>
          <div className="doors left"><button onClick={async () => setCopied(await clip(tidyPrompt(text, book.people) as string))}>{copied ? "Copied" : "Copy my scene"}</button></div>
          <textarea className="ol-paste" value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="The chatbot's answer" placeholder="Paste the answer here" />
          {diff && <><p role="status">{!diff.added.length && !diff.lost.length ? "Every word is still yours." : <>{diff.same}% of your words are there.{diff.added.length > 0 && <> It put in: <b>{diff.added.slice(0, 40).join(", ")}</b>{diff.added.length > 40 && ` and ${diff.added.length - 40} more`}.</>}{diff.lost.length > 0 && <> It left out: <b>{diff.lost.slice(0, 40).join(", ")}</b>{diff.lost.length > 40 && ` and ${diff.lost.length - 40} more`}.</>}</>}</p>
            <div className="doors left"><button onClick={() => { edit("scenes", scene.id, () => ({ text: back })); setPaste(""); setStep(""); scrollTo(0, 0); }}>{diff.added.length || diff.lost.length ? "Use it anyway" : "Use it"}</button><button className="plain" onClick={() => setPaste("")}>Throw it away</button></div></>}</div>}
      </section>}</div></div>
  );
}
export function Notes({ book }: { book: Book }) {
  const talks = [...book.scenes].filter((s) => s.kind !== "scene").sort((a, b) => b.made - a.made), [text, setText] = useState("");
  return (
    <div className="tool ol-work"><Bar /><div className="ol-wide"><h1>Notes</h1>
      {talks.length > 0 && <ul className="ol-list">{talks.map((s) => <li key={s.id}><button onClick={() => go({ at: "scene", id: s.id })}><strong>{s.title}</strong><span>{waiting(s) ? "Not written down yet" : plural(count(roughText(s)), "word")}</span></button></li>)}</ul>}
      {book.notes.map((x) => <article className="ol-answer" key={x.id}><Page value={x.text} label="Note" onChange={(v) => edit("notes", x.id, () => ({ text: v }))} /><button className="plain" onClick={() => drop("notes", x.id)}>Done with this</button></article>)}
      <label>A new note<input type="text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) { change((b) => ({ ...b, notes: [{ id: crypto.randomUUID().replace(/-/g, "").slice(0, 12), at: now(), text: text.trim() }, ...b.notes] })); setText(""); } }} placeholder="Type it and press Enter" /></label></div></div>
  );
}
