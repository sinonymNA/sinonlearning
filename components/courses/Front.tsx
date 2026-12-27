"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { COURSE, STEPS } from "@/lib/courses/catalog.mjs";
import { blank, done, load, next } from "@/lib/courses/mine.mjs";
import { useSea } from "./useSea";

const WEEK = "/courses/money/bubbles";
export default function Front() {
  const { root, pop } = useSea<HTMLDivElement>(), [mine, setMine] = useState(blank);
  useEffect(() => { const t = setTimeout(() => setMine(load()), 0); return () => clearTimeout(t); }, []);
  const been = mine.seen.length > 0 || mine.at > 0 || Object.values(done(mine)).some(Boolean), left = next(mine), step = STEPS.find((s) => s.id === left);
  return (
    <div ref={root} className="cs">
      <header className="bar"><Link href="/" className="plain">Sinon Learning</Link><Link href={WEEK} className="plain">{been ? "Keep going" : "Start"}</Link></header>
      <section className="hero">
        <div className="say">
          <h1>The wild history of <em>money.</em></h1>
          <p className="lead">A free course for anybody who&apos;s curious. Watch a short lecture, read real documents, try it yourself, and see how much you got.</p>
          <p className="go"><Link href={WEEK} className="btn">{been ? "Keep going" : "Start with bubbles"}</Link><a href="#weeks" className="plain">See all 12 weeks</a></p>
        </div>
        <button type="button" className="disc" data-o="bubble" data-r="6,0,0" onClick={() => pop.current()} aria-label="Pop the bubble" />
        <span className="slot s-coins" data-o="coins" data-r="8,-18,0" /><span className="slot s-apple" data-o="apple" data-r="10,20,-10" /><span className="slot s-ship" data-o="ship" data-r="6,-24,0" />
      </section>
      <section className="zone violet" data-sea="dawn">
        <h2>Every week works the same way.</h2>
        <ol className="ways">{STEPS.map((s, i) => <li key={s.id}><b aria-hidden="true">{i + 1}</b><h3>{s.name}</h3><p>{s.about}</p></li>)}</ol>
      </section>
      <section className="zone night" data-sea="night" id="weeks">
        <h2>{COURSE.title}</h2>
        <p className="lead">Twelve weeks. Week 7 is open now, and the rest are on the way.</p>
        <Link href={WEEK} className="now">
          <Image src="/courses/bubbles/cover.webp" alt="A clay tulip and a clay house, balanced on a wooden plank" width={1280} height={720} priority={false} />
          <span className="tell"><small>Week 7 {been ? (left ? `· next: ${step?.name.toLowerCase()}` : "· finished") : "· open now"}</small><strong>Bubbles</strong><span>Why smart people pay crazy prices, from a flower that cost as much as a house to the day Isaac Newton lost a fortune.</span><span className="btn">{been ? "Keep going" : "Start the week"}</span></span>
        </Link>
        <ol className="weeks">{COURSE.weeks.map((w) => <li key={w.n} className={w.ready ? "open" : ""}><b>{w.n}</b><span><strong>{w.ready ? <Link href={WEEK}>{w.name}</Link> : w.name}</strong><small>{w.about}</small></span></li>)}</ol>
      </section>
      <section className="zone gold" data-sea="gold">
        <div className="two">
          <h2>Is this a real college class?</h2>
          <div className="plainly">
            <p>The ideas are the ones you&apos;d meet in a college history or economics class. You won&apos;t get credit, a grade or a certificate.</p>
            <p>It&apos;s free, there&apos;s nothing to sign up for, and your progress stays on your own device. The videos are read by a computer voice. Every week lists the historians it leans on, and tells you when they disagree.</p>
          </div>
        </div>
        <span className="slot s-apple2" data-o="apple" data-r="14,-20,12" /><span className="slot s-share" data-o="share" data-r="-8,24,-10" />
      </section>
      <footer className="zone paper" data-sea="paper"><p><Link href="/" className="plain">Sinon Learning</Link><Link href="/materials" className="plain">Slides and notes for class</Link></p></footer>
    </div>
  );
}
