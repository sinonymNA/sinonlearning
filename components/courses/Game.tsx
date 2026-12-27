"use client";
import { useEffect, useRef, useState } from "react";
import { BEST, fresh, HELD, MOMENTS, over, play, START, verdict, worth } from "@/lib/courses/bubbles/game.mjs";

const pounds = (n: number) => `£${Math.round(n).toLocaleString("en-US")}`;
/** A number that runs to its new value. */
function Count({ to }: { to: number }) {
  const [n, setN] = useState(to), from = useRef(to);
  useEffect(() => {
    const a = from.current; if (a === to) return;
    let raf = 0; const t0 = performance.now(), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const go = (t: number) => { const k = still ? 1 : Math.min(1, (t - t0) / 650), v = a + (to - a) * (1 - (1 - k) ** 3); from.current = v; setN(v); if (k < 1) raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{pounds(n)}</>;
}
const W = 640, H = 300, X = (i: number) => 34 + (i * (W - 68)) / (MOMENTS.length - 1), Y = (p: number) => H - 34 - (p / 1000) * (H - 74);
export default function Game({ onEnd }: { onEnd: (end: number) => void }) {
  const [g, setG] = useState(fresh), m = MOMENTS[g.at], last = over(g), end = last ? verdict(g) : null, own = g.shares > 0;
  const move = (what: "buy" | "sell" | "wait") => { const n = play(g, what); setG(n); if (over(n)) onEnd(Math.round(worth(n))); };
  const line = MOMENTS.slice(0, g.at + 1).map((q, i) => `${X(i)},${Y(q.price)}`).join(" ");
  return (
    <div className="game">
      <div className="graph">
        <p className="when"><span>{m.when}, 1720</span><b><Count to={m.price} /></b><small>for one share</small></p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Share price so far: ${MOMENTS.slice(0, g.at + 1).map((q) => `${q.when} ${pounds(q.price)}`).join(", ")}`}>
          <line x1="20" x2={W - 20} y1={Y(0)} y2={Y(0)} className="ground" />
          {g.at > 0 && <><polygon points={`${X(0)},${Y(0)} ${line} ${X(g.at)},${Y(0)}`} className="under" /><polyline points={line} className="line" /></>}
          {MOMENTS.slice(0, g.at + 1).map((q, i) => <circle key={q.when} cx={X(i)} cy={Y(q.price)} r={i === g.at ? 9 : 5} className={g.log[i] ?? ""} />)}
          {MOMENTS.slice(0, g.at + 1).map((q, i) => i < g.at && g.log[i] !== "wait" && <text key={q.when} x={X(i)} y={Y(q.price) - 16} textAnchor="middle">{g.log[i] === "buy" ? "bought" : "sold"}</text>)}
        </svg>
      </div>
      <div className="desk">
        {end ? <div role="status"><h3>{end.title}</h3><p>{end.text}</p>
          <dl><div><dt>You</dt><dd>{pounds(end.end)}</dd></div><div><dt>Bought in January and never sold</dt><dd>{pounds(HELD)}</dd></div><div><dt>Perfect luck</dt><dd>{pounds(BEST)}</dd></div></dl>
          <p className="small">Newton made about £20,000 in the spring, bought back in at about twice the price, and lost at least £10,000 of his money by most careful counts.</p>
          <button type="button" className="btn" onClick={() => setG(fresh())}>Play again</button></div>
          : <><p className="news" aria-live="polite">{m.news}</p>
            <p className="have"><span>You have</span><b><Count to={worth(g)} /></b><small>{own ? `in ${g.shares.toFixed(1)} shares` : "in cash"}</small></p>
            <p className="moves">{own ? <button type="button" className="btn" onClick={() => move("sell")}>Sell everything</button> : <button type="button" className="btn" onClick={() => move("buy")}>Buy with all of it</button>}<button type="button" className="btn calm" onClick={() => move("wait")}>{own ? "Hold on" : "Stay out"}</button></p>
            <p className="small">You start with {pounds(START)}. Prices are rounded from real records.</p></>}
      </div>
    </div>
  );
}
