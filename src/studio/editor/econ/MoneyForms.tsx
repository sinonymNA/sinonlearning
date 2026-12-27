// The settings of calendars of cash, loans, savings, two versions of a life,
// what a thing costs, and what is given up.
import { artIds, artNames } from "../../econ/art";
import { cashOf } from "../../econ/cash";
import { loanOf, nextBest, roleNames, termsOf, type Diagram } from "../../econ/diagram";
import { econOf } from "../../econ/edit";
import { num } from "../../econ/exact";
import { growOf } from "../../econ/grow";
import { BASE, booksOf } from "../../econ/model";
import { cashNames, growNames, loanNames, planNames, xrayNames } from "../../econ/names";
import { planOf } from "../../econ/plan";
import { cashViews, growViews, loanTypes, loanViews, planViews, roles, xrayViews, type Bind, type ObjOf } from "../../econ/schema";
import { show } from "../../econ/units";
import { xrayOf } from "../../econ/xray";
import { CheckField, ChoiceField, ColorField, note, SelectField, TextField, warn } from "../fields";
import { useStudio } from "../store";
import { Rows } from "./ObjectForm";
import { Amount, BindField, small } from "./values";

const facts = "rounded-lg bg-[var(--sunk)] p-2.5 text-xs space-y-0.5";
const Fact = ({ name, children }: { name: string; children: React.ReactNode }) => <div className="flex justify-between gap-3"><span>{name}</span><b className="text-right tabular-nums">{children}</b></div>;
const Fold = ({ name, children, open }: { name: string; children: React.ReactNode; open?: boolean }) => <details className="rounded-lg border border-[var(--line)] p-2" open={open}><summary className="min-h-9 cursor-pointer text-[13px] font-bold lg:min-h-0">{name}</summary><div className="mt-2 space-y-2.5">{children}</div></details>;
const art = [["", "None"], ...artIds.map((a) => [a, artNames[a]] as const)] as const;

// A number that need not be there.
function Maybe({ label, add, value, start, scenario, onChange }: { label: string; add: string; value: Bind | undefined; start: Bind; scenario: string; onChange: (v: Bind | undefined) => void }) {
  return value === undefined ? <button type="button" className={small + " block"} onClick={() => onChange(start)}>{add}</button> : <div><BindField label={label} value={value} scenario={scenario} onChange={onChange} /><button type="button" className={small} onClick={() => onChange(undefined)}>Leave this out</button></div>;
}
const useBooks = () => { const { sb, setThing: set } = useStudio(), e = econOf(sb), books = booksOf(e); return { e, books, set, say: (v: number | Parameters<typeof show>[0]) => show(typeof v === "number" ? { n: BigInt(Math.round(v * 100)), d: 100n } : v, { dims: { [e.code]: 1 }, kind: "plain" }, { code: e.code }) }; };

function Last({ o, scenario }: { o: Diagram; scenario: string }) {
  const { books, set } = useBooks();
  return (
    <>
      <TextField label="Heading" value={o.title} onChange={(title) => set({ title: title.slice(0, 100) })} />
      <CheckField label="Say what is assumed, under it" checked={o.terms} onChange={(terms) => set({ terms })} />
      {o.terms && <TextField label="In your own words" rows={2} value={o.termsText} placeholder={termsOf({ ...o, termsText: "" } as Diagram, books, scenario) || "Nothing to say yet"} onChange={(t) => set({ termsText: t.slice(0, 200) })} />}
    </>
  );
}

