"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/immutability, react-hooks/refs */
import { useEffect, useRef, useState } from "react";
import PencilBoard, { ChoiceTile } from "./PencilBoard";
import { CHECK, LETTERS, Sprite } from "./pixel";

/* eslint-disable @typescript-eslint/no-explicit-any */
const stepName = (s: any) => !s ? "" : s.k === "idea" ? "the big idea" : s.k === "story" ? "the story" : s.k === "approach" ? `thinking step ${s.n + 1}` : s.k === "problem" ? "the worked problem" : s.k === "work" ? `worked step ${s.n + 1}` : "the answer";

function nextInfo(g: any) {
  if (g.phase === "ido") return g.ido.last ? { label: "OPEN THE CLASS QUESTION", hint: "Moves everyone to WE DO." } : { label: "NEXT STEP ▶", hint: `Next on the board: ${stepName(g.ido.next)}.` };
  if (g.phase === "we") return g.we.open ? { label: "REVEAL THE ANSWER", hint: `${g.we.answered} of ${g.total} have answered. Revealing scores the class.` } : { label: "START YOU DO ▶", hint: "Students answer three questions on their own screens." };
  if (g.phase === "you") return { label: "SHOW RESULTS", hint: `${g.you.finished} of ${g.total} finished. You can move on any time.` };
  if (g.phase === "wrap") return g.wrap?.last ? { label: "FINISH THE LESSON", hint: "Shows final points and what to reteach." } : { label: "NEXT CONCEPT ▶", hint: "Starts the next concept with I DO." };
  return { label: "NEXT ▶", hint: "" };
}

