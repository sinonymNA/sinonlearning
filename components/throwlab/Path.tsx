"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FLIGHTS, FT, fly, speedFor } from "../../lib/throwlab/flight.mjs";
import { asSquat, path, quickly, readLift, sayPath, strong } from "../../lib/throwlab/path.mjs";
import { readFeet, sayFeet } from "../../lib/throwlab/plan.mjs";
import type { DiscId } from "./Result";

export type Told = { stand: number | null; bench: number | null; squat: number | null; clean: number | null };
export type Now = { feet: number; speed: number; angle: number; angleGive: number; disc: DiscId };
type Step = { id: string; to: number; from: number; mph: number; more: number; stand: number; title: string; why: string; look: string; drill: string; done: string };
type Way = { there: boolean; now: number; need: number; more: number; steps: Step[]; why?: string; quick?: { feet: number; way: number; angle: number } | null };
type Lifts = { says: "yes" | "near" | "build" | "none"; from: "did" | "chart" | null; short: { lift: string; by: number }[]; over: number; did?: { feet: number; bench: number; squat: number }; chart?: { feet: number; bench: number; squat: number; page: string } };
const NONE: Told = { stand: null, bench: null, squat: null, clean: null }, LIFTS = [["bench", "Bench"], ["squat", "Squat"], ["clean", "Clean"]] as const;

/** From this throw to the goal: two short questions that can both be skipped, and then the way there. */
export default function Path({ now, goal, setGoal, told, last, tell, keep, kept }: { now: Now; goal: number; setGoal: (n: number) => void; told: Told | null; last: Told | null; tell: (t: Told) => void; keep?: () => void; kept?: boolean }) {
  const [ask, setAsk] = useState<"stand" | "lifts" | null>(told ? null : "stand"), [mine, setMine] = useState<Told>(told ?? NONE);
  const to = (a: typeof ask) => { setAsk(a); scrollTo(0, 0); };
  if (ask === "stand") return <Stand key="stand" now={now} was={mine.stand} last={last} same={() => { tell(last!); setMine(last!); to(null); }} next={(stand) => { const m = { ...mine, stand }; setMine(m); if (told) { tell(m); to(null); } else to("lifts"); }} />;
  if (ask === "lifts") return <Lift key="lifts" goal={goal} was={mine} next={(l) => { const m = { ...mine, ...l }; setMine(m); tell(m); to(null); }} />;
  return <Way now={now} goal={goal} setGoal={setGoal} told={mine} ask={to} keep={keep} kept={kept} />;
}

function Stand({ now, was, last, same, next }: { now: Now; was: number | null; last: Told | null; same: () => void; next: (feet: number | null) => void }) {
  const [text, setText] = useState(was ? sayFeet(was) : ""), [oops, setOops] = useState(""), feet = readFeet(text);
  const go = () => { if (!feet) setOops("Type the feet, such as 85."); else if (feet > now.feet * 1.3) setOops(`That is further than the full throw of ${sayFeet(now.feet)}. Check that the two are not swapped.`); else next(feet); };
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <h1>How far does a standing throw go?</h1>
      <p className="lead">No turn, just the finish. Next to the full throw it says which of the two is holding the distance back.</p>
      <input className="big" inputMode="text" autoComplete="off" placeholder="85" aria-label="Standing throw in feet" value={text} onChange={(e) => { setText(e.target.value); setOops(""); }} />
      {oops && <p className="oops" role="alert">{oops}</p>}
      <div className="doors"><button type="submit">Next</button><button type="button" className="plain" onClick={() => next(null)}>I don&rsquo;t know</button></div>
      {last && !was && <button type="button" className="plain" onClick={same}>Same answers as last time</button>}
    </form>
  );
}

function Lift({ goal, was, next }: { goal: number; was: Told; next: (l: Omit<Told, "stand">) => void }) {
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(LIFTS.map(([k]) => [k, was[k] ? String(was[k]) : ""]))), [oops, setOops] = useState(""), read = (k: string) => readLift(text[k]) as { lb: number; set: boolean } | null;
  const go = () => { const wrong = LIFTS.find(([k]) => text[k].trim() && !read(k)); if (wrong) setOops(`Type the ${wrong[1].toLowerCase()} in pounds, such as 185, or a set, such as 155 x 5.`); else next({ bench: read("bench")?.lb ?? null, squat: read("squat")?.lb ?? null, clean: read("clean")?.lb ?? null }); };
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <h1>Strong enough for {goal}?</h1>
      <p className="lead">Type any of these in pounds. A set works too, such as 155 x 5, so nobody has to go and test a heaviest lift.</p>
      <div className="lifts">{LIFTS.map(([k, name]) => { const r = read(k); return <label key={k}><span>{name}</span><input inputMode="text" autoComplete="off" value={text[k]} onChange={(e) => { setText({ ...text, [k]: e.target.value }); setOops(""); }} /><small>{r?.set ? `about ${r.lb} once` : " "}</small></label>; })}</div>
      {oops && <p className="oops" role="alert">{oops}</p>}
      <div className="doors"><button type="submit" disabled={!LIFTS.some(([k]) => text[k].trim())}>Show the path</button><button type="button" className="plain" onClick={() => next({ bench: null, squat: null, clean: null })}>Skip this</button></div>
    </form>
  );
}

