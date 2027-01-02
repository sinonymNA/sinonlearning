"use client";
import type { ReactNode } from "react";
import { $, COLLEGES, PELL, college, cost, offer, parent, pell, person, sai, slip, stop } from "../../lib/signhere/college.mjs";
import { Ink, W } from "./Frame";
import { Sheet } from "./Papers";

export type Offers = { v: number; step: number; who: string; form: Record<string, string | boolean>; dad: string; helped: boolean; sent: boolean; at: number; free: Record<string, string[]>; seen: boolean; college: string; work: boolean; loans: { sub?: number; unsub?: number; plus?: number }; signed: string };
export const WORDS: Record<string, [string, string]> = {
  sai: ["Student Aid Index", "A number worked out from income, savings and family size. A lower one means more aid. It isn’t a bill, and it isn’t what college will cost."],
  pell: ["Pell Grant", "Money from the government for college that isn’t paid back."],
  worth: ["Net worth", "What something is worth, minus what is still owed on it."],
  consent: ["Consent and approval", "Letting the IRS send last year’s tax numbers straight to the form. Without it there’s no federal aid."],
  sub: ["Subsidized loan", "The government pays the interest while the student is in college."],
  unsub: ["Unsubsidized loan", "Interest starts the day the money is paid out, even during college."],
  plus: ["Parent PLUS loan", "A loan in the parent’s name. The parent owes it, not the student."],
  work: ["Work-study", "A part-time job through the college. It’s paid by the hour, so it isn’t taken off the bill in August."],
  net: ["Net price", "The cost of a year, minus the money that never has to be paid back. This is the number to compare."],
  mpn: ["Master Promissory Note", "The contract for the loan. One signature can cover loans for up to ten years."],
};
const Row = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <section className="co-q"><h3><b>{n}</b> {title}</h3>{children}</section>;

