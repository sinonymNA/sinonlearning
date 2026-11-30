"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/immutability, react-hooks/refs */
import { useEffect, useRef } from "react";
import Figure from "@/components/finalreview/Figure";
import { usePrefs, sfx } from "../prefs";
import { CHECK, CountUp, CROWN, LETTERS, Penny, SHAPES as SHAPE_ROWS, Sprite, StageSlam, STAR, Typewriter, burstFromElement, type Mood } from "./pixel";

/* eslint-disable @typescript-eslint/no-explicit-any */
const STAGES = [["ido", "I DO"], ["we", "WE DO"], ["you", "YOU DO"]] as const;
const ORDER: Record<string, number> = { ido: 0, we: 1, you: 2, wrap: 3 };

export function Twinkles({ n = 14 }: { n?: number }) {
  const spots = useRef(Array.from({ length: n }, (_, i) => ({ l: (i * 37 + 11) % 97, t: (i * 53 + 7) % 91, d: (i % 7) * 0.45 })));
  return <div className="pp-twinkle" aria-hidden>{spots.current.map((s, i) => <i key={i} style={{ left: `${s.l}%`, top: `${s.t}%`, animationDelay: `${s.d}s` }} />)}</div>;
}

export function ChoiceTile({ i }: { i: number }) {
  return <span className="k"><Sprite rows={SHAPE_ROWS[i]} px={3} /><span>{LETTERS[i]}</span></span>;
}

/** Title row with the three stage pips ("I DO / WE DO / YOU DO"). */
export function StageHead({ g }: { g: any }) {
  const at = ORDER[g.phase] ?? 0;
  return (
    <div className="pp-head">
      <div>
        <div className="pp-count">CONCEPT {g.ci + 1} OF {g.n}</div>
        <h1 className="pp-title" style={{ margin: ".3em 0 0" }}>{g.concept?.title}</h1>
        {g.concept?.unit ? <div className="pp-unit">{g.concept.unit}</div> : null}
      </div>
      <div className="pp-pips" aria-label="Stage">{STAGES.map(([k, label], i) => <span key={k} className={`pp-pip ${i === at ? "on" : i < at ? "done" : ""}`} aria-current={i === at ? "step" : undefined}>{i < at ? "✓ " : ""}{label}</span>)}</div>
    </div>
  );
}

