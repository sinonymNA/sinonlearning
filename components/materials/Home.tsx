"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { COURSES, SETS, UNITS } from "../../lib/materials/catalog.mjs";
import index from "../../lib/materials/index.json";

type Index = Record<string, { slides: number }>;
const of = (course: string) => UNITS.filter((u) => u.course === course);

/** The front door. The objects are drawn into the boxes marked data-o (components/materials/objects.js). */
export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { let gone = false, end = () => {}; const el = root.current!; Promise.all([import("../apworld/stage.js"), import("./objects.js")]).then(([s, o]) => { if (!gone) end = s.stage(el, o.objects).end; }).catch(() => el.classList.add("flat")); return () => { gone = true; end(); }; }, []);
  const card = (u: (typeof UNITS)[number]) => (
    <li key={u.id}><Link href={`/materials/${u.id}`}><img src={`/materials/${u.id}.webp`} width={960} height={540} alt="" loading="lazy" /><small>Unit {u.n} · {(index as Index)[u.id].slides} slides</small><strong>{u.name}</strong><span>{u.ask}</span></Link></li>
  );
  const sets = (course: string) => SETS.filter((s) => s.course === course).map((s) => <li key={s.id}><Link href={`/materials/${s.id}`}><img src={`/materials/${s.id}.webp`} width={960} height={540} alt="" loading="lazy" /><small>{s.small}</small><strong>{s.name}</strong><span>{s.ask}</span></Link></li>);
  return (
    <div ref={root}>
      <section className="hero"><div className="up"><h1>Everything for class</h1><p className="lead" style={{ marginInline: "auto" }}>Slides to show and pages to print, for {COURSES[0].name.toLowerCase()} and {COURSES[1].name}.</p>
        <div className="doors"><a className="btn" href="#econ">Economics</a><a className="btn second" href="#apwh">AP World</a></div></div>
        <div className="slot disc" data-o="binder" data-r="6,-20,-3" role="img" aria-label="A ring binder" /><div className="slot watch" data-o="donut" data-r="-24,20,0" /><div className="slot tape" data-o="globe" data-r="6,0,0" /><div className="slot phone" data-o="coins" data-r="8,-16,0" /><div className="slot cone" data-o="pencil" data-r="6,20,0" /></section>

      <section className="shelf" id="econ"><div className="top"><h2 className="up">Economics</h2><div className="slot" data-o="donut" data-r="-28,-24,8" /><div className="slot" data-o="coins" data-r="8,14,0" /></div>
        <ul className="covers up">{of("econ").map(card)}{sets("econ")}
          <li><Link href="/econ/print"><img src="/materials/econ-room.webp" width={960} height={540} alt="" loading="lazy" /><small>560 questions</small><strong>Print room</strong><span>Make a quiz or a practice final, with matching, sorting and graphs.</span></Link></li></ul></section>

      <section className="shelf sea" id="apwh"><div className="top"><h2 className="up">AP World History</h2><div className="slot" data-o="globe" data-r="6,0,0" /><div className="slot" data-o="pencil" data-r="4,-16,0" /></div>
        <ul className="covers up">{of("apwh").map(card)}</ul>
        <h3 className="any up">For any unit</h3><ul className="covers up">{sets("apwh")}
          <li><Link href="/apworld"><img src="/materials/guides.webp" width={960} height={540} alt="" loading="lazy" /><small>All nine units</small><strong>Study guides</strong><span>Two pages for every topic, to read or to print.</span></Link></li>
          <li><Link href="/apworld/print"><img src="/materials/room.webp" width={960} height={540} alt="" loading="lazy" /><small>1,000 questions</small><strong>Print room</strong><span>Make a test in a minute, with short answers and essays.</span></Link></li></ul></section>
    </div>
  );
}