export function CashForm({ o, scenario }: { o: ObjOf<"cash">; scenario: string }) {
  const { e, books, set, say } = useBooks(), m = cashOf(o, books, scenario);
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={cashViews.map((v) => [v, cashNames[v]] as const)} onChange={(view) => set({ view })} />
      {"why" in m ? <p role="alert" className={warn}>{m.why}</p> : (
        <div data-testid="cash" className={facts}>
          <Fact name={`After day ${o.days}`}>{say(m.end)}</Fact><Fact name={`Lowest, after day ${m.low.day}`}>{say(m.low.closing)}</Fact>
          {m.short && <p className={warn}>Short by {say({ n: -m.short.closing.n, d: m.short.closing.d })} on day {m.short.day}.</p>}
          {m.aside.n > 0n && <p>Moved to savings: {say(m.aside)}. It is still theirs, so it is not spending.</p>}
          {m.notes.map((n) => <p key={n} role="alert" className={warn}>{n}</p>)}
        </div>
      )}
      <BindField label="Cash at the start" value={o.start} scenario={scenario} onChange={(start) => set({ start })} />
      <Rows list={o.events} name={(x) => `Day ${books.say(x.day, scenario)}: ${books.text(x.name, scenario)}`} add="Add pay or a bill" onChange={(events, key) => set({ events }, "events" + (key ?? Math.random()))} make={(id) => ({ id, name: "A bill", way: "out" as const, amount: "$50", day: 10 })}
        row={(x, put) => (
          <>
            <TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 60) })} />
            <ChoiceField label="This money" value={x.way} options={[["in", "Comes in"], ["out", "Is paid"], ["aside", "Goes to savings"]]} onChange={(way) => put({ way })} />
            <BindField label="Amount" name={x.name} value={x.amount} scenario={scenario} onChange={(amount) => put({ amount })} /><BindField label="Day of the month" name={`Day of ${x.name}`} value={x.day} scenario={scenario} onChange={(day) => put({ day })} />
            <SelectField label="Again" value={String(x.every ?? 0)} options={[["0", "Only once"], ["7", "Every week"], ["14", "Every two weeks"], ["15", "Every 15 days"], ...(x.every && ![7, 14, 15].includes(x.every) ? [[String(x.every), `Every ${x.every} days`] as const] : [])]} onChange={(v) => put({ every: Number(v) || undefined })} />
          </>
        )} />
      <Amount label="Days shown" value={o.days} onChange={(d) => d && d >= 1 && d <= 62 && Number.isInteger(d) && set({ days: d })} />
      <SelectField label="Keep the old days from" value={o.ghost ?? ""} options={[["", "Nothing"], [BASE, "The original"], ...e.scenarios.map((x) => [x.id, x.name] as const)]} onChange={(g) => set({ ghost: g || undefined })} />
      <p className={note}>Income tax taken from a paycheck is only held back. What is really owed is settled once a year, so call it “held back” here.</p>
      <Last o={o} scenario={scenario} />
    </>
  );
}