/** The FAFSA, 2027-28: the questions that matter here, with the words of the paper form. */
export function Fafsa({ s, set, show, hint }: { s: Offers; set?: (k: string, v: string | boolean) => void; show?: boolean; hint?: string[] }) {
  const p = person(s.who)!, f = s.form, off = f.refuse === "yes", no = (k: string) => (show ? stop(s, k) : "") || (hint?.includes(k) ? slip(s, k) : ""), err = (k: string) => no(k) ? <em>{no(k)}</em> : null;
  const pick = (k: string, all: [string, ReactNode][], name: string) => <div className={`co-pick${no(k) ? " no" : ""}`} role="radiogroup" aria-label={name}>{all.map(([v, t]) => <label className="tx-tick" key={v}><input type="radio" name={k} checked={f[k] === v} disabled={!set} onChange={() => set?.(k, v)} /><span>{t}</span></label>)}{err(k)}</div>;
  const money = (k: string, name: string, note: string) => <label className={`co-money${no(k) ? " no" : ""}`}><span>{name}</span><input inputMode="numeric" value={String(f[k] ?? "")} readOnly={!set} onChange={(e) => set?.(k, e.target.value)} aria-label={`${k === "scash" ? "Student" : "Parent"}: ${name}`} autoComplete="off" /><small>{note}</small>{err(k)}</label>;
  const agree = (k: string, who: string) => <><p>By filling in the answer circle below and signing this form, you (the {who}) agree to the terms. If you do not provide <W w="consent">consent and approval</W>, {who === "student" ? "you" : "the student"} will not be eligible for federal student aid.</p><div className={no(k) ? "no" : ""}><label className="tx-tick"><input type="checkbox" checked={!!f[k]} disabled={!set} onChange={(e) => set?.(k, e.target.checked)} aria-label={`${who === "student" ? "Student" : "Parent"} consent`} /><span>Consent and approval to transfer federal tax information from the Internal Revenue Service (IRS)</span></label>{err(k)}</div></>;
  return <Sheet name="FAFSA form" className="co-fafsa"><h2>2027–28 FAFSA® Form</h2><p>Free Application for Federal Student Aid. July 1, 2027 – June 30, 2028</p>
    <Row n="1" title="Student Identity Information"><div className="sg-two"><p><small>First name, last name</small><br /><Ink>{set || f.status ? p.name : ""}&nbsp;</Ink></p><p><small>Date of birth</small><br /><Ink>{set || f.status ? p.born : ""}&nbsp;</Ink></p></div><p className="sg-small">Social Security number: leave this blank on every class form.</p></Row>
    <Row n="3" title="Student Current Marital Status">{pick("status", [["single", "Single (never married)"], ["married", "Married (not separated)"], ["divorced", "Divorced"]], "Marital status")}</Row>
    <Row n="4" title="Student College or Career School Plans"><p>What year will the student be in college when they start their classes for the 2027–28 school year?</p>{pick("level", [["first", "First (freshman)"], ["second", "Second (sophomore)"], ["third", "Third or higher (junior and up)"]], "Year in college")}</Row>
    <Row n="8" title="Parents’ Refusal to Provide Information"><p>Are the student’s parents refusing to provide their information on this FAFSA form?</p>{pick("refuse", [["yes", "Yes"], ["no", "No"]], "Parents refusing")}<p className="sg-small">This response must be “No” for the student to be eligible for a Federal <W w="pell">Pell Grant</W> and most other types of federal aid. If the answer is “Yes,” a financial aid administrator at the student’s college will determine their eligibility for a Direct Unsubsidized Loan only.</p></Row>
    <Row n="22" title="Student Assets">{money("scash", "Current total of cash, savings, and checking accounts", "Don’t include cash amounts under $1,000. Also don’t include student aid, retirement accounts, or investments.")}</Row>
    <Row n="24" title="Student Consent, Approval, and Signature">{agree("sok", "student")}</Row>
    {!off && <><Row n="30" title="Parent Identity Information"><p className="sg-small">If the student’s parents are divorced or separated, answer the questions about the parent who provides the greater portion of the student’s financial support, even if the student does not live with them.</p>{pick("parent", p.parents.map((x: { id: string; name: string; is: string; share: string }) => [x.id, <><b>{x.name}</b><br />{x.is} {x.share}.</>] as [string, ReactNode]), "Parent on the form")}</Row>
      <Row n="40" title="Parent Assets"><p className="sg-small">If the answer is zero or the question does not apply, enter 0. <W w="worth">Net worth</W> is the value of the investments, businesses, or farms minus any debts owed against them.</p>{money("pcash", "Current total of cash, savings, and checking accounts", "Don’t include cash amounts under $1,000. Also don’t include student aid, retirement accounts, or investments.")}{money("pinv", "Current net worth of investments, including real estate", "Don’t include the home the parent lives in or retirement accounts.")}</Row>
      <Row n="41" title="Parent Consent, Approval, and Signature">{agree("pok", "parent")}</Row></>}
  </Sheet>;
}
/** What comes back a few days later. */
export function Summary({ s }: { s: Offers }) {
  const p = person(s.who)!, i = sai(s), P = pell(s), par = parent(s);
  return <Sheet name="FAFSA Submission Summary" className="co-sum"><h2>FAFSA Submission Summary</h2><p>{p.name}, 2027–28</p><div className="sg-sq"><section><h2><W w="sai">Student Aid Index (SAI)</W></h2><Ink>{i === null ? "None" : i.toLocaleString("en-US")}</Ink><p>{i === null ? "It can’t be worked out without a parent’s information." : "Colleges use this to work out aid."}</p></section><section className="pay"><h2>Estimated <W w="pell">Federal Pell Grant</W></h2><Ink>{$(P)}</Ink><p>The most anybody can get is {$(PELL)}, going by 2026–27.</p></section></div>
    <h3>Your answers</h3><table><tbody><tr><td>Parents refusing to give information</td><td>{s.form.refuse === "yes" ? "Yes" : "No"}</td></tr>{par && s.form.refuse !== "yes" && <><tr><td>Parent on the form</td><td>{par.name}</td></tr><tr><td>Parent’s cash, savings and checking</td><td>{$(Number(s.form.pcash))}</td></tr><tr><td>Parent’s investments</td><td>{$(Number(s.form.pinv))}</td></tr></>}<tr><td>Student’s cash, savings and checking</td><td>{$(Number(s.form.scash))}</td></tr></tbody></table></Sheet>;
}
const Costs = ({ id }: { id: string }) => <table className="co-cost"><tbody>{college(id)!.costs.map(([n, c]) => <tr key={n as string}><td>{n}</td><td>{$(c as number)}</td></tr>)}<tr className="sum"><td>Cost of attendance for one year</td><td>{$(cost(id))}</td></tr></tbody></table>;

