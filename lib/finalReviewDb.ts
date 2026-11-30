/* eslint-disable @typescript-eslint/no-explicit-any */
// Persistence for the Final Exam Review feature (Postgres, same pool and migration style as Margins). Every table is keyed to a class link, which is keyed to a Margins class,
// so ownership checks reuse the existing teacher/class rules. Four-digit codes are reserved atomically by a partial unique index.
import { createHash, randomBytes, randomUUID, randomInt } from "crypto";
import { query, transaction } from "./db";
import { ensureMarginsSchema } from "./marginsDb";
import { reserveCode, formatCode, CODE_SPACE, throttleCheck, throttleFail } from "./finalreview/code.mjs";

export type Link = { id: string; class_id: string | null; slug: string; title: string; enabled: boolean; ai_enabled: boolean; archive_at: Date; delete_after: Date | null; created_at: Date };
export type AnswerRec = { resp: unknown; unsure?: boolean; flagged?: boolean; t?: number };
export type Attempt = { id: string; link_id: string; code: string | null; student_id: string | null; label: string; nickname: string; period: string; name_key: string; bank_version: string; status: "in_progress" | "submitted"; answers: Record<string, AnswerRec>; rev: number; current_index: number; result: any; plan: any; started_at: Date; submitted_at: Date | null; updated_at: Date; last_seen_at: Date; archived: boolean };
export type EventRow = { item: string; role: string; correct: boolean; ratio: number; hints: number; tries: number; unsure: boolean; t: number; response: unknown };

