"use client";
/** What every game of "Sign Here" from the third one on shares: the save, the bar, the folder, the explained words, and the pieces of a step. */
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

/** A chapter of "One life": its own save, its own person, and where to go when it's over. */
export type Life = { key: string; who: string; done: (s: unknown) => void; next: string };
type Save = { step: number; who: string };

export function useGame<T extends Save>(key: string, start: (who?: string) => unknown, upToDate: (x: unknown) => unknown, life?: Life) {
  const [s, setS] = useState<T | null>(null), at = life?.key ?? key;
  useEffect(() => { let old = null; try { old = upToDate(JSON.parse(localStorage.getItem(at) ?? "null")); } catch {} setS((old ?? (life ? { ...(start(life.who) as T), step: 1 } : start())) as T); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s) try { localStorage.setItem(at, JSON.stringify(s)); } catch {} }, [s, at]);
  const up = () => requestAnimationFrame(() => { scrollTo(0, 0); document.querySelector<HTMLElement>(".sg-step")?.focus({ preventScroll: true }); });
  const put = (x: Partial<T>, top = false) => { setS((o) => ({ ...o!, ...x })); if (top) up(); };
  return { s, put, go: (step: number, x: Partial<T> = {}) => put({ ...x, step } as Partial<T>, true), again: (who: string) => { setS(start(who) as T); up(); } };
}

export function Frame({ steps, step, folder, label, words, children }: { steps: string[]; step: number; folder?: ReactNode; label: string; words: Record<string, [string, string]>; children: ReactNode }) {
  const [open, setOpen] = useState(false), [word, setWord] = useState<string | null>(null), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  useEffect(() => { setWord(null); setOpen(false); }, [step]);
  const explain = (e: MouseEvent) => { const w = (e.target as HTMLElement).closest<HTMLElement>("[data-word]")?.dataset.word; if (w) { e.preventDefault(); setWord(w === word ? null : w); } };
  return <div className="sg-game" onClick={explain}>
    <header className="sg-bar"><Link href="/signhere">Sign Here</Link><ol aria-label={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}>{steps.map((x, i) => <li key={x} className={i < step ? "done" : i === step ? "now" : ""} title={x} />)}</ol>{folder ? <button type="button" className="quiet" onClick={() => setOpen(true)}>{label}</button> : <span />}</header>
    <div tabIndex={-1} className={`sg-step g${step}`}>{children}</div>
    {word && words[word] && <aside className="sg-word" role="status"><p><b>{words[word][0]}</b>{words[word][1]}</p><button type="button" className="quiet" onClick={(e) => { e.stopPropagation(); setWord(null); }}>Close</button></aside>}
    <dialog ref={box} className="sg-dialog" onClose={() => setOpen(false)} aria-label={label}><div className="sg-go"><h2>{label}</h2><button type="button" onClick={() => setOpen(false)}>Close</button></div>{open && <div className="sg-folder">{folder}</div>}</dialog>
  </div>;
}
export const Two = ({ side, desk, foot }: { side: ReactNode; desk: ReactNode; foot?: ReactNode }) => <><div className="sg-side">{side}</div><div className="sg-desk">{desk}</div><div className="sg-foot">{foot}</div></>;
export function Talk({ who, says, tip, children }: { who?: string; says: ReactNode; tip?: ReactNode; children?: ReactNode }) { return <section className="sg-talk">{who && <p className="sg-who">{who}</p>}<div className="sg-says" key={typeof says === "string" ? says : undefined} aria-live="polite">{says}</div>{tip && <p className="sg-tip">{tip}</p>}{children}</section>; }
export const W = ({ w, children }: { w: string; children: ReactNode }) => <button type="button" className="sg-w" data-word={w}>{children}</button>;
export const Ink = ({ children }: { children?: ReactNode }) => <span className="sg-ink">{children}</span>;
export const Receipt = ({ rows, sum }: { rows: [ReactNode, string][]; sum: [ReactNode, string] }) => <table className="tx-slip"><tbody>{rows.map(([a, b], i) => <tr key={i}><td>{a}</td><td>{b}</td></tr>)}<tr className="sum"><td>{sum[0]}</td><td>{sum[1]}</td></tr></tbody></table>;
/** A table for comparing, with your own row marked. */
export const Compare = ({ head, rows, me }: { head: string[]; rows: ReactNode[][]; me?: number }) => <div className="sg-cmp"><table><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className={i === me ? "me" : ""}>{r.map((c, j) => j ? <td key={j} data-h={head[j]}>{c}</td> : <th key={j} scope="row">{c}</th>)}</tr>)}</tbody></table></div>;
/** Signing by typing the name of the person you play. */
export function Sign({ name, button, tip, off, onSign }: { name: string; button: string; tip?: ReactNode; off?: boolean; onSign: () => void }) {
  const [v, setV] = useState(""), right = v.trim().toLowerCase() === name.toLowerCase();
  return <form className="sg-form" onSubmit={(e) => { e.preventDefault(); if (right && !off) onSign(); }}><label>Sign by typing {name}<input className="sg-ink" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="words" /></label><div className="sg-go"><button type="submit" disabled={!right || off}>{button}</button></div>{tip && <p className="sg-tip">{tip}</p>}</form>;
}
/** The end of a game: try again, the next person, print, or on to the next chapter. */
export function End({ who, next, again, life, s, print: word }: { who: string; next: { id: string; name: string }; again: (id: string) => void; life?: Life; s: unknown; print: string }) {
  if (life) return <div className="sg-go sg-end"><button type="button" onClick={() => life.done(s)}>{life.next}</button></div>;
  return <div className="sg-go sg-end"><button type="button" onClick={() => again(who)}>Try again</button><button type="button" onClick={() => again(next.id)}>Play as {next.name.split(" ")[0]}</button><button type="button" className="quiet" onClick={() => print()}>{word}</button></div>;
}
export const ask = (x: ReactNode[]) => <section><h2>Talk about it</h2><ol className="sg-list">{x.map((y, i) => <li key={i}>{y}</li>)}</ol></section>;