/** One college's letter, the way that kind of college writes it. With `tick` each line can be checked as free money. */
export function Award({ s, id, tick, show, costs }: { s: Offers; id: string; tick?: (k: string) => void; show?: boolean; costs?: () => void }) {
  const p = person(s.who)!, c = college(id)!, first = p.name.split(" ")[0], all = offer(s, id), mine = s.free[id] ?? [], total = all.reduce((a, x) => a + x.n, 0), grand = id === "marrow";
  const lines = <ul className="co-aid">{all.map((x) => { const bad = show && (x.kind === "free") !== mine.includes(x.id); return <li key={x.id} className={bad ? "no" : ""}><label>{tick ? <input type="checkbox" checked={mine.includes(x.id)} onChange={() => tick(x.id)} /> : <span className="sg-box" aria-hidden="true" />}<span>{x.as}</span><b>{$(x.n)}</b></label>{bad && <em>{x.why}</em>}</li>; })}</ul>;
  if (grand) return <Sheet name={`Letter from ${c.name}`} className="co-letter co-grand"><header><svg viewBox="0 0 60 70" width="54" height="63" aria-hidden="true"><path d="M4 4H56V38C56 54 42 62 30 67C18 62 4 54 4 38Z" fill="#5a1230" /><path d="M14 46L30 16L46 46H38L30 31L22 46Z" fill="#e9c66b" /></svg><p>Marrowfield College<br /><small>Office of Admission</small></p></header><p>Dear {first},</p><p>Congratulations! Out of thousands of applicants, we chose you. We’re thrilled to share your personal financial aid award for 2027–28:</p><p className="co-total"><small>Your total award</small>{$(total)}</p>{lines}<p>To hold your place, send your $500 deposit by May 1. Seats are going fast, and we can’t wait to call you a Marrowfield student!</p>{s.seen || !costs ? <div className="co-page"><p className="sg-small">marrowfield.example/costs</p><Costs id={id} /></div> : <p className="sg-small">Cost of attendance is posted online. <button type="button" className="sg-w" onClick={costs}>marrowfield.example/costs</button></p>}</Sheet>;
  if (id === "south") return <Sheet name={`Letter from ${c.name}`} className="co-letter"><h2>{c.name}</h2><p>College Financing Plan for {p.name}, 2027–28</p><h3>Cost of attendance</h3><Costs id={id} /><h3>What we can offer</h3>{lines}<p className="sg-small">Loans must be repaid with interest. You can turn down any part of this offer and keep the rest.</p></Sheet>;
  return <Sheet name={`Letter from ${c.name}`} className="co-letter"><h2>{c.name}</h2><p>Hi {first}, here’s what you’d pay for 2027–28 if you live at home.</p><Costs id={id} /><h3>Your aid</h3>{lines}<p>We don’t offer federal student loans. An associate degree in {p.want.toLowerCase()} from us moves as a whole to South Fork State, so you’d start there as a junior.</p></Sheet>;
}
export const Three = COLLEGES.map((c) => c.id);
/** The loan paper, signed once for all four years. */
export function Note({ s, needs }: { s: Offers; needs: number }) {
  const p = person(s.who)!, l = s.loans, n = (l.sub ?? 0) + (l.unsub ?? 0);
  return <Sheet name="Loan agreement" className="co-note"><h2><W w="mpn">Master Promissory Note</W></h2><p>Direct Subsidized Loans and Direct Unsubsidized Loans. A short version for class.</p><table><tbody><tr><td>Borrower</td><td>{p.name}</td></tr><tr><td>Subsidized this year</td><td>{$(l.sub ?? 0)}</td></tr><tr><td>Unsubsidized this year</td><td>{$(l.unsub ?? 0)}</td></tr><tr className="sum"><td>Borrowed this year</td><td>{$(n)}</td></tr><tr><td>Needed for the bill</td><td>{$(Math.min(n, needs))}</td></tr><tr><td>Interest rate, fixed</td><td>6.52%</td></tr></tbody></table><p>The borrower promises to repay all loans made under this note, with interest, even without finishing the program, being able to find work, or being satisfied with the school.</p></Sheet>;
}
