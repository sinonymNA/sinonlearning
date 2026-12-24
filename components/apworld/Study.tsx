import Link from "next/link";
import { UNITS, topicIds, topicName } from "../../lib/apworld/course.mjs";
import { guideOf, topicOf } from "../../lib/apworld/guide.mjs";
import { guideHtml } from "../../lib/apworld/paper.mjs";
import { PrintButton, Reveal, Terms } from "./Bits";

const Bar = ({ unit }: { unit?: number }) => <header className="bar"><Link className="btn plain" href="/apworld">AP World History</Link>{unit ? <Link className="btn plain" href={`/apworld/u${unit}`}>Unit {unit}</Link> : <Link className="btn plain" href="/apworld#units">All units</Link>}</header>;
/** What the printer gets. On the screen it stays hidden. */
const Sheet = ({ topics, units }: { topics: string[]; units: boolean }) => <div className="paper sheet" aria-hidden dangerouslySetInnerHTML={{ __html: guideHtml(topics, units) }} />;

export function UnitPage({ n }: { n: number }) {
  const u = UNITS[n - 1], g = guideOf(n)!, topics = topicIds.filter((t) => +t.split(".")[0] === n), before = UNITS[n - 2], after = UNITS[n];
  return (
    <><div className="study"><Bar />
      <section className="head"><p className="over">Unit {n} · {u.from}–{u.to === 2001 ? "today" : u.to} · {u.weight[0]}–{u.weight[1]}% of the exam</p><h1>{u.name}</h1><p className="lead">{g.big}</p><div className="doors left"><a className="btn" href="#topics">Start with {topics[0]}</a><PrintButton label={`Print the unit (${topics.length + 1} pages)`} name={`AP World Unit ${n} study guide`} /></div></section>
      <section className="topics" id="topics"><h2>Topics</h2><ol>{topics.map((t) => <li key={t}><Link href={`/apworld/${t}`}><b>{t}</b><span><strong>{topicName(t)}</strong><small>{topicOf(t)!.ask}</small></span></Link></li>)}</ol></section>
      <section className="two"><div><h2>Dates to know</h2><ol className="line">{g.years.map((y) => <li key={y.when + y.what}><b>{y.when}</b><span>{y.what}</span></li>)}</ol></div>
        <div><h2>Common mistakes</h2><dl className="wrongs">{g.wrong.map((w) => <div key={w.no}><dt>{w.no}</dt><dd>{w.yes}</dd></div>)}</dl></div></section>
      {g.tables.map((t) => <section className="grid" key={t.title}><h2>{t.title}</h2><div className="wide" tabIndex={0} role="region" aria-label={t.title}><table><thead><tr>{t.head.map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{t.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th scope="row" key={i}>{c}</th>))}</tr>)}</tbody></table></div></section>)}
      <section className="big"><h2>Big questions to argue about</h2><ul>{g.ask.map((a) => <li key={a}>{a}</li>)}</ul></section>
      <nav className="turn" aria-label="Other units">{before ? <Link href={`/apworld/u${n - 1}`}><small>Unit {n - 1}</small>{before.name}</Link> : <span />}{after ? <Link href={`/apworld/u${n + 1}`}><small>Unit {n + 1}</small>{after.name}</Link> : <span />}</nav>
    </div><Sheet topics={topics} units /></>
  );
}

export function TopicPage({ id }: { id: string }) {
  const t = topicOf(id)!, at = topicIds.indexOf(id), before = topicIds[at - 1], after = topicIds[at + 1];
  return (
    <><div className="study"><Bar unit={t.unit} />
      <section className="head"><p className="over">Topic {id} · {t.unitName}</p><h1>{t.name}</h1><p className="lead ink">{t.ask}</p></section>
      <section className="tell"><div>{t.tell.map((p) => <p key={p}>{p}</p>)}</div></section>
      <Terms terms={t.terms} />
      <section className="two"><div><h2>Evidence for an essay</h2><ul>{t.facts.map((f) => <li key={f}>{f}</li>)}</ul></div><div><h2>Watch out</h2><p>{t.watch}</p></div></section>
      <Reveal ask={t.quick!.ask} answer={t.quick!.answer} />
      <section className="doors left end"><PrintButton label="Print this page" name={`AP World ${id} ${t.name}`} /></section>
      <nav className="turn" aria-label="Other topics">{before ? <Link href={`/apworld/${before}`}><small>{before}</small>{topicName(before)}</Link> : <span />}{after ? <Link href={`/apworld/${after}`}><small>{after}</small>{topicName(after)}</Link> : <span />}</nav>
    </div><Sheet topics={[id]} units={false} /></>
  );
}
