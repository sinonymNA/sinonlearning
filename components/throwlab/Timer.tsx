"use client";
import { useEffect, useRef, useState } from "react";
import { DISCS } from "../../lib/throwlab/flight.mjs";
import { readFeet, sayFeet, timed, usualTime } from "../../lib/throwlab/plan.mjs";
import type { DiscId, Reading } from "./Result";
import Walk, { type Stride, type Walked } from "./Walk";

/** A discus from above. */
export const Plate = () => (
  <svg viewBox="-100 -100 200 200" aria-hidden="true">
    <circle r="99" fill="#b9bec5" /><circle r="96" fill="#e6e9ec" /><path d="M-86-42A96 96 0 0 1-20-94L-17-84A86 86 0 0 0-77-38Z" fill="#fff" /><circle r="83" fill="#ff5229" /><circle r="71" fill="none" stroke="#fff" strokeWidth="1.6" /><circle r="40" fill="none" stroke="#fff" strokeWidth="1.6" />
    <path d="M-48-30A57 57 0 0 1 48-30M-48 30A57 57 0 0 0 48 30" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".9" /><circle r="23" fill="#c3c8ce" /><circle r="20" fill="#eceef0" />
  </svg>
);
export function DiscPick({ disc, set }: { disc: DiscId; set: (d: DiscId) => void }) {
  return <fieldset className="picks"><legend>Which disc?</legend>{(Object.keys(DISCS) as DiscId[]).map((d) => <label key={d} title={DISCS[d].who}><input type="radio" name="disc" checked={disc === d} onChange={() => set(d)} />{DISCS[d].label}</label>)}</fieldset>;
}

export default function Timer({ disc, setDisc, done, walk, stride, setStride }: { walk: Walked | null; stride: Stride; setStride: (s: Stride) => void; disc: DiscId; setDisc: (d: DiscId) => void; done: (r: Reading) => void }) {
  const [time, setTime] = useState<number | null>(null), [on, setOn] = useState(false), [oops, setOops] = useState(""), [text, setText] = useState(walk ? (walk.give ? String(walk.feet) : sayFeet(walk.feet)) : ""), [walked, setWalked] = useState(walk), [pacing, setPacing] = useState(false), [typed, setTyped] = useState(false), [secs, setSecs] = useState("");
  const from = useRef(0), dial = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!on) return; let raf = 0; const tick = () => { if (dial.current) dial.current.textContent = ((performance.now() - from.current) / 1000).toFixed(1); raf = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(raf); }, [on]);
  const down = (at: number) => { if (on) return; from.current = at; setOops(""); setOn(true); };
  const up = (at: number) => {
    if (!on) return; setOn(false); const t = (at - from.current) / 1000;
    if (t < 1) setOops("That was too short for a throw. Keep holding until it lands."); else if (t > 6) setOops("No throw stays up that long. Let go the moment it lands."); else setTime(t);
  };
  // The event's own time is when the thumb moved, even if the page was busy.
  const stamp = (e: { timeStamp: number }) => (e.timeStamp > 0 && Math.abs(performance.now() - e.timeStamp) < 1000 ? e.timeStamp : performance.now());

  if (time === null) return (
    <div className="ask">
      {typed ? (
        <form className="ask" onSubmit={(e) => { e.preventDefault(); const t = parseFloat(secs); if (t >= 1 && t <= 6) setTime(t); else setOops("Give the seconds it was in the air, like 2.7."); }}>
          <h1>How long was it in the air?</h1>
          <input className="big" autoFocus inputMode="decimal" aria-label="Seconds in the air" placeholder="2.7" value={secs} onChange={(e) => setSecs(e.target.value)} />
          {oops && <p className="oops" role="alert">{oops}</p>}
          <button type="submit">Next</button>
        </form>
      ) : (
        <>
          <h1>Hold it while it flies</h1>
          <p className="lead">Press when the disc leaves the hand. Let go when it lands.<span className="desk"> The space bar works too.</span></p>
          <button type="button" className={`hold${on ? " on" : ""}`} aria-label="Hold while the disc is in the air"
            onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); down(stamp(e)); }} onPointerUp={(e) => up(stamp(e))} onPointerCancel={() => { setOn(false); setOops("The phone took that touch. Try again."); }}
            onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) down(stamp(e)); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(stamp(e)); } }} onBlur={() => setOn(false)}><Plate /></button>
          <div className="clock"><span ref={dial}>0.0</span><small>s</small></div>
          {oops ? <p className="oops" role="alert">{oops}</p> : <button type="button" className="plain" onClick={() => setTyped(true)}>I have the time already</button>}
        </>
      )}
    </div>
  );

  const show = (e: React.FormEvent) => {
    e.preventDefault(); const feet = readFeet(text); if (!feet) { setOops("Type the distance in feet and inches, like 118 6."); return; }
    const give = walked && walked.feet === feet ? walked.give : 0, r = timed({ feet, time, disc, feetGive: give }); if (!r) { setOops(`${sayFeet(feet)} is usually in the air for about ${usualTime(feet, disc).toFixed(1)} seconds, and this one was ${time.toFixed(1)}. Check the tape, or time it again.`); return; }
    done({ ...r, feet, time, disc, how: "clock", walked: give || undefined });
  };
  if (pacing) return <Walk stride={stride} setStride={setStride} back={() => setPacing(false)} done={(w) => { setWalked(w); setText(w.give ? String(w.feet) : sayFeet(w.feet)); setOops(""); setPacing(false); }} />;
  return (
    <form className="ask" onSubmit={show}>
      <h1>How far did it go?</h1>
      <input className="big" autoFocus inputMode="text" autoComplete="off" aria-label="Distance in feet and inches" placeholder="118 6" value={text} onChange={(e) => { setText(e.target.value); setOops(""); }} />
      <p className="lead">Feet, then inches. It was in the air for {time.toFixed(1)} seconds.</p>
      <button type="button" className="plain" onClick={() => setPacing(true)}>Walk it off instead</button>
      <DiscPick disc={disc} set={setDisc} />
      {oops && <p className="oops" role="alert">{oops}</p>}
      <div className="doors" style={{ marginTop: 0 }}><button type="submit" disabled={!text.trim()}>Show me</button><button type="button" className="plain" onClick={() => { setTime(null); setTyped(false); setOops(""); }}>Time it again</button></div>
    </form>
  );
}
