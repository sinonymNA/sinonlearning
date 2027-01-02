// Next Lap's shared notes (Postgres): checked dates, college coaches' work addresses, links to schools' own sheets. No student data, and no record of who wrote an entry. Kept in memory when there is no database, for local work.
import { query } from "./db";
export type Fact = { key: string; kind: "check" | "coach" | "sheet"; ref: string; body: Record<string, unknown>; ok: boolean; on: string };
let ready: Promise<void> | null = null; const mem = new Map<string, Fact>(), local = !process.env.DATABASE_URL;
function schema() { return (ready ??= query(`CREATE TABLE IF NOT EXISTS nextlap_facts (key TEXT PRIMARY KEY, kind TEXT NOT NULL, ref TEXT NOT NULL, body JSONB NOT NULL, ok BOOLEAN NOT NULL DEFAULT FALSE, at TIMESTAMPTZ NOT NULL DEFAULT now())`).then(() => undefined).catch((e) => { ready = null; throw e; })); }
export async function allFacts(): Promise<Fact[]> { if (local) return [...mem.values()]; await schema(); const r = await query(`SELECT key, kind, ref, body, ok, to_char(at, 'YYYY-MM-DD') AS "on" FROM nextlap_facts ORDER BY at DESC LIMIT 5000`); return r.rows as Fact[]; }
/** An athlete's entry waits for a coach. It never writes over one that a coach has confirmed. */
export async function putFact(f: Omit<Fact, "on">, coach: boolean): Promise<"saved" | "kept" | "full"> {
  if (local) { const old = mem.get(f.key); if (old?.ok && !coach) return "kept"; mem.set(f.key, { ...f, on: new Date().toISOString().slice(0, 10) }); return "saved"; }
  await schema(); const n = await query<{ n: string }>(`SELECT count(*) AS n FROM nextlap_facts`); if (+n.rows[0].n > 4900) return "full";
  const r = await query(`INSERT INTO nextlap_facts (key, kind, ref, body, ok) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, ok = EXCLUDED.ok, at = now() WHERE nextlap_facts.ok = FALSE OR $6 RETURNING key`, [f.key, f.kind, f.ref, JSON.stringify(f.body), f.ok, coach]); return r.rows.length ? "saved" : "kept";
}
export async function setFact(key: string, keep: boolean) { if (local) { const f = mem.get(key); if (f && keep) f.ok = true; else mem.delete(key); return; } await schema(); await (keep ? query(`UPDATE nextlap_facts SET ok = TRUE, at = now() WHERE key = $1`, [key]) : query(`DELETE FROM nextlap_facts WHERE key = $1`, [key])); }
