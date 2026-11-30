/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useCallback, useEffect, useState } from "react";
import { LESSON_BY_ID } from "@/lib/finalreview/taxonomy.mjs";

async function call(body: Record<string, unknown>) { try { const r = await fetch("/api/final-review/teacher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { ok: r.ok, data: await r.json().catch(() => null) }; } catch { return { ok: false, data: null }; } }
const fmt = (d: string) => new Date(d).toLocaleDateString();
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export default function TeacherPanel({ classId }: { classId?: string }) {
  const [links, setLinks] = useState<any[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [report, setReport] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [title, setTitle] = useState("Final exam review");
  const [archive, setArchive] = useState(day(60));
  const [ai, setAi] = useState(false);
  const [authed, setAuthed] = useState<boolean | null>(classId ? true : null);
  const [configured, setConfigured] = useState(true);
  const [pass, setPass] = useState("");
  const [period, setPeriod] = useState("");
  const [find, setFind] = useState("");
  const [view, setView] = useState<"skills" | "students" | "settings">("skills");

  const loadLinks = useCallback(async () => { if (!classId) { const m = await call({ action: "open_links" }); if (m.ok) { setLinks(m.data.links); setSel((s) => (s && m.data.links.some((l: any) => l.id === s) ? s : m.data.links[0]?.id || null)); } else { setAuthed(false); setMsg(m.data?.error || ""); } return; } const r = await call({ action: "links", classId }); if (r.ok) { setLinks(r.data.links); setSel((s) => s || r.data.links[0]?.id || null); } else setMsg(r.data?.error || "Could not load."); }, [classId]);
  useEffect(() => { void (async () => { if (classId) { await loadLinks(); return; } const st = await call({ action: "teacher_status" }); setConfigured(st.data?.configured !== false); setAuthed(!!st.data?.authed); if (st.data?.authed) await loadLinks(); })(); }, [loadLinks, classId]);
  const login = async (e: React.FormEvent) => { e.preventDefault(); setMsg(""); const r = await call({ action: "teacher_login", code: pass }); if (!r.ok) { setMsg(r.data?.error || "Could not sign in."); if (r.data?.notConfigured) setConfigured(false); return; } setPass(""); setAuthed(true); await loadLinks(); };
  const logout = async () => { await call({ action: "teacher_logout" }); setAuthed(false); setLinks(null); setReport(null); };
  const loadReport = useCallback(async (id: string) => { const r = await call({ action: "report", linkId: id }); if (r.ok) setReport(r.data.report); else setMsg(r.data?.error || "Could not load the report."); }, []);
  useEffect(() => { if (!sel) return; void (async () => { await loadReport(sel); })(); }, [sel, loadReport]);

  const create = async () => { setMsg(""); const r = await call({ action: "create", classId, title, archiveAt: new Date(archive + "T23:59:00").toISOString(), aiEnabled: ai }); if (!r.ok) return setMsg(r.data?.error || "Could not create the link."); setSel(r.data.link.id); await loadLinks(); };
  const link = links?.find((l) => l.id === sel);
  const isMain = !!link && link.slug === "econfinal", isDemo = !!link && link.slug === "econdemo";
  const url = link && typeof location !== "undefined" ? (classId || !isMain ? `${location.origin}/final-review/${link.slug}` : `${location.origin}/final-review`) : "";
  const loadDemo = async () => { setMsg("Loading the demo class…"); const r = await call({ action: "demo_load" }); if (!r.ok) return setMsg(r.data?.error || "Could not load the demo."); setMsg(`Demo class loaded: ${r.data.students} made-up students. Open the demo link below in another tab and sign in as "${r.data.demoStudent.name}" with code ${r.data.demoStudent.code} to see a student's review.`); await loadLinks(); setSel(r.data.link.id); };
  const removeDemo = async () => { if (!window.confirm("Delete the demo class and its made-up students?")) return; await call({ action: "demo_remove" }); setMsg("Demo removed."); setSel(null); setReport(null); await loadLinks(); };
  const act = async (action: string, attemptId: string, extra: Record<string, unknown> = {}) => { const r = await call({ action, linkId: sel, attemptId, ...extra }); if (!r.ok) setMsg(r.data?.error || "That did not work."); else if (action === "reset_code") setMsg(`New code issued: ${r.data.code}. The student's old code and signed-in devices no longer work.`); else setMsg("Done."); if (sel) await loadReport(sel); };
  const setLink = async (patch: Record<string, unknown>) => { const r = await call({ action: "update", linkId: sel, ...patch }); if (!r.ok) setMsg(r.data?.error || "Could not save."); else setMsg("Saved."); await loadLinks(); };

  if (authed === null) return <p className="mt-6 text-sm text-stone-500">Loading…</p>;
  if (!authed) return (
    <form onSubmit={login} className="mx-auto mt-6 max-w-sm rounded-2xl border border-stone-100 bg-white p-5 text-stone-800">
      <h2 className="text-lg font-bold">Teacher mode</h2>
      {!configured ? <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Teacher code mode is not set up on this server. Set <code>FINAL_REVIEW_TEACHER_CODE</code> (6 or more characters) in the environment and restart.</p> : null}
      <label className="mt-3 block text-sm font-medium" htmlFor="tc">Teacher code</label>
      <input id="tc" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
      {msg ? <p role="alert" className="mt-2 text-sm text-rose-700">{msg}</p> : null}
      <button disabled={!pass} className="mt-3 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Open teacher mode</button>
    </form>);
  if (!links) return <p className="mt-6 text-sm text-stone-500">{msg || "Loading…"}</p>;
  return (
    <div className="mt-6 text-stone-800">
      {msg ? <p role="status" className="mb-4 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">{msg}</p> : null}
      <section className="rounded-2xl border border-stone-100 bg-white p-4">
        <div className="flex items-center justify-between"><h2 className="text-[11px] font-bold uppercase tracking-widest text-stone-400">{classId ? "Student link" : "Student route (everyone uses this one)"}</h2>{!classId ? <button onClick={logout} className="text-xs text-stone-500 underline">Close teacher mode</button> : null}</div>
        {(classId || links.length > 1) && links.length ? (
          <div className="mt-2 flex flex-wrap items-center gap-2"><label className="text-sm" htmlFor="lk">Link:</label><select id="lk" value={sel || ""} onChange={(e) => setSel(e.target.value)} className="rounded-lg border border-stone-200 px-2 py-1.5 text-sm">{links.map((l) => <option key={l.id} value={l.id}>{l.title} · {l.enabled && new Date(l.archive_at) > new Date() ? "open" : "closed"}</option>)}</select></div>
        ) : classId ? <p className="mt-1 text-sm text-stone-500">No link yet. Create one below and share it with your students.</p> : null}
        {link ? <p className="mt-3 break-all rounded-lg bg-stone-50 p-2 font-mono text-sm">{url}</p> : null}
        {isDemo ? <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">This is the DEMO class with made-up students. To see a student's review, open the link above and sign in with the name <b>Demo Student</b> and code <b>0427</b>.</p> : null}
        {!classId ? <div className="mt-3 flex flex-wrap gap-2"><button onClick={loadDemo} className="rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-800">{links.some((l) => l.slug === "econdemo") ? "Reload demo class" : "Load a demo class"}</button>{links.some((l) => l.slug === "econdemo") ? <button onClick={removeDemo} className="rounded-xl border border-stone-200 px-3 py-1.5 text-sm text-stone-700">Remove demo</button> : null}</div> : null}
        {classId ? <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-violet-700">Create a new link</summary>
          <div className="mt-2 grid gap-2 sm:max-w-md"><label className="text-sm">Name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-1.5" /></label>
            <label className="text-sm">Close and archive on<input type="date" value={archive} min={day(1)} onChange={(e) => setArchive(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-1.5" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> Turn on the AI tutor (needs the site&apos;s API key)</label>
            <button onClick={create} className="w-fit rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white">Create link</button></div></details> : null}
      </section>

      {link && report ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Started", report.totals.started], ["Submitted", report.totals.submitted], ["Studying", report.totals.reviewing], ["Need support", report.totals.support]].map(([k, v]) => (<div key={String(k)} className="rounded-xl border border-stone-100 bg-white p-3"><p className="text-2xl font-bold tabular-nums">{v as number}</p><p className="text-xs text-stone-500">{k}</p></div>))}</div>
          <div className="mt-5 flex gap-2" role="tablist">{(["skills", "students", "settings"] as const).map((t) => <button key={t} role="tab" aria-selected={view === t} onClick={() => setView(t)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === t ? "bg-violet-600 text-white" : "bg-white text-stone-600 border border-stone-200"}`}>{t === "skills" ? "Class needs by skill" : t === "students" ? "Students" : "Link settings"}</button>)}</div>

          {view === "skills" ? (
            <section className="mt-4 overflow-x-auto rounded-2xl border border-stone-100 bg-white"><table className="w-full text-sm"><caption className="sr-only">Class needs by skill</caption>
              <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500"><tr><th className="p-2">Skill</th><th className="p-2">Lesson</th><th className="p-2 text-right">Missed on diagnostic</th><th className="p-2 text-right">Need more practice now</th><th className="p-2 text-right">Shown independently</th></tr></thead>
              <tbody>{report.skills.slice(0, 60).map((s: any) => (<tr key={s.id} className="border-t border-stone-100"><td className="p-2">{s.name}</td><td className="p-2 text-stone-500">{(LESSON_BY_ID.get(s.lesson) as any)?.name}</td><td className="p-2 text-right tabular-nums">{s.missed}/{s.tested}</td><td className="p-2 text-right tabular-nums">{s.needs}</td><td className="p-2 text-right tabular-nums">{s.independent}</td></tr>))}</tbody></table>
              {report.totals.submitted === 0 ? <p className="p-4 text-sm text-stone-500">No submitted diagnostics yet.</p> : null}</section>
          ) : null}

          {view === "students" ? (
            <section className="mt-4 overflow-x-auto rounded-2xl border border-stone-100 bg-white">
              <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-3 text-sm">
                <label>Find <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="name" className="ml-1 w-36 rounded-lg border border-stone-200 px-2 py-1" /></label>
                <label>Period <select value={period} onChange={(e) => setPeriod(e.target.value)} className="ml-1 rounded-lg border border-stone-200 px-2 py-1"><option value="">All</option>{[...new Set<string>(report.students.map((x: any) => x.period).filter(Boolean))].sort().map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
                <span className="text-stone-500">{report.students.length} attempts</span>
              </div><table className="w-full text-sm"><caption className="sr-only">Students</caption>
              <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500"><tr><th className="p-2">Student</th><th className="p-2">Status</th><th className="p-2 text-right">Score</th><th className="p-2">Review progress</th><th className="p-2">Support</th><th className="p-2">Code</th><th className="p-2">Actions</th></tr></thead>
              <tbody>{[...report.students].filter((x: any) => (!period || x.period === period) && (!find || `${x.name || ""} ${x.label || ""}`.toLowerCase().includes(find.toLowerCase()))).sort((a: any, b: any) => Number(b.support) - Number(a.support)).map((s: any, i: number) => (
                <tr key={s.id} className={`border-t border-stone-100 align-top ${s.support ? "bg-amber-50/50" : ""}`}>
                  <td className="p-2">{s.name || s.label || `Student ${i + 1}`}{s.period ? <span className="ml-1 text-xs text-stone-500">· {s.period}</span> : null}{s.label ? <span className="ml-1 text-xs text-stone-400">({s.label})</span> : null}<br /><button className="text-xs text-violet-700 underline" onClick={() => { const l = window.prompt("Label (for example a seat number). Do not use full names for anonymous attempts.", s.label || ""); if (l !== null) void act("label", s.id, { label: l }); }}>label</button></td>
                  <td className="p-2">{s.status === "submitted" ? "Submitted" : `In progress (${s.answered}/50)`}</td>
                  <td className="p-2 text-right tabular-nums">{s.score != null ? `${Math.round(s.score)}%` : "–"}</td>
                  <td className="p-2">{s.counts ? <span>{s.opened} opened · {s.practised} answers · {s.counts.independent || 0} lessons independent</span> : "–"}</td>
                  <td className="p-2">{s.support ? <span className="font-semibold text-amber-800">{s.reason || "Asked for help"}</span> : "–"}{s.help ? <button className="ml-2 text-xs text-violet-700 underline" onClick={() => act("resolve_help", s.id)}>mark helped</button> : null}</td>
                  <td className="p-2 font-mono">{s.code || "–"}</td>
                  <td className="p-2 whitespace-nowrap"><button className="text-xs text-violet-700 underline" onClick={() => { if (window.confirm("Issue a new code? The old code and this student's signed-in devices stop working.")) void act("reset_code", s.id); }}>new code</button> · <button className="text-xs text-rose-700 underline" onClick={() => { if (window.confirm("Archive this attempt? Its code is freed and the student can no longer open it.")) void act("archive_attempt", s.id); }}>archive</button></td></tr>))}</tbody></table>
              {report.students.length === 0 ? <p className="p-4 text-sm text-stone-500">No students yet.</p> : null}
              <p className="border-t border-stone-100 p-3 text-xs text-stone-500">Students type a name or ID instead of logging in. If someone loses their code, find them here and press &quot;new code&quot;; their progress and plan are kept. They then reopen it with the new code and the same name they typed at the start.</p></section>
          ) : null}

          {view === "settings" ? (
            <section className="mt-4 rounded-2xl border border-stone-100 bg-white p-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={link.enabled} onChange={(e) => setLink({ enabled: e.target.checked })} /> Link is open to students</label>
              <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={link.ai_enabled} onChange={(e) => setLink({ aiEnabled: e.target.checked })} /> AI tutor on (needs the site&apos;s API key)</label>
              <p className="mt-3">Students can use the link until <strong>{fmt(link.archive_at)}</strong>; all data for this link is deleted on <strong>{link.delete_after ? fmt(link.delete_after) : "—"}</strong>.</p>
              <div className="mt-2 flex flex-wrap gap-2"><button className="rounded-lg border border-stone-200 px-3 py-1.5" onClick={() => setLink({ archiveAt: new Date(Date.now() + 30 * 864e5).toISOString(), deleteAfter: new Date(Date.now() + 60 * 864e5).toISOString() })}>Extend 30 days</button></div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
