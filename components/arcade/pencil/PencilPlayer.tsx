"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/immutability, react-hooks/refs, react/no-unescaped-entities */
import { useEffect, useRef, useState } from "react";
import Figure from "@/components/finalreview/Figure";
import { usePrefs, sfx } from "../prefs";
import { IdoBoard, StageHead, Twinkles, ChoiceTile } from "./PencilBoard";
import { CHECK, CROSS, CROWN, LETTERS, Penny, Sprite, StageSlam, STAR, Typewriter, burstFromElement } from "./pixel";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function PencilPlayer({ view, send }: any) {
  const g = view.game, stageKey = `${g.ci}:${g.phase}`;
  return (
    <div className="pp pp-stage" style={{ minHeight: "70vh" }}>
      <Twinkles n={10} />
      <StageSlam stageKey={stageKey} stage={g.phase} title={g.phase === "ido" ? g.concept?.title : undefined} />
      {g.phase !== "done" && <StageHead g={g} />}
      <div className="pp-phone">
        {g.phase === "ido" && (<><div className="pp-card dark" style={{ textAlign: "center" }}><span className="pp-label cyan">EYES UP</span><p className="pp-text" style={{ margin: ".5em 0 0" }}>Watch the board. Your teacher is showing how to think it through. It is also here on your screen.</p></div><IdoBoard g={g} compact /></>)}
        {g.phase === "we" && <WePlayer g={g} send={send} />}
        {g.phase === "you" && <YouPlayer g={g} send={send} />}
        {g.phase === "wrap" && <WrapPlayer g={g} />}
        {g.phase === "done" && <div className="pp-card yellow" style={{ textAlign: "center" }}><Penny px={6} mood="happy" className="pp-penny cheer" /><p className="pp-big">All concepts done!</p></div>}
        <div className="pp-pill" style={{ justifySelf: "center" }}>⭐ {g.me?.points ?? 0} points this lesson</div>
      </div>
    </div>
  );
}

function Choice({ i, text, onClick, state }: { i: number; text: string; onClick?: () => void; state?: string }) {
  const cls = `pp-choice ${state ?? ""}`;
  return onClick
    ? <button type="button" data-i={i} className={cls} onClick={onClick} aria-pressed={state === "sel"}><ChoiceTile i={i} /><span className="t">{text}</span><span /></button>
    : <div data-i={i} className={cls}><ChoiceTile i={i} /><span className="t">{text}</span><span /></div>;
}

