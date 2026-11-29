/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useState } from "react";
import { DOMAINS, LESSON_BY_ID, SKILL_BY_ID, UNITS, GROUPS, LESSONS, GROUP_BY_ID, UNIT_BY_ID } from "@/lib/finalreview/taxonomy.mjs";
import { StatusBadge } from "./Lesson";
import QuestionCard from "./QuestionCard";
import Tutor from "./Tutor";
import { api, newKey, OUTCOME } from "./api";

const LB = LESSON_BY_ID as Map<string, any>, SB = SKILL_BY_ID as Map<string, any>, GB = GROUP_BY_ID as Map<string, any>, UB = UNIT_BY_ID as Map<string, any>;

function CodeCard({ code, problem, slug }: { code: string | null; problem: string | null; slug: string }) {
  const [copied, setCopied] = useState(false);
  const link = typeof location !== "undefined" ? `${location.origin}/final-review/${slug}` : "";
  const copy = async () => { try { await navigator.clipboard.writeText(code || ""); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); window.prompt("Copy your code:", code || ""); } };
  if (!code) return <section className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4"><h2 className="font-display text-xl font-semibold">We could not make a return code</h2><p className="mt-1">{problem || "Please tell your teacher."}</p></section>;
  return (
    <section aria-labelledby="codehead" className="rounded-xl border-2 border-teal-700 bg-teal-50 p-4 sm:p-5">
      <h2 id="codehead" className="font-display text-xl font-semibold text-navy-900">Save your review code</h2>
      <p className="mt-1 text-2xl font-semibold text-navy-900">Your code is <span className="rounded bg-white px-2 tracking-[0.25em]" aria-label={`Your code is ${code.split("").join(" ")}`}>{code}</span>.</p>
      <p className="mt-1">Enter this code on this class&apos;s Final Exam Review page to continue.</p>
      <div className="mt-3 flex flex-wrap gap-2 print:hidden"><button onClick={copy} className="min-h-11 rounded-md bg-teal-700 px-4 font-semibold text-white">{copied ? "Copied ✓" : "Copy Code"}</button><button onClick={() => window.print()} className="min-h-11 rounded-md border-2 border-teal-700 px-4 font-semibold text-teal-800">Print my plan</button></div>
      <p className="mt-2 break-all text-sm text-navy-700">Return link: {link}</p>
      <p className="mt-1 text-sm text-navy-700">Write it down or take a photo. A teacher can issue a new code if you lose it, but only if your attempt can be identified.</p>
    </section>
  );
}

