"use client";
/** One life: the six games in a row with the same person. Each game keeps its own screens; this one holds the bank book between them and the page at 25. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { $, AGES, CHAPTERS, FIRST, ID, NAME, ladder, live, start, upToDate } from "../../lib/signhere/life.mjs";
import CarGame from "./CarGame"; import CardGame from "./CardGame"; import CollegeGame from "./CollegeGame"; import HomeGame from "./HomeGame"; import JobGame from "./JobGame"; import TaxGame from "./TaxGame";
import LifeLogo from "./LifeLogo";
import { Ink, Receipt, ask, type Life } from "./Frame";
import { Sheet } from "./Papers";

type Save = { v: number; at: number; playing: boolean; redo: string; was: number | null; saves: Record<string, unknown> };
type Line = [string, number];
type Lived = { book: { k: string; age: number; text: string; cash: number }[]; net: number; has: Line[]; owes: Line[]; month: Line[]; home$: number; spare: number; parents: number };
const KEY = "signhere:life:v1", own = (k: string) => `signhere:life:${k}`, GAME = { college: CollegeGame, taxes: TaxGame, card: CardGame, job: JobGame, car: CarGame, apartment: HomeGame };
/** What has happened by the time the next envelope is opened, and what it's called. */
const NEXT: Record<string, [string, string, string]> = {
  college: [`${FIRST} is 17`, `${NAME} is a senior in high school who wants to study accounting. She has $640 from a summer job, and it’s time to fill out the FAFSA.`, "Fill out the FAFSA"],
  taxes: [`${FIRST} is 18`, "She worked at a grocery store and a summer camp last year. Her tax papers are coming in the mail.", "Open the mail"],
  card: [`${FIRST} is 19`, "Her laptop died in the middle of the semester, and a new one costs $900. She has about $110 left at the end of a month.", "Look at the cards"],
  job: [`${FIRST} is 22`, "She graduated in May, and two companies want to hire her.", "Read the offers"],
  car: [`${FIRST} is still 22`, "She’s two months into the job and living with her parents. The bus takes more than an hour each way.", "Go to the lot"],
  apartment: [`${FIRST} is 23`, "She’s ready for a place of her own.", "Look for a place"],
};
const NAMES: Record<string, string> = { college: "Paying for college", taxes: "The first tax return", card: "The credit card", job: "The job", car: "The car", apartment: "The apartment" };

/** The bank book. It gets a line for every paper she signs. */
function Book({ rows }: { rows: Lived["book"] }) {
  return <Sheet name={`${FIRST}'s bank book`} className="li-book"><h2>Lanternway Credit Union <small>{NAME}</small></h2><table><thead><tr><th>Age</th><th>What she signed</th><th>In the bank</th></tr></thead><tbody>{rows.map((r) => <tr key={r.k}><td>{r.age}</td><td><b>{NAMES[r.k]}</b> {r.text}</td><td><Ink>{$(r.cash)}</Ink></td></tr>)}</tbody></table></Sheet>;
}