// ---------- We do ----------
function WePlayer({ g, send }: any) {
  const w = g.we, mine = w.mine;
  const [sel, setSel] = useState<number | null>(mine?.choice ?? null);
  const [reason, setReason] = useState<string>(mine?.text ?? "");
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [flash, setFlash] = useState(0);
  const key = useRef(`${g.ci}`);
  useEffect(() => { if (key.current !== `${g.ci}`) { key.current = `${g.ci}`; setSel(null); setReason(""); setErr(null); } }, [g.ci]);
  const revealed = !w.open;
  const changed = !mine || mine.choice !== sel || (mine.text ?? "") !== reason.trim();
  const submit = async () => {
    if (sel == null || busy) return; setBusy(true); setErr(null);
    try { await send({ type: "we_answer", choice: sel, reason: reason.trim() }); sfx("good"); setFlash((f) => f + 1); } catch (e: any) { setErr(e.message); sfx("bad"); } finally { setBusy(false); }
  };
  const stamp = useRef<HTMLDivElement | null>(null); const { prefs } = usePrefs();
  const seen = useRef(false);
  useEffect(() => { if (revealed && !seen.current && mine) { seen.current = true; if (mine.correct) { sfx("win"); if (!prefs.calm) burstFromElement(stamp.current, { count: 40 }); } else sfx("bad"); } }, [revealed, mine, prefs.calm]);
  return (
    <>
      <div className="pp-card"><span className="pp-label cyan">CLASS QUESTION</span><p className="pp-big" style={{ margin: ".6em 0 0" }}>{w.q}</p>{w.fig ? <Figure fig={w.fig} /> : null}</div>
      <div className="pp-choices">
        {w.choices.map((c: string, i: number) => {
          if (!revealed) return <Choice key={i} i={i} text={c} onClick={() => setSel(i)} state={sel === i ? "sel" : ""} />;
          const good = w.answer === i, mineHere = mine?.choice === i;
          return <Choice key={i} i={i} text={c} state={`${good ? "good" : "dim"} ${mineHere ? "sel" : ""} ${w.focus === i && !good ? "focus" : ""}`} />;
        })}
      </div>
      {!revealed && (
        <div className="pp-card dark">
          <label htmlFor="pp-why" className="pp-label">WHY DID YOU PICK IT? (OPTIONAL)</label>
          <textarea id="pp-why" className="pp-input" style={{ marginTop: ".7em" }} rows={2} maxLength={140} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Type one short reason" />
          <div className="pp-muted" style={{ fontSize: ".8em", margin: ".3em 0 .6em" }}>{reason.length}/140. Your teacher may show a reason on the board without your name.</div>
          {err ? <p role="alert" style={{ color: "var(--yellow)", margin: "0 0 .5em" }}>{err}</p> : null}
          <button className="pp-btn lime big" disabled={sel == null || busy || (!!mine && !changed)} onClick={submit}>{mine ? (changed ? "CHANGE MY ANSWER" : "LOCKED IN") : "LOCK IT IN"}</button>
          {mine ? <div className="pp-sent" key={flash} style={{ marginTop: ".8em", display: "flex", gap: ".7em", alignItems: "center" }}><Penny px={3} mood="think" className="pp-penny think" /><span>Locked in! Waiting for your teacher to reveal the answer.</span></div> : null}
        </div>
      )}
      {revealed && (
        <div className="pp-card" style={{ position: "relative" }} ref={stamp}>
          {mine ? (<>
            <div className={`pp-verdict ${mine.correct ? "" : "no"}`}><Sprite rows={mine.correct ? CHECK : CROSS} px={3} />{mine.correct ? "CORRECT" : "NOT QUITE"}</div>
            {mine.correct && mine.pts ? <span className="pp-plus">+{mine.pts}</span> : null}
          </>) : <span className="pp-label">YOU DID NOT ANSWER IN TIME</span>}
          <p className="pp-text" style={{ margin: ".8em 0 0" }}><b>Why {LETTERS[w.answer]}:</b> {w.why[w.answer]}</p>
          {mine && !mine.correct ? <p className="pp-text" style={{ margin: ".6em 0 0" }}><b>Why not {LETTERS[mine.choice]}:</b> {w.why[mine.choice]}</p> : null}
          {w.focus != null && w.focus !== w.answer && w.focus !== mine?.choice ? <p className="pp-text" style={{ margin: ".6em 0 0" }}><b>Now looking at {LETTERS[w.focus]}:</b> {w.why[w.focus]}</p> : null}
        </div>
      )}
      {w.spot ? <div className="pp-card pink pp-spot" key={w.spot.rid}><span className="pp-label">A STUDENT SAYS</span><p style={{ margin: ".5em 0 0", fontSize: "1.2em" }}>&ldquo;{w.spot.text}&rdquo;</p></div> : null}
    </>
  );
}

