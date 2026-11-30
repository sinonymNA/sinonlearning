/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Diagnostic from "./Diagnostic";
import Review from "./Review";
import Lesson from "./Lesson";
import { api } from "./api";

type View = "loading" | "gate" | "diag" | "review" | "lesson" | "closed" | "missing";
const lessonFromHash = () => { const m = typeof location !== "undefined" ? location.hash.match(/^#lesson=([\w-]+)$/) : null; return m ? m[1] : null; };

export default function FinalReview({ slug }: { slug: string }) {
  const [view, setView] = useState<View>("loading");
  const [info, setInfo] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  const [lesson, setLesson] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState(() => { try { return localStorage.getItem("fr:name") || ""; } catch { return ""; } });
  const [period, setPeriod] = useState(() => { try { return localStorage.getItem("fr:period") || ""; } catch { return ""; } });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadReview = useCallback(async () => { const r = await api(slug, "review"); if (r.ok && r.data.submitted) { setReview(r.data); return true; } return false; }, [slug]);
  const enter = useCallback(async () => {
    const l = lessonFromHash();
    const r = await api(slug, "review");
    if (r.status === 401) { setView("gate"); return; }
    if (r.ok && r.data.submitted) { setReview(r.data); if (l) { setLesson(l); setView("lesson"); } else setView("review"); return; }
    if (r.ok) setView("diag"); else setView("gate");
  }, [slug]);

  useEffect(() => {
    (async () => {
      const r = await fetch(`/api/final-review/${slug}`, { cache: "no-store" }).catch(() => null);
      if (!r) { setView("missing"); setMsg("We could not reach the server. Check your connection and reload."); return; }
      if (r.status === 404) { setView("missing"); return; }
      const j = await r.json().catch(() => null); if (!j) { setView("missing"); return; }
      setInfo(j); if (!j.open) { setView("closed"); return; }
      if (j.attempt) await enter(); else setView("gate");
    })();
  }, [slug, enter]);
  useEffect(() => { const h = () => { const l = lessonFromHash(); if (l && review) { setLesson(l); setView("lesson"); } else if (!l && view === "lesson") setView("review"); }; window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, [review, view]);

  const openLesson = (id: string) => { setLesson(id); setView("lesson"); history.pushState(null, "", `#lesson=${id}`); };
  const backToReview = () => { history.pushState(null, "", location.pathname + location.search); setView("review"); void loadReview(); window.scrollTo({ top: 0 }); };
  const signOut = async () => { await api(slug, "sign_out"); setReview(null); setLesson(null); setView("gate"); history.replaceState(null, "", location.pathname); };

  const start = async () => { setBusy(true); setMsg(""); try { localStorage.setItem("fr:name", name); localStorage.setItem("fr:period", period); } catch { /* ignore */ } const r = await api(slug, "start", { name, period }); setBusy(false); if (!r.ok) { setMsg(r.data?.error || "Could not start. Check your connection and try again."); return; } await enter(); };
  const useCode = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setMsg(""); const r = await api(slug, "resume", { code, name }); setBusy(false); if (!r.ok) { setMsg(r.data?.error || "We could not open that code."); return; } setCode(""); await enter(); };
  const onDone = useCallback((rv: any) => { setReview(rv); setView("review"); window.scrollTo({ top: 0 }); }, []);
  const onSignedOut = useCallback(() => { setView("gate"); setMsg("Your session ended. Enter your code or start again."); }, []);

  return (
    <div className="min-h-screen bg-cream-50 text-navy-900">
      <header className="border-b border-navy-900/10 bg-white print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3"><Link href="/" className="font-display text-lg font-semibold">Sinon Learning</Link><p className="truncate text-sm text-navy-700">{info?.title || "Final Exam Review"}</p></div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
        {view === "loading" ? <p role="status" className="py-16 text-center text-navy-700">Loading…</p> : null}
        {view === "missing" ? <div role="alert"><h1 className="font-display text-2xl font-semibold">We could not find that review link</h1><p className="mt-2">{msg || "Check the link your teacher gave you."}</p></div> : null}
        {view === "closed" ? <div><h1 className="font-display text-2xl font-semibold">This review is closed</h1><p className="mt-2">Your teacher has closed or archived this Final Exam Review. Ask them if you need it reopened.</p></div> : null}
        {view === "gate" ? (
          <div>
            <h1 className="font-display text-3xl font-semibold">Economics and Personal Finance: Final Exam Review</h1>
            <p className="mt-3 text-lg text-navy-800">Take a 50-question diagnostic that matches the district final exam. When you submit, you get a review plan made just for you: the lessons you need most, with stories, worked examples, guided practice and fresh questions.</p>
            <ul className="mt-3 list-disc space-y-1 pl-6 text-base text-navy-800"><li>About 40 minutes. You can stop and come back: answers save as you go.</li><li>No account or email. You get a four-digit code to return later.</li><li>Not sure of an answer? Mark it. It helps the plan, and it will not count against you.</li></ul>
            <form onSubmit={(e) => { e.preventDefault(); void start(); }} className="mt-6 rounded-xl border border-navy-900/10 bg-white p-4" aria-labelledby="newhead">
              <h2 id="newhead" className="font-display text-xl font-semibold">Start</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_9rem]">
                <div><label htmlFor="nm" className="block text-base font-medium">Your name or ID</label><input id="nm" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} autoComplete="off" placeholder="First name and last initial" className="mt-1 min-h-12 w-full rounded-md border-2 border-navy-900/25 bg-white px-3 text-lg" /></div>
                <div><label htmlFor="pd" className="block text-base font-medium">Class period <span className="font-normal text-navy-700">(optional)</span></label><input id="pd" value={period} onChange={(e) => setPeriod(e.target.value.slice(0, 12))} autoComplete="off" placeholder="3rd" className="mt-1 min-h-12 w-full rounded-md border-2 border-navy-900/25 bg-white px-3 text-lg" /></div>
              </div>
              <p className="mt-2 text-sm text-navy-700">Your teacher sees this so they can help you. Use the name they know you by. You do not need an account. You will type the same name with your code to come back.</p>
              <button disabled={busy || name.trim().length < 2} className="mt-4 min-h-12 rounded-md bg-teal-700 px-6 text-lg font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{info?.accountAttempt ? "Continue" : "Start the diagnostic"}</button>
            </form>
            <form onSubmit={useCode} className="mt-8 rounded-xl border border-navy-900/10 bg-white p-4" aria-labelledby="havecode">
              <h2 id="havecode" className="font-display text-xl font-semibold">I already have a code</h2>
              <p className="mt-1 text-base text-navy-700">Enter your four-digit code and the same name you typed at the start to reopen your plan and progress.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2"><label htmlFor="rn" className="sr-only">Your name or ID</label><input id="rn" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} autoComplete="off" placeholder="Your name or ID" className="min-h-12 w-48 rounded-md border-2 border-navy-900/25 bg-white px-3 text-lg" /><label htmlFor="code" className="sr-only">Four-digit code</label><input id="code" inputMode="numeric" autoComplete="off" pattern="[0-9 \-]*" maxLength={9} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d\s-]/g, ""))} className="min-h-12 w-36 rounded-md border-2 border-navy-900/25 bg-white px-3 text-center text-2xl tracking-[0.4em] tabular-nums" placeholder="0000" /><button disabled={busy || name.trim().length < 2 || code.replace(/\D/g, "").length !== 4} className="min-h-12 rounded-md bg-navy-900 px-5 font-semibold text-white disabled:opacity-50">Open my review</button></div>
              
            </form>
            {msg ? <p role="alert" className="mt-4 rounded-md border-2 border-rose-300 bg-rose-50 p-3">{msg}</p> : null}
            <p className="mt-8 text-sm"><Link href="/final-review/teacher" className="text-navy-700 underline">Teacher mode</Link></p>
          </div>
        ) : null}
        {view === "diag" ? <Diagnostic slug={slug} onDone={onDone} onSignedOut={onSignedOut} /> : null}
        {view === "review" && review ? <Review slug={slug} data={review} onOpenLesson={openLesson} onRefresh={() => void loadReview()} onSignOut={signOut} /> : null}
        {view === "lesson" && lesson ? <Lesson key={lesson} slug={slug} id={lesson} onBack={backToReview} onChanged={() => void loadReview()} /> : null}
      </main>
    </div>
  );
}
