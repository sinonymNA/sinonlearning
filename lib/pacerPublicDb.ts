// Pacer public library (Postgres): books a teacher has chosen to share with everyone. Only public-domain, openly licensed, self-written or permission-granted books belong here; every entry records its licence, its source and who added it. Text only (the same extracted JSON as private sync), never the original file.
import { query } from "./db";

export type PublicMeta = { id: string; title: string; author: string | null; words: number; license: string; source: string; added: number; reported?: boolean; by?: string };
export const LICENSES = { "public-domain": "Public domain", open: "Open licence (Creative Commons or similar)", own: "I wrote it / I own the rights", permission: "The rights holder gave permission" } as const;
export type License = keyof typeof LICENSES;
export const PUBLIC_LIMITS = { maxBooks: 300, maxBookBytes: 12 * 1024 * 1024 };

let ready: Promise<void> | null = null;
export function ensurePublicSchema(): Promise<void> {
  if (!ready) {
    ready = query(`CREATE TABLE IF NOT EXISTS pacer_public (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      words INTEGER NOT NULL,
      bytes INTEGER NOT NULL,
      data BYTEA NOT NULL,
      license TEXT NOT NULL,
      source TEXT NOT NULL,
      added_by UUID,
      added_by_name TEXT,
      added_at BIGINT NOT NULL,
      reported_at BIGINT
    )`).then(() => undefined).catch((e) => { ready = null; throw e; });
  }
  return ready;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const meta = (r: Record<string, any>, teacher: boolean): PublicMeta => ({ id: r.id, title: r.title, author: r.author, words: r.words, license: r.license, source: r.source, added: Number(r.added_at), ...(teacher ? { reported: r.reported_at !== null, by: r.added_by_name ?? undefined } : {}) });

/** Everyone sees the books nobody has reported; a teacher also sees the reported ones (marked) so they can restore or remove them. */
export async function listPublic(teacher: boolean): Promise<PublicMeta[]> {
  await ensurePublicSchema();
  const r = await query(`SELECT id, title, author, words, license, source, added_at, reported_at, added_by_name FROM pacer_public ${teacher ? "" : "WHERE reported_at IS NULL"} ORDER BY title ASC`);
  return r.rows.map((x) => meta(x, teacher));
}
export async function getPublicData(id: string, teacher: boolean): Promise<Buffer | null> {
  await ensurePublicSchema(); const r = await query<{ data: Buffer }>(`SELECT data FROM pacer_public WHERE id = $1 ${teacher ? "" : "AND reported_at IS NULL"}`, [id]); return r.rows[0]?.data ?? null;
}
export async function putPublic(m: { id: string; title: string; author?: string; words: number; license: License; source: string; userId: string; userName: string }, gz: Buffer): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensurePublicSchema();
  const n = await query<{ n: string }>(`SELECT COUNT(*) AS n FROM pacer_public WHERE id <> $1`, [m.id]);
  if (Number(n.rows[0].n) >= PUBLIC_LIMITS.maxBooks) return { ok: false, error: "The public library is full. Remove a book first." };
  await query(`INSERT INTO pacer_public (id, title, author, words, bytes, data, license, source, added_by, added_by_name, added_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, words = EXCLUDED.words, bytes = EXCLUDED.bytes, data = EXCLUDED.data, license = EXCLUDED.license, source = EXCLUDED.source, reported_at = NULL`,
    [m.id, m.title, m.author ?? null, m.words, gz.length, gz, m.license, m.source, m.userId, m.userName.slice(0, 80), Date.now()]);
  return { ok: true };
}
export async function deletePublic(id: string) { await ensurePublicSchema(); const r = await query(`DELETE FROM pacer_public WHERE id = $1`, [id]); return (r.rowCount ?? 0) > 0; }
/** A report hides the book from everyone but teachers until one of them decides. */
export async function reportPublic(id: string) { await ensurePublicSchema(); const r = await query(`UPDATE pacer_public SET reported_at = $2 WHERE id = $1 AND reported_at IS NULL`, [id, Date.now()]); return (r.rowCount ?? 0) > 0; }
export async function restorePublic(id: string) { await ensurePublicSchema(); const r = await query(`UPDATE pacer_public SET reported_at = NULL WHERE id = $1`, [id]); return (r.rowCount ?? 0) > 0; }

/** Teacher accounts can sign up freely, so the site owner can narrow who manages the public library: PACER_PUBLIC_ADMIN_EMAILS="a@x.org,b@y.org". Unset = any teacher account. */
export function canManage(user: { email: string; role: string }): boolean {
  if (user.role !== "teacher") return false; const list = (process.env.PACER_PUBLIC_ADMIN_EMAILS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 || list.includes(user.email.toLowerCase());
}
