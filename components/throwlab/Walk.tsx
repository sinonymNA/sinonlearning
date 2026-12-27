"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FT } from "../../lib/throwlab/flight.mjs";
import { readFeet, sayFeet } from "../../lib/throwlab/plan.mjs";
import { Steps, learn, measure } from "../../lib/throwlab/walk.mjs";
import Scan from "./Scan";
import { Plate } from "./Timer";

export type Stride = { m: number; sd: number; n: number };
export type Walked = { feet: number; give: number };
type Fix = { t: number; lat: number; lon: number; acc: number };
type Told = { metres: number; give: number; steps: number; by: "both" | "gps" | "steps"; stride: Stride };
type Asks = { requestPermission?: () => Promise<string> };
const now = () => performance.now() / 1000, STAY = 3;

/** Hold it where the disc landed, walk to the circle, let go at the edge. Where you are is used for the sum and then forgotten: only the length of your step is kept. */
export default function Walk({ stride, setStride, done, use = "Use it", back }: { stride: Stride; setStride: (s: Stride) => void; done: (w: Walked) => void; use?: string; back?: () => void }) {
  const [step, setStep] = useState<"start" | "ready" | "walk" | "stay" | "done">("start"), [good, setGood] = useState<number | null>(null), [feet, setFeet] = useState(0), [left, setLeft] = useState(STAY), [slipped, setSlipped] = useState(false), [oops, setOops] = useState(""), [told, setTold] = useState<Told | null>(null), [text, setText] = useState(""), [taught, setTaught] = useState(false);
  const fixes = useRef<Fix[]>([]), steps = useRef(new Steps()), from = useRef(0), to = useRef(0), stop = useRef<(() => void) | null>(null), held = useRef(false), typed = readFeet(text);
  const sum = useCallback((end: number) => measure({ from: from.current, to: end, fixes: steps.current.mine(fixes.current, from.current, end), steps: steps.current.between(from.current, end), stride }) as Told | null, [stride]);
  useEffect(() => () => stop.current?.(), []);

  const begin = async () => {
    setOops(""); stop.current?.(); fixes.current = []; steps.current = new Steps();
    // A phone only lets a page feel it move after a tap, and asks its owner first. This has to come before anything else waits.
    const ask = (typeof DeviceMotionEvent === "undefined" ? null : DeviceMotionEvent) as unknown as Asks | null, may = ask?.requestPermission ? await ask.requestPermission().catch(() => "denied") : "granted";
    const feel = (e: DeviceMotionEvent) => { const a = e.accelerationIncludingGravity; if (a) steps.current.push(now(), a.x, a.y, a.z); }; if (may === "granted") addEventListener("devicemotion", feel);
    const id = navigator.geolocation?.watchPosition((p) => { fixes.current.push({ t: now() - Math.min(3, Math.max(0, (Date.now() - p.timestamp) / 1000)), lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); setGood(p.coords.accuracy / FT); }, (e) => { if (e.code === 1) setGood(0); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    let lock: { release: () => Promise<void> } | null = null; (navigator as unknown as { wakeLock?: { request: (k: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    stop.current = () => { removeEventListener("devicemotion", feel); if (id !== undefined) navigator.geolocation.clearWatch(id); lock?.release().catch(() => {}); stop.current = null; }; setStep("ready");
  };
  // Letting go is not the end of it: three seconds of standing still at the circle are worth more to the GPS than the last ten steps.
  useEffect(() => {
    if (step === "walk") { const i = setInterval(() => { const m = sum(now()); if (m) setFeet(m.metres / FT); }, 250); return () => clearInterval(i); }
    if (step !== "stay") return; const i = setInterval(() => {
      const rest = STAY - (now() - to.current); setLeft(Math.max(0, rest)); if (rest > 0) return; clearInterval(i); const m = sum(to.current); stop.current?.();
      if (!m) { setStep("start"); setOops("This device could not tell that it moved. Use a phone, outside, and say yes when it asks about location and motion."); return; }
      if (m.metres < 6) { setStep("start"); setOops("That was only a few steps. Hold it all the way from the mark to the circle."); return; }
      setTold(m); setTaught(false); setText(""); setStep("done");
    }, 100); return () => clearInterval(i);
  }, [step, sum]);
  const down = () => { if (held.current) return; held.current = true; if (step === "ready") { from.current = now(); setFeet(0); setSlipped(false); setStep("walk"); } else if (step === "stay") setStep("walk"); };
  const up = () => { if (!held.current) return; held.current = false; if (step !== "walk") return; to.current = now(); setLeft(STAY); setSlipped(false); setStep("stay"); };
  // The phone can take a long touch away. That is not letting go: carry on, and one press at the circle ends it.
  const lost = () => { if (held.current && step === "walk") setSlipped(true); held.current = false; };

  // A computer cannot be walked anywhere, so there it sends the page to the phone.
  if (step === "start") { const desk = matchMedia("(min-width:600px) and (hover:hover) and (pointer:fine)").matches && !navigator.maxTouchPoints; return (
    <div className="pair">
      <div className="ask">
        <h1>Walk it off</h1>
        <p className="lead">{desk ? "This one needs the phone in your hand. It counts the ground from the mark to the circle, and you type the number in here." : "Stand where it landed. Hold the button, walk straight to the circle, and let go with the phone over the edge."}</p>
        {oops && <p className="oops" role="alert">{oops}</p>}
        <div className="doors" style={{ marginTop: 0 }}>{!desk && <button type="button" onClick={begin}>I&rsquo;m at the mark</button>}{back && <button type="button" className={desk ? "" : "plain"} onClick={back}>{desk ? "Type the distance" : "Type it instead"}</button>}</div>
        {!desk && <p className="lead small">It asks for your location and motion. They stay on this phone and are not kept.</p>}
      </div>
      <Scan to="walk" title="Open it on your phone">Point its camera at this, then stand where the disc landed.</Scan>
    </div>
  ); }
  if (step === "done" && told) {
    const f = Math.round(told.metres / FT), g = Math.max(1, Math.round(told.give / FT));
    return (
      <div className="ask">
        <h1>{taught ? sayFeet(told.metres / FT) : `${f} feet`}</h1>
        <p className="lead">{taught ? "By the tape" : `Give or take ${g} feet`}, {told.steps >= 8 ? `in ${told.steps} steps` : "without counting your steps"}{told.by === "steps" ? " and with no help from GPS" : ""}.</p>
        <div className="doors" style={{ marginTop: 0 }}><button type="button" onClick={() => { if (!taught) setStride(told.stride); done(taught ? { feet: told.metres / FT, give: 0 } : { feet: f, give: g }); }}>{use}</button><button type="button" className="plain" onClick={() => { if (!taught) setStride(told.stride); setStep("start"); }}>Walk it again</button></div>
        {told.steps >= 8 && (taught ? <p className="lead small" role="status">Learned. Your step is about {(told.stride.m / FT).toFixed(1)} feet, and the next walk will be closer.</p>
          : <form className="taped ink" onSubmit={(e) => { e.preventDefault(); if (!typed) return; const s = learn(stride, told.steps, typed * FT) as Stride; setStride(s); setTold({ ...told, stride: s, metres: typed * FT, give: 0.1 }); setTaught(true); }}><label>Taped it too? <input inputMode="text" placeholder="118 6" aria-label="Taped distance, to teach the phone your step" value={text} onChange={(e) => setText(e.target.value)} /></label><button type="submit" disabled={!typed}>Teach it my step</button></form>)}
      </div>
    );
  }
  const stay = step === "stay", on = step === "walk";
  return (
    <div className="ask">
      <h1 aria-live="polite">{stay ? "Stay there a moment" : on ? "Walk to the circle" : "Hold it and walk"}</h1>
      <p className="lead">{stay ? "Not there yet? Hold it again and keep going." : slipped ? "The phone lost your thumb and is still counting. Press once at the circle." : on ? "Let go with the phone over the edge." : good === null ? "Finding where you are." : !good ? "It has no location to go on, so it will only count your steps." : good > 33 ? `Only good to ${Math.round(good)} feet so far. Give it a moment, away from buildings.` : "Ready."}</p>
      <button type="button" className={`hold${on ? " on" : ""}`} aria-label="Hold while you walk to the circle"
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); down(); }} onPointerUp={up} onPointerCancel={lost} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) down(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(); } }}><Plate /></button>
      <div className="clock"><span>{stay ? Math.ceil(left) : Math.round(feet)}</span><small>{stay ? "s" : "ft"}</small></div>
    </div>
  );
}
