"use client";
import { useMemo, useState } from "react";
import { DISCS, FLIGHTS, FT, MPH, fly, speedFor } from "../../lib/throwlab/flight.mjs";
import { gains, goal as asks, readFeet, sayFeet } from "../../lib/throwlab/plan.mjs";

export type DiscId = "women" | "boys" | "junior" | "men";
export type Reading = { speed: number; angle: number; give: number; angleGive: number; disc: DiscId; feet: number | null; time?: number; how: "clock" | "film"; tilt?: number; wind?: number; far?: number; farGive?: number; away?: number; tall?: number; pictures?: number; shot?: string; height?: number; slow?: number; circle?: boolean; walked?: number; taped?: (feet: number) => Partial<Reading>; sharpen?: () => void; wrong?: () => void };
type Gain = { id: "speed" | "angle" | "tilt" | "height"; feet: number; lose?: number; way?: number; unsure?: boolean };

const ft = (n: number) => (n < 0.95 ? "under 1 ft" : `${n < 10 ? Math.round(n * 2) / 2 : Math.round(n)} ft`);
function words(g: Gain): [string, string] {
  if (g.id === "speed") return ["Every mile an hour of speed", "This is where the distance is. It comes from the legs, the long pull and the finish."];
  if (g.id === "height") return ["Letting go four inches higher", "Finish tall, with a long arm."];
  if (g.id === "tilt") return ["A flatter, cleaner disc", `A nose-up or wobbling disc loses about ${ft(g.lose ?? 0)}. Watch it from behind the cage.`];
  if (g.unsure || g.feet < 0.5) return ["The angle", "It looks fine from here. A few degrees either way is within what this can see."];
  return [g.way! > 0 ? "Letting it go a little higher up" : "Keeping it lower", g.way! > 0 ? "It left flat. Let the hips and chest lift it, with the arm staying long." : "It left steep, which spends speed on height."];
}

