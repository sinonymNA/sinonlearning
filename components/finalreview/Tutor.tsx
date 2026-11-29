"use client";
import React, { useState } from "react";
import { api } from "./api";

/** Optional AI tutor. The server decides what it may say; if the model is off or slow the server returns a prewritten hint, so this panel always answers. */
export default function Tutor({ slug, lesson, item, opening, label = "Talk it through with the tutor" }: { slug: string; lesson?: string; item?: string; opening?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<{ who: "tutor" | "me"; text: string }[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setOpen(true); if (log.length) return;
    if (opening) { setLog([{ who: "tutor", text: opening }]); return; }
    const r = await api(slug, "tutor", { lesson, item }); if (r.ok) setLog([{ who: "tutor", text: r.data.reply }]); else setLog([{ who: "tutor", text: item ? "Tell me what you are thinking about this question." : "What part of this lesson feels least clear?" }]);
  };
  const send = async () => {
    const m = text.trim(); if (!m || busy) return; setBusy(true); setText(""); setLog((l) => [...l, { who: "me", text: m }]);
    const r = await api(slug, "tutor", { lesson, item, message: m });
    setLog((l) => [...l, { who: "tutor", text: r.ok ? r.data.reply : "I could not reach the tutor just now. Try the hint button, or re-read the worked example." }]); setBusy(false);
  };
  if (!open) return <button onClick={start} className="min-h-11 rounded-md border-2 border-teal-700 px-3 text-sm font-semibold text-teal-800">{label}</button>;
  return (
    <section aria-label="Tutor" className="mt-3 rounded-lg border-2 border-teal-700/40 bg-teal-50 p-3">
      <div className="max-h-72 space-y-2 overflow-y-auto" role="log" aria-live="polite">
        {log.map((m, i) => (<p key={i} className={`rounded-md px-3 py-2 text-base ${m.who === "tutor" ? "bg-white" : "ml-6 bg-cream-200"}`}><span className="sr-only">{m.who === "tutor" ? "Tutor: " : "You: "}</span>{m.text}</p>))}
        {busy ? <p className="px-3 text-sm text-navy-700">Thinking…</p> : null}
      </div>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <label className="sr-only" htmlFor={`tutor-${item || lesson}`}>Your message to the tutor</label>
        <input id={`tutor-${item || lesson}`} value={text} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder="Type what you are thinking" autoComplete="off" className="min-h-11 min-w-0 flex-1 rounded-md border-2 border-navy-900/25 bg-white px-3" />
        <button disabled={busy || !text.trim()} className="min-h-11 rounded-md bg-teal-700 px-4 font-semibold text-white disabled:opacity-50">Send</button>
      </form>
      <p className="mt-1 text-xs text-navy-700">Do not type your name or other personal details. Your teacher can see this conversation.</p>
    </section>
  );
}
