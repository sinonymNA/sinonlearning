"use client";
import { useEffect, useRef, useState } from "react";
import { CLIP, DAYS, GATES, PAIRS, WORDS } from "../../lib/salin/course.mjs";
import { allTakes, dropTake, hasTake, hush, keepTake, listen, loadTakes, play, type Rec } from "./sound";

const EARLY = new Set([...WORDS.slice(0, 80).map((w) => `w-${w.id}`), ...DAYS.slice(0, 10).flatMap((d) => d.lines.map((l) => l.id)), ...CLIP.map((c) => c.id)]), first = (id: string) => (id.startsWith("p-") ? 0 : EARLY.has(id) ? 1 : 2);
type Ask = { id: string; tl: string; en: string; say?: string };
const ASKS: Ask[] = [...PAIRS.flatMap((p) => [{ id: `p-${p.id}-a`, tl: p.id, en: p.a.en, say: p.a.say }, { id: `p-${p.id}-b`, tl: p.id, en: p.b.en, say: p.b.say }]), ...WORDS.map((w) => ({ id: `w-${w.id}`, tl: w.id === "ng" ? "ng (nang)" : w.tl, en: w.en, say: w.say })), ...DAYS.flatMap((d) => d.lines), ...CLIP, ...(GATES.slice(1).flat() as { id: string; tl: string; en: string; reply: Ask }[]).flatMap((g) => [{ id: g.id, tl: g.tl, en: g.en }, g.reply]), ...DAYS.flatMap((d) => d.story)];
// The first evening comes first, so that ten minutes in the booth already changes what a beginner hears.
ASKS.sort((a, b) => first(a.id) - first(b.id));
const to64 = (b: ArrayBuffer) => { let s = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, from64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

/** For somebody who grew up with Tagalog. They read, the phone listens, and one file carries it all back. */
export default function Booth() {
  const [i, setI] = useState(0), [on, setOn] = useState(false), [n, setN] = useState(0), [say, setSay] = useState(""), [open, setOpen] = useState(false), rec = useRef<Rec | null>(null), ring = useRef<HTMLButtonElement>(null), a = ASKS[i], known = new Set(ASKS.map((x) => x.id));
  useEffect(() => { void loadTakes().then((t) => { setN(t.size); const at = ASKS.findIndex((x) => !t.has(x.id)); setI(at < 0 ? 0 : at); }); return () => { rec.current?.cancel(); hush(); }; }, []);
  const stop = async () => { const r = rec.current; rec.current = null; setOn(false); if (!r) return; try { const t = await r.stop(); if (t.data.byteLength < 400) throw new Error(); const fresh = !hasTake(a.id); await keepTake({ id: a.id, ...t }); if (fresh) setN((x) => x + 1); await play(a.id); } catch { setSay("That one was not kept. Hold on a moment longer, then try again."); } };
  const start = async () => { setSay(""); try { rec.current = await listen((v) => ring.current?.style.setProperty("--level", v.toFixed(2))); setOn(true); } catch { setSay("This page may not use the microphone. Allow it in the browser's settings, then try again."); } };
  const send = async () => { const t = await allTakes(), file = new File([JSON.stringify({ salin: 1, takes: t.map((x) => ({ id: x.id, type: x.type, data: to64(x.data) })) })], "voices.salin", { type: "application/json" }); if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } const u = URL.createObjectURL(file), l = document.createElement("a"); l.href = u; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const take = async (f?: File) => { if (!f) return; try { if (f.size > 60e6) throw new Error(); const x = JSON.parse(await f.text()); if (x?.salin !== 1 || !Array.isArray(x.takes)) throw new Error(); let c = 0; for (const t of x.takes) if (known.has(t?.id) && typeof t.data === "string" && /^audio\//.test(t.type)) { await keepTake({ id: t.id, type: t.type, data: from64(t.data) }); c++; } setN((await loadTakes()).size); setSay(`${c} recordings added. They play in place of the computer voices from now on.`); } catch { setSay("That is not a file of Salin voices."); } };
  const go = (d: number) => { hush(); setSay(""); setOpen(false); setI((i + d + ASKS.length) % ASKS.length); }, mine = n > 0 && hasTake(a.id);
  return (
    <div className="ask booth"><p className="lead">For someone who grew up with Tagalog. Say it the way you say it at home.</p>
      <h1 lang="tl">{a.tl}</h1>{a.say && <span className="say">{a.say}</span>}<p className="lead">{a.en}</p>
      <div className="doors"><button ref={ring} type="button" className={`mic${on ? " on" : ""}`} onClick={on ? stop : start}>{on ? "Stop" : mine ? "Record it again" : "Record"}</button>{mine && !on && <button type="button" className="second" onClick={() => play(a.id)}>Listen</button>}</div>
      <div className="doors row"><button type="button" className="plain" disabled={on} onClick={() => go(-1)}>Back</button><span className="count">{i + 1} of {ASKS.length}, {n} recorded</span><button type="button" className="plain" disabled={on} onClick={() => go(1)}>{mine ? "Next" : "Skip"}</button></div>
      <p role="status" className="lead small">{say || "\u00a0"}</p>
      <div className="doors"><button type="button" className="second" disabled={!n || on} onClick={send}>Send my recordings</button><label className="file quiet">Add a file of voices<input type="file" accept=".salin,application/json" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} /></label>{mine && <button type="button" className="plain" onClick={async () => { if (!open) { setOpen(true); return; } await dropTake(a.id); setN(n - 1); setOpen(false); }}>{open ? "Yes, delete it" : "Delete this one"}</button>}</div>
      <p className="lead small tip">Recordings stay on this device until you send the file yourself. The first ten teach the difference between words like BU-kas and bu-KAS, so if you only have five minutes, do those.</p></div>
  );
}