function Way({ now, goal, setGoal, told, ask, keep, kept }: { now: Now; goal: number; setGoal: (n: number) => void; told: Told; ask: (a: "stand" | "lifts") => void; keep?: () => void; kept?: boolean }) {
  const way = useMemo(() => path({ ...now, goal, stand: told.stand as null }) as Way, [now, goal, told.stand]), lifts = useMemo(() => strong({ bench: told.bench ?? undefined, squat: told.squat ?? undefined, clean: told.clean ?? undefined, goal, disc: now.disc }) as Lifts | null, [told, goal, now.disc]);
  const [pick, setPick] = useState(0), [sent, setSent] = useState(""), i = Math.min(pick, Math.max(0, way.steps.length - 1)), step = way.steps[i], from = Math.round(now.feet), more = Math.round(way.need) - Math.round(way.now);
  const send = async () => { const text = sayPath({ feet: now.feet, goal, way, lifts }); try { if (navigator.share) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); setSent("Copied. Paste it into a message."); } catch (e) { if ((e as Error).name !== "AbortError") setSent("This browser would not copy it."); } };
  const goalset = <div className="goalset"><button type="button" aria-label="Goal five feet shorter" onClick={() => setGoal(Math.max(40, goal - 5))}>&minus;</button><output aria-live="polite">Goal {goal} ft</output><button type="button" aria-label="Goal five feet longer" onClick={() => setGoal(Math.min(250, goal + 5))}>+</button></div>;
  if (way.there) return <div className="ask"><h1>{goal} feet is done</h1><p className="lead">This throw went {from}. Pick what comes next.</p>{goalset}</div>;
  return (
    <div className="way">
      <div className="say"><h1>{from} to {goal} feet</h1><p className="lead">{more > 0 ? <>The disc has to leave the hand {more} {more === 1 ? "mile" : "miles"} an hour faster, {Math.round(way.need)} instead of {Math.round(way.now)}.</> : <>The speed is there already.</>} {way.steps.length > 1 ? `Here it is in ${["", "", "two", "three", "four"][way.steps.length]} steps.` : "That is one step away."}</p></div>
      <Arcs now={now} steps={way.steps} pick={i} />
      <div className="grass one">
        <div className="rungs" role="tablist" aria-label="Steps">{way.steps.map((s, k) => <button type="button" role="tab" id={`rung-${k}`} aria-controls="rung" aria-selected={k === i} key={s.to} onClick={() => setPick(k)}><b>{s.to} ft</b><span>{Math.round(s.mph)} mph</span></button>)}</div>
        <section id="rung" role="tabpanel" aria-labelledby={`rung-${i}`} key={step.to}>
          <h2>{step.title}</h2><p>{step.why}</p>
          {i === 0 && way.quick && <p className="quick">{quickly(way.quick)}</p>}
          {i === 0 && way.why === "guess" && <button type="button" className="white" onClick={() => ask("stand")}>Add a standing throw to be surer</button>}
        </section>
        <dl><div><dt>Watch for</dt><dd>{step.look}</dd></div><div><dt>Do</dt><dd>{step.drill}</dd></div><div><dt>Done when you have</dt><dd>{step.done}</dd></div></dl>
      </div>
      <div className="strong">
        <div><h2>{!lifts ? "Is strength what is missing?" : lifts.says === "yes" ? `Strong enough for ${goal}` : lifts.says === "near" ? `Nearly strong enough for ${goal}` : lifts.says === "build" ? "Stronger will help" : "No yardstick for these lifts"}</h2></div>
        <div><Verdict lifts={lifts} goal={goal} told={told} now={now} /><button type="button" className="second" onClick={() => ask("lifts")}>{lifts ? "Change the lifts" : "Add the lifts"}</button></div>
      </div>
      <div className="end">
        {goalset}
        <div className="do">{keep && <button type="button" onClick={keep} disabled={kept}>{kept ? "Kept" : "Keep this throw"}</button>}<button type="button" className="second" onClick={send}>Send the path</button></div>
        {sent && <p role="status">{sent}</p>}
        <p className="note">The steps come from this throw and your answers. It sees the disc and never the body, so have somebody who knows the throw check the one thing in each step. How long a step takes is different for everyone.</p>
      </div>
    </div>
  );
}