/** The teacher's laptop: a live copy of the board, big buttons to run the lesson, and the private details (names, typed reasons, who is stuck). */
export function PencilTeacher({ view, cmd }: { view: any; cmd: (c: string, a?: any) => Promise<any> }) {
  const g = view.game, info = nextInfo(g);
  const [busy, setBusy] = useState(false);
  const go = (op: string, extra: any = {}) => cmd("game", { op, ...extra });
  const next = async () => { if (busy) return; setBusy(true); try { await go("next"); } finally { setTimeout(() => setBusy(false), 250); } };
  const ref = useRef({ next, back: () => go("back"), g });
  ref.current = { next, back: () => go("back"), g };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") { e.preventDefault(); void ref.current.next(); }
      else if (e.key === "ArrowLeft" && ref.current.g.phase === "ido" && ref.current.g.ido.step > 0) { e.preventDefault(); void ref.current.back(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="pp" style={{ display: "grid", gap: "1em" }}>
      <div className="pp-deck">
        <button className="pp-btn paper" disabled={g.phase !== "ido" || g.ido.step === 0} onClick={() => go("back")} aria-label="Previous step">◀ BACK</button>
        <button className="pp-btn big" disabled={busy || g.phase === "done"} onClick={next}>{info.label}</button>
        <div className="what"><div className="pp-label" style={{ background: "var(--yellow)", color: "var(--ink)" }}>{g.phase === "ido" ? `I DO · STEP ${g.ido.step + 1} OF ${g.ido.of}` : g.phase === "we" ? "WE DO" : g.phase === "you" ? "YOU DO" : "WRAP UP"}</div><div className="pp-text" style={{ marginTop: ".4em" }}>{info.hint}</div></div>
        <div className="pp-muted" style={{ fontSize: ".8em" }}>Keys: → or Space = next{g.phase === "ido" ? ", ← = back" : ""}</div>
      </div>
      <div className="pp-teacher-grid">
        <div className="pp-preview"><PencilBoard view={view} /></div>
        <div style={{ display: "grid", gap: "1em", alignContent: "start" }}>
          {g.phase === "ido" && <IdoSide g={g} />}
          {g.phase === "we" && <WeSide g={g} go={go} />}
          {g.phase === "you" && <YouSide g={g} />}
          {g.phase === "wrap" && <WrapSide g={g} />}
        </div>
      </div>
    </div>
  );
}

function IdoSide({ g }: { g: any }) {
  const cur = g.ido.shown[g.ido.shown.length - 1];
  return (
    <>
      <div className="pp-card dark"><span className="pp-label">ON THE BOARD NOW</span><p className="pp-text" style={{ margin: ".6em 0 0" }}><b>{stepName(cur)}</b>{cur.text ? `: ${cur.text}` : cur.title ? `: ${cur.title}` : ""}</p></div>
      {g.ido.next ? <div className="pp-card cyan"><span className="pp-label">COMING UP</span><p className="pp-text" style={{ margin: ".6em 0 0" }}><b>{stepName(g.ido.next)}</b>{g.ido.next.text ? `: ${g.ido.next.text}` : g.ido.next.title ? `: ${g.ido.next.title}` : ""}</p></div> : <div className="pp-card lime"><span className="pp-label">NEXT</span><p className="pp-text" style={{ margin: ".6em 0 0" }}>That was the last step. The next button opens the class question.</p></div>}
      <div className="pp-card dark"><div className="pp-meter"><i style={{ width: `${((g.ido.step + 1) / g.ido.of) * 100}%` }} /></div><p className="pp-muted" style={{ margin: ".5em 0 0" }}>Tip: say each step out loud before you press next. Ask &ldquo;what would you do first?&rdquo; and wait.</p></div>
    </>
  );
}

function WeSide({ g, go }: { g: any; go: (op: string, x?: any) => Promise<any> }) {
  const w = g.we, reasons: any[] = w.reasons ?? [];
  return (
    <>
      <div className="pp-card dark"><span className="pp-label cyan">LIVE ANSWERS</span>
        <div style={{ display: "grid", gap: ".5em", marginTop: ".7em" }}>{w.choices.map((c: string, i: number) => <div key={i} style={{ display: "flex", alignItems: "center", gap: ".6em" }}><div className="pp-choice" data-i={i} style={{ minHeight: 0, padding: ".2em .4em", width: "auto", boxShadow: "0 -3px 0 0 var(--ink), 0 3px 0 0 var(--ink), -3px 0 0 0 var(--ink), 3px 0 0 0 var(--ink)" }}><ChoiceTile i={i} /></div><span style={{ flex: 1 }} className="pp-muted">{c.length > 46 ? c.slice(0, 46) + "…" : c}</span><b className="pp-num" style={{ fontSize: ".7em" }}>{w.counts[i]}</b></div>)}</div>
      </div>
      {!w.open && (
        <div className="pp-card yellow"><span className="pp-label">WALK THROUGH THE CHOICES</span>
          <div style={{ display: "flex", gap: ".6em", marginTop: ".7em", flexWrap: "wrap" }}>{w.choices.map((_: string, i: number) => <button key={i} className={`pp-btn ${w.focus === i ? "pink" : "paper"}`} onClick={() => go("focus", { choice: i })}>{LETTERS[i]}{i === w.answer ? " ✓" : ""}</button>)}</div>
          <p className="pp-text" style={{ margin: ".6em 0 0" }}>Pick a choice to put its explanation on every screen.</p></div>
      )}
      <div className="pp-card dark"><span className="pp-label pink">WHAT STUDENTS TYPED ({reasons.length})</span>
        <p className="pp-muted" style={{ margin: ".5em 0" }}>Only you see names. The board shows a reason only when you press Show, and never the name.</p>
        <div style={{ display: "grid", gap: ".5em", maxHeight: "22em", overflow: "auto" }}>
          {reasons.length === 0 && <p className="pp-muted">Nothing typed yet.</p>}
          {reasons.filter((r) => !r.hidden).map((r) => (
            <div key={r.rid} className={`pp-reason ${r.spot ? "on" : ""}`}>
              <span className="k" style={{ background: `var(--${["red", "cyan", "yellow", "lime"][r.choice]})`, color: "var(--ink)" }}>{LETTERS[r.choice]}</span>
              <div><div style={{ fontSize: ".8em", opacity: .8 }}>{r.nickname}</div><div>{r.text}</div></div>
              <div style={{ display: "grid", gap: ".3em" }}>
                <button className="pp-btn cyan" style={{ fontSize: ".5em", minHeight: "2.4em", padding: ".5em .7em" }} onClick={() => go("spot", { rid: r.spot ? null : r.rid })}>{r.spot ? "HIDE" : "SHOW"}</button>
                <button className="pp-btn paper" style={{ fontSize: ".5em", minHeight: "2.4em", padding: ".5em .7em" }} onClick={() => go("hide", { rid: r.rid })} aria-label="Remove this reason">✕</button>
              </div>
            </div>))}
        </div>
      </div>
    </>
  );
}

function Dots({ results }: { results: string[] }) {
  return <span className="pp-dots" style={{ justifyContent: "flex-start", gap: ".25em" }}>{[0, 1, 2].map((i) => { const r = results[i]; return <span key={i} className={`pp-dot ${r === "1" ? "ok" : r === "2" ? "late" : r === "x" ? "no" : ""}`} style={{ width: "1.1em", height: "1.1em" }}>{r === "1" || r === "2" ? <Sprite rows={CHECK} px={1} /> : r === "x" ? "✕" : ""}</span>; })}</span>;
}
function YouSide({ g }: { g: any }) {
  const rows: any[] = [...(g.you.table ?? [])].sort((a, b) => a.done - b.done || a.ok - b.ok);
  return (
    <div className="pp-card dark"><span className="pp-label lime">WHO IS WORKING ({g.you.finished}/{g.total} done)</span>
      <p className="pp-muted" style={{ margin: ".5em 0" }}>Slowest and shakiest first, so you can check on them. Green is right on the first try, yellow on the second, red missed.</p>
      <div style={{ maxHeight: "26em", overflow: "auto" }}><table className="pp-table"><thead><tr><th>Student</th><th>Progress</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.nickname}</td><td><Dots results={r.results} /></td></tr>)}</tbody></table></div>
    </div>
  );
}
function WrapSide({ g }: { g: any }) {
  const w = g.wrap, bad: string[] = w.struggling ?? [];
  return (
    <>
      <div className="pp-card dark"><span className="pp-label">CLASS RESULTS</span>
        <p className="pp-text" style={{ margin: ".6em 0 0" }}>{w.got} of {w.here} got at least 2 of 3. {w.mastered} mastered all three on the first try. {w.weRight} of {w.weCount} got the class question.</p></div>
      <div className="pp-card pink"><span className="pp-label">CHECK IN WITH ({bad.length})</span>
        <p className="pp-text" style={{ margin: ".6em 0 0" }}>{bad.length ? bad.join(", ") : "Nobody is stuck. Nice."}</p></div>
    </>
  );
}