const lessonCard = (id: string, data: any, onOpen: (id: string) => void, big = false) => {
  const L = LB.get(id), d = data.plan.detail[id], st = data.state.lessons[id], g = GB.get(L.group), u = UB.get(L.unit);
  return (
    <li key={id} className={`rounded-xl border bg-white p-4 shadow-sm ${big ? "border-2 border-teal-700/50" : "border-navy-900/10"}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-navy-700">{u.name} · {g.name}</p>
      <h3 className="mt-0.5 font-display text-xl font-semibold text-navy-900">{L.name}</h3>
      <div className="mt-1"><StatusBadge s={st} /></div>
      {d?.reasons?.length ? <ul className="mt-2 list-disc pl-5 text-base">{d.reasons.slice(0, big ? 3 : 2).map((r: string, i: number) => <li key={i}>{r}</li>)}</ul> : null}
      {d?.why?.length ? <p className="mt-1 text-sm text-navy-700">{d.why.map((w: string) => w[0].toUpperCase() + w.slice(1)).join(" · ")}</p> : null}
      <button onClick={() => onOpen(id)} className="mt-3 min-h-11 rounded-md border-2 border-navy-900 px-4 font-semibold hover:bg-navy-900 hover:text-white">{st.status === "independent" ? "Review again" : "Open lesson"}</button>
    </li>
  );
};

export default function Review({ slug, data, onOpenLesson, onRefresh, onSignOut }: { slug: string; data: any; onOpenLesson: (id: string) => void; onRefresh: () => void; onSignOut: () => void }) {
  const { result, plan, state } = data;
  const [diag, setDiag] = useState<any>(null);
  const [reflection, setReflection] = useState("");
  const [shown, setShown] = useState(false);
  const [help, setHelp] = useState("");
  const [followups, setFollowups] = useState<any>(null);
  const [fuResult, setFuResult] = useState<Record<string, any>>({});
  const [fuResp, setFuResp] = useState<Record<string, any>>({});
  const first = plan.top[0];
  const openDiag = async (id: string) => { setShown(false); setReflection(""); const r = await api(slug, "diag_item", { item: id }); if (r.ok) setDiag(r.data); };
  const reveal = async () => { if (!diag) return; const r = await api(slug, "diag_item", { item: diag.item.id, reflection }); if (r.ok) { setDiag(r.data); setShown(true); } };
  const askTeacher = async () => { const r = await api(slug, "help", { message: "" }); setHelp(r.ok ? "Your teacher has been told you would like help." : "Could not send that. Try again."); };
  const loadFollow = async () => { const r = await api(slug, "followups"); if (r.ok) setFollowups(r.data.followups); };
  const checkFollow = async (f: any) => { const r = await api(slug, "practice", { item: f.q.id, lesson: LB.get(SB.get(f.skill).lesson)?.id, clientKey: newKey(), response: fuResp[f.q.id] }); if (r.ok) { setFuResult((x) => ({ ...x, [f.q.id]: r.data })); onRefresh(); } };
  const notes: Record<string, string> = { "limited-evidence": "You answered everything correctly. That is a great start, but one question per skill is limited evidence, so your plan below suggests quick confirmation checks rather than saying you have mastered everything.", blank: "You did not answer any questions, so this plan starts with the lessons that carry the most points on the final exam. Take the diagnostic again with a teacher's help or try the lessons below." };

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-navy-900">Your personal review</h1>
      <p className="mt-1 text-navy-800">You earned <strong>{result.earned}</strong> of {result.max} points on the diagnostic ({Math.round(result.pct)}%). This is a practice check to build your plan, not your exam grade. Your score never changes as you study; your lesson badges do.</p>
      {plan.note && notes[plan.note] ? <p className="mt-2 rounded-md bg-sky-50 p-3">{notes[plan.note]}</p> : null}

      <div className="mt-4"><CodeCard code={data.code} problem={data.codeProblem} slug={slug} /></div>

      <section className="mt-6" aria-labelledby="top3">
        <h2 id="top3" className="font-display text-2xl font-semibold text-navy-900">Your three priority lessons</h2>
        <p className="text-navy-700">Chosen from what you missed, what you skipped, repeated errors, lessons that come first, and how many points each topic is worth on the final exam.</p>
        <button onClick={() => onOpenLesson(first)} className="mt-3 min-h-12 rounded-md bg-teal-700 px-6 text-lg font-semibold text-white hover:bg-teal-800">Start My Review</button>
        <ol className="mt-3 grid gap-3 md:grid-cols-3">{plan.top.map((id: string) => lessonCard(id, data, onOpenLesson, true))}</ol>
      </section>

      {plan.recommended.length ? (
        <section className="mt-8" aria-labelledby="rec"><h2 id="rec" className="font-display text-2xl font-semibold">More recommended lessons</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">{plan.recommended.map((id: string) => lessonCard(id, data, onOpenLesson))}</ul></section>
      ) : null}

      <section className="mt-8" aria-labelledby="dom">
        <h2 id="dom" className="font-display text-2xl font-semibold">Results by domain</h2>
        <ul className="mt-3 grid gap-2">{result.domains.map((d: any) => (
          <li key={d.id} className="rounded-lg border border-navy-900/10 bg-white p-3"><div className="flex flex-wrap justify-between gap-2"><span className="font-semibold">{d.name}</span><span className="tabular-nums">{d.earned} / {d.max} ({Math.round(d.pct)}%) · worth {d.examPoints} of 78 exam points</span></div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-cream-300" role="img" aria-label={`${Math.round(d.pct)} percent`}><div className="h-full bg-teal-700" style={{ width: `${d.pct}%` }} /></div></li>))}</ul>
        <details className="mt-3 rounded-lg border border-navy-900/10 bg-white p-3"><summary className="cursor-pointer font-semibold">Skill-by-skill results</summary>
          {DOMAINS.map((d: any) => (<div key={d.id} className="mt-3"><h3 className="font-semibold">{d.name}</h3><ul className="mt-1 divide-y divide-navy-900/10">{result.items.filter((i: any) => i.domain === d.id).map((i: any) => { const sk = SB.get(i.skill); return (<li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-base"><span>{sk.name}</span><span className="flex items-center gap-2"><span className={i.outcome === "correct" ? "text-emerald-800" : "text-rose-800"}>{OUTCOME[i.outcome]}{i.unsure ? " (unsure)" : ""}</span><button className="text-sm font-semibold text-teal-800 underline" onClick={() => onOpenLesson(sk.lesson)}>Lesson</button></span></li>); })}</ul></div>))}
        </details>
      </section>

      <section className="mt-8 print:hidden" aria-labelledby="fu"><h2 id="fu" className="font-display text-2xl font-semibold">Optional quick checks</h2>
        <p className="text-navy-700">A few skills were guessed, partly right or not tested. These short checks help confirm what you really know. They are optional and never change your diagnostic score.</p>
        {!followups ? <button onClick={loadFollow} className="mt-2 min-h-11 rounded-md border-2 border-navy-900/30 px-4 font-semibold">Show quick checks</button> : (
          <ul className="mt-3 grid gap-3">{followups.length === 0 ? <li>No quick checks needed.</li> : null}{followups.map((f: any) => (
            <li key={f.skill} className="rounded-xl border border-navy-900/10 bg-white p-4"><p className="mb-1 text-sm font-semibold text-navy-700">{f.name}</p>
              {f.done || fuResult[f.q?.id] ? <p>{fuResult[f.q?.id] ? (fuResult[f.q.id].correct ? "Correct. That confirms it." : `Not this time. ${fuResult[f.q.id].explanation || ""}`) : "You already did this check."}</p> : (<><QuestionCard item={f.q} resp={fuResp[f.q.id]} onChange={(r) => setFuResp((x) => ({ ...x, [f.q.id]: r }))} idPrefix="fu" headingLevel={3} /><button onClick={() => checkFollow(f)} className="mt-3 min-h-11 rounded-md bg-teal-700 px-4 font-semibold text-white">Check</button></>)}</li>))}</ul>)}
      </section>

      <section className="mt-8" aria-labelledby="lib"><h2 id="lib" className="font-display text-2xl font-semibold">Full lesson library</h2>
        <p className="text-navy-700">All 38 lessons, by course unit. Open any lesson any time.</p>
        {UNITS.map((u: any) => { const ls = LESSONS.filter((l: any) => l.unit === u.id); return (<details key={u.id} className="mt-2 rounded-lg border border-navy-900/10 bg-white p-3"><summary className="cursor-pointer font-semibold">{u.name} <span className="font-normal text-navy-700">({ls.length} lessons)</span></summary>
          {GROUPS.filter((g: any) => ls.some((l: any) => l.group === g.id)).map((g: any) => (<div key={g.id} className="mt-2"><p className="text-sm font-semibold text-navy-700">Review group {g.n}: {g.name}</p><ul className="mt-1 grid gap-1">{ls.filter((l: any) => l.group === g.id).map((l: any) => (<li key={l.id} className="flex flex-wrap items-center justify-between gap-2"><button onClick={() => onOpenLesson(l.id)} className="min-h-11 text-left font-semibold text-teal-800 underline">{l.name}</button><StatusBadge s={state.lessons[l.id]} /></li>))}</ul></div>))}</details>); })}
      </section>

      <section className="mt-8 print:hidden" aria-labelledby="rev"><h2 id="rev" className="font-display text-2xl font-semibold">Review my diagnostic answers</h2>
        <p className="text-navy-700">Pick a question to see what you answered. You can tell us what you were thinking first; then the explanation opens.</p>
        <div className="mt-2 flex flex-wrap gap-2">{result.items.map((i: any, n: number) => (<button key={i.id} onClick={() => openDiag(i.id)} aria-label={`Question ${n + 1}, ${OUTCOME[i.outcome]}`} className={`min-h-11 min-w-11 rounded-md border-2 px-2 text-sm font-semibold ${i.outcome === "correct" ? "border-emerald-400 bg-emerald-50" : i.outcome === "blank" ? "border-amber-400 bg-amber-50" : "border-rose-300 bg-rose-50"}`}>{n + 1}</button>))}</div>
        {diag ? (
          <div className="mt-3 rounded-xl border border-navy-900/10 bg-white p-4">
            <QuestionCard item={diag.item} resp={diag.response} onChange={() => undefined} disabled idPrefix="rv" headingLevel={3} />
            <p className="mt-3 font-semibold">{diag.blank ? "You skipped this question." : diag.correct ? "You answered this correctly." : diag.earned > 0 ? "You earned part of the credit." : "You missed this one."}</p>
            {!shown ? (<div className="mt-2"><label htmlFor="refl" className="block text-base">{diag.opening}</label><textarea id="refl" value={reflection} onChange={(e) => setReflection(e.target.value.slice(0, 500))} rows={2} className="mt-1 w-full rounded-md border-2 border-navy-900/25 p-2" placeholder="Optional: write what you were thinking" /><button onClick={reveal} className="mt-2 min-h-11 rounded-md bg-navy-900 px-4 font-semibold text-white">Show the explanation</button></div>)
              : (<div className="mt-2 rounded-md bg-cream-100 p-3"><p><strong>Answer:</strong> {diag.answer}</p><p className="mt-1">{diag.explanation}</p>{diag.feedback?.map((f: string, i: number) => <p key={i} className="mt-1 text-navy-800">{f}</p>)}<button className="mt-2 min-h-11 font-semibold text-teal-800 underline" onClick={() => onOpenLesson(diag.lesson)}>Open the lesson for this skill</button>{data.ai ? <Tutor slug={slug} item={diag.item.id} lesson={diag.lesson} opening={diag.opening} label="Talk it through with the tutor" /> : null}</div>)}
          </div>) : null}
      </section>

      <section className="mt-8 flex flex-wrap items-center gap-3 rounded-xl bg-cream-100 p-4 print:hidden">
        <button onClick={askTeacher} className="min-h-11 rounded-md border-2 border-navy-900/30 px-4 font-semibold">Ask my teacher for help</button>{help ? <p role="status">{help}</p> : null}
        <button onClick={onSignOut} className="ml-auto min-h-11 text-sm font-semibold underline">Close this review on this device</button>
      </section>
      <p className="mt-4 hidden text-sm print:block">Your review plan: {plan.top.map((id: string) => LB.get(id).name).join(" → ")}. Code: {data.code}. Return to this class&apos;s Final Exam Review page and enter your code.</p>
    </div>
  );
}