function Verdict({ lifts, goal, told, now }: { lifts: Lifts | null; goal: number; told: Told; now: Now }) {
  const { did, chart } = lifts ?? {}, energy = <p>{goal} feet puts about as much energy into the disc as one squat with {asSquat(goal, now.disc)} pounds on the bar. What makes it hard is how quickly that has to happen.</p>;
  if (!lifts) return <>{energy}<p>Type in a bench and a squat, and see how they compare with somebody who has done it.</p></>;
  const owed = lifts.short.map((s) => `${s.by} pounds on the ${s.lift}`).join(" and "), chartSays = chart && <p>One coach&rsquo;s <a href={chart.page} target="_blank" rel="noreferrer">chart</a> asks for a {chart.bench} bench and a {chart.squat} squat at {chart.feet} feet{did ? ", which that thrower never had. Take any chart as a guide" : ""}.</p>;
  if (lifts.says === "none") return <><p>We do not know of a throw this long {now.disc === "boys" ? "with these lifts to compare" : "with this disc and its lifts to compare"}, so there is no honest number to give.</p>{energy}{chartSays}</>;
  const who = lifts.from === "did" ? <>Somebody has thrown {did!.feet} feet with a {did!.bench} bench and a {did!.squat} squat</> : <>One coach&rsquo;s <a href={chart!.page} target="_blank" rel="noreferrer">chart</a> asks for a {chart!.bench} bench and a {chart!.squat} squat at {chart!.feet} feet</>;
  const all = lifts.over === (lifts.from === "did" ? [told.bench, told.squat] : [told.bench, told.squat, told.clean]).filter(Boolean).length && lifts.over > 1;
  return (<>
    {lifts.says === "yes" ? <p>{who}, and you have {all ? "both" : "that"}. More strength is always welcome, and the feet you are missing are in the steps above.</p>
      : lifts.says === "near" ? <p>{who}. You are short of that by {owed}. Keep lifting, and start on the steps above now.</p>
        : <p>{who}. You are short of that by {owed}, so the weight room will add feet along with the steps above. Less may be enough too, since that is only the lowest we know of.</p>}
    {energy}{lifts.from === "did" && chartSays}
  </>);
}

/** This throw, the steps and the goal, side on. The disc flies the step that was picked. */
function Arcs({ now, steps, pick }: { now: Now; steps: Step[]; pick: number }) {
  const line = useRef<SVGPathElement>(null), disc = useRef<SVGGElement>(null);
  const view = useMemo(() => {
    const draw = (speed: number, angle: number) => { const f = fly({ speed, angle, disc: now.disc, tilt: FLIGHTS.usual, path: true }); return { top: f.top / FT, far: f.far / FT, d: "M" + (f.path as number[][]).filter((_, i) => i % 4 === 0).concat([[f.time, f.far, 0]]).map(([, x, y]) => `${(x / FT).toFixed(2)} ${(-y / FT).toFixed(2)}`).join("L") }; };
    const all = [draw(speedFor(now.feet * FT, { disc: now.disc, tilt: FLIGHTS.usual }), 36), ...steps.map((s) => draw(speedFor(s.to * FT, { disc: now.disc, tilt: FLIGHTS.usual }), 36))]; return { all, top: Math.max(...all.map((a) => a.top)), wide: Math.max(...all.map((a) => a.far)) };
  }, [now, steps]);
  const W = view.wide + 16, H = view.top + 8, big = W / 1000;
  useEffect(() => {
    const p = line.current, g = disc.current; if (!p || !g) return; const L = p.getTotalLength(), put = (u: number) => { const q = p.getPointAtLength(L * u), a = p.getPointAtLength(L * Math.min(1, u + 0.01)); g.setAttribute("transform", `translate(${q.x} ${q.y}) rotate(${u > 0.985 ? 0 : (Math.atan2(a.y - q.y, a.x - q.x) * 180) / Math.PI - 8})`); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { put(1); return; } let id = 0, t0 = 0; const run = (t: number) => { t0 ||= t; const u = Math.min(1, (t - t0) / 1100); put(1 - (1 - u) ** 1.7); if (u < 1) id = requestAnimationFrame(run); }; put(0); id = requestAnimationFrame(run); return () => cancelAnimationFrame(id);
  }, [pick, view]);
  return (
    <svg className="sky arcs" viewBox={`-6 ${-H} ${W} ${H + 9}`} role="img" aria-label={`This throw of ${Math.round(now.feet)} feet, and the ${steps.length === 1 ? "one step" : `${steps.length} steps`} to ${steps[steps.length - 1].to} feet.`}>
      {view.all.map((a, k) => k !== pick + 1 && <path key={k} d={a.d} className={k ? "to" : "mine"} fill="none" strokeWidth={(k ? 2.5 : 5) * big} strokeDasharray={k ? `${big} ${9 * big}` : undefined} strokeLinecap="round" />)}
      <path ref={line} d={view.all[pick + 1].d} className="on" fill="none" strokeWidth={5 * big} strokeLinecap="round" />
      <g ref={disc}><ellipse className="rim" rx={3.3} ry={1.15} /><ellipse className="face" rx={2.5} ry={0.8} /></g>
      <text x={now.feet} y={7} textAnchor="middle" className="mine">{Math.round(now.feet)}</text><text x={steps[pick].to} y={7} textAnchor="middle">{steps[pick].to}</text>
    </svg>
  );
}