class AlreadyHasCode extends Error { constructor(public code: string) { super("already has a code"); } }
let ready: Promise<void> | null = null;
export function ensureFinalReviewSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await ensureMarginsSchema();
      await query(`CREATE TABLE IF NOT EXISTS fr_links (
        id UUID PRIMARY KEY, class_id UUID REFERENCES margins_classes(id) ON DELETE CASCADE, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL DEFAULT 'Final exam review',
        enabled BOOLEAN NOT NULL DEFAULT true, ai_enabled BOOLEAN NOT NULL DEFAULT false, archive_at TIMESTAMPTZ NOT NULL, delete_after TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
      await query(`CREATE TABLE IF NOT EXISTS fr_attempts (
        id UUID PRIMARY KEY, link_id UUID NOT NULL REFERENCES fr_links(id) ON DELETE CASCADE, code CHAR(4), student_id UUID REFERENCES margins_users(id) ON DELETE SET NULL,
        label TEXT NOT NULL DEFAULT '', bank_version TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'in_progress', answers JSONB NOT NULL DEFAULT '{}'::jsonb, rev INTEGER NOT NULL DEFAULT 0,
        current_index INTEGER NOT NULL DEFAULT 0, result JSONB, plan JSONB, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), submitted_at TIMESTAMPTZ, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(), archived BOOLEAN NOT NULL DEFAULT false)`);
      await query(`CREATE UNIQUE INDEX IF NOT EXISTS fr_attempt_code_unique ON fr_attempts (link_id, code) WHERE code IS NOT NULL AND archived = false`);
      await query(`CREATE INDEX IF NOT EXISTS fr_attempt_link ON fr_attempts (link_id)`);
      await query(`CREATE INDEX IF NOT EXISTS fr_attempt_student ON fr_attempts (student_id) WHERE student_id IS NOT NULL`);
      await query(`CREATE TABLE IF NOT EXISTS fr_sessions (token_hash TEXT PRIMARY KEY, attempt_id UUID NOT NULL REFERENCES fr_attempts(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL)`);
      await query(`CREATE INDEX IF NOT EXISTS fr_sessions_attempt ON fr_sessions (attempt_id)`);
      await query(`CREATE TABLE IF NOT EXISTS fr_events (
        id BIGSERIAL PRIMARY KEY, attempt_id UUID NOT NULL REFERENCES fr_attempts(id) ON DELETE CASCADE, client_key TEXT NOT NULL, item_id TEXT NOT NULL, role TEXT NOT NULL, response JSONB,
        correct BOOLEAN NOT NULL, ratio REAL NOT NULL, hints INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 1, unsure BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (attempt_id, client_key))`);
      await query(`CREATE UNIQUE INDEX IF NOT EXISTS fr_events_once ON fr_events (attempt_id, item_id) WHERE role IN ('indep','mixed','follow')`);
      await query(`CREATE TABLE IF NOT EXISTS fr_progress (attempt_id UUID NOT NULL REFERENCES fr_attempts(id) ON DELETE CASCADE, lesson_id TEXT NOT NULL, opened_at TIMESTAMPTZ NOT NULL DEFAULT now(), hints JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (attempt_id, lesson_id))`);
      await query(`CREATE TABLE IF NOT EXISTS fr_help (id UUID PRIMARY KEY, attempt_id UUID NOT NULL REFERENCES fr_attempts(id) ON DELETE CASCADE, lesson_id TEXT, item_id TEXT, message TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ)`);
      await query(`CREATE TABLE IF NOT EXISTS fr_tutor (id BIGSERIAL PRIMARY KEY, attempt_id UUID NOT NULL REFERENCES fr_attempts(id) ON DELETE CASCADE, lesson_id TEXT, item_id TEXT, role TEXT NOT NULL, text TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
      await query(`ALTER TABLE fr_links ALTER COLUMN class_id DROP NOT NULL`);
      await query(`ALTER TABLE fr_attempts ADD COLUMN IF NOT EXISTS nickname TEXT NOT NULL DEFAULT ''`);
      await query(`ALTER TABLE fr_attempts ADD COLUMN IF NOT EXISTS period TEXT NOT NULL DEFAULT ''`);
      await query(`ALTER TABLE fr_attempts ADD COLUMN IF NOT EXISTS name_key TEXT NOT NULL DEFAULT ''`);
      await query(`CREATE TABLE IF NOT EXISTS fr_teacher_sessions (token_hash TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL)`);
      await query(`CREATE TABLE IF NOT EXISTS fr_throttle (key TEXT PRIMARY KEY, rec JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
export const newSlug = () => Array.from({ length: 10 }, () => SLUG_CHARS[randomInt(SLUG_CHARS.length)]).join("");
const j = (v: unknown) => JSON.stringify(v ?? null);

// ---------- links ----------
export async function createLink(classId: string, o: { title?: string; archiveAt: Date; deleteAfter?: Date | null; aiEnabled?: boolean }): Promise<Link> {
  await ensureFinalReviewSchema();
  for (let i = 0; i < 5; i++) {
    try { const r = await query<Link>(`INSERT INTO fr_links (id, class_id, slug, title, ai_enabled, archive_at, delete_after) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [randomUUID(), classId, newSlug(), (o.title || "Final exam review").slice(0, 120), !!o.aiEnabled, o.archiveAt, o.deleteAfter ?? new Date(o.archiveAt.getTime() + 30 * 864e5)]); return r.rows[0]; }
    catch (e) { if ((e as { code?: string }).code !== "23505") throw e; }
  }
  throw new Error("Could not create a link");
}
export async function getLinkBySlug(slug: string): Promise<Link | undefined> { await ensureFinalReviewSchema(); if (!/^[a-z0-9]{6,20}$/.test(slug)) return undefined; return (await query<Link>(`SELECT * FROM fr_links WHERE slug = $1`, [slug])).rows[0]; }
export async function getLinkById(id: string): Promise<Link | undefined> { await ensureFinalReviewSchema(); return (await query<Link>(`SELECT * FROM fr_links WHERE id = $1`, [id])).rows[0]; }
export async function listLinksByClass(classId: string): Promise<Link[]> { await ensureFinalReviewSchema(); return (await query<Link>(`SELECT * FROM fr_links WHERE class_id = $1 ORDER BY created_at DESC`, [classId])).rows; }
export async function updateLink(id: string, p: { title?: string; enabled?: boolean; aiEnabled?: boolean; archiveAt?: Date; deleteAfter?: Date | null }): Promise<Link | undefined> {
  await ensureFinalReviewSchema();
  const r = await query<Link>(`UPDATE fr_links SET title = COALESCE($2, title), enabled = COALESCE($3, enabled), ai_enabled = COALESCE($4, ai_enabled), archive_at = COALESCE($5, archive_at), delete_after = COALESCE($6, delete_after) WHERE id = $1 RETURNING *`, [id, p.title?.slice(0, 120) ?? null, p.enabled ?? null, p.aiEnabled ?? null, p.archiveAt ?? null, p.deleteAfter ?? null]); return r.rows[0];
}
/** Link is open to students: enabled and before the archive date. */
export const linkOpen = (l: Link, now = Date.now()) => l.enabled && l.archive_at.getTime() > now;
/** Delete attempts (and everything under them) of links past their deletion date. Called opportunistically. */
export async function purgeExpired(): Promise<number> { await ensureFinalReviewSchema(); const r = await query(`DELETE FROM fr_attempts WHERE link_id IN (SELECT id FROM fr_links WHERE delete_after IS NOT NULL AND delete_after < now())`); return r.rowCount ?? 0; }