// ---------- lobby: choose what to teach ----------
export function PencilSetup({ view, cmd }: { view: any; cmd: (c: string, a?: any) => Promise<any> }) {
  const packs: any[] = view.pencilPacks ?? [];
  const cur = view.settings.pencil ?? { pack: "quick", concepts: null };
  const pack = packs.find((p) => p.id === cur.pack) ?? packs[0];
  if (!pack) return null;
  const chosen = new Set<string>(cur.concepts ?? pack.concepts.map((c: any) => c.id));
  const save = (packId: string, concepts: string[] | null) => cmd("settings", { teams: view.settings.teams, lateJoin: view.settings.lateJoin ? "open" : "closed", chat: view.settings.chat !== false, pencil: { pack: packId, concepts } });
  const toggle = (id: string) => { const next = new Set(chosen); if (next.has(id)) next.delete(id); else next.add(id); if (!next.size) return; save(pack.id, next.size === pack.concepts.length ? null : [...next]); };
  return (
    <div className="pp pp-card dark" style={{ fontSize: 20 }}>
      <span className="pp-label">PASS THE PENCIL: WHAT ARE WE TEACHING?</span>
      <div style={{ display: "grid", gap: ".8em", marginTop: ".8em" }}>
        <label style={{ display: "grid", gap: ".3em" }}><span className="pp-muted">Concept pack</span>
          <select className="pp-input" value={pack.id} onChange={(e) => save(e.target.value, null)}>{packs.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.concepts.length})</option>)}</select></label>
        <div style={{ display: "grid", gap: ".3em", gridTemplateColumns: "repeat(auto-fill, minmax(15em, 1fr))" }}>
          {pack.concepts.map((c: any) => <label key={c.id} style={{ display: "flex", gap: ".5em", alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={chosen.has(c.id)} onChange={() => toggle(c.id)} style={{ width: 20, height: 20 }} />{c.title}</label>)}
        </div>
        <p className="pp-muted" style={{ margin: 0 }}>{chosen.size} concept{chosen.size === 1 ? "" : "s"}, about {chosen.size * 8} minutes. Each one is I do (you model it), We do (live answers), You do (three on their own).</p>
        <p className="pp-muted" style={{ margin: 0 }}>Put the Projector page on the board and run the lesson from this page. Students join on their phones with the room code.</p>
      </div>
    </div>
  );
}
