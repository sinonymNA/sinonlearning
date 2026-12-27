"use client";
import { useEffect, useRef, useState } from "react";
import { notice, shape, trace } from "../../lib/salin/contour.mjs";
import { listen, open, play, playBuffer, sound, type Rec } from "./sound";

type Shape = NonNullable<ReturnType<typeof shape>>;
type Line = { id: string; tl: string; en: string; voice: string };
const of = (b: AudioBuffer) => shape(b.getChannelData(0), b.sampleRate) as Shape | null;

/** Hear it, say it, and see your voice laid over theirs. No mark out of a hundred: nothing free can judge an accent, and a made-up number would teach you the wrong thing. */
export default function Mouth({ lines, next, limit: most = 7000, last }: { lines: Line[]; next: () => void; limit?: number; last?: boolean }) {
  const [i, setI] = useState(0), [theirs, setTheirs] = useState<Shape | null>(null), [mine, setMine] = useState<{ b: AudioBuffer; s: Shape | null } | null>(null), [on, setOn] = useState(false), [no, setNo] = useState(""), rec = useRef<Rec | null>(null), ring = useRef<HTMLButtonElement>(null), limit = useRef<ReturnType<typeof setTimeout> | null>(null), l = lines[i];
  useEffect(() => { if (!l) return; let live = true; void play(l.id, l.voice); sound(l.id, l.voice).then((b) => { if (live) setTheirs(of(b)); }).catch(() => {}); return () => { live = false; }; }, [l]);
  useEffect(() => () => { rec.current?.cancel(); if (limit.current) clearTimeout(limit.current); }, []);
  if (!l) return <div className="ask"><h1>Your mouth has said it now</h1><p className="lead">It feels odd the first ten times. Then it stops feeling like anything, and the words just come out.</p><button type="button" onClick={next}>Next</button></div>;
  const stop = async () => { if (limit.current) clearTimeout(limit.current); const r = rec.current; rec.current = null; setOn(false); if (!r) return; try { const b = await open((await r.stop()).data), s = of(b); setMine({ b, s }); if (s) { await play(l.id, l.voice); await playBuffer(b); } } catch { setNo("That recording would not open. Try once more."); } };
  const start = async () => { setNo(""); setMine(null); try { rec.current = await listen((v) => ring.current?.style.setProperty("--level", v.toFixed(2))); setOn(true); limit.current = setTimeout(stop, most); } catch { setNo("The microphone is off for this page, so say it along with them out loud instead. It still works."); } };
  const go = () => { if (last) { next(); return; } setMine(null); setTheirs(null); setNo(""); setI(i + 1); }, wide = Math.max(theirs?.seconds ?? 1, mine?.s?.seconds ?? 0);
  const draw = (s: Shape, name: string) => { const w = (600 * s.seconds) / wide, up = trace(s.loud, w, 104, 0, 1); return <g className={name}><path className="fill" d={`${up}L${w.toFixed(1)} 104L0 104Z`} transform="translate(0 92)" /><path className="tune" d={trace(s.pitch, w, 78, -9, 9)} /></g>; };
  return (
    <div className="ask" key={l.id}>{!last && <p className="lead">{i + 1} of {lines.length}</p>}<h1 className={last ? "less long" : "less"} lang="tl">{l.tl}</h1><p className="lead">{l.en}</p>
      <figure className="curves"><svg viewBox="0 0 600 200" role="img" aria-label={mine?.s ? "Your voice drawn over theirs" : "The shape of their voice"}>{theirs && draw(theirs, "theirs")}{mine?.s && draw(mine.s, "mine")}</svg><figcaption>{mine?.s ? <><i className="k mine" /> you <i className="k theirs" /> them. The line is the tune and the hill is how strongly it was said.</> : "This is the shape of their voice. Yours will be drawn over it."}</figcaption></figure>
      <p className="lead small" role="status">{no || (mine ? (mine.s && theirs ? notice(mine.s, theirs) : "Nothing was heard. Come closer and try again.") : on ? "Say it now, then tap to stop" : "\u00a0")}</p>
      <div className="doors row"><button type="button" className="second" onClick={() => play(l.id, l.voice)} disabled={on}>Hear them</button><button ref={ring} type="button" className={`mic${on ? " on" : ""}`} onClick={on ? stop : start}>{on ? "Stop" : mine ? "Say it again" : "Say it"}</button>{mine && <button type="button" className="second" onClick={() => playBuffer(mine.b)}>Hear me</button>}</div>
      <div className="slotted"><button type="button" className="plain" onClick={go} disabled={on}>{mine || no ? last ? "Next person" : "Next line" : last ? "Not this time" : "Skip this one"}</button></div></div>
  );
}
