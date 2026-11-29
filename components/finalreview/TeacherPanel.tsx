/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useCallback, useEffect, useState } from "react";
import { LESSON_BY_ID } from "@/lib/finalreview/taxonomy.mjs";

async function call(body: Record<string, unknown>) { try { const r = await fetch("/api/final-review/teacher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { ok: r.ok, data: await r.json().catch(() => null) }; } catch { return { ok: false, data: null }; } }
const fmt = (d: string) => new Date(d).toLocaleDateString();
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export default function TeacherPanel({ classId }: { classId: string }) {
  const [links, setLinks] = useState<any[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [report, setReport] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [title, setTitle] = useState("Final exam review");
  const [archive, setArchive] = useState(day(60));
  const [ai, setAi] = useState(false);
  const [view, setView] = useState<"skills" | "students" | "settings">("skills");

  const loadLinks = useCallback(async () => { const r = await call({ action: "links", classId }); if (r.ok) { setLinks(r.data.links); setSel((s) => s || r.data.links[0]?.id || null); } else setMsg(r.data?.error || "Could not load."); }, [classId]);
  useEffect(() => { void (async () => { await loadLinks(); })(); }, [loadLinks]);
  const loadReport = useCallback(async (id: string) => { const r = await call({ action: "report", linkId: id }); if (r.ok) setReport(r.data.report); else setMsg(r.data?.error || "Could not load the report."); }, []);
  useEffect(() => { if (!sel) return; void (async () => { await loadReport(sel); })(); }, [sel, loadReport]);

  const create = async () => { setMsg(""); const r = await call({ action: "create", classId, title, archiveAt: new Date(archive + "T23:59:00").toISOString(), aiEnabled: ai }); if (!r.ok) return setMsg(r.data?.error || "Could not create the link."); setSel(r.data.link.id); await loadLinks(); };
  const link = links?.find((l) => l.id === sel);
  const url = link && typeof location !== "undefined" ? `${location.origin}/final-review/${link.slug}` : "";
  const act = async (action: string, attemptId: string, extra: Record<string, unknown> = {}) => { const r = await call({ action, linkId: sel, attemptId, ...extra }); if (!r.ok) setMsg(r.data?.error || "That did not work."); else if (action === "reset_code") setMsg(`New code issued: ${r.data.code}. The student's old code and signed-in devices no longer work.`); else setMsg("Done."); if (sel) await loadReport(sel); };
  const setLink = async (patch: Record<string, unknown>) => { const r = await call({ action: "update", linkId: sel, ...patch }); if (!r.ok) setMsg(r.data?.error || "Could not save."); else setMsg("Saved."); await loadLinks(); };

  if (!links) return <p className="mt-6 text-sm text-stone-500">{msg || "Loading…"}</p>;
  return (
    <div className="mt-6 text-stone-800">
      {msg ? <p role="status" className="mb-4 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">{msg}</p> : null}
      <section className="rounded-2xl border border-stone-100 bg-white p-4">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-stone-400">Student link</h2>
        {links.length ? (
          <div className="mt-2 flex flex-wrap items-center gap-2"><label className="text-sm" htmlFor="lk">Link:</label><select id="lk" value={sel || ""} onChange={(e) => setSel(e.target.value)} className="rounded-lg border border-stone-200 px-2 py-1.5 text-sm">{links.map((l) => <option key={l.id} value={l.id}>{l.title} · {l.enabled && new Date(l.archive_at) > new Date() ? "open" : "closed"}</option>)}</select></div>
        ) : <p className="mt-1 text-sm text-stone-500">No link yet. Create one below and share it with your students.</p>}
        {link ? <p className="mt-3 break-all rounded-lg bg-stone-50 p-2 font-mono text-sm">{url}</p> : null}
        <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-violet-700">Create a new link</summary>
          <div className="mt-2 grid gap-2 sm:max-w-md"><label className="text-sm">Name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-1.5" /></label>
            <label className="text-sm">Close and archive on<input type="date" value={archive} min={day(1)} onChange={(e) => setArchive(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-1.5" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> Turn on the AI tutor (needs the site&apos;s API key)</label>
            <button onClick={create} className="w-fit rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white">Create link</button></div></details>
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
            <section className="mt-4 overflow-x-auto rounded-2xl border border-stone-100 bg-white"><table className="w-full text-sm"><caption className="sr-only">Students</caption>
              <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500"><tr><th className="p-2">Student</th><th className="p-2">Status</th><th className="p-2 text-right">Score</th><th className="p-2">Review progress</th><th className="p-2">Support</th><th className="p-2">Code</th><th className="p-2">Actions</th></tr></thead>
              <tbody>{[...report.students].sort((a: any, b: any) => Number(b.support) - Number(a.support)).map((s: any, i: number) => (
                <tr key={s.id} className={`border-t border-stone-100 align-top ${s.support ? "bg-amber-50/50" : ""}`}>
                  <td className="p-2">{s.name || s.label || `Anonymous ${i + 1}`}{!s.linked ? <span className="ml-1 text-xs text-stone-400">(code only)</span> : null}<br /><button className="text-xs text-violet-700 underline" onClick={() => { const l = window.prompt("Label (for example a seat number). Do not use full names for anonymous attempts.", s.label || ""); if (l !== null) void act("label", s.id, { label: l }); }}>label</button></td>
                  <td className="p-2">{s.status === "submitted" ? "Submitted" : `In progress (${s.answered}/50)`}</td>
                  <td className="p-2 text-right tabular-nums">{s.score != null ? `${Math.round(s.score)}%` : "–"}</td>
                  <td className="p-2">{s.counts ? <span>{s.opened} opened · {s.practised} answers · {s.counts.independent || 0} lessons independent</span> : "–"}</td>
                  <td className="p-2">{s.support ? <span className="font-semibold text-amber-800">{s.reason || "Asked for help"}</span> : "–"}{s.help ? <button className="ml-2 text-xs text-violet-700 underline" onClick={() => act("resolve_help", s.id)}>mark helped</button> : null}</td>
                  <td className="p-2 font-mono">{s.code || "–"}</td>
                  <td className="p-2 whitespace-nowrap"><button className="text-xs text-violet-700 underline" onClick={() => { if (window.confirm("Issue a new code? The old code and this student's signed-in devices stop working.")) void act("reset_code", s.id); }}>new code</button> · <button className="text-xs text-rose-700 underline" onClick={() => { if (window.confirm("Archive this attempt? Its code is freed and the student can no longer open it.")) void act("archive_attempt", s.id); }}>archive</button></td></tr>))}</tbody></table>
              {report.students.length === 0 ? <p className="p-4 text-sm text-stone-500">No students yet.</p> : null}
              <p className="border-t border-stone-100 p-3 text-xs text-stone-500">Students who took the review without signing in appear as &quot;code only&quot;. If one of them loses their code, you can only help if you can tell which attempt is theirs (for example by the label you gave it, or their score and time). Otherwise the attempt cannot be recovered and they should start again.</p></section>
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