const typeNames = { level: "The same every month", card: "A credit card", student: "A student loan" } as const;
export function LoanForm({ o, scenario }: { o: ObjOf<"loan">; scenario: string }) {
  const { e, books, set, say } = useBooks();
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={loanViews.map((v) => [v, loanNames[v]] as const)} onChange={(view) => set({ view })} />
      <div data-testid="loans" className="space-y-1.5">{o.sides.map((x) => { const r = loanOf(x, books, scenario), name = books.text(x.name, scenario) || "This loan"; return "why" in r ? <p key={x.id} role="alert" className={warn}>{name}: {r.why}</p> : <div key={x.id} className={facts}><b>{name}</b><Fact name={x.type === "card" && x.payment === undefined ? "First payment" : "Payment"}>{say(r.s.payment)}</Fact><Fact name="Last payment">{say(r.s.last)}</Fact><Fact name="Months">{r.s.months}</Fact><Fact name="Interest in all">{say(r.s.interest)}</Fact>{r.fee.n > 0n && r.apr !== null && <Fact name="Yearly rate with the fee (APR)">{(r.apr * 100).toFixed(2)}%</Fact>}</div>; })}</div>
      <Rows list={o.sides} name={(x) => books.text(x.name, scenario)} add="Add a loan" onChange={(sides, key) => set({ sides: sides.slice(0, 3) }, "sides" + (key ?? Math.random()))} make={(id) => ({ type: "level" as const, amount: "$10000", rate: 0.06, months: 36, part: 0.01, least: "$25", wait: 0, covered: false, ...structuredClone(o.sides.at(-1) ?? {}), ...{ id, name: "Another loan" } })}
        row={(x, put) => {
          const at = x.scenario ?? scenario;
          return (
            <>
              <TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
              <SelectField label="Kind" value={x.type} options={loanTypes.map((t) => [t, typeNames[t]] as const)} onChange={(type) => put({ type })} />
              <BindField label="Amount borrowed" value={x.amount} scenario={at} onChange={(amount) => put({ amount })} /><BindField label="Yearly rate on the note" value={x.rate} scenario={at} onChange={(rate) => put({ rate })} />
              {x.type !== "card" ? <BindField label="Months" value={x.months} scenario={at} onChange={(months) => put({ months })} /> : (
                <>
                  <Maybe label="Pays each month" add="Pay a fixed amount instead" value={x.payment} start="$100" scenario={at} onChange={(payment) => put({ payment })} />
                  {x.payment === undefined && <><BindField label="The minimum: this part of what is owed, and the interest" value={x.part} scenario={at} onChange={(part) => put({ part })} /><BindField label="But never less than" value={x.least} scenario={at} onChange={(least) => put({ least })} /></>}
                </>
              )}
              {x.type === "student" && <><BindField label="Months before the first payment" value={x.wait} scenario={at} onChange={(wait) => put({ wait })} /><CheckField label="Somebody else pays the interest until then" checked={x.covered} onChange={(covered) => put({ covered })} /></>}
              <Maybe label="Extra each month" add="Pay a little extra each month" value={x.extra} start="$50" scenario={at} onChange={(extra) => put({ extra })} />
              <Maybe label="Fee taken out at the start" add="A fee is taken out at the start" value={x.fee} start="$300" scenario={at} onChange={(fee) => put({ fee })} />
              {e.scenarios.length > 0 && <SelectField label="Reads its numbers from" value={x.scenario ?? ""} options={[["", "The same as the rest"], [BASE, "The original"], ...e.scenarios.map((s) => [s.id, s.name] as const)]} onChange={(s) => put({ scenario: s || undefined })} />}
              <ColorField label="Colour of its line" value={x.color} onChange={(color) => put({ color })} />
            </>
          );
        }} />
      {o.view === "own" && <><Maybe label="What it is worth at the start" add="Say what it is worth" value={o.worth} start="$25000" scenario={scenario} onChange={(worth) => set({ worth })} />{o.worth !== undefined && <Maybe label="Change in its value each year" add="Its value changes" value={o.growth} start={-0.1} scenario={scenario} onChange={(growth) => set({ growth })} />}<Maybe label="Look at it after this many months" add="Look at it in some month" value={o.month} start={12} scenario={scenario} onChange={(month) => set({ month })} /></>}
      {o.view === "interest" && o.sides.length === 2 && <CheckField label="Mark the difference" checked={o.diff} onChange={(diff) => set({ diff })} />}
      <Last o={o} scenario={scenario} />
    </>
  );
}

