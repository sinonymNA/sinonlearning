import Link from "next/link";
import { UNITS, topicIds, topicName } from "../../lib/apworld/course.mjs";
import { guideOf, topicOf } from "../../lib/apworld/guide.mjs";
import { ART } from "../../lib/apworld/art.mjs";
import { guideHtml } from "../../lib/apworld/paper.mjs";
import { PICTURES } from "../../lib/apworld/pictures.mjs";
import { PdfButton, Practice, PrintButton, ShortAnswer, Terms } from "./Bits";

const Bar = ({ unit }: { unit?: number }) => <header className="bar"><Link className="btn plain" href="/apworld">AP World History</Link>{unit ? <Link className="btn plain" href={`/apworld/u${unit}`}>Unit {unit}</Link> : <Link className="btn plain" href="/apworld#units">All units</Link>}</header>;
/** What the printer gets. On the screen it stays hidden. */
const Sheet = ({ topics, units }: { topics: string[]; units: boolean }) => <div className="paper sheet" aria-hidden dangerouslySetInnerHTML={{ __html: guideHtml(topics, units) }} />;

type Shown = { src: string; w: number; h: number; alt: string };
/* The files are small and made for this page and the paper alike, so nothing resizes them again. */
// eslint-disable-next-line @next/next/no-img-element
const Img = ({ of, alt = of.alt, lazy }: { of: Shown; alt?: string; lazy?: boolean }) => <img src={of.src} width={of.w} height={of.h} alt={alt} loading={lazy ? "lazy" : undefined} decoding="async" />;
const Rows = ({ of, name }: { of: { head: string[]; rows: string[][] }; name: string }) => <div className="wide" tabIndex={0} role="region" aria-label={name}><table><thead><tr>{of.head.map((h, i) => <th scope="col" key={i}>{h}</th>)}</tr></thead><tbody>{of.rows.map((x) => <tr key={x[0]}>{x.map((c, i) => (i ? <td key={i}>{c}</td> : <th scope="row" key={i}>{c}</th>))}</tr>)}</tbody></table></div>;

/** A story, with each new word in bold where it is explained. */
const Told = ({ of }: { of: string }) => <>{of.split("*").map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))}</>;

export function UnitPage({ n }: { n: number }) {
  const u = UNITS[n - 1], g = guideOf(n)!, topics = topicIds.filter((t) => +t.split(".")[0] === n), before = UNITS[n - 2], after = UNITS[n];
  return (
    <><div className="study"><Bar />
      <section className="head"><p className="over">Unit {n} · {u.from}–{u.to === 2001 ? "today" : u.to} · {u.weight[0]}–{u.weight[1]}% of the exam</p><h1>{u.name}</h1><p className="lead">{g.big}</p><div className="doors left"><a className="btn" href="#topics">Start with {topics[0]}</a><PrintButton label={`Print the unit (${topics.length * 2 + 1} pages)`} name={`AP World Unit ${n} study guide`} /><PdfButton topics={topics} covers name={`AP World Unit ${n} study guide`} /></div></section>
      <section className="topics" id="topics"><h2>Topics</h2><ol>{topics.map((t) => <li key={t}><Link href={`/apworld/${t}`}><Img of={PICTURES[t]} alt="" lazy /><b>{t}</b><span><strong>{topicName(t)}</strong><small>{topicOf(t)!.ask}</small></span></Link></li>)}</ol></section>
      <section className="two"><div><h2>Dates to know</h2><ol className="line">{g.years.map((y) => <li key={y.when + y.what}><b>{y.when}</b><span>{y.what}</span></li>)}</ol></div>
        <div><h2>Common mistakes</h2><dl className="wrongs">{g.wrong.map((w) => <div key={w.no}><dt>{w.no}</dt><dd>{w.yes}</dd></div>)}</dl></div></section>
      {g.tables.map((t) => <section className="grid" key={t.title}><h2>{t.title}</h2><Rows of={t} name={t.title} /></section>)}
      <section className="argue"><h2>Big questions to argue about</h2><ul>{g.ask.map((a) => <li key={a}>{a}</li>)}</ul></section>
      <nav className="turn" aria-label="Other units">{before ? <Link href={`/apworld/u${n - 1}`}><small>Unit {n - 1}</small>{before.name}</Link> : <span />}{after ? <Link href={`/apworld/u${n + 1}`}><small>Unit {n + 1}</small>{after.name}</Link> : <span />}</nav>
    </div><Sheet topics={topics} units /></>
  );
}

export function TopicPage({ id }: { id: string }) {
  const t = topicOf(id)!, at = topicIds.indexOf(id), before = topicIds[at - 1], after = topicIds[at + 1], pic = PICTURES[id], name = `AP World ${id} ${t.name}`;
  return (
    <><div className="study"><Bar unit={t.unit} />
      <section className="head"><p className="over">Topic {id} · {t.unitName}</p><h1>{t.name}</h1><p className="lead ink">{t.ask}</p><div className="doors left"><a className="btn" href="#practice">Practice questions</a><PrintButton label="Print (2 pages)" name={name} /><PdfButton topics={[id]} covers={false} name={name} /></div></section>
      <section className="story"><div className="tell"><p className="opening"><Told of={t.open} /></p>{t.tell.map((x) => <div key={x.head}><h2>{x.head}</h2><p><Told of={x.text} /></p></div>)}</div>
        <figure className="shot"><Img of={pic} /><figcaption>{t.pic.caption}</figcaption><p className="closely"><b>Look closely</b> {t.pic.look}</p><small>{pic.credit}</small></figure></section>
      <section><div className="inshort"><h2>In short</h2><p>{t.short}</p></div></section>
      <section className="where"><div className="art"><h2>{t.art.title}</h2><figure><Img of={ART[id]} lazy />{(t.art.from || t.art.spec?.includes("fill=")) && <figcaption>{t.art.from ?? "Borders are simplified."}</figcaption>}</figure></div>
        <div><h2>Dates to know</h2><ol className="line">{t.times.map((y) => <li key={y.when + y.what}><b>{y.when}</b><span>{y.what}</span></li>)}</ol></div></section>
      <Terms terms={t.terms} />
      <section className="grid"><h2>{t.sort.title}</h2><Rows of={t.sort} name={t.sort.title} /></section>
      <section className="two"><div><h2>Evidence for an essay</h2><ul>{t.facts.map((f) => <li key={f}>{f}</li>)}</ul></div><div><h2>Watch out</h2><p>{t.watch}</p></div></section>
      <Practice questions={t.mc} />
      <ShortAnswer lead={t.sa.lead} parts={t.sa.parts} />
      <section className="doors left end"><PrintButton label="Print this topic (2 pages)" name={name} /></section>
      <nav className="turn" aria-label="Other topics">{before ? <Link href={`/apworld/${before}`}><small>{before}</small>{topicName(before)}</Link> : <span />}{after ? <Link href={`/apworld/${after}`}><small>{after}</small>{topicName(after)}</Link> : <span />}</nav>
    </div><Sheet topics={[id]} units={false} /></>
  );
}
