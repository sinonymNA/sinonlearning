"use client";
import { useState } from "react";

/** The browser takes the page's title for the name of a PDF, so it is changed while printing. */
export function printAs(name: string) {
  const was = document.title; document.title = name;
  addEventListener("afterprint", () => { document.title = was; }, { once: true });
  window.print();
}
export function PrintButton({ label, name }: { label: string; name: string }) { return <button type="button" className="second" onClick={() => printAs(name)}>{label}</button>; }

type Term = { word: string; meaning: string; why: string };
/** Key terms. Covered, they turn into a quiz: say the meaning first, then tap to look. */
export function Terms({ terms }: { terms: Term[] }) {
  const [quiz, setQuiz] = useState(false), [open, setOpen] = useState<string[]>([]);
  return (
    <section className="terms"><div className="row"><h2>Key terms</h2><button type="button" aria-pressed={quiz} onClick={() => { setQuiz(!quiz); setOpen([]); }}>{quiz ? "Show the meanings" : "Quiz yourself"}</button></div>
      <dl>{terms.map((t) => { const shut = quiz && !open.includes(t.word); return <div key={t.word}><dt>{t.word}</dt>{shut ? <dd><button type="button" className="cover" onClick={() => setOpen([...open, t.word])}>Say it, then look</button></dd> : <><dd>{t.meaning}</dd><dd className="why">{t.why}</dd></>}</div>; })}</dl></section>
  );
}
export function Reveal({ ask, answer }: { ask: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return <section className="check"><h2>Check yourself</h2><p className="lead ink">{ask}</p>{open ? <p className="answer" role="status">{answer}</p> : <button type="button" onClick={() => setOpen(true)}>Show the answer</button>}</section>;
}