// Returns typed one after another: 7, -3, 12.
function PathField({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return <TextField label="Return in each step, in percent" value={value.join(", ")} onChange={(t) => { const l = t.replace(/[\u2212–]/g, "-").split(/[\s,;]+/).filter(Boolean).map((x) => Number(x.replace("%", ""))); if (l.length && l.every(Number.isFinite)) onChange(l.slice(0, 600)); }} />;
}
export function GrowForm({ o, scenario }: { o: ObjOf<"grow">; scenario: string }) {
  const { e, books, set, say } = useBooks(), step = o.every;
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={growViews.map((v) => [v, growNames[v]] as const)} onChange={(view) => set({ view })} />
      <div data-testid="savers" className="space-y-1.5">{o.sides.map((x) => { const r = growOf(o, x, books, scenario), name = books.text(x.name, scenario) || "This one"; if ("why" in r) return <p key={x.id} role="alert" className={warn}>{name}: {r.why}</p>; const l = r.steps[r.steps.length - 1]; return <div key={x.id} className={facts}><b>{name}</b><Fact name="Put in">{say(l.put)}</Fact><Fact name="Made by its return">{say(l.made)}</Fact>{l.fees.n > 0n && <Fact name="Taken by fees">{say(l.fees)}</Fact>}{l.taxes.n > 0n && <Fact name="Taken by taxes">{say(l.taxes)}</Fact>}{l.drawn.n > 0n && <Fact name="Taken out">{say(l.drawn)}</Fact>}<Fact name="At the end">{say(l.balance)}</Fact></div>; })}</div>
      <p className={note}>A return is something you suppose. The picture says that nobody can promise it.</p>
      <Rows list={o.sides} name={(x) => books.text(x.name, scenario)} add="Add another" onChange={(sides, key) => set({ sides: sides.slice(0, 3) }, "sides" + (key ?? Math.random()))} make={(id) => ({ start: 0, monthly: "$100", rate: 0.06, first: 1, begins: false, ...structuredClone(o.sides.at(-1) ?? {}), ...{ id, name: "Another" } })}
        row={(x, put) => {
          const at = x.scenario ?? scenario;
          return (
            <>
              <TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 80) })} />
              <BindField label="There at the start" value={x.start} scenario={at} onChange={(start) => put({ start })} /><BindField label={`Put in each ${step}`} value={x.monthly} scenario={at} onChange={(monthly) => put({ monthly })} />
              {x.path ? <><PathField value={x.path} onChange={(path) => put({ path })} /><button type="button" className={small} onClick={() => put({ path: undefined })}>The same return every {step}</button></> : <><BindField label={o.rateBy === "year" ? "Supposed return, each year" : `Supposed return, each ${step}`} value={x.rate} scenario={at} onChange={(rate) => put({ rate })} /><button type="button" className={small} onClick={() => put({ path: Array.from({ length: Math.max(1, Math.min(600, Math.round(books.n(o.steps, at)))) }, (_, i) => [6, -4, 11, 3, -9, 14][i % 6]) })}>Good and bad {step}s instead</button></>}
              <BindField label={`First ${step} it puts money in`} value={x.first} scenario={at} onChange={(first) => put({ first })} /><Maybe label={`Last ${step} it puts money in`} add="It stops putting money in" value={x.last} start={10} scenario={at} onChange={(last) => put({ last })} />
              <CheckField label={`Puts it in at the start of the ${step}`} checked={x.begins} onChange={(begins) => put({ begins })} />
              <Maybe label="Yearly fee" add="A yearly fee is taken" value={x.fee} start={0.01} scenario={at} onChange={(fee) => put({ fee })} /><Maybe label="Tax on each gain" add="Gains are taxed" value={x.tax} start={0.15} scenario={at} onChange={(tax) => put({ tax })} />
              <Maybe label={`Taken out each ${step}`} add="Money is taken out" value={x.draw} start="$50" scenario={at} onChange={(draw) => put({ draw })} />{x.draw !== undefined && <BindField label={`Taken out from ${step}`} value={x.drawFrom ?? 1} scenario={at} onChange={(drawFrom) => put({ drawFrom })} />}
              {e.scenarios.length > 0 && <SelectField label="Reads its numbers from" value={x.scenario ?? ""} options={[["", "The same as the rest"], [BASE, "The original"], ...e.scenarios.map((s) => [s.id, s.name] as const)]} onChange={(s) => put({ scenario: s || undefined })} />}
              <ColorField label="Colour of its line" value={x.color} onChange={(color) => put({ color })} />
            </>
          );
        }} />
      <ChoiceField label="Goes by" value={o.every} options={[["month", "Months"], ["year", "Years"]]} onChange={(every) => set({ every })} /><BindField label={`How many ${step}s`} value={o.steps} scenario={scenario} onChange={(steps) => set({ steps })} />
      <ChoiceField label="The return is given" value={o.rateBy} options={[["year", "By the year"], ["step", `By the ${step}`]]} onChange={(rateBy) => set({ rateBy })} />
      <Maybe label="Prices rise each year by" add="Prices rise too" value={o.inflation} start={0.03} scenario={scenario} onChange={(inflation) => set({ inflation, ...(inflation === undefined ? { real: false } : {}) })} />{o.inflation !== undefined && <CheckField label="Show it in the money of the first day" checked={o.real} onChange={(real) => set({ real })} />}
      {(o.view === "lines" || o.view === "ends") && o.sides.length === 2 && <CheckField label="Mark the difference" checked={o.diff} onChange={(diff) => set({ diff })} />}
      <Last o={o} scenario={scenario} />
    </>
  );
}

