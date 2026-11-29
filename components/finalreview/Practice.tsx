/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useRef, useState } from "react";
import QuestionCard, { hasAnswer } from "./QuestionCard";
import Tutor from "./Tutor";
import { api, newKey } from "./api";

type Result = { correct: boolean; final: boolean; feedback?: string[]; hint?: string; answer?: string; explanation?: string; tries: number };
/** One practice question (guided or independent). Each press of Check carries a request key so a double click or a retry after a lost reply counts once. */
export default function PracticeItem({ slug, item, lesson, kind, ai, onResult, number }: { slug: string; item: any; lesson: string; kind: "guided" | "indep"; ai: boolean; onResult: () => void; number: number }) {
  const [resp, setResp] = useState<any>(null);
  const [unsure, setUnsure] = useState(false);
  const [res, setRes] = useState<Result | null>(item.done ? { correct: !!item.lastCorrect, final: true, tries: item.tries } : null);
  const [hint, setHint] = useState<{ text: string; level: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const key = useRef<string | null>(null);
  const finished = !!res?.final;

  const check = async () => {
    if (busy || !hasAnswer(item, resp)) return; setBusy(true); setMsg(""); key.current ||= newKey();
    const r = await api(slug, "practice", { item: item.id, lesson, clientKey: key.current, response: resp, unsure });
    setBusy(false);
    if (r.status === 0 || r.status >= 500) { setMsg("The connection dropped. Press Check again; it will not count twice."); return; }
    if (!r.ok) { setMsg(r.data?.error || "Could not check that."); if (r.status === 409) onResult(); return; }
    key.current = null; setRes(r.data); setHint(null); onResult(); if (!r.data.correct && !r.data.final) setResp(null);
  };
  const getHint = async () => { const r = await api(slug, "hint", { item: item.id, lesson }); if (r.ok) setHint({ text: r.data.hint, level: r.data.level, total: r.data.total }); else setMsg(r.data?.error || "No hint right now."); };

  return (
    <li className="rounded-xl border border-navy-900/10 bg-white p-4 shadow-sm">
      <p className="mb-2 text-sm font-semibold text-navy-700">{kind === "guided" ? "Guided practice" : "Fresh question"} {number}{kind === "indep" ? " · one try, no hints counted as independent" : ""}</p>
      {finished && item.done && !resp ? (
        <div><p className="text-base font-semibold">{item.stem}</p><p className="mt-2 text-navy-700">You already finished this question and your result is saved.</p></div>
      ) : (
        <QuestionCard item={item} resp={resp} onChange={setResp} disabled={finished} idPrefix={`p-${kind}`} headingLevel={3} />
      )}
      {!finished ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={check} disabled={busy || !hasAnswer(item, resp)} className="min-h-12 rounded-md bg-teal-700 px-5 font-semibold text-white disabled:opacity-50">{busy ? "Checking…" : "Check my answer"}</button>
          <button onClick={getHint} className="min-h-12 rounded-md border-2 border-navy-900/30 px-4 font-semibold">{hint ? "Another hint" : "Hint"}</button>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={unsure} onChange={(e) => setUnsure(e.target.checked)} className="h-5 w-5 accent-teal-700" /> I am guessing</label>
        </div>
      ) : null}
      {hint ? <p className="mt-3 rounded-md bg-amber-50 p-3 text-base" role="status"><strong>Hint {hint.level}:</strong> {hint.text}</p> : null}
      {msg ? <p className="mt-2 text-rose-800" role="alert">{msg}</p> : null}
      {res && !finished ? (
        <div className="mt-3 rounded-md bg-rose-50 p-3" role="status"><p className="font-semibold">Not quite. Try again.</p>{res.feedback?.map((f, i) => <p key={i} className="mt-1">{f}</p>)}{res.hint ? <p className="mt-2"><strong>Hint:</strong> {res.hint}</p> : null}</div>
      ) : null}
      {res && finished && (res.answer || res.explanation) ? (
        <div className={`mt-3 rounded-md p-3 ${res.correct ? "bg-emerald-50" : "bg-cream-100"}`} role="status">
          <p className="font-semibold">{res.correct ? "Correct." : "This one was missed. Here is how it works."}</p>
          {!res.correct && res.feedback?.map((f, i) => <p key={i} className="mt-1">{f}</p>)}
          <p className="mt-1"><strong>Answer:</strong> {res.answer}</p><p className="mt-1">{res.explanation}</p>
        </div>
      ) : null}
      {ai ? <Tutor slug={slug} lesson={lesson} item={item.id} label={finished ? "Ask the tutor about this one" : "Talk it through (no answers until you try)"} /> : null}
    </li>
  );
}
