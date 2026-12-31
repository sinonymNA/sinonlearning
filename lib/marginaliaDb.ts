// Marginalia: what a signed-in writer owns, one row per item (gzipped JSON). `rev` is one counter per writer that goes up with every saved item, so a device can ask for "everything since". Never logged, never shown to anybody else.
import { gunzipSync, gzipSync } from "zlib";
import { query, transaction } from "./db";
import { LIMITS, cleanItem, type Any } from "./marginalia/model";

let ready: Promise<void> | null = null;
const schema = () => (ready ??= (async () => {
  await query(`CREATE TABLE IF NOT EXISTS marginalia_writers (user_id UUID PRIMARY KEY REFERENCES margins_users(id) ON DELETE CASCADE, rev BIGINT NOT NULL DEFAULT 0)`);
  await query(`CREATE TABLE IF NOT EXISTS marginalia_items (user_id UUID NOT NULL REFERENCES margins_users(id) ON DELETE CASCADE, id TEXT NOT NULL, rev BIGINT NOT NULL, data BYTEA NOT NULL, PRIMARY KEY (user_id, id))`);
  await query(`CREATE INDEX IF NOT EXISTS marginalia_items_rev ON marginalia_items (user_id, rev)`);
})().catch((e) => { ready = null; throw e; }));
const read = (b: Buffer) => cleanItem(JSON.parse(gunzipSync(b, { maxOutputLength: LIMITS.item * 2 }).toString("utf8")));
export type Row = { rev: number; item: Any };
const PAGE = 5_000_000;

/** Everything newer than `since`, oldest change first, a page at a time. */
export async function since(user: string, rev: number): Promise<{ rows: Row[]; more: boolean }> {
  await schema(); const list = (await query<{ id: string; rev: string; size: number }>(`SELECT id, rev, octet_length(data) AS size FROM marginalia_items WHERE user_id = $1 AND rev > $2 ORDER BY rev LIMIT 1000`, [user, rev])).rows; let n = 0, k = 0; while (k < list.length && (k === 0 || n + list[k].size * 5 < PAGE)) n += list[k++].size * 5;
  if (!k) return { rows: [], more: false }; const rows = (await query<{ rev: string; data: Buffer }>(`SELECT rev, data FROM marginalia_items WHERE user_id = $1 AND rev > $2 AND rev <= $3 ORDER BY rev`, [user, rev, list[k - 1].rev])).rows;
  return { rows: rows.flatMap((r) => { const item = read(r.data); return item ? [{ rev: Number(r.rev), item }] : []; }), more: k < list.length || list.length === 1000 };
}
/** Saves each item only over the copy this device has already met. An item somebody else changed first is sent back instead of being written over. */
export async function save(user: string, items: { item: Any; met: number }[]): Promise<{ saved: Record<string, number>; clash: Row[]; full: boolean }> {
  await schema();
  return transaction(async (run) => {
    await run(`INSERT INTO marginalia_writers (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [user]); let rev = Number((await run<{ rev: string }>(`SELECT rev FROM marginalia_writers WHERE user_id = $1 FOR UPDATE`, [user])).rows[0].rev);
    const have = new Map((await run<{ id: string; rev: string; data: Buffer }>(`SELECT id, rev, data FROM marginalia_items WHERE user_id = $1 AND id = ANY($2)`, [user, items.map((i) => i.item.id)])).rows.map((r) => [r.id, r])), total = (await run<{ n: string; b: string | null }>(`SELECT COUNT(*) AS n, SUM(octet_length(data)) AS b FROM marginalia_items WHERE user_id = $1`, [user])).rows[0];
    let n = Number(total.n), bytes = Number(total.b ?? 0), full = false; const saved: Record<string, number> = {}, clash: Row[] = [];
    for (const { item, met } of items) {
      const old = have.get(item.id); if (old && Number(old.rev) !== met) { const there = read(old.data); if (there) { clash.push({ rev: Number(old.rev), item: there }); continue; } }
      const data = gzipSync(Buffer.from(JSON.stringify(item))); if (!item.gone && ((!old && n >= LIMITS.items) || bytes - (old?.data.length ?? 0) + data.length > LIMITS.account)) { full = true; continue; }
      rev++; await run(`INSERT INTO marginalia_items (user_id, id, rev, data) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, id) DO UPDATE SET rev = $3, data = $4`, [user, item.id, rev, data]); saved[item.id] = rev; if (!old) n++; bytes += data.length - (old?.data.length ?? 0);
    }
    await run(`UPDATE marginalia_writers SET rev = $2 WHERE user_id = $1`, [user, rev]); return { saved, clash, full };
  });
}
export async function eraseAll(user: string) { await schema(); await query(`DELETE FROM marginalia_items WHERE user_id = $1`, [user]); }
