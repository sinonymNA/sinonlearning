"use client";
import type { ReactNode } from "react";
import * as C from "../../lib/signhere/car.mjs";
import * as T from "../../lib/signhere/tax.mjs";
import { CAR_DEALS, guide } from "../../lib/signhere/guides.mjs";
import { Application, BuyersGuide, Contract, Cosigner, Folder, Notes, SELLER, Sheet, type Deal } from "./Papers";
import { F1040, Interest, Letter, S1A, W2, W4, type Return } from "./TaxPapers";
import CarLogo from "./CarLogo";
import TaxLogo from "./TaxLogo";
import CollegeLogo from "./CollegeLogo";
import JobLogo from "./JobLogo";
import HomeLogo from "./HomeLogo";
import CardLogo from "./CardLogo";
import { Apartments, Cards, Colleges, Jobs, Lines, Page } from "./PaperMore";

const LOGO: Record<string, (p: { title?: string }) => ReactNode> = { car: CarLogo, taxes: TaxLogo, college: CollegeLogo, job: JobLogo, apartment: HomeLogo, card: CardLogo };

/** The sheet every student gets, front and back, whether the class plays on a screen or on paper. */
function Guide({ id }: { id: string }) {
  const g = guide(id)!, Logo = LOGO[id];
  return <><Page name="Student sheet, front"><div className="pp-top"><Logo /><p>Name ____________________________<br />Date ______________ Period ______</p></div>
    <h2>Before you start</h2><p>{g.opener}</p><Lines n={3} />
    <h2>{g.cast}</h2><p className="pp-pick">{g.people.map((x: string) => <span key={x}><i />{x}</span>)}</p>
    <table className="pp-t"><tbody>{g.record.map((x: string) => <tr key={x}><th>{x}</th><td /></tr>)}</tbody></table>
    <h2>Words you’ll meet</h2><dl className="pp-w">{g.words.map(([a, b]: string[]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></Page>
    <Page name="Student sheet, back"><h2>On the board</h2><p>{g.board}:</p><table className="pp-t pp-b"><thead><tr>{g.cols.map((x: string) => <th key={x}>{x}</th>)}</tr></thead><tbody>{[0, 1, 2].map((i) => <tr key={i}>{g.cols.map((x: string) => <td key={x} />)}</tr>)}</tbody></table><p>{g.why}</p><Lines n={3} />
      <h2>Think about it</h2><ol>{g.ask.map((x: string) => <li key={x}>{x}<Lines n={3} /></li>)}</ol><h2>Before you leave</h2><ol>{g.exit.map((x: string) => <li key={x}>{x}<Lines n={3} /></li>)}</ol></Page></>;
}

function Taxes() {
  const s = (who: string) => ({ ...T.start(who), kept: T.papers(T.person(who)!) }) as Return, from = (a: number) => Array.from({ length: 5 }, (_, c) => Array.from({ length: 44 }, (_, r) => a + (c * 44 + r) * 50));
  return <><Page name="How to do it on paper"><h2>Tax Day on paper</h2><p>Everybody in this set checked neither box on the W-4, so the W-2s are already filled in.</p><ol className="pp-how"><li>Go through your worker’s mail. Cross out the papers that don’t belong with a tax return.</li><li>Fill out Form 1040. Use whole dollars, and leave a line blank if your worker has nothing for it.</li><li>If a W-2 has the code TP in box 12, fill out Schedule 1-A before line 13a.</li><li>Find line 15 in the Tax Table. The tax beside it goes on line 16.</li><li>Work out the refund on line 34 or the amount owed on line 37. Only one of them gets a number.</li></ol><h2>If a parent can claim your worker</h2><ol className="pp-how"><li>Write down the income from work, line 1z.</li><li>Add $450. If that comes to less than $1,350, use $1,350.</li><li>Compare it with $16,100. The smaller number goes on line 12e.</li></ol><h2>Choosing who sends it</h2><table className="pp-t"><tbody><tr><th>Tallow Tax, “File for FREE*”</th><td>Deluxe $44, Georgia return $39, audit protection $35, and $40 more to pay the fees out of a refund</td></tr><tr><th>IRS Free File</th><td>$0. Choose a company at irs.gov/freefile that also does Georgia free.</td></tr><tr><th>Corner Tax, a storefront</th><td>$149. They look over the return and send it.</td></tr></tbody></table><p>I chose ______________________ because</p><Lines n={2} /></Page>
    {T.PEOPLE.map((p) => { const x = s(p.id), w2s = T.lines(x).w2s, first = p.name.split(" ")[0]; return <div key={p.id}><Page name={`${p.name}'s mail`}><h2>{p.name}, {p.age}</h2><p>{p.need}</p>{w2s.map((w) => <W2 key={w.id} who={p.id} w={w} />)}{p.interest && <Interest who={p.id} />}</Page><Page name={`${first}'s mail, more`}><h2>More of {first}’s mail</h2>{["stub", "settle", ...(p.jobs[1] ? ["two"] : []), "card"].map((id) => <Letter key={id} s={x} id={id} />)}</Page></div>; })}
    <Page name="Form 1040"><F1040 s={{ ...s("jada"), form: {} }} paper /></Page><Page name="Schedule 1-A"><S1A s={{ ...s("elena"), a1: true }} /><h2>Georgia, in short</h2><p>Georgia taxes income too. This is a short version of Form 500.</p><table className="pp-t pp-n"><tbody>{["Adjusted gross income, from line 11a of the 1040", "Georgia standard deduction", "Tips, if any, but no more than $1,750", "Georgia taxable income. If it’s less than zero, write 0.", "Georgia tax: multiply the line above by 0.0499", "Georgia tax withheld, box 17 of every W-2", "The difference. Circle one: refund or owed"].map((x, i) => <tr key={x}><th>{x}</th><td>{i === 1 ? "$15,000" : ""}</td></tr>)}</tbody></table></Page>
    {[0, 11000].map((a) => <Page key={a} name="Tax Table"><h2>2026 Tax Table, single</h2><p>Find the row with the number from line 15. “At least” is included, and “less than” is not. Worked out from the 2026 tax rates, the way the IRS makes its table.</p><div className="pp-tt">{from(a).map((col) => <table key={col[0]}><thead><tr><th>At least</th><th>Less than</th><th>Tax</th></tr></thead><tbody>{col.map((x) => <tr key={x}><td>{x.toLocaleString("en-US")}</td><td>{(x + 50).toLocaleString("en-US")}</td><td>{T.tax(x === 0 ? 0 : x + 1).toLocaleString("en-US")}</td></tr>)}</tbody></table>)}</div></Page>)}</>;
}

function Cars() {
  return <><Page name="How to do it on paper"><h2>Used Car on paper</h2><p>In this set the buyers have already picked a car and made a deal. You do the paperwork.</p><ol className="pp-how"><li>Read the form from the car’s window. Underline the words that say who pays if it breaks.</li><li>Fill out the loan application from your buyer’s folder. A pay stub covers two weeks, and the application asks for a month. A year has 26 paychecks.</li><li>Read what your buyer agreed to, on the yellow note.</li><li>Check the contract against the note, line by line. Three lines are not what your buyer agreed to. Circle each one and write what it should say.</li><li>Decide whether your buyer should sign, and say why.</li></ol><h2>What the extras really are</h2><table className="pp-t"><tbody>{C.EXTRAS.map((x) => <tr key={x.id}><th>{x.name}<br />{C.usd(x.price, true)}</th><td>{x.cover}</td></tr>)}</tbody></table></Page>
    {C.PEOPLE.map((p) => { const s = { ...C.start(p.id, 1), ...CAR_DEALS[p.id as "maya"], opened: "total", sawTotal: true, spent: [], sentTo: "done" } as Deal, first = p.name.split(" ")[0]; return <div key={p.id}><Page name={`${p.name}'s folder`}><h2>{p.name}’s folder</h2><p>{p.need}</p><Folder s={s} cash={p.saved} />{s.cosign && <Cosigner />}</Page><Page name={`${first}'s application`}><Application s={s} /></Page><Page name={`The window of ${first}'s car`}><BuyersGuide id={s.car!} /></Page><Page name={`${first}'s contract`}><Contract s={{ ...s, signed: "" }} /></Page><Page name={`${first}'s deal`}><h2>{first}’s deal</h2><p>This is what {first} and the dealer agreed to. Hold it next to the contract.</p><Notes s={s} /><h2>Lines that don’t match</h2><table className="pp-t"><thead><tr><th>The line</th><th>It says</th><th>It should say</th></tr></thead><tbody>{[0, 1, 2].map((i) => <tr key={i}><td /><td /><td /></tr>)}</tbody></table><p>Which of the three costs {first} the most over the whole loan? How can you tell?</p><Lines n={3} /><p>Should {first} sign it after {SELLER} fixes those lines? Why, or why not?</p><Lines n={4} /></Page></div>; })}</>;
}
const SETS: Record<string, (p: { title?: string }) => ReactNode> = { car: Cars, taxes: Taxes, college: Colleges, job: Jobs, apartment: Apartments, card: Cards };
/** Everything a class needs to do a game with pencils. `only`: the student sheet, or the papers. */
export default function PaperSet({ game, only }: { game: string; only?: string }) { const Papers = SETS[game]; return <div className="sg-print pp">{only !== "papers" && <Guide id={game} />}{only !== "guide" && <Papers />}</div>; }