export function PlanForm({ o }: { o: ObjOf<"plan"> }) {
  const { e, books, set, say } = useBooks(), f = (label: string, k: keyof typeof o, start: Bind, add: string) => <Maybe key={k} label={label} add={add} value={o[k] as Bind | undefined} start={start} scenario={BASE} onChange={(v) => set({ [k]: v })} />;
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={planViews.map((v) => [v, planNames[v]] as const)} onChange={(view) => set({ view })} />
      <div data-testid="plans" className="space-y-1.5">{o.sides.map((x) => { const r = planOf(o, books, x.scenario), name = books.text(x.name, x.scenario) || "This version"; if ("why" in r) return <p key={x.id} role="alert" className={warn}>{name}: {r.why}</p>; const l = r.rows[r.rows.length - 1]; return <div key={x.id} className={facts}><b>{name}</b><Fact name="Cash at the end">{say(l.liquid)}</Fact><Fact name="Owned, if sold">{say(l.owned)}</Fact><Fact name="Owed">{say(l.owed)}</Fact><Fact name="All together">{say(l.net)}</Fact>{r.low.liquid.n < 0n && <p className={warn}>Out of cash by month {r.low.month}: short by {say({ n: -r.low.liquid.n, d: r.low.liquid.d })}.</p>}</div>; })}</div>
      <Rows list={o.sides} name={(x) => books.text(x.name, x.scenario)} add="Add a version" onChange={(sides, key) => set({ sides: sides.slice(0, 3) }, "sides" + (key ?? Math.random()))} make={(id) => ({ id, name: "Another version", scenario: BASE })}
        row={(x, put) => <><TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 80) })} /><SelectField label="Reads its numbers from" value={x.scenario} options={[[BASE, "The original"], ...e.scenarios.map((s) => [s.id, s.name] as const)]} onChange={(s) => put({ scenario: s })} /><ColorField label="Colour of its line" value={x.color} onChange={(color) => put({ color })} /></>} />
      <p className={note}>The versions are scenarios of the same household. Under Numbers, change in each one only what is different in it.</p>
      <Fold name="The household" open><BindField label="Months compared" value={o.months} scenario={BASE} onChange={(months) => set({ months })} /><BindField label="Cash to begin with" value={o.cash} scenario={BASE} onChange={(cash) => set({ cash })} /><BindField label="Pay each month" value={o.pay} scenario={BASE} onChange={(pay) => set({ pay })} /><BindField label="Other spending each month" value={o.spend} scenario={BASE} onChange={(spend) => set({ spend })} />{f("Rent each month", "rent", "$1000", "They pay rent")}{o.rent !== undefined && f("Rent rises each year by", "rentRise", 0.03, "The rent rises")}{f("Cash earns, each year", "returns", 0.02, "Cash earns something")}</Fold>
      <Fold name="Something they buy">{f("Price", "price", "$20000", "They buy something on the first day")}{o.price !== undefined && <>{f("Paid at the start", "down", "$2000", "They pay some of it at the start")}{f("Costs of buying", "fee", "$500", "Buying it has costs")}{f("Yearly rate of the loan", "rate", 0.06, "The loan has interest")}{f("Months of the loan", "term", 60, "Say how long the loan runs")}{f("Change in its value each year", "growth", -0.1, "Its value changes")}{f("Cost of selling it, as a part of the price", "selling", 0.05, "Selling it has a cost")}</>}{f("Upkeep each month", "upkeep", "$100", "It needs upkeep")}</Fold>
      <Fold name="A surprise">{f("The bill", "shock", "$1000", "One bill nobody expected")}{o.shock !== undefined && f("In month", "shockMonth", 3, "Say when")}</Fold>
      {o.view === "worth" && <Maybe label="Look at it after this many months" add="Look at an earlier month" value={o.month} start={12} scenario={BASE} onChange={(month) => set({ month })} />}
      <Last o={o} scenario={BASE} />
    </>
  );
}

