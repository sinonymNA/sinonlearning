/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { DOMAIN_BY_ID } from "@/lib/finalreview/taxonomy.mjs";
import QuestionCard, { hasAnswer } from "./QuestionCard";
import { api } from "./api";

type Rec = { resp?: any; unsure?: boolean; flagged?: boolean; t?: number };
type SaveState = "saved" | "saving" | "error";

/** One question at a time with autosave. The server keeps the truth; localStorage only holds unsent answers across a lost connection. */
export default function Diagnostic({ slug, onDone, onSignedOut }: { slug: string; onDone: (review: any) => void; onSignedOut: () => void }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, Rec>>({});
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<"q" | "review">("q");
  const [save, setSave] = useState<SaveState>("saved");
  const [navOpen, setNavOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [codeMsg, setCodeMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");
  const dirty = useRef<Set<string>>(new Set()), timer = useRef<ReturnType<typeof setTimeout> | null>(null), busy = useRef(false), answersRef = useRef(answers), indexRef = useRef(0), retry = useRef(0);
  const cacheKey = `fr:${slug}:pending`;
  const flushRef = useRef<() => Promise<boolean>>(async () => true);

  const flush = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false;
    const ids = [...dirty.current]; if (!ids.length) { setSave("saved"); return true; }
    busy.current = true; setSave("saving");
    const sent = Object.fromEntries(ids.map((id) => [id, answersRef.current[id]]));
    const r = await api(slug, "save", { answers: sent, index: indexRef.current });
    busy.current = false;
    if (r.status === 401) { onSignedOut(); return false; }
    if (r.status === 409 && r.data?.submitted) { const rv = await api(slug, "review"); if (rv.ok) onDone(rv.data); return false; }
    if (!r.ok) { setSave("error"); retry.current += 1; timer.current = setTimeout(() => void flushRef.current(), Math.min(15000, 1500 * 2 ** Math.min(retry.current, 4))); return false; }
    retry.current = 0;
    for (const id of ids) if (answersRef.current[id]?.t === sent[id]?.t) dirty.current.delete(id);
    try { if (dirty.current.size === 0) localStorage.removeItem(cacheKey); } catch { /* storage unavailable */ }
    if (dirty.current.size) { void flushRef.current(); return true; }
    setSave("saved"); return true;
  }, [slug, onDone, onSignedOut, cacheKey]);
  useEffect(() => { flushRef.current = flush; }, [flush]);
  const later = useCallback((ms = 600) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => void flushRef.current(), ms); }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await api(slug, "form");
      if (!alive) return;
      if (r.status === 401) return onSignedOut();
      if (!r.ok) { setErr("We could not load the questions. Check your connection and try again."); return; }
      if (r.data.submitted) { const rv = await api(slug, "review"); if (rv.ok) onDone(rv.data); return; }
      let merged: Record<string, Rec> = r.data.answers || {};
      try { const raw = localStorage.getItem(cacheKey); if (raw) { const local = JSON.parse(raw) as Record<string, Rec>; for (const [id, a] of Object.entries(local)) if ((a.t || 0) > (merged[id]?.t || 0)) { merged = { ...merged, [id]: a }; dirty.current.add(id); } } } catch { /* ignore */ }
      answersRef.current = merged; indexRef.current = Math.min(r.data.index || 0, r.data.items.length - 1); setItems(r.data.items); setAnswers(merged); setIndex(indexRef.current); setCode(r.data.code || null);
      if (dirty.current.size) later(300);
    })();
    return () => { alive = false; };
  }, [slug, onDone, onSignedOut, cacheKey, later]);

  useEffect(() => {
    const onHide = () => { if (dirty.current.size) { try { localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries([...dirty.current].map((id) => [id, answersRef.current[id]])))); } catch { /* ignore */ } void flush(); } };
    const onVis = () => { if (document.visibilityState === "hidden") onHide(); };
    window.addEventListener("pagehide", onHide); document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onVis); };
  }, [flush, cacheKey]);

  const update = (id: string, patch: Partial<Rec>) => {
    setAnswers((a) => { const next = { ...a, [id]: { ...a[id], ...patch, t: Date.now() } }; answersRef.current = next; return next; });
    dirty.current.add(id); setSave("saving");
    try { localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries([...dirty.current].map((x) => [x, answersRef.current[x]])))); } catch { /* ignore */ }
    later();
  };
  const go = (i: number) => { if (!items) return; const n = Math.max(0, Math.min(items.length - 1, i)); setIndex(n); indexRef.current = n; setStage("q"); setNavOpen(false); later(150); window.scrollTo({ top: 0 }); };

  if (err) return <div role="alert" className="rounded-lg border-2 border-rose-300 bg-rose-50 p-4"><p>{err}</p><button className="mt-3 rounded-md bg-navy-900 px-4 py-2 text-white" onClick={() => location.reload()}>Try again</button></div>;
  if (!items) return <p role="status" className="py-10 text-center text-navy-700">Loading your questions…</p>;

  const q = items[index], rec = answers[q.id] || {}, dom = DOMAIN_BY_ID.get(q.domain);
  const status = (it: any) => { const a = answers[it.id]; const done = hasAnswer(it, a?.resp); return { done, flagged: !!a?.flagged, unsure: !!a?.unsure }; };
  const counts = items.reduce((c, it) => { const s = status(it); c.answered += s.done ? 1 : 0; c.flagged += s.flagged ? 1 : 0; c.unsure += s.unsure ? 1 : 0; return c; }, { answered: 0, flagged: 0, unsure: 0 });
  const saveLabel = save === "saved" ? "All changes saved" : save === "saving" ? "Saving…" : "Not saved yet. We will keep trying.";

  const submit = async () => {
    setSubmitting(true); setErr("");
    for (let tries = 0; tries < 3; tries++) {
      while (busy.current) await new Promise((r) => setTimeout(r, 120));
      const ok = await flush(); if (!ok && dirty.current.size) { await new Promise((r) => setTimeout(r, 800)); continue; }
      const r = await api(slug, "submit"); if (r.ok) { try { localStorage.removeItem(cacheKey); } catch { /* ignore */ } onDone(r.data); return; }
      if (r.status === 401) return onSignedOut();
    }
    setSubmitting(false); setErr("We could not submit just now. Your answers are saved. Check your connection and press Submit again; it is safe to try more than once.");
  };
  const getCode = async () => { setCodeMsg(""); await flush(); const r = await api(slug, "early_code"); if (r.ok) setCode(r.data.code); else setCodeMsg(r.data?.error || "Could not make a code right now."); };

  if (stage === "review") {
    const skipped = items.map((it, i) => ({ it, i, s: status(it) })).filter((x) => !x.s.done);
    return (
      <div>
        <h1 className="font-display text-2xl font-semibold text-navy-900">Check your answers before you submit</h1>
        <p className="mt-2 text-navy-800">You answered <strong>{counts.answered}</strong> of {items.length}. Skipped questions count as missed on the score, but they also tell your review plan what to teach first, so it is fine to leave ones you truly do not know.</p>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Summary"><li className="rounded-full bg-cream-200 px-3 py-1">{counts.flagged} flagged</li><li className="rounded-full bg-cream-200 px-3 py-1">{counts.unsure} marked unsure</li><li className="rounded-full bg-cream-200 px-3 py-1">{skipped.length} skipped</li></ul>
        {skipped.length ? <div className="mt-4"><h2 className="font-semibold">Skipped</h2><div className="mt-2 flex flex-wrap gap-2">{skipped.map((x) => <button key={x.it.id} onClick={() => go(x.i)} className="min-h-11 min-w-11 rounded-md border-2 border-amber-400 bg-amber-50 px-3 font-semibold">{x.i + 1}</button>)}</div></div> : null}
        {counts.flagged ? <div className="mt-4"><h2 className="font-semibold">Flagged</h2><div className="mt-2 flex flex-wrap gap-2">{items.map((it, i) => status(it).flagged ? <button key={it.id} onClick={() => go(i)} className="min-h-11 min-w-11 rounded-md border-2 border-sky-400 bg-sky-50 px-3 font-semibold">{i + 1}</button> : null)}</div></div> : null}
        {err ? <p role="alert" className="mt-4 rounded-md border-2 border-rose-300 bg-rose-50 p-3">{err}</p> : null}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={() => go(items.length - 1)} className="min-h-12 rounded-md border-2 border-navy-900/30 px-4 font-semibold">Back to the questions</button>
          <button disabled={submitting} onClick={submit} className="min-h-12 rounded-md bg-teal-700 px-6 text-lg font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{submitting ? "Submitting…" : "Submit and build my review"}</button>
        </div>
        <p className="mt-2 text-sm text-navy-700" role="status">{saveLabel}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold text-navy-800">Question {index + 1} of {items.length} <span className="font-normal text-navy-700">· {dom?.short}</span></p>
        <p className={`rounded-full px-3 py-1 ${save === "error" ? "bg-rose-100 text-rose-900" : "bg-cream-200 text-navy-800"}`} role="status" aria-live="polite">{saveLabel}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-cream-300" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={counts.answered} aria-label="Questions answered"><div className="h-full bg-teal-700 transition-[width]" style={{ width: `${(counts.answered / items.length) * 100}%` }} /></div>

      <div className="mt-5 rounded-xl border border-navy-900/10 bg-white p-4 shadow-sm sm:p-6">
        <QuestionCard key={q.id} item={q} resp={rec.resp} onChange={(r) => update(q.id, { resp: r })} idPrefix="d" />
        <div className="mt-5 flex flex-wrap gap-4 border-t border-navy-900/10 pt-4 text-base">
          <label className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" checked={!!rec.unsure} onChange={(e) => update(q.id, { unsure: e.target.checked })} className="h-5 w-5 accent-teal-700" /> I guessed or I am not sure</label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" checked={!!rec.flagged} onChange={(e) => update(q.id, { flagged: e.target.checked })} className="h-5 w-5 accent-teal-700" /> Flag to come back to</label>
          {hasAnswer(q, rec.resp) ? <button className="min-h-11 text-navy-700 underline" onClick={() => update(q.id, { resp: null, unsure: false })}>Clear my answer</button> : null}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button onClick={() => go(index - 1)} disabled={index === 0} className="min-h-12 rounded-md border-2 border-navy-900/30 px-5 font-semibold disabled:opacity-40">Back</button>
        <button onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen} className="min-h-12 rounded-md px-3 font-semibold text-navy-800 underline">All questions</button>
        {index < items.length - 1 ? <button onClick={() => go(index + 1)} className="min-h-12 rounded-md bg-navy-900 px-6 font-semibold text-white">Next</button> : <button onClick={() => { void flush(); setStage("review"); }} className="min-h-12 rounded-md bg-teal-700 px-6 font-semibold text-white">Review and submit</button>}
      </div>

      {navOpen ? (
        <nav aria-label="Question navigator" className="mt-4 rounded-xl border border-navy-900/10 bg-white p-3">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
            {items.map((it, i) => { const s = status(it); return (<button key={it.id} onClick={() => go(i)} aria-current={i === index ? "step" : undefined} aria-label={`Question ${i + 1}, ${s.done ? "answered" : "not answered"}${s.flagged ? ", flagged" : ""}${s.unsure ? ", unsure" : ""}`} className={`relative min-h-11 rounded-md border-2 text-sm font-semibold ${i === index ? "border-navy-900" : "border-transparent"} ${s.done ? "bg-teal-100" : "bg-cream-200"}`}>{i + 1}{s.flagged ? <span aria-hidden className="absolute right-0.5 top-0 text-sky-700">⚑</span> : null}{s.unsure ? <span aria-hidden className="absolute bottom-0 right-1 text-amber-700">?</span> : null}</button>); })}
          </div>
          <p className="mt-2 text-xs text-navy-700">Green = answered · ⚑ flagged · ? unsure</p>
          <button onClick={() => { void flush(); setStage("review"); }} className="mt-3 min-h-11 rounded-md border-2 border-teal-700 px-4 font-semibold text-teal-800">Go to review and submit</button>
        </nav>
      ) : null}

      <div className="mt-6 rounded-lg bg-cream-100 p-3 text-sm text-navy-800">
        {code ? <p>Your place is saved with the code <strong className="text-lg tracking-widest">{code}</strong>. Enter it on this class&apos;s Final Exam Review page to continue on any device.</p>
          : <p>Need to stop and finish later? <button className="font-semibold underline" onClick={getCode}>Get a code to save my place</button>. Your answers are also saved automatically on this device&apos;s browser session.</p>}
        {codeMsg ? <p role="alert" className="mt-1 text-rose-800">{codeMsg}</p> : null}
      </div>
    </div>
  );
}
