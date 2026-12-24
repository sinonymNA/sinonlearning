"use client";
import { useEffect, useState } from "react";
import { ROOTS, TIMES, form, sentence, verbKey } from "../../lib/salin/verbs.mjs";
import { play, voicesFor } from "./sound";

const NAME: Record<string, string> = { did: "Done", doing: "Going on", will: "Still to come" };
const WHY: Record<string, string> = { "um did": "Um slips inside the root and it has happened.", "um doing": "The first beat repeats as well, so it is still going on.", "um will": "The beat repeats without um, so it has not begun.", "mag did": "Nag in front and it has happened.", "mag doing": "Nag in front and the first beat repeats, so it is still going on.", "mag will": "Nag turns into mag, so it has not begun.", "in did": "In (or ni) goes in, and now the sentence is about the thing.", "in doing": "The first beat repeats, so it is still going on.", "in will": "In moves to the end and the first beat repeats, so it has not begun." };

/** One root and the pieces that snap on to it. */
export default function Machine() {
  const [k, setK] = useState(0), [time, setTime] = useState("did"), [about, setAbout] = useState("doer"), [warm, setWarm] = useState(false), root = ROOTS[k], side = root.to ? about : "doer", f = form(root, time, side), s = sentence(root, time, side), key = verbKey(root, time, side);
  useEffect(() => { if (warm) void play(key, voicesFor(key)[0]); }, [key, warm]);
  const pick = (go: () => void) => { setWarm(true); go(); };
  return (
    <div className="machine"><div className="say"><h1>The Verb Machine</h1><p className="lead">English changes the ending. Tagalog snaps pieces on, and once you see them you can say a verb you were never taught.</p></div>
      <div className="works"><div className="bits" lang="tl" key={key} role="img" aria-label={f.text}>{f.parts.map((p, i) => <span key={i} className={p.kind} style={{ animationDelay: `${p.kind === "root" ? 0 : 90 + i * 70}ms` }}>{p.text}</span>)}</div>
        <p className="line" lang="tl">{s.tl}</p><p className="lead">{s.en}</p><p className="why">{WHY[`${side === "thing" ? "in" : root.way} ${time}`]}</p>
        <button type="button" className="second" onClick={() => { setWarm(true); if (warm) void play(key, voicesFor(key)[0]); }}>Hear it</button></div>
      <div className="turf deck3"><fieldset className="picks"><legend>Root</legend>{ROOTS.map((r, i) => <label key={r.id}><input type="radio" name="root" checked={i === k} onChange={() => pick(() => setK(i))} /><span lang="tl">{r.id}</span><small>{r.en}</small></label>)}</fieldset>
        <fieldset className="picks"><legend>When</legend>{TIMES.map((t) => <label key={t}><input type="radio" name="time" checked={t === time} onChange={() => pick(() => setTime(t))} />{NAME[t]}</label>)}</fieldset>
        <fieldset className="picks" disabled={!root.to}><legend>{root.to ? "What the sentence is about" : "This root is only about the person"}</legend>{[["doer", "The person"], ["thing", root.thing ? `The ${root.thing[1]}` : "The thing"]].map(([v, t]) => <label key={v}><input type="radio" name="about" checked={v === side} onChange={() => pick(() => setAbout(v))} />{t}</label>)}</fieldset></div></div>
  );
}