const roleHelp = { cost: "Paid and gone: fuel, interest, insurance.", kept: "Paid, but you own something for it.", back: "What it sold for in the end.", wear: "What it lost in value. No bill ever comes for this.", forgone: "What the money would have made elsewhere." } as const;
export function XrayForm({ o, scenario }: { o: ObjOf<"xray">; scenario: string }) {
  const { books, set, say } = useBooks(), x = xrayOf(o, books, scenario);
  return (
    <>
      <SelectField label="Drawn as" value={o.view} options={xrayViews.map((v) => [v, xrayNames[v]] as const)} onChange={(view) => set({ view })} />
      <div data-testid="xray" className={facts}><Fact name="Money handed over">{say(x.outlay)}</Fact>{num(x.kept) !== 0 && <Fact name="Still yours">− {say(x.kept)}</Fact>}{num(x.forgone) !== 0 && <Fact name="Return given up">+ {say(x.forgone)}</Fact>}<Fact name="What it really cost">{say(x.economic)}</Fact>{x.notes.map((n) => <p key={n} role="alert" className={warn}>{n}</p>)}</div>
      <SelectField label="Picture" value={o.art} options={artIds.map((a) => [a, artNames[a]] as const)} onChange={(a) => set({ art: a })} />
      <Rows list={o.items} name={(i) => books.text(i.name, scenario)} add="Add a part" onChange={(items, key) => set({ items }, "items" + (key ?? Math.random()))} make={(id) => ({ id, name: "Another cost", value: "$100", role: "cost" as const })}
        row={(i, put) => <><TextField label="Name" value={i.name} onChange={(name) => put({ name: name.slice(0, 60) })} /><SelectField label="It is" value={i.role} options={roles.map((r) => [r, roleNames[r]] as const)} onChange={(role) => put({ role })} /><p className={note}>{roleHelp[i.role]}</p><BindField label="Amount" name={i.name} value={i.value} scenario={scenario} onChange={(value) => put({ value })} /><Maybe label="How many times" add="It is paid many times" value={i.times} start={12} scenario={scenario} onChange={(times) => put({ times })} /><ColorField label="Colour" value={i.color} onChange={(color) => put({ color })} /></>} />
      <Last o={o} scenario={scenario} />
    </>
  );
}

export function ChoiceForm({ o, scenario }: { o: ObjOf<"choice">; scenario: string }) {
  const { books, set } = useBooks(), best = nextBest(o);
  return (
    <>
      <p className={note}>Put them in order, the best first. What a choice costs is the best thing given up for it, and never all of them together.</p>
      <Rows list={o.options} name={(x) => books.text(x.name, scenario)} add="Add an option" onChange={(options, key) => set({ options: options.slice(0, 8), ...(options.some((x) => x.id === o.chosen) ? {} : { chosen: "" }) }, "options" + (key ?? Math.random()))} make={(id) => ({ id, name: "Another option", says: "", can: true })}
        row={(x, put) => <><TextField label="Name" value={x.name} onChange={(name) => put({ name: name.slice(0, 80) })} /><TextField label="Why, or what it brings" value={x.says} onChange={(says) => put({ says: says.slice(0, 120) })} /><Maybe label="Worth" add="Give it an amount" value={x.value} start="$10" scenario={scenario} onChange={(value) => put({ value })} /><SelectField label="Picture" value={x.prop ?? ""} options={art} onChange={(p) => put({ prop: p || undefined })} /><CheckField label="It could really be done" checked={x.can} onChange={(can) => put({ can })} /></>} />
      <SelectField label="What is chosen" value={o.chosen} options={[["", "Nothing yet"], ...o.options.filter((x) => x.can).map((x) => [x.id, books.text(x.name, scenario)] as const)]} onChange={(chosen) => set({ chosen })} />
      {o.chosen && <p data-testid="given" className={facts}>{best ? <>Given up: <b>{books.text(best.name, scenario)}</b></> : "Nothing else could have been done, so nothing is given up."}</p>}
      <Last o={o} scenario={scenario} />
    </>
  );
}
