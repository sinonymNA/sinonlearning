"use client";
import { useRef, useState } from "react";
import { guidePdf } from "../../lib/apworld/pdf";
import type { Question, Term } from "../../lib/apworld/guide.mjs";

/** A picture that is still on its way would print as an empty frame. A phone opens its print window only straight after a tap, so nothing is waited for when all are there. */
export async function pictures(root: ParentNode) {
  const late = [...root.querySelectorAll("img")].filter((i) => !i.complete);
  if (late.length) await Promise.race([Promise.all(late.map((i) => new Promise((ok) => { i.addEventListener("load", ok, { once: true }); i.addEventListener("error", ok, { once: true }); }))), new Promise((ok) => setTimeout(ok, 8000))]);
}
/** The browser takes the page's title for the name of a PDF, so it is changed while printing. Says whether a print window opened: browsers inside other apps have none. */
export function printAs(name: string) {
  const was = document.title; document.title = name;
  return new Promise<boolean>((done) => {
    let seen = false; const end = () => { document.title = was; };
    addEventListener("beforeprint", () => { seen = true; }, { once: true }); addEventListener("afterprint", () => { seen = true; end(); done(true); }, { once: true });
    try { window.print(); } catch { /* the message below says what to do */ }
    setTimeout(() => { if (!seen) end(); done(seen); }, 2500);
  });
}
export function PrintButton({ label, name }: { label: string; name: string }) {
  const [quiet, setQuiet] = useState(false);
  const print = async () => { const late = [...document.querySelectorAll<HTMLImageElement>(".sheet img")].some((i) => !i.complete); if (late) await pictures(document.querySelector(".sheet")!); setQuiet(!(await printAs(name))); };
  return <><button type="button" className="second" onClick={() => void print()}>{label}</button>{quiet && <p className="quiet" role="status">Nothing opened? This browser keeps pages from printing. Open this page in Safari or Chrome, or use its own menu: Share, then Print.</p>}</>;
}
/** Gives a finished file to the person: the share sheet on a phone (Print is in it), a download anywhere else. False when the tap was too long ago. */
export async function hand(file: File) {
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { return (e as Error).name === "AbortError"; } }
  const a = document.createElement("a"), url = URL.createObjectURL(file); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
}
/** A finished file at one press. A phone shows its share sheet (Save to Files and Print are in it), but only while the tap is fresh: when making the file took too long, the button asks for a second tap. `id` says when the file has to be made again. */
export function SaveButton({ make, id, name, className = "second", disabled }: { make: () => Promise<BlobPart>; id: string; name: string; className?: string; disabled?: boolean }) {
  const [now, setNow] = useState<{ id: string; is: "making" | "ready" | "failed" } | null>(null), made = useRef<{ id: string; file: File } | null>(null), is = now?.id === id ? now.is : "";
  const press = async () => {
    if (now?.is === "making") return;
    try { if (made.current?.id !== id) { setNow({ id, is: "making" }); made.current = { id, file: new File([await make()], `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Packet"}.pdf`, { type: "application/pdf" }) }; } const given = await hand(made.current.file); setNow(given ? null : { id, is: "ready" }); } catch (e) { console.error(e); made.current = null; setNow({ id, is: "failed" }); }
  };
  return <button type="button" className={className} disabled={disabled} aria-live="polite" onClick={() => void press()}>{now?.is === "making" ? "Making the PDF" : is === "ready" ? "PDF ready: open it" : is === "failed" ? "Didn’t work. Try again" : "Save as PDF"}</button>;
}
export function PdfButton({ topics, covers, name, className }: { topics: string[]; covers: boolean; name: string; className?: string }) { return <SaveButton className={className} name={name} id={`${topics.join()}${covers}`} make={() => guidePdf(topics, covers)} />; }

/** Key terms. Covered, they turn into a quiz: say the meaning first, then tap to look. */
export function Terms({ terms }: { terms: Term[] }) {
  const [quiz, setQuiz] = useState(false), [open, setOpen] = useState<string[]>([]);
  return (
    <section className="terms"><div className="row"><h2>Key terms</h2><button type="button" aria-pressed={quiz} onClick={() => { setQuiz(!quiz); setOpen([]); }}>{quiz ? "Show the meanings" : "Quiz yourself"}</button></div>
      <dl>{terms.map((t) => { const shut = quiz && !open.includes(t.word); return <div key={t.word}><dt>{t.word}</dt>{shut ? <dd><button type="button" className="cover" onClick={() => setOpen([...open, t.word])}>Say it, then look</button></dd> : <><dd>{t.meaning}</dd><dd className="why">{t.why}</dd></>}</div>; })}</dl></section>
  );
}
const LET = ["A", "B", "C", "D"], PART = ["a", "b", "c"];
/** Four questions in the style of the exam. A wrong answer stays marked and the others stay open, so the student thinks again before the reason is shown. */
export function Practice({ questions }: { questions: Question[] }) {
  const blank = () => questions.map(() => [] as number[]), [tried, setTried] = useState<number[][]>(blank);
  const solved = questions.filter((q, i) => tried[i].includes(q.right)).length, first = questions.filter((q, i) => tried[i][0] === q.right).length;
  return (
    <section className="practice" id="practice"><h2>Practice questions</h2><p className="lead">Tap an answer. If it is wrong, look again and try another one.</p>
      <ol>{questions.map((q, i) => { const done = tried[i].includes(q.right); return (
        <li key={q.stem}><p className="stem" id={`q${i}`}>{q.stem}</p>
          <div className="choices" role="group" aria-labelledby={`q${i}`}>{q.choices.map((c, k) => { const hit = tried[i].includes(k), is = hit ? (k === q.right ? "right" : "wrong") : undefined; return <button type="button" key={c} data-is={is} disabled={done || hit} onClick={() => setTried((all) => all.map((x, j) => (j === i ? [...x, k] : x)))}><b>{LET[k]}</b><span>{c}</span>{is && <em>{is === "right" ? "Right" : "Not this one"}</em>}</button>; })}</div>
          <p className="reason" role="status">{done ? q.why : ""}</p></li>); })}</ol>
      {solved === questions.length && <div className="row"><p className="score" role="status">{first} of {questions.length} right on the first try</p><button type="button" className="plain" onClick={() => setTried(blank())}>Start again</button></div>}</section>
  );
}
export function ShortAnswer({ lead, parts }: { lead: string; parts: { ask: string; answer: string }[] }) {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <section className="check"><h2>Short answer</h2><p>{lead} Write your answers first, one or two sentences for each part.</p>
      <ol>{parts.map((x, i) => <li key={x.ask}><b>{PART[i]}</b><div><p className="lead ink">{x.ask}</p>{open.includes(i) ? <p className="answer" role="status">{x.answer}</p> : <button type="button" aria-label={`Show a good answer to part ${PART[i]}`} onClick={() => setOpen([...open, i])}>Show a good answer</button>}</div></li>)}</ol></section>
  );
}
