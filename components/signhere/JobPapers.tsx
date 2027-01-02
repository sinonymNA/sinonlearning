"use client";
import type { ReactNode } from "react";
import { $, $$, DOCS, OFFERS, gross, offer, person, rate, stub } from "../../lib/signhere/job.mjs";
import { Ink, W } from "./Frame";
import { Sheet } from "./Papers";

export type Hire = { v: number; who: string; step: number; asked: Record<string, string[]>; job: string; status: string; docs: string[]; pushed: string; i9: boolean; pay: string; bank: { routing: string; account: string; save: string }; k: number | null; plan: string | null; screen: number; signed: string };
export const WORDS: Record<string, [string, string]> = {
  contractor: ["Independent contractor", "Somebody who works for themselves. No taxes are taken out, there’s no overtime, and they pay both halves of Social Security."],
  exempt: ["Exempt", "Not covered by the overtime rules. A salary like this pays the same for 40 hours or 60."],
  match: ["Match", "Money the company adds to your 401(k) when you put in some of your own. If you don’t put any in, they don’t either."],
  k: ["401(k)", "A retirement account that comes straight out of your pay before you see it."],
  premium: ["Premium", "What you pay each month to have the plan, whether you see a doctor or not."],
  routing: ["Routing number", "Nine digits that say which bank it is. It’s the first number at the bottom of a check."],
  repay: ["Training Repayment Agreement", "A promise to pay the company back for training if you leave before a certain date."],
};
export function Offer({ s, id }: { s: Hire; id: string }) {
  const o = OFFERS[id as keyof typeof OFFERS] as ReturnType<typeof offer>, p = person(s.who)!, mine = (s.asked[id] ?? []).includes("raise"), up = mine && o.raise, shop = o.id;
  return <Sheet name={`Letter from ${o.boss}`} className={`jo-letter jo-${shop}`}><header><strong>{o.boss}</strong></header><p>July 6, 2027</p><p>Dear {p.name.split(" ")[0]},</p><p>{o.say}</p>
    <table><tbody><tr><td>Position</td><td>{o.title}</td></tr><tr><td>{o.pay === "year" ? "Salary" : o.pay === "gig" ? "Earnings" : "Pay"}</td><td>{o.pay === "year" ? `${$(o.year)} a year` : up ? <><s>{$$(o.rate)}</s> <Ink>{$$(rate(s, id))}</Ink> an hour</> : `${$$(o.rate)} an hour`}</td></tr>{o.pay === "hour" && <tr><td>Hours</td><td>{o.hours} a week</td></tr>}</tbody></table>
    <p className="sg-small">{o.pay === "gig" ? <>You are an <W w="contractor">independent contractor</W> and not an employee. You pay your own taxes and expenses.</> : o.pay === "year" ? <>This is an <W w="exempt">exempt</W> position. Salary covers all hours worked.</> : o.owe ? <><W w="repay">Training Repayment Agreement</W>: if employment ends for any reason within 24 months, Employee will repay {$(o.owe)} in training costs{mine ? "" : "."}{mine && <Ink>, less 1/24 for each month worked.</Ink>}</> : o.small}</p></Sheet>;
}
const Face = () => <svg viewBox="0 0 84 101" width="60" height="72" aria-hidden="true"><path d="M0 0H84V101H0Z" fill="#b9ccd4" /><circle cx="42" cy="38" r="17" fill="#55656d" /><path d="M10 101c2-32 18-40 32-40s30 8 32 40z" fill="#55656d" /></svg>;
/** One thing out of the drawer, drawn the way it looks. */
export function Doc({ id, who }: { id: string; who: string }) {
  const p = person(who)!, n = <b>{p.name}</b>;
  const card = (cls: string, top: string, body: ReactNode) => <span className={`jo-doc ${cls}`}><span className="top">{top}</span>{body}</span>;
  if (id === "license" || id === "stateid") return card("id", id === "license" ? "DRIVER LICENSE" : "IDENTIFICATION CARD", <span className="in"><Face /><span>{n}<br />{p.street}<br />Expires 03/2031</span></span>);
  if (id === "green") return card("gr", "PERMANENT RESIDENT CARD", <span className="in"><Face /><span>{n}<br />Card expires 09/2033</span></span>);
  if (id === "sscard" || id === "sscopy") return card(id === "sscard" ? "ss" : "ss gray", "SOCIAL SECURITY", <span className="mid"><span>This number has been established for</span>{n}<small>{id === "sscard" ? "Number hidden for class" : "Black-and-white photocopy"}</small></span>);
  if (id === "oldpass") return card("ps", "PASSPORT", <span className="mid"><svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="#e6cf8a" strokeWidth="2" /><path d="M20 8l3 9h9l-7 6 2 9-7-5-7 5 2-9-7-6h9z" fill="#e6cf8a" /></svg>{n}<small>Date of expiration 04 MAY 2024</small></span>);
  if (id === "birth") return card("bc", "CERTIFICATE OF LIVE BIRTH", <span className="mid"><span>County Office of Vital Records</span>{n}<small>Certified copy, raised seal</small><i className="seal" /></span>);
  if (id === "footprints") return card("fp", "Our Little Miracle", <span className="mid"><svg viewBox="0 0 90 44" width="90" height="44" aria-hidden="true" fill="#6b5a7a"><ellipse cx="27" cy="27" rx="9" ry="14" /><circle cx="17" cy="9" r="3" /><circle cx="23" cy="6" r="3" /><circle cx="29" cy="6" r="3" /><circle cx="35" cy="9" r="3" /><ellipse cx="63" cy="27" rx="9" ry="14" /><circle cx="53" cy="9" r="3" /><circle cx="59" cy="6" r="3" /><circle cx="65" cy="6" r="3" /><circle cx="71" cy="9" r="3" /></svg>{n}<small>St. Brannock Hospital</small></span>);
  if (id === "library") return card("lb", "MILL STREET LIBRARY", <span className="mid">{n}<small>Good at all branches</small></span>);
  return card("bl", "Tri-County Electric", <span className="mid">{n}<span>{p.street}</span><small>Amount due $84.17</small></span>);
}
const STATUS: [string, string][] = [["citizen", "A citizen of the United States"], ["national", "A noncitizen national of the United States"], ["resident", "A lawful permanent resident"], ["until", "Somebody else who is authorized to work until a certain date"]];
export function I9({ s, set, show }: { s: Hire; set?: (x: string) => void; show?: boolean }) {
  const p = person(s.who)!, used = s.docs.filter((d) => (DOCS[d as keyof typeof DOCS] as { list?: string }).list), bad = show && s.status !== p.status, filled = !!set || !!s.signed;
  return <Sheet name="Form I-9" className="jo-i9"><h2>I-9 <small>Employment Eligibility Verification</small></h2>
    <h3>Section 1. Employee Information and Attestation</h3><p className="sg-small">Employees must complete and sign Section 1 no later than the first day of employment.</p><div className="sg-two"><p><small>Last name, first name</small><br /><Ink>{filled ? p.name.split(" ").reverse().join(", ") : ""}&nbsp;</Ink></p><p><small>Date of birth</small><br /><Ink>{filled ? p.born : ""}&nbsp;</Ink></p></div><p className="sg-small">U.S. Social Security number: leave this blank on every class form.</p>
    <p>Check one of the following boxes to attest to your citizenship or immigration status:</p><div className={`co-pick${bad ? " no" : ""}`} role="radiogroup" aria-label="Status">{STATUS.map(([v, t], i) => <label className="tx-tick" key={v}><input type="radio" name="status" checked={s.status === v} disabled={!set} onChange={() => set?.(v)} /><span>{i + 1}. {t}</span></label>)}{bad && <em>{s.status ? `That isn’t ${p.name.split(" ")[0]}. Look at the cards in the drawer.` : "Check one."}</em>}</div>
    <p className="sg-small">I attest, under penalty of perjury, that this information, including my selection of the box attesting to my citizenship or immigration status, is true and correct.</p>
    <h3>Section 2. Employer Review and Verification</h3><p className="sg-small">The employer looks at the documents and fills this in within three business days.</p><div className="jo-abc">{["A", "B", "C"].map((l) => <div key={l}><small><b>List {l}</b><br />{{ A: "Identity and permission to work", B: "Identity", C: "Permission to work" }[l]}</small><Ink>{s.i9 ? used.filter((d) => (DOCS[d as keyof typeof DOCS] as { list?: string }).list === l).map((d) => DOCS[d as keyof typeof DOCS].name).join(", ") : ""}</Ink></div>)}</div><p className="sg-small">One document from List A, or one from List B and one from List C. The employee chooses which ones.</p></Sheet>;
}
export function Check({ who }: { who: string }) {
  const p = person(who)!, c = p.check;
  return <Sheet name="A blank check" className="jo-check"><div className="r"><p><b>{p.name}</b><br />{p.street}</p><p>{c.number}</p></div><p className="line">Pay to the order of <span /> $</p><p><b>{c.bank}</b></p><p className="micr"><span>⑆{c.routing}⑆</span> <span>{c.account}⑈</span> <span>{c.number}</span></p></Sheet>;
}
export function Deposit({ s, set, errs }: { s: Hire; set?: (k: string, v: string) => void; errs?: Record<string, string> }) {
  const p = person(s.who)!, box = (k: "routing" | "account" | "save", name: ReactNode, label: string) => <label className={`co-money${errs?.[k] ? " no" : ""}`}><span>{name}</span><input inputMode="numeric" value={s.bank[k]} readOnly={!set} onChange={(e) => set?.(k, e.target.value)} aria-label={label} autoComplete="off" />{errs?.[k] && <em>{errs[k]}</em>}</label>;
  return <Sheet name="Direct deposit form" className="jo-dep"><h2>Direct Deposit Authorization</h2><div className="sg-two"><p><small>Employee</small><br /><Ink>{set || s.signed ? p.name : ""}&nbsp;</Ink></p><p><small>Bank or credit union</small><br /><Ink>{set || s.signed ? p.check.bank : ""}&nbsp;</Ink></p></div>{box("routing", <W w="routing">Routing number</W>, "Routing number")}{box("account", "Account number", "Account number")}{box("save", "From each check, put this many dollars in savings", "Dollars to savings")}<p className="sg-small">I allow my employer to put my pay in this account until I say otherwise in writing.</p></Sheet>;
}
/** The first paycheck's stub. */
export function Stub({ s }: { s: Hire }) {
  const o = offer(s), x = stub(s), row = (n: string, v: number) => v > 0 ? <tr><td>{n}</td><td>-{$$(v)}</td></tr> : null, save = Math.min(x.net, Number(s.bank.save.replace(/\D/g, "")) || 0);
  return <Sheet name="Pay stub" className="sg-stub"><h3>{o.boss} <small>Two weeks</small></h3><table><tbody><tr className="sum"><td>Gross pay</td><td>{$$(x.gross)}</td></tr>{row("Social Security and Medicare", x.fica)}{row("Income tax", x.inc)}{row("401(k)", x.k)}{row("Health plan", x.plan)}<tr className="sum"><td>Net pay</td><td>{$$(x.net)}</td></tr>{s.pay === "deposit" && save > 0 && <tr><td>Of that, into savings</td><td>{$$(save)}</td></tr>}</tbody></table>{o.pay === "gig" && <p className="sg-small">No taxes were taken out. They’re due in the spring.</p>}<p className="sg-small">A year at this pay is {$(gross(s))}.</p></Sheet>;
}
