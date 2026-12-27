// Out Loud: one saved copy of each book for each signed-in writer (gzipped JSON, words only, never a recording). `v` goes up by one with every save, so a device that has not seen the last one is told to put the two together first.
import { query, transaction } from "./db";
import { LIMITS } from "./outloud/book.mjs";

let ready: Promise<void> | null = null;
const schema = () => (ready ??= query(`CREATE TABLE IF NOT EXISTS outloud_books (user_id UUID NOT NULL REFERENCES margins_users(id) ON DELETE CASCADE, id TEXT NOT NULL, title TEXT NOT NULL, words INTEGER NOT NULL, data BYTEA NOT NULL, v INTEGER NOT NULL DEFAULT 1, saved_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, id))`).then(() => undefined, (e) => { ready = null; throw e; }));
export async function listBooks(user: string) { await schema(); return (await query<{ id: string; title: string; words: number }>(`SELECT id, title, words FROM outloud_books WHERE user_id = $1 ORDER BY saved_at DESC`, [user])).rows; }
export async function getBook(user: string, id: string) { await schema(); return (await query<{ data: Buffer; v: number }>(`SELECT data, v FROM outloud_books WHERE user_id = $1 AND id = $2`, [user, id])).rows[0] ?? null; }
/** Saves only over the version this device has already seen. Null: there is a newer one. */
export async function putBook(user: string, b: { id: string; title: string; words: number }, data: Buffer, met: number): Promise<{ v: number } | { full: true } | null> {
  await schema();
  return transaction(async (run) => {
    const old = (await run<{ v: number }>(`SELECT v FROM outloud_books WHERE user_id = $1 AND id = $2 FOR UPDATE`, [user, b.id])).rows[0];
    if (old) { if (old.v !== met) return null; return (await run<{ v: number }>(`UPDATE outloud_books SET title = $3, words = $4, data = $5, v = v + 1, saved_at = now() WHERE user_id = $1 AND id = $2 RETURNING v`, [user, b.id, b.title, b.words, data])).rows[0]; }
    if (Number((await run<{ n: string }>(`SELECT COUNT(*) AS n FROM outloud_books WHERE user_id = $1`, [user])).rows[0].n) >= LIMITS.books) return { full: true as const };
    return (await run<{ v: number }>(`INSERT INTO outloud_books (user_id, id, title, words, data) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING v`, [user, b.id, b.title, b.words, data])).rows[0] ?? null;
  });
}
export async function deleteBook(user: string, id: string) { await schema(); return ((await query(`DELETE FROM outloud_books WHERE user_id = $1 AND id = $2`, [user, id])).rowCount ?? 0) > 0; }
