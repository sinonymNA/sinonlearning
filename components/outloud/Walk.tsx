"use client";
import { useEffect, useRef, useState } from "react";
import { KINDS, LENGTHS } from "../../lib/outloud/ask.mjs";
import { look, useEar, wake } from "../../lib/outloud/hear";
import { count } from "../../lib/outloud/tidy.mjs";
import type { Book, Kind } from "../../lib/outloud/types";
import { close, loud, press, say, start, stop, useWalk } from "../../lib/outloud/walk";
import { Bar, go, plural } from "./nav";

/** Two small choices, then go. */
export function Setup({ book, kind }: { book: Book; kind: Kind }) {
  const cards = book.cards.filter((c) => c.kind === kind), [card, setCard] = useState(cards[0]?.id ?? ""), chosen = cards.find((c) => c.id === card) ?? null, [name, setName] = useState(book.people[0]?.name ?? ""), who = chosen?.who || name, [minutes, setMinutes] = useState(10), [busy, setBusy] = useState(false), ear = useEar(), w = useWalk();
  useEffect(() => { void look(); }, []);
  const off = async (type: boolean) => { setBusy(true); const ok = await start({ kind, minutes, who, card: chosen, type }); setBusy(false); if (ok) go({ at: "walk" }, true); };
  return (
    <div className="tool ol-work"><Bar /><div className="ol-narrow"><h1>{(KINDS as Record<string, { name: string }>)[kind].name}</h1>
      {cards.length > 0 && <fieldset><legend>Which questions?</legend><div className="ol-cards">{cards.map((c) => <label key={c.id}><input type="radio" name="card" checked={card === c.id} onChange={() => setCard(c.id)} /><span><b>{c.title}</b><small>{c.who ? `As ${c.who}, ` : ""}{plural(c.questions.length, "question")} about your book</small></span></label>)}<label><input type="radio" name="card" checked={!card} onChange={() => setCard("")} /><span><b>Surprise me</b><small>Good questions for any story</small></span></label></div></fieldset>}
      {!chosen && kind !== "find" && book.people.length > 0 && <fieldset><legend>{kind === "talk" ? "Who do you want to talk to?" : "Who is telling it?"}</legend><div className="ol-chips">{book.people.map((p) => <button key={p.name} aria-pressed={name === p.name} onClick={() => setName(p.name)}>{p.name}</button>)}</div></fieldset>}
      <fieldset><legend>How long?</legend><div className="ol-chips">{(LENGTHS as [number, string][]).map(([m, l]) => <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{l}</button>)}</div></fieldset>
      {w.phase === "off" && w.why && <p className="no" role="alert">{w.why}</p>}
      <div className="doors left"><button className="ol-go" disabled={busy} onClick={() => void off(false)}>Start talking</button><button className="plain" disabled={busy} onClick={() => void off(true)}>Type instead</button></div>
      <p className="ol-soft">Put your earbuds in and leave the screen on. Say “scratch that” to take back a sentence.</p>
      {ear.stored === false && <div className="ol-first"><p>{ear.ear === "waking" ? `Getting ready: ${Math.min(99, Math.round((ear.got / 80e6) * 100))}%` : ear.ear === "failed" ? ear.why : "The first time, it needs an 80 MB download to turn your talking into words. Do it now on wifi, or it will happen after your walk."}</p>{ear.ear !== "waking" && <button className="second" onClick={() => void wake().catch(() => {})}>Get it now</button>}</div>}</div></div>
  );
}

function Typing() {
  const [text, setText] = useState("");
  return <><textarea autoFocus className="ol-paste" value={text} onChange={(e) => setText(e.target.value)} aria-label="Your answer" placeholder="Write it as you would say it" /><div className="doors"><button disabled={!count(text)} onClick={() => say(text)}>Next question</button><button className="plain" onClick={() => press("skip")}>Skip</button></div></>;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** The walk itself: one question, one ring that moves with the voice, and buttons big enough to hit while walking. */
export function Walk() {
  const w = useWalk(), ring = useRef<HTMLElement>(null), [dark, setDark] = useState(false), on = w.phase !== "off" && w.phase !== "done";
  useEffect(() => { let raf = 0, v = 0; const f = () => { v += (loud.level - v) * (loud.level > v ? 0.35 : 0.1); if (ring.current) ring.current.style.transform = `scale(${1 + v * 0.34})`; raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, []);
  useEffect(() => { if (w.phase === "done") { const id = w.scene; close(); go(id ? { at: "scene", id } : { at: "home" }, true); } else if (w.phase === "off") go({ at: "home" }, true); }, [w.phase, w.scene]);
  useEffect(() => { const leave = (e: BeforeUnloadEvent) => { if (on) e.preventDefault(); }; addEventListener("beforeunload", leave); const gone = () => stop(); addEventListener("popstate", gone); return () => { removeEventListener("beforeunload", leave); removeEventListener("popstate", gone); }; }, [on]);
  if (!on) return <div className="tool" />;
  const label = { starting: "One moment", reading: "Your last lines", asking: w.nudged ? "Or try this" : "Question", listening: w.heard ? "Listening" : "Your turn", typing: "Your turn", paused: "Paused" }[w.phase as "asking"];
  if (dark) return <Pocket out={() => setDark(false)} question={w.ask?.q ?? ""} phase={label} />;
  return (
    <div className="tool ol-walk" data-phase={w.phase}><div className="bar"><button className="plain" onClick={stop}>Finish</button><span className="ol-time" aria-label="Time"><b>{clock(w.seconds)}</b>{w.minutes > 1 && ` of ${w.minutes}:00`}</span></div>
      <div className="ol-ask"><p className="ol-label" aria-live="polite">{label}</p>
        {w.phase === "reading" ? <p className="ol-lines">{w.lines}</p> : w.phase === "paused" && w.why ? <h1>{w.why}</h1> : <h1 key={`${w.ask?.q}${w.nudged}`}>{w.nudged ? w.ask?.nudge : w.ask?.q}</h1>}
        {w.phase === "typing" ? <Typing key={w.ask?.q} />
          : <><button className="ol-ring" onClick={() => press(w.phase === "listening" ? "next" : w.phase === "paused" ? "go" : "hush")}><i ref={ring as React.Ref<HTMLElement>} aria-hidden="true" /><span>{w.phase === "listening" ? (w.heard ? "I’m done" : "Go ahead") : w.phase === "paused" ? "Go on" : w.phase === "reading" ? "Skip to the question" : "Answer now"}</span></button>
            <div className="ol-keys">{w.phase === "asking" && w.answers > 0 ? <button onClick={() => press("more")}>I had more to say</button> : <button onClick={() => press("again")} disabled={w.phase !== "listening"}>Ask again</button>}<button onClick={() => press("skip")} disabled={w.phase === "paused" || w.phase === "reading"}>Skip</button><button onClick={() => press(w.phase === "paused" ? "go" : "pause")} disabled={w.phase === "reading"}>{w.phase === "paused" ? "Go on" : "Pause"}</button><button onClick={() => setDark(true)}>Pocket</button></div></>}
      </div></div>
  );
}
/** A black screen that a pocket cannot press: hold to come back. */
function Pocket({ out, question, phase }: { out: () => void; question: string; phase: string }) {
  const [held, setHeld] = useState(false), t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const down = () => { setHeld(true); t.current = setTimeout(out, 900); }, up = () => { setHeld(false); if (t.current) clearTimeout(t.current); };
  return <div className="ol-pocket"><p className="sr" aria-live="polite">{phase}. {question}</p><button data-held={held} onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") out(); }}>Hold to come back</button></div>;
}
