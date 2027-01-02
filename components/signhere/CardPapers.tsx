"use client";
import { MONTHS, card, clean, over, person, statements, usd, warning } from "../../lib/signhere/card.mjs";
import { Ink, W } from "./Frame";
import { Sheet } from "./Papers";

export type Plastic = { v: number; who: string; step: number; at: string; card: string; income: string; protect: boolean; auto: boolean; pays: string[]; signed: string };
type Line = { m: number; name: string; bal: number; interest: number; fees: number; min: number; held: number; pay: number | null; late: boolean };
export const WORDS: Record<string, [string, string]> = {
  apr: ["APR", "Annual percentage rate. What the money costs for a year, as a percent. Divide it by 12 for a month."],
  min: ["Minimum payment", "The least you can pay and still be on time. Most of it is interest, so the balance hardly moves."],
  held: ["Deferred interest", "Interest that is counted every month and kept to the side. If anything is still owed on the last day, all of it is added at once."],
  protect: ["Payment protection", "An extra product that covers the minimum payment if you lose your job or get sick. It’s charged every month on whatever you owe."],
  auto: ["Autopay", "The bank takes the payment out of your checking account on the due date, so it’s never late."],
  limit: ["Independent ability to pay", "Until you’re 21, a card goes by money that is really yours, unless somebody at least 21 signs with you."],
};
const Plate = ({ id, name }: { id: string; name: string }) => <svg className={`cc-plate ${id}`} viewBox="0 0 340 214" width="340" height="214" role="img" aria-label={`${card(id)!.name}, in the name of ${name}`}><rect width="340" height="214" rx="16" className="bg" />{id === "store" ? <path d="M0 150C90 90 190 210 340 110V198q0 16-16 16H16q-16 0-16-16Z" className="art" /> : id === "summit" ? <path d="M0 214L96 84l48 60 56-96 140 166v0q0 0-16 0H16Z" className="art" /> : <g className="art"><path d="M262 40h28l8 20v60h-44V60Z" /><path d="M268 24h16v16h-16z" /></g>}<rect x="24" y="76" width="46" height="34" rx="6" fill="#e4c878" /><path d="M24 88h46M24 98h46M47 76v34" stroke="#9c8238" /><text x="24" y="42" className="n">{card(id)!.name}</text><text x="24" y="150" className="no">•••• •••• •••• 0000</text><text x="24" y="190" className="who">{name}</text></svg>;
/** The letter or the flyer, with the box of rates that the law makes them print. */
export function Offer({ id, who }: { id: string; who: string }) {
  const c = card(id)!, p = person(who)!;
  return <Sheet name={`Offer for the ${c.name}`} className={`cc-offer cc-${id}`}><p>{id === "store" ? `At the counter of ${p.from}` : id === "summit" ? "In the mail" : "From the credit union’s website"}</p><Plate id={id} name={p.name} /><p className="cc-shout">{c.big}</p><p className="sg-small">{c.small}</p>
    <table className="cc-rates"><caption>Interest Rates and Interest Charges</caption><tbody><tr><th scope="row"><W w="apr">Annual Percentage Rate (APR)</W> for Purchases</th><td><b>{(c.apr / 100).toFixed(2)}%</b></td></tr><tr><th scope="row">Paying Interest</th><td>{c.promo ? <>Counted from the date of purchase, and charged if the balance isn’t paid in full within {c.promo} months.</> : "None on purchases if you pay your entire balance by the due date each month."}</td></tr></tbody></table><table className="cc-rates"><caption>Fees</caption><tbody><tr><th scope="row">Annual Fee</th><td><b>{c.year ? `$${c.year}` : "None"}</b></td></tr><tr><th scope="row">Late Payment</th><td>Up to <b>$30</b></td></tr></tbody></table></Sheet>;
}
export function Apply({ s, set, err }: { s: Plastic; set?: (x: Partial<Plastic>) => void; err?: string }) {
  const p = person(s.who)!, c = card(s.card)!, on = !!set || !!s.signed;
  return <Sheet name="Credit card application" className="cc-apply"><h2>{c.name} Application</h2><p>{c.bank}</p><div className="sg-two"><p><small>Full name</small><br /><Ink>{on ? p.name : ""}&nbsp;</Ink></p><p><small>Date of birth</small><br /><Ink>{on ? p.born : ""}&nbsp;</Ink></p></div><p className="sg-small">Social Security number: leave this blank on every class form.</p>
    <label className={`co-money${err ? " no" : ""}`}><span>Total annual income</span><input inputMode="numeric" value={s.income} readOnly={!set} onChange={(e) => set?.({ income: e.target.value })} aria-label="Total annual income" autoComplete="off" /><small>If you are under 21, list only income you can show is your own. See <W w="limit">ability to pay</W>.</small>{err && <em>{err}</em>}</label>
    <label className="tx-tick"><input type="checkbox" checked={s.auto} disabled={!set} onChange={(e) => set?.({ auto: e.target.checked })} /><span><W w="auto">Autopay</W>: take at least the minimum payment from my checking account every month.</span></label>
    <label className="tx-tick cc-fine"><input type="checkbox" checked={s.protect} disabled={!set} onChange={(e) => set?.({ protect: e.target.checked })} /><span>Yes! Enroll me in <W w="protect">PayShield Payment Protection</W> for $0.89 per $100 of the monthly balance. Enrollment is optional and doesn’t affect approval.</span></label></Sheet>;
}
export const length = (m: number) => (m <= 1 ? "1 month" : m < 24 ? `${m} months` : `${Math.round(m / 12)} years`);
/** One month's bill. */
export function Statement({ s, m }: { s: Plastic; m: number }) {
  const all = statements(s) as Line[], x = all[m - 1], was = all[m - 2], c = card(s.card)!, p = person(s.who)!, w = warning(x.bal, c.apr), due = MONTHS[m] ?? "June 2028", left = c.promo ? c.promo - m : 0;
  return <Sheet name={`Statement for ${x.name}`} className="cc-bill"><header><h2>{c.bank}</h2><p>{x.name}<br />Account ending in 0000</p></header><p>{p.name}</p>
    <div className="cc-two"><table><caption>Summary of account activity</caption><tbody><tr><td>Previous balance</td><td>{usd(was ? was.bal : 0)}</td></tr><tr><td>Payment{was?.late ? ", late" : ""}</td><td>{was?.pay ? `-${usd(was.pay)}` : usd(0)}</td></tr>{m === 1 && <tr><td>{p.from}</td><td>+{usd(p.price * 100)}</td></tr>}<tr className={x.fees ? "hot" : ""}><td>Fees charged</td><td>+{usd(x.fees)}</td></tr><tr className={x.interest ? "hot" : ""}><td>Interest charged</td><td>+{usd(x.interest)}</td></tr><tr className="sum"><td>New balance</td><td>{usd(x.bal)}</td></tr></tbody></table>
      <table><caption>Payment information</caption><tbody><tr className="sum"><td>New balance</td><td>{usd(x.bal)}</td></tr><tr><td><W w="min">Minimum payment due</W></td><td>{usd(x.min)}</td></tr><tr><td>Payment due date</td><td>{due.split(" ")[0]} 5</td></tr></tbody></table></div>
    {c.promo > 0 && m <= 12 && <p className="cc-held"><b>You must pay your promotional balance in full by {MONTHS[11]} to avoid paying accrued interest charges.</b> <W w="held">Accrued so far</W>: {usd(x.held)}. {left > 0 ? `${left} ${left === 1 ? "month" : "months"} left after this one.` : "This is the last bill before it’s added."}</p>}
    <p className="cc-gap"><b>Minimum Payment Warning:</b> If you make only the minimum payment each period, you will pay more in interest and it will take you longer to pay off your balance. For example:</p><table className="cc-warn"><thead><tr><th>If you make no more purchases and each month you pay</th><th>You will pay it off in about</th><th>And you will pay a total of about</th></tr></thead><tbody><tr><td>Only the minimum payment</td><td>{length(w.months)}</td><td>{usd(w.paid, true)}</td></tr>{w.months > 36 && <tr><td>{usd(w.each, true)}</td><td>3 years</td><td>{usd(w.three, true)}</td></tr>}</tbody></table></Sheet>;
}
/** The year so far, as a bar for each month's balance. */
export function Bars({ s }: { s: Plastic }) {
  const all = statements(s) as Line[], top = Math.max(...all.map((x) => x.bal)), p = person(s.who)!;
  return <figure className="cc-bars"><ol aria-label="What was owed each month">{MONTHS.map((n, i) => { const x = all[i], h = x ? Math.max(2, (x.bal / top) * 100) : 0; return <li key={n}><span style={{ height: `${h}%` }} className={x?.fees || x?.interest ? "hot" : ""} title={x ? `${n}: ${usd(x.bal)}` : n} /><small>{n.slice(0, 1)}</small></li>; })}</ol><figcaption>{over(s) && (all.at(-1)!.pay ?? 0) === all.at(-1)!.bal ? `${p.name.split(" ")[0]}’s balance is zero.` : `What ${p.name.split(" ")[0]} has owed each month. ${clean(String(all.length)) === 1 ? "" : "Red months had interest or fees."}`}</figcaption></figure>;
}
