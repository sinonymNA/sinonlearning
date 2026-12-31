"use client";
import { useState } from "react";
import { STARTERS, newEssay, newProfile } from "@/lib/marginalia/model";
import { newId, now, keepInAccount, useStudy, write } from "@/lib/marginalia/store";
import { go } from "./nav";

/** The first visit: a question and a desk to answer it at. */
export default function Door({ onIn }: { onIn: () => void }) {
  const s = useStudy(), [q, setQ] = useState(""), [name, setName] = useState("");
  const enter = (question: string, cat = "") => { const t = now(); write({ ...newProfile(t), name: name.trim() }); void navigator.storage?.persist?.().catch(() => {}); if (question.trim()) { const e = newEssay(newId(), question.trim(), cat, t); write(e); go("desk", e.id); } onIn(); };
  return <div className="mg-door"><div className="mg-scene" aria-hidden="true"><i /></div>
    <form onSubmit={(e) => { e.preventDefault(); enter(q); }}>
      <p className="mg-brand">Marginalia</p>
      <h1>What do you want to understand?</h1>
      <label><span className="mg-sr">Your question</span><textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (q.trim()) enter(q); } }} placeholder="Why are we still angry with Cuba?" /></label>
      <div className="mg-row"><label className="mg-name"><span>And your name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label><button className="mg-go" disabled={!q.trim()}>Begin</button></div>
      <p className="mg-soft">Or take one of these: {STARTERS.slice(1, 4).map(([t, c]) => <button type="button" key={t} className="mg-link" onClick={() => enter(t, c)}>{t}</button>)}</p>
      <p className="mg-soft"><button type="button" className="mg-link" onClick={() => enter("")}>Just look around</button>{s.server?.user && <button type="button" className="mg-link" onClick={async () => { await keepInAccount(true); onIn(); }}>Bring my work from my account</button>}{s.server?.account && !s.server.user && <a className="mg-link" href="/margins/login">I have work here already. Sign in</a>}</p>
    </form></div>;
}
