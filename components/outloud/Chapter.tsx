"use client";
import { useEffect, useRef, useState } from "react";
import { change, drop, edit, now, settings, useOutLoud } from "../../lib/outloud/store";
import { count } from "../../lib/outloud/tidy.mjs";
import type { Book, Chapter as C } from "../../lib/outloud/types";
import { hush, prime, speak } from "../../lib/outloud/voice";
import { Bar, Page, back, go, plural } from "./nav";

export default function Chapter({ book, chapter }: { book: Book; chapter: C }) {
  const area = useRef<HTMLTextAreaElement>(null), [sure, setSure] = useState(false), i = book.chapters.findIndex((c) => c.id === chapter.id);
  const find = (m: string) => { const at = chapter.text.indexOf(m), t = area.current; if (!t || at < 0) return; t.focus(); t.setSelectionRange(at, at + m.length); const y = t.getBoundingClientRect(); scrollTo({ top: scrollY + y.top + (at / Math.max(1, chapter.text.length)) * y.height - innerHeight / 3 }); };
  const move = (by: number) => change((b) => { const list = [...b.chapters], [c] = list.splice(i, 1); list.splice(i + by, 0, { ...c, at: now() }); return { ...b, chapters: list }; });
  return (
    <div className="tool ol-work"><Bar><button className="plain" disabled={!chapter.text.trim()} onClick={() => go({ at: "listen", id: chapter.id })}>Listen to it</button></Bar><div className="ol-wide">
      <input className="ol-title" type="text" value={chapter.title} aria-label="Name of the chapter" onChange={(e) => edit("chapters", chapter.id, () => ({ title: e.target.value }))} /><p className="ol-soft">{plural(count(chapter.text), "word")}</p>
      {chapter.marks.length > 0 && <div className="ol-first ol-marks"><h2>To fix</h2><ul>{chapter.marks.map((m) => <li key={m}><button className="plain" onClick={() => find(m)}>{m.length > 70 ? `${m.slice(0, 70)}…` : m}</button><button className="plain" onClick={() => edit("chapters", chapter.id, (c) => ({ marks: c.marks.filter((x) => x !== m) }))}>Fixed</button></li>)}</ul></div>}
      <Page className="ol-book" area={area} value={chapter.text} label="The chapter" onChange={(v) => edit("chapters", chapter.id, () => ({ text: v }))} />
      <div className="ol-row ol-end">{i > 0 && <button className="plain" onClick={() => move(-1)}>Move it earlier</button>}{i < book.chapters.length - 1 && <button className="plain" onClick={() => move(1)}>Move it later</button>}{sure ? <><button className="plain no" onClick={() => { drop("chapters", chapter.id); go({ at: "home" }, true); }}>Yes, delete this chapter</button><button className="plain" onClick={() => setSure(false)}>Keep it</button></> : <button className="plain" onClick={() => setSure(true)}>Delete</button>}</div></div></div>
  );
}
/** Your chapter read back to you. Press Mark when a line sounds wrong, and fix it at the desk. */
export function Listen({ chapter }: { chapter: C }) {
  const { set } = useOutLoud(), paras = chapter.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean), [at, setAt] = useState(0), [on, setOn] = useState(false), here = useRef<HTMLLIElement>(null), marked = new Set(chapter.marks), key = (p: string) => p.slice(0, 120);
  useEffect(() => { if (!on) return; let gone = false; void speak(paras[at], { voice: set.voice, rate: set.rate }).then((ok) => { if (gone || !ok) return; if (at < paras.length - 1) setTimeout(() => !gone && setAt(at + 1), 260); else setOn(false); }); return () => { gone = true; hush(); }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, at, set.rate, set.voice]);
  useEffect(() => { here.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }, [at]);
  const mark = () => { const k = key(paras[at]); edit("chapters", chapter.id, (c) => ({ marks: c.marks.includes(k) ? c.marks.filter((m) => m !== k) : [...c.marks, k] })); };
  return (
    <div className="tool ol-listen"><div className="bar"><button className="plain" onClick={() => { hush(); back(); }}>Back to the chapter</button></div>
      <ol>{paras.map((p, i) => <li key={i} ref={i === at ? here : undefined} aria-current={i === at ? "true" : undefined} data-mark={marked.has(key(p)) || undefined} onClick={() => setAt(i)}>{p}</li>)}</ol>
      <div className="ol-player"><button onClick={() => { if (!on) prime(); setOn(!on); }}>{on ? "Pause" : "Play"}</button><button className="soft" onClick={() => setAt(Math.max(0, at - 1))}>Back</button><button className="soft" aria-pressed={marked.has(key(paras[at] ?? ""))} onClick={mark}>{marked.has(key(paras[at] ?? "")) ? "Marked" : "Mark it"}</button><button className="soft" onClick={() => settings({ rate: set.rate >= 1.4 ? 0.8 : Math.round((set.rate + 0.2) * 10) / 10 })} aria-label={`Speed, now ${set.rate}`}>{set.rate}×</button></div></div>
  );
}
