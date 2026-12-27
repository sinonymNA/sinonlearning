"use client";
import { useState } from "react";
import { QUIZ, said } from "@/lib/courses/bubbles/quiz.mjs";

export default function Quiz({ best, onEnd }: { best: number | null; onEnd: (score: number) => void }) {
  const [at, setAt] = useState(0), [picks, setPicks] = useState<number[]>([]), q = QUIZ[at], pick = picks[at], score = picks.filter((p, i) => p === QUIZ[i].right).length;
  const choose = (i: number) => { if (pick !== undefined) return; const n = [...picks]; n[at] = i; setPicks(n); if (at === QUIZ.length - 1) onEnd(n.filter((p, k) => p === QUIZ[k].right).length); };
  if (at === QUIZ.length) return <div className="quiz" role="status"><p className="score">{score}<small> of 5</small></p><h3>{said(score)}</h3><button type="button" className="btn" onClick={() => { setPicks([]); setAt(0); }}>Try again</button></div>;
  return (
    <div className="quiz">
      <p className="dots" aria-label={`Question ${at + 1} of 5`}>{QUIZ.map((x, i) => <i key={x.q} className={i === at ? "on" : picks[i] === undefined ? "" : picks[i] === x.right ? "yes" : "no"} />)}{best !== null && picks.length === 0 && <span>Your last score: {best} of 5</span>}</p>
      <h3>{q.q}</h3>
      <ul>{q.choices.map((c, i) => <li key={c}><button type="button" aria-pressed={pick === i} disabled={pick !== undefined && pick !== i && i !== q.right} className={pick === undefined ? "" : i === q.right ? "yes" : i === pick ? "no" : "dim"} onClick={() => choose(i)}><b aria-hidden="true">{"ABCD"[i]}</b><span>{c}{pick !== undefined && (i === pick || i === q.right) && <em>{i === pick && i !== q.right ? "Not this one. " : ""}{q.why[i]}</em>}</span></button></li>)}</ul>
      {pick !== undefined && <button type="button" className="btn" onClick={() => setAt(at + 1)}>{at === QUIZ.length - 1 ? "See how you did" : "Next question"}</button>}
    </div>
  );
}
