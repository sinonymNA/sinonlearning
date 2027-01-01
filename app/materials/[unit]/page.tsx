import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Slides from "@/components/materials/Slides";
import Clips from "@/components/materials/Clips";
import OpenDeck from "@/components/materials/OpenDeck";
import Teacher from "@/components/materials/Teacher";
import { courseOf, extrasOf, nameOf, saveAs, setOf, SETS, sizeOf, unitOf, UNITS } from "@/lib/materials/catalog.mjs";
import { clipsOf } from "@/lib/materials/clips.mjs";
import index from "@/lib/materials/index.json";
import sets from "@/lib/materials/sets.json";

type Kept = { slides: number; lessons: { title: string; page: number }[]; files: Record<string, number>; teach: Record<string, number>; deck?: boolean };
type Props = { params: Promise<{ unit: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => [...UNITS, ...SETS].map((u) => ({ unit: u.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const id = (await params).unit, u = unitOf(id), s = setOf(id); return s ? { title: `${s.name}: ${courseOf(s)!.name} | Sinon Learning`, description: `${s.small}. ${s.ask}` } : u ? { title: `${courseOf(u)!.name} Unit ${u.n}: ${u.name} | Sinon Learning`, description: `Slides and a notes packet. ${u.ask}` } : {}; }
const ROWS: [string, string, string, string[]][] = [
  ["packet", "Notes packet", "20 pages, two for each day", ["docx", "pdf"]],
  ["extra", "Review and extra practice", "To get ready for the test", ["docx", "pdf"]],
  ["slides", "Slides", "Every slide as one file", ["pdf"]],
];

type Set = NonNullable<ReturnType<typeof setOf>>;
type Line = { title: string; what: string; files: string[][] };
const open = sets.open as Record<string, number>, shut = sets.teach as Record<string, number>;
/** One line of files that anybody can take. */
const Lines = ({ rows, set }: { rows: Line[]; set: { name: string } }) => rows.map((r) => (
  <li key={r.title}><div><strong>{r.title}</strong><span>{r.what}</span></div><div className="get">{r.files.map(([f, label]) => <a className="btn" key={f} href={`/materials/x/${f}`} {...(f.endsWith(".pdf") ? { target: "_blank" } : { download: saveAs(set, r, f) })}>{label} <small>{sizeOf(open[f])}</small></a>)}</div></li>));

function SetPage({ s }: { s: Set }) {
  const c = courseOf(s)!, all = SETS.filter((x) => x.course === s.course), at = all.indexOf(s), before = all[at - 1], after = all[at + 1], lessons = (sets.lessons as Record<string, { title: string; page: number }[]>)[s.id];
  const teach = (s.teach as Line[] | undefined)?.map((r) => ({ title: r.title, what: r.what, files: r.files.map(([f, label]) => ({ file: `x-${f}`, name: saveAs(s, r, f), label, size: shut[f] })) }));
  return (
    <div className="study"><div className="plinth"><header className="bar"><Link className="btn plain" href="/materials">All materials</Link></header>
      <section className="head"><p className="over">{c.name} · {s.small}</p><h1>{s.name}</h1><p className="lead">{s.ask}</p></section></div>
      {s.slides ? <Slides src={`/materials/x/${s.slides}`} poster={`/materials/${s.id}.webp`} name={s.name} count={s.count!} lessons={lessons} part={s.part!} keep={`materials:at:${s.id}`} /> : <img className="setpic" src={`/materials/${s.id}.webp`} width={960} height={540} alt="" />}
      <div className={teach ? "both" : "both one"}><div className="files"><h2>To print or save</h2><ul><Lines rows={s.open as Line[]} set={s} /></ul>{s.tip && <p className="tip">{s.tip}</p>}</div>{teach && <Teacher rows={teach} />}</div>
      <nav className="turn" aria-label="Other sets">{before ? <Link href={`/materials/${before.id}`}><small>{c.name}</small>{before.name}</Link> : <span />}{after ? <Link href={`/materials/${after.id}`}><small>{c.name}</small>{after.name}</Link> : <span />}</nav></div>
  );
}

export default async function Page({ params }: Props) {
  const id = (await params).unit, s = setOf(id); if (s) return <SetPage s={s} />;
  const u = unitOf(id); if (!u) notFound();
  const c = courseOf(u)!, k = (index as unknown as Record<string, Kept>)[u.id], at = UNITS.indexOf(u), before = UNITS[at - 1], after = UNITS[at + 1];
  return (
    <div className="study"><div className="plinth"><header className="bar"><Link className="btn plain" href="/materials">All materials</Link></header>
      <section className="head"><p className="over">{c.name} · Unit {u.n}</p><h1>{u.name}</h1><p className="lead">{u.ask}</p></section>
      <img className="piece" src={`/materials/art/${u.id}.webp`} width={640} height={720} alt="" /></div>
      <Slides src={`/materials/${u.id}-slides.pdf`} poster={`/materials/${u.id}.webp`} name={u.name} count={k.slides} lessons={k.lessons} part={u.part ?? c.part} keep={`materials:at:${u.id}`} clips={clipsOf(u.id).map((x, i) => ({ ...x, page: k.lessons[i].page + 1 }))} />
      <div className="both"><div className="files"><h2>To print or save</h2><ul>{k.deck && <li><div><strong>Google Slides</strong><span>{u.whole ? "Words you can edit, without answer slides or notes" : "Words you can edit, without speaker notes"}</span></div><div className="get"><OpenDeck unit={u.id} name={nameOf(u, "slides")} /></div></li>}{ROWS.filter(([kind]) => k.files[`${kind}.pdf`]).map(([kind, title, what, exts]) => (
        <li key={kind}><div><strong>{title}</strong><span>{kind === "packet" && u.packet ? u.packet : what}</span></div><div className="get">{exts.map((ext) => <a className="btn" key={ext} href={`/materials/${u.id}-${kind}.${ext}`} {...(ext === "pdf" ? { target: "_blank" } : { download: `${nameOf(u, kind)}.${ext}` })}>{ext === "pdf" ? "PDF" : "Word"} <small>{sizeOf(k.files[`${kind}.${ext}`])}</small></a>)}</div></li>))}<Lines rows={extrasOf(u.id) as Line[]} set={{ name: `${c.name} Unit ${u.n}` }} /></ul>
        <p className="tip">For Google Docs, get the Word file. For Google Slides, get the Google Slides file. Put it in Drive and open it there.</p></div>
        <Teacher unit={u.id} sizes={k.teach} deck={k.deck} /></div>
      <Clips unit={u.id} />
      <nav className="turn" aria-label="Other units">{before ? <Link href={`/materials/${before.id}`}><small>{courseOf(before)!.name} · Unit {before.n}</small>{before.name}</Link> : <span />}{after ? <Link href={`/materials/${after.id}`}><small>{courseOf(after)!.name} · Unit {after.n}</small>{after.name}</Link> : <span />}</nav></div>
  );
}