// ---------- attempts and sessions ----------
export async function createAttempt(linkId: string, bankVersion: string, studentId: string | null, who: { nickname: string; period: string; nameKey: string }): Promise<Attempt> {
  await ensureFinalReviewSchema(); return (await query<Attempt>(`INSERT INTO fr_attempts (id, link_id, bank_version, student_id, nickname, period, name_key) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [randomUUID(), linkId, bankVersion, studentId, who.nickname, who.period, who.nameKey])).rows[0];
}
export async function getAttempt(id: string): Promise<Attempt | undefined> { await ensureFinalReviewSchema(); return (await query<Attempt>(`SELECT * FROM fr_attempts WHERE id = $1 AND NOT archived`, [id])).rows[0]; }
export async function latestAttemptForStudent(linkId: string, studentId: string): Promise<Attempt | undefined> { await ensureFinalReviewSchema(); return (await query<Attempt>(`SELECT * FROM fr_attempts WHERE link_id = $1 AND student_id = $2 AND NOT archived ORDER BY started_at DESC LIMIT 1`, [linkId, studentId])).rows[0]; }
/** A random session token is returned once; only its hash is stored. */
export async function createFrSession(attemptId: string, expiresAt: Date): Promise<string> { await ensureFinalReviewSchema(); const token = randomBytes(32).toString("base64url"); await query(`INSERT INTO fr_sessions (token_hash, attempt_id, expires_at) VALUES ($1,$2,$3)`, [sha(token), attemptId, expiresAt]); return token; }
export async function attemptForSession(token: string, linkId: string): Promise<Attempt | undefined> {
  await ensureFinalReviewSchema(); if (!token || token.length < 30 || token.length > 100) return undefined;
  const r = await query<Attempt>(`SELECT a.* FROM fr_sessions s JOIN fr_attempts a ON a.id = s.attempt_id WHERE s.token_hash = $1 AND s.expires_at > now() AND a.link_id = $2 AND NOT a.archived`, [sha(token), linkId]);
  const a = r.rows[0]; if (a) void query(`UPDATE fr_attempts SET last_seen_at = now() WHERE id = $1`, [a.id]).catch(() => undefined); return a;
}
export async function dropSessionsForAttempt(attemptId: string) { await query(`DELETE FROM fr_sessions WHERE attempt_id = $1`, [attemptId]); }

/** Merge saved answers: per question, the newer client timestamp wins, so two tabs cannot overwrite each other. Refuses after submission. */
export async function saveAnswers(attemptId: string, incoming: Record<string, AnswerRec>, index: number | null): Promise<{ ok: boolean; rev: number; answers: Record<string, AnswerRec>; submitted: boolean }> {
  return transaction(async (run) => {
    const cur = (await run<Attempt>(`SELECT * FROM fr_attempts WHERE id = $1 FOR UPDATE`, [attemptId])).rows[0]; if (!cur) return { ok: false, rev: 0, answers: {}, submitted: false };
    if (cur.status === "submitted") return { ok: false, rev: cur.rev, answers: cur.answers, submitted: true };
    const merged = { ...cur.answers }; for (const [id, a] of Object.entries(incoming)) { const old = merged[id]; if (!old || (a.t ?? 0) >= (old.t ?? 0)) merged[id] = a; }
    const row = (await run<{ rev: number }>(`UPDATE fr_attempts SET answers = $2::jsonb, rev = rev + 1, current_index = COALESCE($3, current_index), updated_at = now() WHERE id = $1 RETURNING rev`, [attemptId, j(merged), index])).rows[0];
    return { ok: true, rev: row.rev, answers: merged, submitted: false };
  });
}
/** Mark submitted exactly once. A second call returns the stored result unchanged. */
export async function submitAttempt(attemptId: string, result: unknown, plan: unknown): Promise<Attempt> {
  return transaction(async (run) => {
    const cur = (await run<Attempt>(`SELECT * FROM fr_attempts WHERE id = $1 FOR UPDATE`, [attemptId])).rows[0]; if (cur.status === "submitted") return cur;
    return (await run<Attempt>(`UPDATE fr_attempts SET status = 'submitted', result = $2::jsonb, plan = $3::jsonb, submitted_at = now(), updated_at = now() WHERE id = $1 RETURNING *`, [attemptId, j(result), j(plan)])).rows[0];
  });
}

// ---------- codes ----------
/** Give the attempt a four-digit code unique among this link's active attempts. Safe to call twice and from two tabs at once. */
export async function ensureAttemptCode(attempt: Attempt): Promise<string> {
  await ensureFinalReviewSchema(); if (attempt.code) return attempt.code;
  const existing = (await query<{ code: string | null }>(`SELECT code FROM fr_attempts WHERE id = $1`, [attempt.id])).rows[0]?.code; if (existing) return existing;
  let code: string;
  try { code = await reserveCode({
    randomInt: (lo: number, hi: number) => randomInt(lo, hi),
    tryReserve: async (c: string) => {
      try {
        const r = await query(`UPDATE fr_attempts SET code = $1 WHERE id = $2 AND code IS NULL`, [c, attempt.id]);
        if ((r.rowCount ?? 0) === 1) return true;
        // nothing updated: a parallel request (second tab, double click) already gave this attempt a code, so stop trying
        const have = (await query<{ code: string | null }>(`SELECT code FROM fr_attempts WHERE id = $1`, [attempt.id])).rows[0]?.code;
        if (have) throw new AlreadyHasCode(have.trim());
        return false;
      } catch (e) { if ((e as { code?: string }).code === "23505") return false; throw e; }
    },
    listFree: async () => { const used = new Set((await query<{ code: string }>(`SELECT code FROM fr_attempts WHERE link_id = $1 AND code IS NOT NULL AND NOT archived`, [attempt.link_id])).rows.map((r) => r.code.trim())); const out: string[] = []; for (let i = 0; i < CODE_SPACE; i++) { const c = formatCode(i); if (!used.has(c)) out.push(c); } return out; },
  });
  } catch (e) { if (e instanceof AlreadyHasCode) return e.code; throw e; }
  const stored = (await query<{ code: string | null }>(`SELECT code FROM fr_attempts WHERE id = $1`, [attempt.id])).rows[0]?.code; return (stored ?? code).trim();
}
export async function findAttemptByCode(linkId: string, code: string): Promise<Attempt | undefined> { await ensureFinalReviewSchema(); return (await query<Attempt>(`SELECT * FROM fr_attempts WHERE link_id = $1 AND code = $2 AND NOT archived`, [linkId, code])).rows[0]; }
/** Teacher reset: free the old code, issue a fresh one, and sign out every device holding the old session. */
export async function resetAttemptCode(attemptId: string): Promise<string | null> {
  await ensureFinalReviewSchema(); const a = (await query<Attempt>(`SELECT * FROM fr_attempts WHERE id = $1 AND NOT archived`, [attemptId])).rows[0]; if (!a) return null;
  await query(`UPDATE fr_attempts SET code = NULL WHERE id = $1`, [attemptId]); await dropSessionsForAttempt(attemptId); return ensureAttemptCode({ ...a, code: null });
}
export async function archiveAttempt(attemptId: string) { await ensureFinalReviewSchema(); await query(`UPDATE fr_attempts SET archived = true, code = NULL WHERE id = $1`, [attemptId]); await dropSessionsForAttempt(attemptId); }
export async function setAttemptLabel(attemptId: string, label: string) { await query(`UPDATE fr_attempts SET label = $2 WHERE id = $1`, [attemptId, label.slice(0, 60)]); }

// ---------- throttling (shared across server instances because it lives in the database) ----------
export const hashSource = (secret: string, ip: string, linkId: string) => sha(`${secret}|${ip}|${linkId}`).slice(0, 32);
type Opts = { max?: number; lockMs?: number; longLockMs?: number };
/** Atomically (row lock) refuse a locked source, otherwise count this try as a failure. A correct code calls throttleRelease afterwards, so parallel guesses cannot dodge the limit. */
export async function throttleTake(key: string, opts: Opts = {}): Promise<{ allowed: boolean; retryAfterSec: number }> {
  await ensureFinalReviewSchema();
  return transaction(async (run) => {
    await run(`INSERT INTO fr_throttle (key, rec) VALUES ($1, '{}'::jsonb) ON CONFLICT DO NOTHING`, [key]);
    const row = (await run<{ rec: any }>(`SELECT rec FROM fr_throttle WHERE key = $1 FOR UPDATE`, [key])).rows[0];
    const rec = row && row.rec && typeof row.rec.windowStart === "number" ? row.rec : null, now = Date.now();
    const chk = throttleCheck(rec, now); if (!chk.allowed) return chk;
    await run(`UPDATE fr_throttle SET rec = $2::jsonb, updated_at = now() WHERE key = $1`, [key, j(throttleFail(rec, now, opts))]);
    return chk;
  });
}
export async function throttleRelease(key: string) {
  await ensureFinalReviewSchema();
  await query(`UPDATE fr_throttle SET rec = rec || '{"fails":0,"lockedUntil":0}'::jsonb WHERE key = $1 AND rec ? 'windowStart'`, [key]);
}

// ---------- practice evidence ----------
export type PracticeIn = { clientKey: string; item: string; role: string; response: unknown; correct: boolean; ratio: number; hints: number; tries: number; unsure: boolean };
/** Insert once per clientKey (a double click or a retry after a lost response does not count twice). Independent items are scored once per item. */
export async function recordPractice(attemptId: string, p: PracticeIn): Promise<{ inserted: boolean; row: EventRow }> {
  await ensureFinalReviewSchema();
  const r = await query<{ id: string }>(`INSERT INTO fr_events (attempt_id, client_key, item_id, role, response, correct, ratio, hints, tries, unsure) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING RETURNING id`, [attemptId, p.clientKey, p.item, p.role, j(p.response), p.correct, p.ratio, p.hints, p.tries, p.unsure]);
  if (r.rows.length) return { inserted: true, row: { item: p.item, role: p.role, correct: p.correct, ratio: p.ratio, hints: p.hints, tries: p.tries, unsure: p.unsure, t: Date.now(), response: p.response } };
  const e = (await query<any>(`SELECT * FROM fr_events WHERE attempt_id = $1 AND (client_key = $2 OR (item_id = $3 AND role IN ('indep','mixed','follow'))) ORDER BY id LIMIT 1`, [attemptId, p.clientKey, p.item])).rows[0];
  return { inserted: false, row: { item: e.item_id, role: e.role, correct: e.correct, ratio: e.ratio, hints: e.hints, tries: e.tries, unsure: e.unsure, t: new Date(e.created_at).getTime(), response: e.response } };
}
export async function listEvents(attemptId: string): Promise<EventRow[]> { await ensureFinalReviewSchema(); return (await query<any>(`SELECT * FROM fr_events WHERE attempt_id = $1 ORDER BY id`, [attemptId])).rows.map((e) => ({ item: e.item_id, role: e.role, correct: e.correct, ratio: e.ratio, hints: e.hints, tries: e.tries, unsure: e.unsure, t: new Date(e.created_at).getTime(), response: e.response })); }
export async function countAttemptsOnItem(attemptId: string, item: string): Promise<number> { return Number((await query<{ n: string }>(`SELECT count(*) AS n FROM fr_events WHERE attempt_id = $1 AND item_id = $2`, [attemptId, item])).rows[0].n); }
export async function openLesson(attemptId: string, lessonId: string) { await ensureFinalReviewSchema(); await query(`INSERT INTO fr_progress (attempt_id, lesson_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [attemptId, lessonId]); }
export async function openedLessons(attemptId: string): Promise<string[]> { await ensureFinalReviewSchema(); return (await query<{ lesson_id: string }>(`SELECT lesson_id FROM fr_progress WHERE attempt_id = $1`, [attemptId])).rows.map((r) => r.lesson_id); }
export async function bumpHint(attemptId: string, lessonId: string, item: string): Promise<number> {
  await ensureFinalReviewSchema(); await openLesson(attemptId, lessonId);
  const r = await query<{ h: number }>(`UPDATE fr_progress SET hints = jsonb_set(hints, ARRAY[$3::text], to_jsonb(COALESCE((hints ->> $3)::int, 0) + 1)), updated_at = now() WHERE attempt_id = $1 AND lesson_id = $2 RETURNING (hints ->> $3)::int AS h`, [attemptId, lessonId, item]); return r.rows[0].h;
}
export async function hintsUsed(attemptId: string, lessonId: string, item: string): Promise<number> { const r = await query<{ h: number | null }>(`SELECT (hints ->> $3)::int AS h FROM fr_progress WHERE attempt_id = $1 AND lesson_id = $2`, [attemptId, lessonId, item]); return r.rows[0]?.h ?? 0; }

// ---------- help requests and tutor log ----------
export async function createHelp(attemptId: string, lessonId: string | null, item: string | null, message: string) { await ensureFinalReviewSchema(); await query(`INSERT INTO fr_help (id, attempt_id, lesson_id, item_id, message) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(), attemptId, lessonId, item, message.slice(0, 300)]); }
export async function openHelpCount(attemptId: string): Promise<number> { return Number((await query<{ n: string }>(`SELECT count(*) AS n FROM fr_help WHERE attempt_id = $1 AND status = 'open'`, [attemptId])).rows[0].n); }
export async function logTutor(attemptId: string, lessonId: string | null, item: string | null, role: "student" | "tutor", text: string) { await ensureFinalReviewSchema(); await query(`INSERT INTO fr_tutor (attempt_id, lesson_id, item_id, role, text) VALUES ($1,$2,$3,$4,$5)`, [attemptId, lessonId, item, role, text.slice(0, 1200)]); }
export async function recentTutor(attemptId: string, lessonId: string | null, item: string | null, n = 6): Promise<{ role: string; text: string }[]> { return (await query<{ role: string; text: string }>(`SELECT role, text FROM (SELECT * FROM fr_tutor WHERE attempt_id = $1 AND lesson_id IS NOT DISTINCT FROM $2 AND item_id IS NOT DISTINCT FROM $3 ORDER BY id DESC LIMIT $4) x ORDER BY id`, [attemptId, lessonId, item, n])).rows; }
export async function tutorTurns(attemptId: string): Promise<number> { return Number((await query<{ n: string }>(`SELECT count(*) AS n FROM fr_tutor WHERE attempt_id = $1 AND role = 'student'`, [attemptId])).rows[0].n); }
export async function reflectedOn(attemptId: string, item: string): Promise<boolean> { return Number((await query<{ n: string }>(`SELECT count(*) AS n FROM fr_tutor WHERE attempt_id = $1 AND item_id = $2 AND role = 'student'`, [attemptId, item])).rows[0].n) > 0; }

// ---------- teacher reporting ----------
export type ReportRow = Attempt & { student_name: string | null; open_help: number };
export async function attemptsForLink(linkId: string): Promise<ReportRow[]> {
  await ensureFinalReviewSchema();
  return (await query<ReportRow>(`SELECT a.*, u.name AS student_name, (SELECT count(*)::int FROM fr_help h WHERE h.attempt_id = a.id AND h.status = 'open') AS open_help FROM fr_attempts a LEFT JOIN margins_users u ON u.id = a.student_id WHERE a.link_id = $1 AND NOT a.archived ORDER BY a.started_at`, [linkId])).rows;
}
export async function eventsForLink(linkId: string): Promise<(EventRow & { attempt: string })[]> {
  await ensureFinalReviewSchema();
  return (await query<any>(`SELECT e.* FROM fr_events e JOIN fr_attempts a ON a.id = e.attempt_id WHERE a.link_id = $1 AND NOT a.archived ORDER BY e.id`, [linkId])).rows.map((e) => ({ attempt: e.attempt_id, item: e.item_id, role: e.role, correct: e.correct, ratio: e.ratio, hints: e.hints, tries: e.tries, unsure: e.unsure, t: new Date(e.created_at).getTime(), response: null }));
}
export async function openedForLink(linkId: string): Promise<{ attempt: string; lesson: string }[]> { await ensureFinalReviewSchema(); return (await query<any>(`SELECT p.attempt_id, p.lesson_id FROM fr_progress p JOIN fr_attempts a ON a.id = p.attempt_id WHERE a.link_id = $1 AND NOT a.archived`, [linkId])).rows.map((r) => ({ attempt: r.attempt_id, lesson: r.lesson_id })); }
export async function resolveHelp(attemptId: string) { await query(`UPDATE fr_help SET status = 'resolved', resolved_at = now() WHERE attempt_id = $1 AND status = 'open'`, [attemptId]); }

// ---------- the one shared route (no class, no student login) ----------
export const MAIN_SLUG = "econfinal";
const MAIN_ID = "00000000-0000-4000-8000-0000000000f1";
/** The open route /final-review is one link that belongs to no class; it is created on first use and the teacher code manages it. */
export async function ensureMainLink(): Promise<Link> {
  await ensureFinalReviewSchema();
  await query(`INSERT INTO fr_links (id, class_id, slug, title, archive_at, delete_after) VALUES ($1, NULL, $2, 'Economics and Personal Finance final review', now() + interval '365 days', now() + interval '395 days') ON CONFLICT DO NOTHING`, [MAIN_ID, MAIN_SLUG]);
  return (await query<Link>(`SELECT * FROM fr_links WHERE slug = $1`, [MAIN_SLUG])).rows[0];
}
// ---------- teacher code sessions ----------
export async function createTeacherSession(expiresAt: Date): Promise<string> { await ensureFinalReviewSchema(); const token = randomBytes(32).toString("base64url"); await query(`INSERT INTO fr_teacher_sessions (token_hash, expires_at) VALUES ($1,$2)`, [sha(token), expiresAt]); await query(`DELETE FROM fr_teacher_sessions WHERE expires_at < now()`); return token; }
export async function teacherSessionValid(token: string): Promise<boolean> { await ensureFinalReviewSchema(); if (!token || token.length < 30 || token.length > 100) return false; return ((await query(`SELECT 1 FROM fr_teacher_sessions WHERE token_hash = $1 AND expires_at > now()`, [sha(token)])).rowCount ?? 0) > 0; }
export async function deleteTeacherSession(token: string) { if (token) await query(`DELETE FROM fr_teacher_sessions WHERE token_hash = $1`, [sha(token)]); }