// ======================= I DO =======================
function pageOf(shown: any[]) {
  const k = shown[shown.length - 1]?.k;
  return k === "idea" ? "idea" : k === "story" ? "story" : k === "approach" ? "approach" : "worked";
}
export function IdoBoard({ g, compact = false }: { g: any; compact?: boolean }) {
  const shown: any[] = g.ido.shown, page = pageOf(shown), last = shown[shown.length - 1];
  const find = (k: string) => shown.find((s) => s.k === k);
  const key = shown.length;
  useEffect(() => { sfx("pop"); }, [key]);
  if (page === "idea") {
    return (
      <div className="pp-ido">
        <div className="pp-say">
          <Penny px={compact ? 5 : 8} mood="wow" className="pp-penny" />
          <div className="pp-card pp-bubble" key={key}><span className="pp-label pink">TODAY&apos;S IDEA</span><p className="pp-big" style={{ margin: ".6em 0 0" }}><Typewriter text={find("idea").text} /></p></div>
        </div>
        {g.ido.fig ? <div className="pp-card"><Figure fig={g.ido.fig} /></div> : null}
      </div>
    );
  }
  if (page === "story") {
    const s = find("story");
    return (
      <div className="pp-ido"><div className="pp-card yellow pp-slamin" key={key}><span className="pp-label">STORY TIME</span><h2 className="pp-title" style={{ color: "var(--ink)", textShadow: "none", margin: ".7em 0 .4em" }}>{s.title}</h2><p className="pp-text" style={{ margin: 0 }}><Typewriter text={s.text} speed={14} /></p></div></div>
    );
  }
  if (page === "approach") {
    const steps = shown.filter((s) => s.k === "approach"), total = 3;
    return (
      <div className="pp-ido">
        <div><span className="pp-label cyan">HOW I THINK IT THROUGH</span></div>
        <div className="pp-signs">
          {Array.from({ length: total }, (_, n) => { const s = steps.find((x) => x.n === n); const newest = s && last.k === "approach" && last.n === n; return s
            ? <div key={n} className={`pp-sign ${newest ? "pp-slamin" : ""}`}><span className="pp-num">{n + 1}</span><div className="pp-card"><span className="pp-text">{newest ? <Typewriter text={s.text} speed={14} /> : s.text}</span></div></div>
            : <div key={n} className="pp-sign ghost"><span className="pp-num">?</span><div className="pp-card"><span className="pp-text">. . .</span></div></div>; })}
        </div>
      </div>
    );
  }
  const problem = find("problem"), work = shown.filter((s) => s.k === "work"), answer = find("answer");
  return (
    <div className="pp-ido">
      <div className="pp-work">
        <div style={{ display: "grid", gap: "1em" }}>
          <div className="pp-card dark pp-slamin"><span className="pp-label pink">LET&apos;S TRY ONE</span><p className="pp-text" style={{ margin: ".6em 0 0" }}>{problem.text}</p>{problem.fig ? <div style={{ background: "var(--cream)", color: "var(--ink)", marginTop: ".7em" }}><Figure fig={problem.fig} /></div> : null}</div>
          {answer ? (
            <div className="pp-card lime pp-slamin">
              <div className="pp-stamp"><Sprite rows={CHECK} px={compact ? 4 : 6} /><span className="pp-label">SO THE ANSWER IS</span></div>
              <p className="pp-big" style={{ margin: ".5em 0 0" }}><Typewriter text={answer.text} speed={14} /></p>
              {answer.remember ? <p className="pp-text" style={{ margin: ".6em 0 0", opacity: .85 }}><b>Remember:</b> {answer.remember}</p> : null}
            </div>
          ) : null}
        </div>
        <div className="pp-signs">
          {work.map((s: any) => { const newest = last.k === "work" && last.n === s.n; return <div key={s.n} className={`pp-sign ${newest ? "pp-slamin" : ""}`}><span className="pp-num">{s.n + 1}</span><div className="pp-card"><span className="pp-text">{newest ? <Typewriter text={s.text} speed={14} /> : s.text}</span></div></div>; })}
        </div>
      </div>
    </div>
  );
}

