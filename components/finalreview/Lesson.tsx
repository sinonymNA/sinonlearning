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
const Part = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (<section aria-labelledby={`part-${n}`} className="rounded-xl border border-navy-900/10 bg-white p-4 shadow-sm sm:p-5"><h2 id={`part-${n}`} className="mb-2 flex items-center gap-2 font-display text-xl font-semibold text-navy-900"><span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-navy-900 text-sm text-white">{n}</span>{title}</h2>{children}</section>);

export default function Lesson({ slug, id, onBack, onChanged }: { slug: string; id: string; onBack: () => void; onChanged: () => void }) {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [mixed, setMixed] = useState<any>(null);
  const [helpMsg, setHelpMsg] = useState("");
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
        <Part n={1} title="What you will learn"><p className="text-lg">{L.goal}</p></Part>
        <Part n={2} title="Key words"><dl className="grid gap-2 sm:grid-cols-2">{L.vocab.map(([t, d]: string[]) => (<div key={t} className="rounded-md bg-cream-100 p-2.5"><dt className="font-semibold">{t}</dt><dd className="text-base">{d}</dd></div>))}</dl></Part>
        <Part n={3} title="The idea, step by step">{L.explain.map((p: string, i: number) => <p key={i} className="mt-2 text-base leading-relaxed first:mt-0">{p}</p>)}{L.fig ? <Figure fig={L.fig} /> : null}</Part>
        <Part n={4} title={`A short story: ${L.story.title}`}><p className="text-base leading-relaxed">{L.story.text}</p></Part>
        <Part n={5} title="Worked example"><p className="font-semibold">{L.worked.problem}</p><ol className="mt-2 list-decimal space-y-1 pl-6">{L.worked.steps.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol><p className="mt-2 rounded-md bg-emerald-50 p-2.5"><strong>Answer:</strong> {L.worked.answer}</p></Part>
        <Part n={6} title="A common mix-up"><p className="rounded-md bg-rose-50 p-2.5"><strong>People often think:</strong> {L.misconception.wrong}</p><p className="mt-2 rounded-md bg-emerald-50 p-2.5"><strong>Better:</strong> {L.misconception.right}</p></Part>
        <Part n={7} title="You can…"><ul className="list-disc space-y-1 pl-6">{L.skills.map((s: any) => (<li key={s.id}>{L.covers[s.id]} <StatusBadge s={s.status} /></li>))}</ul></Part>

        <Part n={8} title="Guided practice"><p className="mb-3 text-base text-navy-700">Hints are free here. A wrong answer shows why, and you can try again.</p>
          <ol className="grid gap-3">{guided.map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={g} lesson={id} kind="guided" ai={ai} onResult={changed} number={i + 1} />)}</ol></Part>
        <Part n={9} title="Fresh questions"><p className="mb-3 text-base text-navy-700">These are new questions you have not seen. Each counts once, so try them without hints to show what you can do on your own.</p>
          <ol className="grid gap-3">{independent.map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={g} lesson={id} kind="indep" ai={ai} onResult={changed} number={i + 1} />)}</ol></Part>
        <Part n={10} title="Mixed check for this review group"><p className="text-base">Once you have tried the fresh questions, check yourself on {grp?.name.toLowerCase()} with a short mixed set.</p>
          {mixed ? <ol className="mt-3 grid gap-3">{mixed.map((g: any, i: number) => <PracticeItem key={g.id} slug={slug} item={{ ...g, role: "mixed" }} lesson={id} kind="indep" ai={ai} onResult={changed} number={i + 1} />)}{!mixed.length ? <li>You have seen every mixed question for this group.</li> : null}</ol>
            : <button className="mt-3 min-h-12 rounded-md bg-navy-900 px-5 font-semibold text-white" onClick={async () => { const r = await api(slug, "mixed", { group: L.group }); if (r.ok) setMixed(r.data.items); }}>Start the mixed check</button>}</Part>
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