export default function LifeGame() {
  const [s, setS] = useState<Save | null>(null), [sure, setSure] = useState(false);
  useEffect(() => { let old = null; try { old = upToDate(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch {} setS((old ?? start()) as Save); }, []);
  useEffect(() => { if (s) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, [s]);
  if (!s) return <div className="sg-wait" />;
  const put = (x: Partial<Save>) => { setS({ ...s, ...x }); requestAnimationFrame(() => scrollTo(0, 0)); }, now = live(s.saves) as unknown as Lived, k = s.redo || CHAPTERS[s.at];
  const clear = (k: string) => { try { localStorage.removeItem(own(k)); } catch {} }, over = () => { CHAPTERS.forEach(clear); setSure(false); put(start() as Save); };
  if (s.playing && k) {
    const Game = GAME[k as keyof typeof GAME], last = s.redo || s.at === CHAPTERS.length - 1;
    const life: Life = { key: own(k), who: ID, next: last ? `See ${FIRST} at 25` : "Put it in the bank book", done: (x) => put({ saves: { ...s.saves, [k]: x }, at: s.redo ? s.at : s.at + 1, redo: "", playing: false }) };
    return <Game key={k} life={life} />;
  }
  if (s.at < CHAPTERS.length) { const [age, text, go] = NEXT[k], open = () => { clear(k); put({ playing: true }); };
    return <div className="sg-game"><Bar at={s.at} /><div className="sg-step li-between"><div className="sg-wide">
      {s.at === 0 && <><div className="tx-head"><LifeLogo /></div><p className="lead li-lead">You’ll sign everything for one person from 17 to 25. What you sign at 17 is still there at 25.</p></>}
      <h1>{age}</h1><p className="lead">{text}</p><div className="sg-go"><button type="button" onClick={open}>{go}</button></div>
      {s.at > 0 && <Book rows={now.book} />}
      {s.at === 0 ? <p className="sg-tip">It takes about two hours, and it saves your place on this device. The papers are all from 2026 to 2028, whatever her age, because nobody has printed the later ones yet.</p> : <Again sure={sure} ask={() => setSure(true)} no={() => setSure(false)} yes={over} />}</div></div></div>; }
  return <End s={s} now={now} redo={(r) => { clear(r); put({ redo: r, playing: true, was: now.net }); }} again={<Again sure={sure} ask={() => setSure(true)} no={() => setSure(false)} yes={over} />} />;
}
const Bar = ({ at }: { at: number }) => <header className="sg-bar"><Link href="/signhere">Sign Here</Link><ol aria-label={at < 6 ? `Paper ${at + 1} of 6: ${NAMES[CHAPTERS[at]]}` : "Dani at 25"}>{[...CHAPTERS, "end"].map((x, i) => <li key={x} className={i < at ? "done" : i === at ? "now" : ""} title={NAMES[x] ?? "At 25"} />)}</ol><span /></header>;
const Again = ({ sure, ask, yes, no }: { sure: boolean; ask: () => void; yes: () => void; no: () => void }) => <div className="sg-go li-over">{sure ? <><p>This erases every paper {FIRST} has signed.</p><button type="button" onClick={yes}>Start a new life</button><button type="button" className="quiet" onClick={no}>Keep this one</button></> : <button type="button" className="quiet" onClick={ask}>Start over</button>}</div>;

function End({ s, now, redo, again }: { s: Save; now: Lived; redo: (k: string) => void; again: React.ReactNode }) {
  const l = ladder(s.saves) as { best: number; end: number; steps: { id: string; cost: number; why: string }[] }, sum = (x: Line[]) => x.reduce((a, [, n]) => a + n, 0), has = sum(now.has), owes = sum(now.owes), lost = l.best - l.end, rows = (x: Line[]) => x.map(([a, n]) => [a, $(n)] as [string, string]);
  return <div className="sg-game"><Bar at={6} /><div className="sg-step"><div className="sg-wide sg-res"><p className="sg-over">{FIRST} is 25, and if she paid everybody back she’d {now.net < 0 ? "still owe" : "have"}</p><h1>{$(Math.abs(now.net))}</h1>
    <p className="lead">She has {$(has)} in money and things she could sell, and she owes {$(owes)}.{s.was !== null && s.was !== now.net && ` Before you changed a paper it was ${$(s.was)}, so that signature ${now.net > s.was ? "was worth" : "cost"} ${$(Math.abs(now.net - s.was))}.`}{s.was !== null && s.was === now.net && " That’s the same as before."}</p>
    <section className="li-two"><div><h2>What she has</h2><Receipt rows={rows(now.has)} sum={["Together", $(has)]} /></div><div><h2>What she owes</h2>{now.owes.length ? <Receipt rows={rows(now.owes)} sum={["Together", $(owes)]} /> : <p>Nothing. Everything is paid off.</p>}</div></section>
    {now.parents > 0 && <p className="sg-tip">Her parents also took out loans for college. They owed {$(now.parents)} when she graduated, and that isn’t counted here.</p>}
    <section className="li-two"><div><h2>One month at 25</h2><Receipt rows={[["Paychecks, after taxes and savings", $(now.home$)], ...now.month.map(([a, n]) => [a, `-${$(n)}`] as [string, string])]} sum={[now.spare < 0 ? "Missing every month" : "Left at the end", $(Math.abs(now.spare))]} /><p className="sg-tip">{now.spare < 0 ? "What’s missing comes out of savings, and then goes on the credit card." : now.spare < 150 ? "One flat tire would use all of it." : "Some of this could go to the loan with the highest rate."}</p></div>
    <div><h2>{l.steps.length ? `The same choices without the mistakes came to ${$(l.best)}` : "There wasn’t a cheaper way to do any of it"}</h2>{l.steps.length > 0 && <Receipt rows={l.steps.map((x) => [<><b>{NAMES[x.id]}</b>{x.why && <small className="li-why">{x.why}</small>}</>, `${x.cost < 0 ? "+" : "-"}${$(Math.abs(x.cost))}`])} sum={["Difference at 25", `-${$(lost)}`]} />}<p className="sg-tip">This compares her with somebody who picked the same college, card, job, car and apartment, but read every line.</p></div></section>
    <section className="li-change"><h2>Change one signature</h2><p>Go back to one day and sign something else. The rest of her life stays the way you signed it, and the numbers on this page move.</p><div className="sg-replies">{CHAPTERS.map((k) => <button type="button" key={k} onClick={() => redo(k)}>{AGES[k as keyof typeof AGES]}: {NAMES[k]}</button>)}</div></section>
    <section><h2>Eight years in the bank book</h2><Book rows={now.book} /></section>
    {ask(["Which signature is she still paying for, and did it feel important on the day?", "She could only do one of these over. Which one would you pick for her?", "What did she do well that doesn’t show up in the number at the top?"])}
    <section><h2>What was made simple</h2><p className="sg-tip">Her pay, rent and prices never change here, though real ones would. The car loses 15% of its value a year, and retirement savings grow 7%, which nobody can promise. A month of food, gas, insurance, phone and everything else is $915 in this game.</p></section>
    {again}<div className="sg-go"><button type="button" className="quiet" onClick={() => print()}>Print this page</button></div>
    <div className="sg-print"><p className="sg-hand">Student ______________________________ Date ______________</p><Book rows={now.book} /><Sheet name="At 25"><h2>{NAME} at 25</h2><Receipt rows={[...rows(now.has), ...now.owes.map(([a, n]) => [a, `-${$(n)}`] as [string, string])]} sum={["If she paid everybody back", $(now.net)]} /></Sheet></div></div></div></div>;
}