// ---------- You do ----------
function YouPlayer({ g, send }: any) {
  const m = g.you.mine, [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [shake, setShake] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null); const { prefs } = usePrefs();
  useEffect(() => { setMsg(null); }, [m?.qi]);
  const finished = useRef(false);
  useEffect(() => { if (m?.done && !finished.current) { finished.current = true; sfx("win"); if (!prefs.calm) burstFromElement(ref.current, { count: 60 }); } }, [m?.done, prefs.calm]);
  if (!m) return null;
  const dots = (
    <div className="pp-dots" aria-label="Your progress">{Array.from({ length: m.n }, (_, i) => { const r = m.results[i]; return <span key={i} className={`pp-dot ${r ? (r.ok ? (r.tries === 1 ? "ok" : "late") : "no") : ""}`}>{r ? <Sprite rows={r.ok ? CHECK : CROSS} px={2} /> : <span className="pp-label" style={{ padding: 0, background: "none", boxShadow: "none", color: "var(--cream)" }}>{i + 1}</span>}</span>; })}</div>
  );
  if (m.done) {
    const perfect = m.results.every((r: any) => r.ok && r.tries === 1);
    return (
      <div className="pp-card yellow" style={{ textAlign: "center" }} ref={ref}>
        <Penny px={7} mood="happy" className="pp-penny cheer" />
        <p className="pp-big" style={{ margin: ".6em 0" }}>{perfect ? "PERFECT! 3 for 3 on the first try!" : "All three done!"}</p>
        {perfect ? <div style={{ display: "flex", justifyContent: "center" }}><Sprite rows={CROWN} px={6} /></div> : null}
        <div style={{ margin: ".8em 0" }}>{dots}</div>
        <p className="pp-text" style={{ margin: 0 }}>Waiting for the rest of the class. Your teacher will move on soon.</p>
      </div>
    );
  }
  const q = m.q, fb = m.feedback;
  const answer = async (i: number) => {
    if (busy || fb) return; setBusy(true); setMsg(null);
    try { const r = await send({ type: "you_answer", q: m.qi, choice: i }); if (r?.retry) { sfx("bad"); setShake((s) => s + 1); setMsg(r.why); } else sfx(r?.correct ? "good" : "bad"); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };
  const next = async () => { try { await send({ type: "you_next" }); sfx("pop"); } catch (e: any) { setMsg(e.message); } };
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".6em" }}><span className="pp-label lime">Q {m.qi + 1}/{m.n}</span>{dots}</div>
      <div className="pp-card" key={m.qi} style={{ animation: "pp-slamin .45s steps(8) both" }}><p className="pp-big" style={{ margin: 0 }}>{q.q}</p>{q.fig ? <Figure fig={q.fig} /> : null}</div>
      <div className="pp-choices" key={`${m.qi}-${shake}`} style={shake ? { animation: "pp-shake .4s steps(8)" } : undefined}>
        {q.choices.map((c: string, i: number) => {
          const out = m.eliminated.includes(i);
          const state = fb ? (fb.answer === i ? "good" : "dim") : out ? "out" : "";
          return <Choice key={i} i={i} text={c} onClick={fb || out ? undefined : () => answer(i)} state={state} />;
        })}
      </div>
      {!fb && msg ? <div className="pp-card" style={{ background: "var(--orange)" }} role="status"><span className="pp-label">NOT THAT ONE. TRY AGAIN</span><p className="pp-text" style={{ margin: ".5em 0 0" }}>{msg}</p></div> : null}
      {fb ? (
        <div className="pp-card" style={{ position: "relative" }} ref={ref}>
          <div className={`pp-verdict ${fb.correct ? (fb.tries === 1 ? "" : "try") : "no"}`}><Sprite rows={fb.correct ? CHECK : CROSS} px={3} />{fb.correct ? (fb.tries === 1 ? "FIRST TRY!" : "GOT IT") : "NOT THIS TIME"}</div>
          {fb.correct ? <span className="pp-plus">+{fb.pts}</span> : null}
          <p className="pp-text" style={{ margin: ".8em 0 0" }}>{fb.correct ? fb.why : fb.right}</p>
          {!fb.correct && fb.why ? <p className="pp-text pp-muted" style={{ margin: ".5em 0 0" }}>Your pick: {fb.why}</p> : null}
          <button className="pp-btn cyan big" style={{ marginTop: "1em" }} onClick={next}>{m.qi + 1 >= m.n ? "FINISH ▶" : "NEXT ▶"}</button>
        </div>
      ) : null}
    </>
  );
}

// ---------- wrap ----------
function WrapPlayer({ g }: any) {
  const w = g.wrap, mine = w.mine;
  return (
    <div className="pp-card yellow" style={{ textAlign: "center" }}>
      <Penny px={6} mood={mine?.perfect ? "happy" : "think"} className={`pp-penny ${mine?.perfect ? "cheer" : ""}`} />
      <p className="pp-big" style={{ margin: ".5em 0" }}>{mine?.perfect ? "You mastered this one!" : "Concept complete"}</p>
      {mine ? <div className="pp-dots" style={{ marginBottom: ".7em" }}>{mine.results.map((r: any, i: number) => <span key={i} className={`pp-dot ${r.ok ? (r.tries === 1 ? "ok" : "late") : "no"}`}><Sprite rows={r.ok ? CHECK : CROSS} px={2} /></span>)}</div> : null}
      <p className="pp-text" style={{ margin: 0 }}><Typewriter text={`The class got it ${w.here ? Math.round((w.got / w.here) * 100) : 0}% of the way. Eyes up for what is next.`} /></p>
      {mine?.perfect ? <div style={{ display: "flex", justifyContent: "center", marginTop: ".6em" }}><Sprite rows={STAR} px={5} /></div> : null}
    </div>
  );
}
