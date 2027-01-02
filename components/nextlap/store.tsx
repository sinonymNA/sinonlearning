"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { unlock } from "@/lib/apworld/lock.mjs";
import { hashOf, proofOf } from "@/lib/nextlap/gate.mjs";
import { better } from "@/lib/nextlap/marks.mjs";
import hashes from "@/lib/nextlap/hashes.json";

export type Steps = Record<string, number>; export type Sheet = Record<string, Steps>;
export type School = { id: number; n: string; c: string; s: string; l: string; k: string; o: number; two?: number; tm: number; tw: number; la: number; lo: number; ug: number; ad?: number; gr?: number; np?: number; ti?: number; to?: number; er?: number; hb?: number; lc?: number; w?: string; q?: string; mj?: string; mp?: number[]; aa?: number; i?: string; ih?: string; wk?: string; y?: number; mk?: { y: number; u?: string; l: Record<string, string>; m?: Sheet; w?: Sheet; n?: string }; ml?: [string, number] };
export type Book = { v: string; est: Record<string, { n: number; m: Sheet; w: Sheet }>; schools: School[] };
export type Money = { id: string; n: string; by: string; w: string; d: string | null; dn?: string; o?: string; who: string; must: string[]; any?: string[]; g?: number | null; gx?: number; how: string; u?: string; e?: string; p?: string; l: string; st: "own" | "ask"; why?: string; ck: string };
export type Team = { v: string; home: { name: string; short: string; city: string; la: number; lo: number }; money: Money[]; ask: [string, [string, string][]][] };
export type Fact = { key: string; kind: "check" | "coach" | "sheet"; ref: string; body: { name?: string; email?: string; title?: string; g?: string; url?: string; y?: number; d?: string; ok?: boolean }; ok: boolean; on: string };
export type Talk = { st: "saved" | "wrote" | "replied" | "visit" | "done"; on: string; to?: string; coach?: string; told?: Record<string, number> };
export type Me = { name: string; sex: "" | "m" | "w"; grad: number; marks: Record<string, number>; lead: string; film: string; gpa: string; major: string; tick: string[]; schools: Record<string, Talk>; money: Record<string, "todo" | "sent" | "won" | "no">; coachName: string; coachEmail: string; done: string[] };
export const BLANK: Me = { name: "", sex: "", grad: 0, marks: {}, lead: "", film: "", gpa: "", major: "", tick: [], schools: {}, money: {}, coachName: "", coachEmail: "", done: [] };
const KEY = "nextlap:v1", CODE = "nextlap:code";
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }, keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a full or private phone: it still works until the page closes */ } };

type Ctx = { ready: boolean; team: Team | null; book: Book | null; facts: Fact[]; me: Me; coach: boolean; set: (f: (m: Me) => Me) => void; mark: (ev: string, v: number | null) => void; open: (code: string) => Promise<boolean>; openCoach: (code: string) => Promise<boolean>; add: (e: object) => Promise<string>; leave: () => void; go: (to: string) => void; path: string; byId: Map<number, School> };
const C = createContext<Ctx>(null as unknown as Ctx); export const useLap = () => useContext(C);

export function Lap({ path, go, children }: { path: string; go: (to: string) => void; children: ReactNode }) {
  const [team, setTeam] = useState<Team | null>(null), [book, setBook] = useState<Book | null>(null), [facts, setFacts] = useState<Fact[]>([]), [me, setMe] = useState<Me>(BLANK), [ready, setReady] = useState(false), [coach, setCoach] = useState(false), proof = useRef<{ team?: string; coach?: string }>({});
  const pull = useCallback(async () => { const p = proof.current.coach ?? proof.current.team; if (!p) return; try { const r = await fetch("/api/nextlap", { headers: { "x-lap": p } }); if (r.ok) setFacts((await r.json()).facts ?? []); } catch { /* offline: the rest still works */ } }, []);
  const colleges = useCallback(async () => { const r = await fetch("/nextlap/colleges.json"); if (r.ok) setBook(await r.json()); }, []);
  const open = useCallback(async (code: string) => { void colleges(); const r = await fetch("/nextlap/team.enc", { cache: "no-cache" }); if (!r.ok) throw new Error("net"); const tag = r.headers.get("etag") ?? "", t = (await unlock(await r.arrayBuffer(), code)) as Team | null; if (!t) return false; const p = proof.current.team ?? (await proofOf(code, "team")); proof.current.team = p; keep(CODE, { ...read<object>(CODE), code, p, tag, t }); setTeam(t); void pull(); return true; }, [colleges, pull]);
  useEffect(() => {
    void (async () => {
      const m = read<Partial<Me>>(KEY); if (m) setMe({ ...BLANK, ...m }); const c = read<{ code: string; p: string; cp?: string; tag: string; t: Team }>(CODE); if (c?.cp) { proof.current.coach = c.cp; setCoach(true); }
      if (c?.t && c.p) { proof.current.team = c.p; setTeam(c.t); setReady(true); void colleges(); void pull(); try { const h = await fetch("/nextlap/team.enc", { method: "HEAD", cache: "no-cache" }); if (h.ok && (h.headers.get("etag") ?? "") !== c.tag) void open(c.code).catch(() => {}); } catch { /* offline */ } } else setReady(true);
    })();
    const sync = (e: StorageEvent) => { if (e.key === KEY) { const m = read<Partial<Me>>(KEY); if (m) setMe({ ...BLANK, ...m }); } }; addEventListener("storage", sync); return () => removeEventListener("storage", sync);
  }, [colleges, open, pull]);
  const set = useCallback((f: (m: Me) => Me) => setMe((m) => { const n = f(m); keep(KEY, n); return n; }), []);
  const mark = useCallback((ev: string, v: number | null) => set((m) => { const k = { ...m.marks }; if (v === null) delete k[ev]; else k[ev] = v; return { ...m, marks: k, lead: k[m.lead] === undefined ? (v === null ? "" : ev) : m.lead }; }), [set]);
  const openCoach = useCallback(async (code: string) => { const p = await proofOf(code, "coach"); if ((await hashOf(p)) !== hashes.coach) return false; proof.current.coach = p; keep(CODE, { ...read<object>(CODE), cp: p }); setCoach(true); void pull(); return true; }, [pull]);
  const add = useCallback(async (e: object) => { try { const r = await fetch("/api/nextlap", { method: "POST", headers: { "content-type": "application/json", "x-lap": proof.current.coach ?? proof.current.team ?? "" }, body: JSON.stringify(e) }), j = await r.json(); if (!r.ok) return j.error ?? "That didn’t save."; setFacts(j.facts ?? []); return ""; } catch { return "No internet right now. Try again in a minute."; } }, []);
  const leave = useCallback(() => { try { localStorage.removeItem(KEY); localStorage.removeItem(CODE); localStorage.removeItem("nextlap:roster"); } catch { /* nothing to clear */ } location.href = "/nextlap"; }, []);
  const byId = useMemo(() => new Map((book?.schools ?? []).map((s) => [s.id, s])), [book]);
  return <C.Provider value={{ ready, team, book, facts, me, coach, set, mark, open, openCoach, add, leave, go, path, byId }}>{children}</C.Provider>;
}
/** The coaches that have been told an older mark than the best one now. */
export const toTell = (me: Me) => Object.entries(me.schools).filter(([, t]) => t.told && t.st !== "done" && Object.entries(me.marks).some(([ev, v]) => { const old = t.told![ev]; return old !== undefined && better(ev, v, old); }));
