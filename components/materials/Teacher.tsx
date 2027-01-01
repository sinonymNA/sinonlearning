"use client";
import { useEffect, useState } from "react";
import { unlock } from "../../lib/apworld/lock.mjs";
import { nameOf, sizeOf, unitOf } from "../../lib/materials/catalog.mjs";
import { openWith } from "../../lib/materials/seal.mjs";
import { hand } from "../apworld/Bits";
import GoogleSlides, { fetched, type Deck } from "./Google";

type Key = { secret: string; decks: Record<string, string | [string, string][]> }; // one deck for the unit, or one for each lesson: [name, id]
const PASS = "apworld:pass", TYPE: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }; // the same teacher words as the AP World print room, and kept in the same place
const keep = (v: string | null) => { try { if (v === null) localStorage.removeItem(PASS); else localStorage.setItem(PASS, v); } catch { /* private windows */ } };
const fetchKey = async (words: string) => { const r = await fetch("/materials/key.enc"); if (!r.ok) throw new Error(String(r.status)); return (await unlock(new Uint8Array(await r.arrayBuffer()), words)) as Key | null; };
const ROWS: [string, string, string, string[]][] = [
  ["teacher", "Teacher copy", "The packet with every answer filled in, and the plan", ["docx", "pdf"]],
  ["plan", "Ten-day plan", "Slides, pages and practice questions for each day", ["pdf"]],
  ["answers", "Answer slides", "The answers to every Check Yourself, to show in class", ["pdf"]],
  ["notes", "Speaker notes", "What to say on each slide, next to a small picture of it", ["pdf"]],
];

export type Row = { title: string; what: string; files: { file: string; name: string; label: string; size: number }[] };
/** The teachers' part: of a unit, or of a set (then `rows` says what is in it). */
export default function Teacher({ unit = "", sizes = {}, rows, deck }: { unit?: string; sizes?: Record<string, number>; rows?: Row[]; deck?: boolean }) {
  const u = unitOf(unit), [key, setKey] = useState<Key | null>(null), [words, setWords] = useState(""), [stay, setStay] = useState(true), [busy, setBusy] = useState(false), [no, setNo] = useState("");
  useEffect(() => { let gone = false, was = ""; try { was = localStorage.getItem(PASS) ?? ""; } catch { /* private windows */ } if (was) fetchKey(was).then((k) => { if (!gone && k) setKey(k); }).catch(() => {}); return () => { gone = true; }; }, []);
  const open = async () => { if (busy || !words.trim()) return; setBusy(true); setNo(""); try { const k = await fetchKey(words); if (k) { if (stay) keep(words); setWords(""); setKey(k); } else setNo("Those words don’t open it. Check the spelling and the order."); } catch { setNo("The answers didn’t load. Check the connection and try again."); } setBusy(false); };
  if (!key) return (
    <form className="keydoor" onSubmit={(e) => { e.preventDefault(); void open(); }}><h2>For teachers</h2><p>{rows ? `${rows.length > 3 ? `The answers, in ${rows.length} files` : rows.map((r) => r.title).join(" and ")}. ${rows.length > 1 ? "They open" : "It opens"}` : "The answers, the day-by-day plan and what to say on each slide. They open"} with the same teacher words as the AP World print room.</p>
      <label className="pass">Teacher words<input type="password" value={words} autoComplete="current-password" onChange={(e) => setWords(e.target.value)} /></label>
      <label className="tick"><input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} /><span>Remember them on this device</span></label>
      {no && <p className="no" role="alert">{no}</p>}<button type="submit" disabled={busy || !words.trim()}>{busy ? "Opening" : "Open"}</button></form>
  );
  const secret = () => Uint8Array.from(atob(key.secret), (c) => c.charCodeAt(0)), locked = async (file: string) => (await openWith(secret(), await fetched(`/materials/t/${file}.enc`))).buffer as ArrayBuffer;
  // every slide with its notes; Economics takes its pictures from the locked answer slides, so that those are in it too
  const full = async (): Promise<[Deck, ArrayBuffer]> => { const d = JSON.parse(new TextDecoder().decode(await locked(`${unit}-deck.json`))) as Deck; return [d, d.pdf === "answers" ? await locked(`${unit}-answers.pdf`) : await fetched(`/materials/${unit}-slides.pdf`)]; };
  const own = key.decks[unit], decks: [string, string][] = typeof own === "string" ? [["Open", own]] : own ?? [];
  return (
    <div className="files"><div className="row"><h2>For teachers</h2><button type="button" className="plain" onClick={() => { keep(null); setKey(null); }}>Lock again</button></div>
      <ul>{u && deck && <li><div><strong>Google Slides with speaker notes</strong><span>{sizes["answers.pdf"] ? "Every slide and answer slide, with what to say under each one" : "Every slide, with what to say under each one"}</span></div><div className="get"><GoogleSlides name={`${nameOf(u, "slides")} with notes`} get={full} /></div></li>}{rows?.map((r) => <li key={r.title}><div><strong>{r.title}</strong><span>{r.what}</span></div><div className="get">{r.files.map((f) => <Get key={f.file} k={key} file={f.file} name={f.name} ext={f.file.split(".").pop()!} size={f.size} />)}</div></li>)}{u && ROWS.filter(([kind]) => sizes[`${kind}.pdf`]).map(([kind, title, what, exts]) => <li key={kind}><div><strong>{kind === "plan" && (u.days || u.course === "econ") ? `${u.days ?? "Twelve"}-day plan` : kind === "answers" && u.whole ? "Teacher slides" : title}</strong><span>{kind === "teacher" && sizes["plan.pdf"] ? "The packet with every answer filled in" : kind === "answers" && u.whole ? "Every slide, with an answer slide after each Check Yourself" : kind === "plan" && u.course === "econ" ? "Slides, pages and what to send home each day, and how to do it in ten" : what}</span></div><div className="get">{exts.map((ext) => <Get key={ext} k={key} file={`${unit}-${kind}.${ext}`} name={`${nameOf(u, kind)}.${ext}`} ext={ext} size={sizes[`${kind}.${ext}`]} />)}</div></li>)}
        {u && <li><div><strong>Slides you can edit</strong><span>Opens in the author’s own Claude account only</span></div><div className="get">{decks.map(([name, id]) => <a className="btn" key={id} href={`https://claude.ai/artifact/${id}`} target="_blank" rel="noreferrer">{name}</a>)}</div></li>}</ul></div>
  );
}
/** Fetches a locked file, opens it here in the browser and hands it over. A phone's share sheet needs a fresh tap, so after a slow download the button asks for one more. */
function Get({ k, file, name, ext, size }: { k: Key; file: string; name: string; ext: string; size: number }) {
  const [now, setNow] = useState<"" | "wait" | "again" | "no">(""), [made, setMade] = useState<File | null>(null), word = ext === "pdf" ? "PDF" : "Word";
  const press = async () => {
    if (now === "wait") return; try { let f = made; if (!f) { setNow("wait"); const r = await fetch(`/materials/t/${file}.enc`); if (!r.ok) throw new Error(String(r.status)); f = new File([(await openWith(Uint8Array.from(atob(k.secret), (c) => c.charCodeAt(0)), await r.arrayBuffer())) as BlobPart], name, { type: TYPE[ext] }); setMade(f); } setNow((await hand(f)) ? "" : "again"); } catch { setNow("no"); }
  };
  return <button type="button" className="btn" aria-live="polite" onClick={() => void press()}>{now === "wait" ? "Getting it" : now === "again" ? "Ready: open it" : now === "no" ? "Try again" : <>{word} <small>{sizeOf(size)}</small></>}</button>;
}
