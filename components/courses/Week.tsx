"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { READING, TASK, WORDS } from "@/lib/courses/bubbles/read.mjs";
import { STEPS } from "@/lib/courses/catalog.mjs";
import { blank, done, load, save } from "@/lib/courses/mine.mjs";
import Game from "./Game";
import Player from "./Player";
import Quiz from "./Quiz";
import { useSea } from "./useSea";

export type Mine = { part: number; at: number; seen: number[]; votes: Record<string, number>; read: boolean; game: number | null; letter: string; check: number | null };
const F = "/courses/bubbles/", FILES = [["The slides", "bubbles-slides.pdf", "PDF"], ["Notes to fill in", "bubbles-notes.pdf", "PDF"], ["Notes for Google Docs", "bubbles-notes.docx", "Word"], ["Notes, filled in", "bubbles-notes-filled.pdf", "PDF"]];
export default function Week({ script }: { script: string[][] }) {
  const { root, pop } = useSea<HTMLDivElement>(), [mine, setMine] = useState<Mine | null>(null), now = useRef<Mine>(blank() as Mine);
  useEffect(() => { const t = setTimeout(() => { now.current = load() as Mine; setMine(now.current); }, 0); return () => clearTimeout(t); }, []);
  const change = useCallback((p: Partial<Mine>) => { now.current = { ...now.current, ...p }; save(now.current); setMine(now.current); }, []);
  const m = mine ?? (blank() as Mine), ok = done(m) as Record<string, boolean>, all = Object.values(ok).every(Boolean), words = m.letter.trim() ? m.letter.trim().split(/\s+/).length : 0;
  const print = () => { document.body.classList.add("only-letter"); const back = () => { document.body.classList.remove("only-letter"); removeEventListener("afterprint", back); }; addEventListener("afterprint", back); window.print(); setTimeout(back, 60000); };
  return (
    <div ref={root} className="cs week">
      <header className="bar"><Link href="/courses" className="plain">Money: A World History</Link></header>
      <section className="hero small">
        <div className="say"><p className="kick">Week 7</p><h1><em>Bubbles</em></h1><p className="lead">Why do smart people keep paying crazy prices? You have a flower, a genius and a crash to figure it out.</p></div>
        <button type="button" className="disc" data-o="bubble" data-r="6,0,0" onClick={() => pop.current()} aria-label="Pop the bubble" /><span className="slot w-coins" data-o="coins" data-r="8,-18,0" /><span className="slot w-ship" data-o="ship" data-r="6,-24,0" />
      </section>
      <nav className="steps" aria-label="The four steps"><ol>{STEPS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className={ok[s.id] ? "ok" : ""}><b aria-hidden="true">{ok[s.id] ? "✓" : i + 1}</b>{s.name}</a></li>)}</ol></nav>
      <section className="zone night" data-sea="night" id="watch">
        <h2>Watch</h2>
        {mine ? <Player mine={m} change={change} script={script} /> : <div className="player"><div className="screen" /></div>}
        <div className="papers"><h3>Take notes while you watch</h3><ul>{FILES.map(([n, f, k]) => <li key={f}><a href={F + f} download>{n}<small>{k}</small></a></li>)}</ul></div>
      </section>
      <section className="zone paper" data-sea="paper" id="read">
        <h2>Read</h2>
        <article>
          {READING.map((r) => <div key={r.h} className="bit"><h3>{r.h}</h3>{r.p.map((t) => <p key={t}>{t}</p>)}
            {r.doc && <figure><figcaption>{r.doc.name}</figcaption>{r.doc.img ? <Image src={r.doc.img} alt={r.doc.alt} width={1000} height={800} sizes="(max-width:900px) 92vw, 760px" /> : <blockquote>“{r.doc.quote}”</blockquote>}<small>{r.doc.by}</small><details><summary>{r.doc.ask}</summary><p>{r.doc.ans}</p></details></figure>}</div>)}
          <div className="bit"><h3>Words to know</h3><dl>{WORDS.map(([w, d]) => <div key={w}><dt>{w}</dt><dd>{d}</dd></div>)}</dl></div>
          <p className="go">{m.read ? <a className="btn" href="#do">Now try it</a> : <button type="button" className="btn" onClick={() => change({ read: true })}>I read it</button>}</p>
        </article>
      </section>
      <section className="zone gold" data-sea="gold" id="do">
        <h2>Can you beat Isaac Newton?</h2>
        <p className="lead">It&apos;s January 1720 and you have £500. You can&apos;t see what comes next, and neither could he.</p>
        <Game onEnd={(end) => change({ game: end })} />
        <div className="letter">
          <h3>{TASK.title}</h3><p>{TASK.text}</p><ul>{TASK.must.map((t) => <li key={t}>{t}</li>)}</ul>
          <label htmlFor="letter">Your letter</label><textarea id="letter" rows={9} maxLength={8000} value={m.letter} placeholder="Dear…" onChange={(e) => change({ letter: e.target.value })} />
          <p className="go"><button type="button" className="btn" disabled={words < 1} onClick={print}>Print it</button><span>{words < 40 ? `${words} words. Aim for at least 40.` : `${words} words. Saved on this device.`}</span></p>
          <div className="sheet" aria-hidden="true"><h1>The warning</h1><p>{m.letter}</p></div>
        </div>
      </section>
      <section className="zone violet" data-sea="violet" id="check">
        <h2>Check yourself</h2>
        <Quiz best={m.check} onEnd={(n) => change({ check: Math.max(n, now.current.check ?? 0) })} />
        {all && <p className="lead done" role="status">You finished the week. Next up is Slavery and capital, and it&apos;s on the way.</p>}
      </section>
      <footer className="zone paper" data-sea="paper">
        <details><summary>Where this comes from</summary><ul>
          <li>Anne Goldgar, <cite>Tulipmania</cite> (2007), and <a href="https://www.smithsonianmag.com/history/there-never-was-a-real-tulip-fever-180964915/">an interview about it in Smithsonian magazine</a></li>
          <li>Andrew Odlyzko, <a href="https://physicstoday.aip.org/features/isaac-newton-and-the-perils-of-the-financial-south-sea">“Isaac Newton and the perils of the financial South Sea”</a>, Physics Today</li>
          <li>Helen Paul, <a href="https://www.southampton.ac.uk/economics/research/discussion_papers/year/2009/0924_the_south_sea_company_s_slaving_activities.page">“The South Sea Company&apos;s slaving activities”</a></li>
          <li>New York Fed, <a href="https://libertystreeteconomics.newyorkfed.org/2013/11/crisis-chronicles-the-south-sea-bubble-of-1720repackaging-debt-and-the-current-reach-for-yield/">“The South Sea Bubble of 1720”</a></li>
          <li>Smith, Suchanek and Williams, <a href="https://econometricsociety.org/publications/econometrica/1988/09/01/bubbles-crashes-and-endogenous-expectations-experimental-spot">“Bubbles, crashes, and endogenous expectations”</a>, 1988</li>
          <li><a href="https://www.federalreservehistory.org/essays/stock-market-crash-of-1929">Federal Reserve History on 1929</a> and <a href="https://www.npr.org/sections/money/2013/11/15/245251539/whats-a-bubble">NPR on Shiller and Fama</a></li>
          <li>Pictures: The Metropolitan Museum of Art (public domain) and the Library of Congress. Voice in the videos: Kokoro, a computer voice.</li></ul></details>
        <p><Link href="/courses" className="plain">All 12 weeks</Link><Link href="/" className="plain">Sinon Learning</Link></p>
      </footer>
    </div>
  );
}