// ======================= WE DO (board) =======================
export function WeBoard({ g }: { g: any }) {
  const w = g.we, max = Math.max(1, ...w.counts), revealed = !w.open;
  const pct = w.answered ? Math.round((w.counts[w.answer] / w.answered) * 100) : 0;
  const lock = useRef<HTMLDivElement | null>(null);
  const prev = useRef(true); const { prefs } = usePrefs();
  useEffect(() => { if (prev.current && revealed) { sfx("reveal"); if (!prefs.calm) setTimeout(() => burstFromElement(lock.current, { count: 50, power: 1.1 }), 350); } prev.current = !revealed; }, [revealed, prefs.calm]);
  return (
    <div className="pp-we" style={{ position: "relative" }}>
      <div style={{ display: "grid", gap: "1em" }}>
        <div className="pp-card"><span className="pp-label cyan">QUESTION</span><p className="pp-big" style={{ margin: ".6em 0 0" }}>{w.q}</p>{w.fig ? <Figure fig={w.fig} /> : null}</div>
        <div className="pp-card dark" style={{ display: "flex", alignItems: "center", gap: "1em", flexWrap: "wrap" }}>
          <Penny px={4} mood={revealed ? (pct >= 60 ? "happy" : "think") : "think"} className={`pp-penny ${revealed && pct >= 60 ? "cheer" : "think"}`} />
          <div style={{ flex: 1, minWidth: "10em" }}>
            {revealed ? <div className="pp-big"><b className="pp-bignum" style={{ fontSize: "1.6em" }}><CountUp value={pct} />%</b> of the class got it</div>
              : <div><span className="pp-live"><i />ANSWERS ARE LIVE</span><div className="pp-big"><b><CountUp value={w.answered} /></b> of {g.total} answered</div><div className="pp-meter" style={{ marginTop: ".5em" }}><i style={{ width: `${g.total ? (w.answered / g.total) * 100 : 0}%` }} /></div></div>}
          </div>
        </div>
        {w.spot ? (
          <div className="pp-card pink pp-spot" key={w.spot.rid}>
            <span className="pp-label">A STUDENT SAYS</span>
            <p className="q" style={{ margin: ".5em 0 0" }}>&ldquo;{w.spot.text}&rdquo;</p>
            <p className="pp-muted" style={{ margin: ".4em 0 0", fontSize: ".85em" }}>They picked {LETTERS[w.spot.choice]}</p>
          </div>
        ) : null}
      </div>
      <div>
        <div className="pp-choices" ref={lock}>
          {w.choices.map((c: string, i: number) => {
            const good = revealed && w.answer === i, bad = revealed && w.answer !== i, focus = revealed && w.focus === i;
            return (
              <div key={i} data-i={i} className={`pp-choice ${good ? "good" : ""} ${bad && !focus ? "dim" : ""} ${focus ? "focus" : ""}`}>
                <i className="bar" style={{ width: `${(w.counts[i] / max) * 100}%` }} />
                <ChoiceTile i={i} /><span className="t">{c}</span><span className="n" style={{ display: "inline-flex", alignItems: "center", gap: ".5em" }}>{good ? <span className="pp-pop"><Sprite rows={CROWN} px={3} /></span> : null}<CountUp value={w.counts[i]} /></span>
              </div>
            );
          })}
        </div>
        {revealed && w.focus != null ? (
          <div className="pp-card yellow pp-why" key={w.focus} style={{ marginTop: "1.2em" }}>
            <span className="pp-label">{w.focus === w.answer ? `WHY ${LETTERS[w.focus]} IS RIGHT` : `WHY NOT ${LETTERS[w.focus]}?`}</span>
            <p className="pp-text" style={{ margin: ".6em 0 0" }}><Typewriter text={w.why[w.focus]} speed={12} /></p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ======================= YOU DO (board) =======================
export function YouBoard({ g }: { g: any }) {
  const y = g.you, total = Math.max(1, g.total), all = y.finished >= g.total && g.total > 0;
  const fired = useRef(false); const ref = useRef<HTMLDivElement | null>(null); const { prefs } = usePrefs();
  useEffect(() => { if (all && !fired.current) { fired.current = true; sfx("win"); if (!prefs.calm) burstFromElement(ref.current, { count: 60, power: 1.2 }); } }, [all, prefs.calm]);
  return (
    <div className="pp-ido" ref={ref}>
      <div className="pp-say"><Penny px={7} mood={all ? "happy" : "think"} className={`pp-penny ${all ? "cheer" : "think"}`} />
        <div className="pp-card dark"><span className="pp-label lime">YOUR TURN</span><p className="pp-big" style={{ margin: ".5em 0 0" }}>Work on your own screen. {y.working > 0 ? <>{y.working} still working.</> : <b>Everyone is done!</b>}</p></div></div>
      <div className="pp-card"><div className="pp-lanes">
        {Array.from({ length: y.n }, (_, i) => { const r = y.reached[i] ?? 0, p = (r / total) * 100; return (
          <div key={i} className="pp-lane"><span className="pp-label" style={{ justifySelf: "start" }}>Q{i + 1}</span>
            <div className="pp-track"><i style={{ width: `${p}%` }} /><span className="p" style={{ left: `${Math.min(97, Math.max(3, p))}%` }}><Sprite rows={SMALL_PENCIL} px={4} /></span></div>
            <span className="pp-num" style={{ fontSize: ".75em", textAlign: "right", color: "var(--ink)" }}><CountUp value={r} />/{g.total}</span></div>); })}
      </div></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9em, 1fr))", gap: "1em" }}>
        <div className="pp-card cyan pp-stat"><span className="pp-label">FINISHED</span><div className="pp-bignum" style={{ fontSize: "2.2em" }}><CountUp value={y.finished} /></div></div>
        <div className="pp-card yellow pp-stat"><span className="pp-label">PERFECT</span><div className="pp-bignum" style={{ fontSize: "2.2em" }}><CountUp value={y.perfect} /></div><div style={{ display: "flex", justifyContent: "center" }}><Sprite rows={CROWN} px={4} /></div></div>
      </div>
    </div>
  );
}
const SMALL_PENCIL = ["..........", ".kkkkkkkk.", "kpkyyyyywwk", "kpkyyyyywggk", "kpkyyyyywwk", ".kkkkkkkk.".padEnd(11, ".")].map((r) => r.padEnd(11, "."));

// ======================= WRAP (board) =======================
export function WrapBoard({ g }: { g: any }) {
  const w = g.wrap, ref = useRef<HTMLDivElement | null>(null); const { prefs } = usePrefs();
  const pct = w.here ? Math.round((w.got / w.here) * 100) : 0;
  const msg = pct >= 80 ? "THE CLASS CRUSHED IT" : pct >= 50 ? "GETTING THERE" : "LET'S REVISIT THIS ONE";
  const mood: Mood = pct >= 80 ? "happy" : pct >= 50 ? "think" : "sad";
  useEffect(() => { if (pct >= 70) { sfx("win"); if (!prefs.calm) burstFromElement(ref.current, { count: pct >= 90 ? 90 : 50, power: 1.2 }); } else sfx("pop"); }, [pct, prefs.calm]);
  return (
    <div className="pp-ido" ref={ref}>
      <div className="pp-say"><Penny px={7} mood={mood} className={`pp-penny ${pct >= 80 ? "cheer" : ""}`} />
        <div className="pp-card yellow pp-slamin"><span className="pp-label">{msg}</span><p className="pp-big" style={{ margin: ".5em 0 0" }}><b className="pp-bignum" style={{ fontSize: "1.5em" }}><CountUp value={pct} />%</b> got at least 2 of 3</p></div></div>
      <div className="pp-card"><div className="pp-lanes">
        {w.perQ.map((q: any, i: number) => { const f = w.here ? (q.first / w.here) * 100 : 0, a = w.here ? (q.any / w.here) * 100 : 0; return (
          <div key={i} className="pp-lane"><span className="pp-label" style={{ justifySelf: "start" }}>Q{i + 1}</span>
            <div className="pp-track"><i style={{ width: `${a}%`, background: "repeating-linear-gradient(90deg,#ffd23f 0 12px,#e0a800 12px 16px)" }} /><i style={{ width: `${f}%` }} /></div>
            <span className="pp-num" style={{ fontSize: ".7em", textAlign: "right", color: "var(--ink)" }}><CountUp value={Math.round(a)} />%</span></div>); })}
      </div><p className="pp-muted" style={{ color: "var(--ink)", margin: ".8em 0 0", fontSize: ".85em" }}>Green = right on the first try. Yellow = right on the second.</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9em, 1fr))", gap: "1em" }}>
        <div className="pp-card cyan pp-stat"><span className="pp-label">CLASS QUESTION</span><div className="pp-bignum" style={{ fontSize: "1.8em" }}><CountUp value={w.weRight} />/{w.weCount}</div></div>
        <div className="pp-card lime pp-stat"><span className="pp-label">MASTERED 3 OF 3</span><div className="pp-bignum" style={{ fontSize: "1.8em" }}><CountUp value={w.mastered} /></div><div style={{ display: "flex", justifyContent: "center" }}><Sprite rows={STAR} px={3} /></div></div>
      </div>
    </div>
  );
}

// ======================= the whole board =======================
export default function PencilBoard({ view, className = "" }: { view: any; className?: string }) {
  const g = view.game, stageKey = `${g.ci}:${g.phase}`;
  return (
    <div className={`pp pp-stage ${className}`}>
      <Twinkles />
      <StageSlam stageKey={stageKey} stage={g.phase} title={g.phase === "ido" ? g.concept?.title : undefined} />
      <StageHead g={g} />
      {g.phase === "ido" && <IdoBoard g={g} />}
      {g.phase === "we" && <WeBoard g={g} />}
      {g.phase === "you" && <YouBoard g={g} />}
      {g.phase === "wrap" && <WrapBoard g={g} />}
      {g.phase === "done" && <div className="pp-card yellow"><span className="pp-label">ALL DONE</span></div>}
    </div>
  );
}
