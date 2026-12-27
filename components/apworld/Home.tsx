"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { DISCLAIMER, UNITS } from "../../lib/apworld/course.mjs";

type Stage = { turn: (at: number[] | null) => void; end: () => void };
/** Where the globe turns for each unit: longitude and latitude. */
const PLACE = [[104, 32], [76, 14], [48, 34], [-42, 14], [-20, 40], [20, 4], [24, 46], [104, 16], [-96, 26]];

/** The front door. stage.js moves the objects; the boxes marked data-o say where they go. */
export default function Home() {
  const root = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), turn = (n: number | null) => stage.current?.turn(n === null ? null : PLACE[n - 1]);
  useEffect(() => { let gone = false; const el = root.current!; import("./stage.js").then((m) => { if (!gone) stage.current = m.stage(el); }).catch(() => el.classList.add("flat")); return () => { gone = true; stage.current?.end(); stage.current = null; }; }, []);
  // The unit in the middle of the window is the one the globe shows, so that it works without a mouse.
  useEffect(() => {
    const rows = [...root.current!.querySelectorAll<HTMLElement>(".units a")], eye = new IntersectionObserver((seen) => { for (const s of seen) { s.target.classList.toggle("now", s.isIntersecting); if (s.isIntersecting) stage.current?.turn(PLACE[+(s.target as HTMLElement).dataset.n! - 1]); } }, { rootMargin: "-46% 0px -46% 0px" });
    const hero = new IntersectionObserver(([s]) => { if (s.isIntersecting) stage.current?.turn(null); }, { threshold: 0.3 }); rows.forEach((r) => eye.observe(r)); hero.observe(root.current!.querySelector(".hero")!); return () => { eye.disconnect(); hero.disconnect(); };
  }, []);
  return (
    <div ref={root}>
      <header className="bar up"><strong>AP World History</strong><Link className="btn plain" href="/apworld/print">Print room</Link></header>
      <section className="hero"><div className="up"><h1>The whole world, ready to print</h1><p className="lead" style={{ marginInline: "auto" }}>Study guides for all nine units, and 1,000 questions anyone can turn into a practice test in one minute.</p>
        <div className="doors"><a className="btn" href="#units">Study a unit</a><Link className="btn second" href="/apworld/print">Print for class</Link></div></div>
        <div className="slot disc" data-o="globe" data-r="6,0,0" role="img" aria-label="A desk globe" /><div className="slot watch" data-o="vase" data-r="8,20,-6" /><div className="slot tape" data-o="compass" data-r="-18,-26,8" /><div className="slot phone" data-o="pencil" data-r="6,20,0" /><div className="slot cone" data-o="packet" data-r="-14,-24,8" /></section>

      <section className="course" id="units" data-stick><div className="up words"><h2>Nine units, from 1200 to today</h2>
        <ol className="units">{UNITS.map((u) => <li key={u.n}><Link href={`/apworld/u${u.n}`} data-n={u.n} onPointerEnter={(e) => e.pointerType === "mouse" && turn(u.n)} onFocus={() => turn(u.n)}><b>{u.n}</b><span><strong>{u.name}</strong><small>{u.from}–{u.to === 2001 ? "today" : u.to} · {u.topics.length} topics · {u.weight[0]}–{u.weight[1]}% of the exam</small></span></Link></li>)}</ol></div>
        <div className="beside"><div className="slot" data-o="globe" data-r="6,0,0" /></div></section>

      <section className="look"><h2 className="up">What is in the print room</h2>
        <div className="four"><article><div className="slot" data-o="packet" data-r="-14,24,-5" /><h3 className="up">1,000 questions</h3><p className="up">In sets of three or four on a source, the way the exam asks them. Every answer says why it is right or wrong.</p></article>
          <article><div className="slot" data-o="pencil" data-r="4,-16,0" /><h3 className="up">Real writing practice</h3><p className="up">108 short answers, 108 long essays and 22 document questions, each with a rubric and sample answers.</p></article>
          <article><div className="slot" data-o="vase" data-r="8,-24,5" /><h3 className="up">Real sources</h3><p className="up">Letters, laws, maps and art from the time, with hard words explained under each one.</p></article>
          <article><div className="slot" data-o="compass" data-r="-16,22,-6" /><h3 className="up">Two versions and a key</h3><p className="up">Versions A and B, an answer sheet, and a key that only teachers can open.</p></article></div></section>

      <section className="film ap"><div className="up"><h2>One minute to a finished test</h2><p className="lead ink">Pick the units, say how many questions of each kind, and press print. Anyone can print. The answer key opens with the teacher words, so students can practise without seeing the answers.</p><div className="doors left"><Link className="btn second" href="/apworld/print">Open the print room</Link></div></div>
        <div className="note up"><p>Every quotation was copied from its source, and the source is named under it. Passages in the style of a modern historian were written for this course and say so.</p><p>{DISCLAIMER}</p></div></section>
    </div>
  );
}
