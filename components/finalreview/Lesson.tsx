/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useEffect, useState } from "react";
import { GROUP_BY_ID, UNIT_BY_ID } from "@/lib/finalreview/taxonomy.mjs";
import Figure from "./Figure";
import PracticeItem from "./Practice";
import Tutor from "./Tutor";
import { api, STATUS_ICON, STATUS_STYLE } from "./api";

export function StatusBadge({ s }: { s: { status: string; label: string } }) {
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[s.status] || STATUS_STYLE.library}`}><span aria-hidden>{STATUS_ICON[s.status]}</span>{s.label}</span>;
}
const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (<section aria-labelledby={`step-${n}-h`} id={`step-${n}`} className="rounded-xl border border-navy-900/10 bg-white p-4 shadow-sm sm:p-6"><h2 id={`step-${n}-h`} className="mb-3 flex items-center gap-3 font-display text-2xl font-semibold text-navy-900"><span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-base text-white">{n}</span>{title}</h2>{children}</section>);

export default function Lesson({ slug, id, onBack, onChanged }: { slug: string; id: string; onBack: () => void; onChanged: () => void }) {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [mixed, setMixed] = useState<any>(null);
  const [helpMsg, setHelpMsg] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => { const r = await api(slug, "lesson", { lesson: id }); if (!alive) return; if (r.ok) setData(r.data); else setErr(r.data?.error || "Could not open this lesson. Check your connection."); })();
    return () => { alive = false; };
  }, [slug, id, tick]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [id]);
  const changed = () => { onChanged(); setTick((t) => t + 1); };
  if (err) return <div role="alert" className="rounded-lg border-2 border-rose-300 bg-rose-50 p-4"><p>{err}</p><button className="mt-3 rounded-md bg-navy-900 px-4 py-2 text-white" onClick={onBack}>Back to my review</button></div>;
  if (!data) return <p role="status" className="py-10 text-center text-navy-700">Opening the lesson…</p>;
  const { lesson: L, guided, independent, status, ai } = data, grp = GROUP_BY_ID.get(L.group), unit = UNIT_BY_ID.get(L.unit);
  const figInWorked = !!L.figInWorked, R = L.reteach;
  const guidedDone = guided.filter((g: any) => g.done).length, indepDone = independent.filter((g: any) => g.done).length;
  const askTeacher = async () => { const r = await api(slug, "help", { lesson: id, message: "" }); setHelpMsg(r.ok ? "Your teacher has been told you would like help with this lesson." : "Could not send that. Try again."); };
  return (
    <article>
      <button onClick={onBack} className="min-h-11 text-sm font-semibold text-teal-800 underline">← Back to my review</button>
      <p className="mt-2 text-sm text-navy-700">{unit?.name} · Review group {grp?.n}: {grp?.name}</p>
      <h1 className="font-display text-3xl font-semibold text-navy-900">{L.name}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge s={status} /><span className="text-sm text-navy-700">{guidedDone}/{guided.length} guided · {indepDone}/{independent.length} fresh questions</span></div>
      {data.why?.length ? <p className="mt-2 rounded-md bg-amber-50 p-3 text-base"><strong>Why this lesson:</strong> {data.why.join(" ")}</p> : null}

      <div className="mt-4 grid gap-4">
        <Step n={1} title="The idea">
          <p className="text-xl leading-snug text-navy-900">{R.big}</p>
          <div className="mt-4 rounded-lg bg-cream-100 p-4">
            <p className="font-display text-lg font-semibold">{R.story.title}</p>
            <ol className="mt-2 grid gap-2.5">{R.story.beats.map((b: string, i: number) => (<li key={i} className="flex gap-3 text-lg leading-snug"><span aria-hidden className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-semibold text-white">{i + 1}</span><span>{b}</span></li>))}</ol>
          </div>
          {L.ideaFig ? <Figure fig={L.ideaFig} /> : null}
          {L.ideaFig && R.notice ? <p className="mt-1 rounded-md bg-sky-50 p-3 text-lg"><strong>What to notice:</strong> {R.notice}</p> : null}
          <p className="mt-3 rounded-md bg-emerald-50 p-3 text-lg"><strong>Remember:</strong> {R.remember}</p>
        </Step>

        <Step n={2} title="Watch me do one">
          <p className="font-semibold">How I think it through:</p>
          <ol className="mt-1 list-decimal space-y-1 pl-6 text-lg">{(L.approach || []).map((t: string, i: number) => <li key={i}>{t}</li>)}</ol>
          <div className="mt-4 rounded-lg border-2 border-navy-900/15 p-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-navy-700">Let&apos;s try one</p>
            {L.fig && figInWorked ? <Figure fig={L.fig} /> : null}
            <p className="mt-1 text-lg font-semibold">{L.worked.problem}</p>
            <ol className="mt-3 space-y-2">{L.worked.steps.map((t: string, i: number) => (<li key={i} className="flex gap-3 text-lg"><span aria-hidden className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-semibold text-white">{i + 1}</span><span><span className="sr-only">Step {i + 1}: </span>{t}</span></li>))}</ol>
            <p className="mt-3 rounded-md bg-emerald-50 p-3 text-lg"><strong>So the answer is:</strong> {L.worked.answer}</p>
          </div>
        </Step>

        <Step n={3} title="Your turn">
          <h3 className="font-semibold">First, try it with hints</h3>
          <p className="text-base text-navy-700">A hint is free. A wrong answer shows you why, then you can try again.</p>
          <ol className="mt-3 grid gap-3">{guided.slice(0, showMore ? guided.length : 2).map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={g} lesson={id} kind="guided" ai={ai} onResult={changed} number={i + 1} />)}</ol>
          <h3 className="mt-6 font-semibold">Now you do it on your own</h3>
          <p className="text-base text-navy-700">New questions. Each counts once, so give it your best try.</p>
          <ol className="mt-3 grid gap-3">{independent.slice(0, showMore ? independent.length : 2).map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={g} lesson={id} kind="indep" ai={ai} onResult={changed} number={i + 1} />)}</ol>
          {!showMore && (guided.length > 2 || independent.length > 2) ? <button onClick={() => setShowMore(true)} className="mt-4 min-h-11 rounded-md border-2 border-navy-900/30 px-4 font-semibold">I want more questions</button> : null}
        </Step>

        <details className="rounded-xl border border-navy-900/10 bg-white p-4"><summary className="cursor-pointer text-lg font-semibold">Need more detail?</summary>
          <div className="mt-3 space-y-4">
            <div><h3 className="font-semibold">Words to know</h3><dl className="mt-2 grid gap-2 sm:grid-cols-2">{L.vocab.map(([t, d]: string[]) => (<div key={t} className="rounded-md bg-cream-100 p-2.5"><dt className="font-semibold">{t}</dt><dd className="text-base">{d}</dd></div>))}</dl></div>
            <div><h3 className="font-semibold">The longer explanation</h3>{L.explain.map((p: string, i: number) => <p key={i} className="mt-2 text-base leading-relaxed">{p}</p>)}</div>
            <div><h3 className="font-semibold">A common mix-up</h3><p className="mt-1 rounded-md bg-rose-50 p-2.5"><strong>People often think:</strong> {L.misconception.wrong}</p><p className="mt-1 rounded-md bg-emerald-50 p-2.5"><strong>Actually:</strong> {L.misconception.right}</p></div>
            <div><h3 className="font-semibold">After this lesson you can…</h3><ul className="mt-1 list-disc space-y-1 pl-6">{L.skills.map((sk: any) => (<li key={sk.id}>{L.covers[sk.id]} <StatusBadge s={sk.status} /></li>))}</ul></div>
            <div><h3 className="font-semibold">Mixed check for this review group</h3><p className="text-base">A short set that mixes this group&apos;s topics.</p>
              {mixed ? <ol className="mt-3 grid gap-3">{mixed.map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={{ ...g, role: "mixed" }} lesson={id} kind="indep" ai={ai} onResult={changed} number={i + 1} />)}{!mixed.length ? <li>You have seen every mixed question for this group.</li> : null}</ol>
                : <button className="mt-2 min-h-11 rounded-md bg-navy-900 px-4 font-semibold text-white" onClick={async () => { const r = await api(slug, "mixed", { group: L.group }); if (r.ok) setMixed(r.data.items); }}>Start the mixed check</button>}</div>
          </div>
        </details>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl bg-cream-100 p-4 print:hidden">
        {ai ? <Tutor slug={slug} lesson={id} label="Ask the tutor about this lesson" /> : null}
        <button onClick={askTeacher} className="min-h-11 rounded-md border-2 border-navy-900/30 px-4 font-semibold">Ask my teacher for help</button>
        {helpMsg ? <p role="status">{helpMsg}</p> : null}
        <button onClick={onBack} className="ml-auto min-h-11 rounded-md bg-teal-700 px-5 font-semibold text-white">Back to my review</button>
      </div>
      <p className="sr-only" aria-live="polite">{status.label}</p>
    </article>
  );
}