/** What the throw was, and what would send it further. Still: this is read between throws. */
export default function Result({ r, toPath, goal, setGoal, keep, kept, again, setFeet }: { r: Reading; toPath: () => void; goal: number; setGoal: (n: number) => void; keep: () => void; kept: boolean; again: () => void; setFeet: (n: number) => void }) {
  const [tape, setTape] = useState(""), typed = readFeet(tape);
  const film = r.how === "film", mph = r.speed * MPH, give = Math.max(1, Math.round(r.give * MPH));
  const view = useMemo(() => {
    const line = (speed: number, angle: number, tilt: number = FLIGHTS.usual, wind = 0, height = 1.6) => { const f = fly({ speed, angle, disc: r.disc, tilt, wind, height, path: true }); return { ...f, d: "M" + (f.path as number[][]).filter((_, i) => i % 4 === 0).concat([[f.time, f.far, 0]]).map(([, x, y]) => `${(x / FT).toFixed(2)} ${(-y / FT).toFixed(2)}`).join("L") }; };
    const mine = line(r.speed, r.angle, r.tilt, r.wind, r.height), aim = line(speedFor(goal * FT, { disc: r.disc, tilt: FLIGHTS.usual }), 36);
    return { mine, aim, tip: Math.max(mine.top, aim.top) / FT, wide: Math.max(goal, mine.far / FT, r.feet ?? 0) };
  }, [r, goal]);
  const need = asks({ feet: goal, now: r.speed, disc: r.disc }), list = gains(r) as Gain[], far = r.feet ?? r.far ?? view.mine.far / FT;
  const W = view.wide + 14, H = view.tip + 9, big = W / 1000;
  return (
    <div className="out">
      <div className="say">
        <h1>{Math.round(mph)} miles an hour</h1>
        <dl className="facts">
          <div><dt>{r.walked ? <>walked, &plusmn; {r.walked} ft</> : r.feet ? "taped" : r.farGive ? <>should go, &plusmn; {Math.round(r.farGive)} ft</> : "should go"}</dt><dd>{r.feet ? sayFeet(r.feet) : `${Math.round(far)} ft`}</dd></div>
          <div><dt>angle, &plusmn; {Math.round(r.angleGive)}&deg;</dt><dd>{Math.round(r.angle)}&deg;</dd></div>
          <div><dt>high</dt><dd>{Math.round(view.mine.top / FT)} ft</dd></div>
          <div><dt>in the air</dt><dd>{(r.time ?? view.mine.time).toFixed(1)} s</dd></div>
        </dl>
        {goal - far > 2 && <button type="button" className="onward" onClick={toPath}>The path to {goal} feet</button>}
      </div>
      <div className={`show${r.shot ? " two" : ""}`}>
      <svg className="sky" viewBox={`-4 ${-H} ${W} ${H}`} role="img" aria-label={`The flight of this throw, ${Math.round(far)} feet, beside a throw of ${goal} feet.`}>
        <path d={view.aim.d} fill="none" stroke="#7c8086" strokeWidth={2.5 * big} strokeDasharray={`${1 * big} ${9 * big}`} strokeLinecap="round" />
        <path d={view.mine.d} fill="none" stroke="#ff5229" strokeWidth={6 * big} strokeLinecap="round" />
        <g className="goal" strokeWidth={2 * big}><line x1={goal} x2={goal} y1={0} y2={-6} /></g>
        <text x={goal} y={-7.2} textAnchor="middle">Goal</text>
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn on this device a moment ago; there is no file to fetch */}
      {r.shot && <figure className="proof"><img src={r.shot} alt="Your film, with the circle, the disc wherever it was found, and the flight worked out from them." /><figcaption>The dots are the disc in your film. The yellow line is the flight that fits them.{r.wrong && <> <button type="button" className="plain" onClick={r.wrong}>That is not the disc</button></>}</figcaption></figure>}
      </div>
      <div className="grass">
        <div>
          <h2>{need.more > 0.75 ? `${goal} feet needs about ${Math.round(need.need)}, which is ${Math.round(need.need) - Math.round(mph) || 1} more` : `That is fast enough for ${goal} feet`}</h2>
          {film && r.feet ? <p>The distance settles the speed, to about {give} {give === 1 ? "mile" : "miles"} an hour. The angle comes from the disc in {r.pictures} pictures of your film. {DISCS[r.disc].label} disc.</p>
            : <p>The speed is good to about {give} {give === 1 ? "mile" : "miles"} an hour. {film ? `It comes from the circle and the disc in ${r.pictures} pictures of your film.` : "It comes from the distance and the time in the air."} {DISCS[r.disc].label} disc.</p>}
          {film && (r.slow ?? 1) > 1 && <p>The film is slow motion, about {r.slow} times slower than life, and that has been allowed for.</p>}
          {film && r.away && <p>It puts the phone about {Math.round(r.away)} feet from the circle. If that is far from where you were, {r.circle ? "tap the circle again" : "check that the dots sit on the disc"}.</p>}
          {film && r.feet && r.far !== undefined && (Math.abs(r.feet - r.far) > 1.25 * (r.farGive ?? 0)
            ? <p><b>The film and the distance do not agree.</b> The film says {Math.round(r.far)} feet, give or take {Math.round(r.farGive ?? 0)}. Check the distance first, then the circle.</p>
            : <p>On its own, the film would have said {Math.round(r.far)} feet, give or take {Math.round(r.farGive ?? 0)}.</p>)}
          {r.sharpen && <div className="finer"><p>The angle could be {Math.round(r.angleGive)} degrees out. Four taps on the circle make it surer.</p><button type="button" className="white" onClick={r.sharpen}>Tap the circle</button></div>}
          {film && !r.feet && r.taped && <form className="taped" onSubmit={(e) => { e.preventDefault(); if (typed) setFeet(typed); }}><label>Taped it? <input inputMode="text" placeholder="118 6" aria-label="Taped distance in feet and inches" value={tape} onChange={(e) => setTape(e.target.value)} /></label><button type="submit" disabled={!typed}>Add</button></form>}
          <div className="goalset"><button type="button" aria-label="Goal five feet shorter" onClick={() => setGoal(Math.max(40, goal - 5))}>&minus;</button><output aria-live="polite">Goal {goal} ft</output><button type="button" aria-label="Goal five feet longer" onClick={() => setGoal(Math.min(250, goal + 5))}>+</button></div>
          <div className="do"><button type="button" className="white" onClick={keep} disabled={kept}>{kept ? "Kept" : "Keep this throw"}</button><button type="button" className="plain" onClick={again}>Another throw</button></div>
        </div>
        <ul>{list.map((g) => { const [t, p] = words(g); return <li key={g.id}><b>{t}</b><span>{g.id === "angle" && (g.unsure || g.feet < 0.5) ? "" : g.feet < 0.95 ? "under 1 ft" : `+${ft(g.feet)}`}</span><p>{p}</p></li>; })}</ul>
      </div>
    </div>
  );
}
