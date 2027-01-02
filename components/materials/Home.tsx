"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { COURSES, SETS, UNITS } from "../../lib/materials/catalog.mjs";
import index from "../../lib/materials/index.json";
import { NAMES, PLACES } from "./pieces.mjs";

type Index = Record<string, { slides: number }>;
const of = (course: string) => UNITS.filter((u) => u.course === course);
const HINT = "Drag a piece to turn it";

/** A light that follows the hand across a display case. */
const shine = (e: PointerEvent<HTMLAnchorElement>) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--x", `${((e.clientX - b.left) / b.width) * 100}%`); e.currentTarget.style.setProperty("--y", `${((e.clientY - b.top) / b.height) * 100}%`); };

/** The front door: a museum at night. The live case is components/materials/gallery.js; each unit stands in its own case with a wall label. */
export default function Home() {
  const stage = useRef<HTMLDivElement>(null), tag = useRef<HTMLParagraphElement>(null);
  useEffect(() => { let gone = false, end = () => {}; const el = stage.current!, say = (name: string) => { if (tag.current) tag.current.textContent = `${name} · ${HINT.toLowerCase()}`; }; import("./gallery.js").then((g) => { if (!gone) end = g.openCase(el, { onName: say }).end; }).catch(() => {}); return () => { gone = true; end(); }; }, []);
  const card = (u: (typeof UNITS)[number]) => (
    <li key={u.id}><Link className="case" href={`/materials/${u.id}`} onPointerMove={shine}><span className="glass"><img src={`/materials/art/${u.id}.webp`} width={640} height={720} alt="" loading="lazy" /></span><span className="plaque"><small>Unit {u.n} · {(index as Index)[u.id].slides} slides</small><strong>{u.name}</strong><em>{u.ask}</em></span></Link></li>
  );
  const print = (href: string, pic: string, small: string, name: string, ask: string) => <li key={href}><Link href={href}><span className="frame"><img src={`/materials/${pic}.webp`} width={960} height={540} alt="" loading="lazy" /></span><span className="plaque"><small>{small}</small><strong>{name}</strong><em>{ask}</em></span></Link></li>;
  const sets = (course: string) => SETS.filter((s) => s.course === course).map((s) => print(`/materials/${s.id}`, s.id, s.small, s.name, s.ask));
  return (
    <>
      <section className="hall">
        <div className="words"><p className="over">Sinon Learning</p><h1>Everything for class</h1><p className="lead">Slides to show and pages to print, for {COURSES[0].name} and {COURSES[1].name}.</p>
          <nav aria-label="Courses"><a href="#econ"><small>Gallery I</small>Economics</a><a href="#apwh"><small>Gallery II</small>AP World</a></nav></div>
        <div ref={stage} className="stage" role="img" aria-label={`Floating in a lit case: ${PLACES.map((p) => NAMES[p.id as keyof typeof NAMES].toLowerCase()).join(", ")}`}>
          {PLACES.map((p) => <img key={p.id} data-piece={p.id} src={`/materials/art/piece-${p.id}.webp`} width={600} height={600} alt="" style={{ "--x": p.wide[0], "--y": p.wide[1], "--s": p.wide[2], "--tx": p.tall[0], "--ty": p.tall[1], "--ts": p.tall[2] } as CSSProperties} />)}
          <p ref={tag} className="tag" aria-hidden="true">{HINT}</p></div>
      </section>

      <section className="gallery" id="econ"><header><p className="over">Gallery I</p><h2>Economics &amp; Personal Finance</h2></header>
        <ul className="covers cases">{of("econ").map(card)}</ul>
        <h3>For any unit</h3><ul className="covers prints">{sets("econ")}{print("/econ/print", "econ-room", "560 questions", "Print room", "Make a quiz or a practice final, with matching, sorting and graphs.")}{print("/signhere", "signhere", "Game", "Sign Here", "Students buy a used car using real dealer and loan forms.")}{print("/signhere/taxes", "taxday", "Game", "Tax Day", "Students fill out a W-4 and a 1040 for a made-up worker, then choose how to file.")}{print("/signhere/college", "sg-college", "Game", "College Offers", "Students fill out a FAFSA and find out what three colleges really cost.")}{print("/signhere/card", "sg-card", "Game", "Credit Card", "Students buy one thing with a card and open the bills for a year.")}{print("/signhere/job", "sg-job", "Game", "First Job", "Students compare two offers and do the paperwork for the first day.")}{print("/signhere/apartment", "sg-apartment", "Game", "First Apartment", "Students read a lease, move in, and try to get the deposit back.")}{print("/signhere/life", "sg-life", "Game, two hours", "One Life", "Students sign all six for the same person, and see where she is at 25.")}</ul></section>

      <section className="gallery" id="apwh"><header><p className="over">Gallery II</p><h2>AP World History</h2></header>
        <ul className="covers cases five">{of("apwh").map(card)}</ul>
        <h3>For any unit</h3><ul className="covers prints">{sets("apwh")}{print("/apworld", "guides", "All nine units", "Study guides", "Two pages for every topic, to read or to print.")}{print("/apworld/print", "room", "1,000 questions", "Print room", "Make a test in a minute, with short answers and essays.")}</ul></section>

      <footer>The objects are 3D scans from <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a>, free for anybody to use. They are modern scans, not museum artifacts.</footer>
    </>
  );
}
