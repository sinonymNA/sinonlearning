/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { getClassById, getClassesByTeacher } from "@/lib/marginsDb";
import * as db from "@/lib/finalReviewDb";
import { teacherReport } from "@/lib/finalReviewService";
import { DEMO_STUDENT, DEMO_SLUG, listOpenLinks, loadDemo, removeDemo } from "@/lib/finalReviewDemo";
import { createHash, timingSafeEqual } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

const COOKIE = "fr_teacher", TEACHER_MS = 12 * 3600e3;
const sha = (v: string) => createHash("sha256").update(v).digest();
/** The teacher code is a plain word, AZALEA (any capitalization). It is not treated as a secret; FINAL_REVIEW_TEACHER_CODE can override it. Guessing is throttled. */
const DEFAULT_TEACHER_CODE = "AZALEA";
const teacherCode = () => (process.env.FINAL_REVIEW_TEACHER_CODE || DEFAULT_TEACHER_CODE).trim().toUpperCase();
const configured = () => true;
const codeMatches = (input: string) => timingSafeEqual(sha(input.trim().toUpperCase()), sha(teacherCode()));
const ipOf = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";

/** Teacher actions. Two ways in: a Margins teacher account (class links, ownership checked) or the shared teacher code (the open /final-review route only). */
export async function POST(req: NextRequest) {
  let body: any; try { body = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  const token = req.cookies.get(COOKIE)?.value || "";
  try {
    await db.ensureFinalReviewSchema();
    if (body.action === "teacher_login") {
      if (!configured()) return json({ error: "Teacher code mode is not set up. Set FINAL_REVIEW_TEACHER_CODE (6 or more characters) on the server.", notConfigured: true }, 503);
      const src = `tlogin:${db.hashSource(process.env.FINAL_REVIEW_SECRET || process.env.DATABASE_URL || "fr", ipOf(req), "teacher")}`, glob = "tloginglob";
      const a = await db.throttleTake(src, { max: 5 }), b = await db.throttleTake(glob, { max: 40, lockMs: 5 * 60 * 1000, longLockMs: 5 * 60 * 1000 });
      if (!a.allowed || !b.allowed) return json({ error: "Too many tries. Wait a few minutes.", retryAfterSec: Math.max(a.retryAfterSec, b.retryAfterSec) }, 429);
      if (typeof body.code !== "string" || body.code.length > 100 || !codeMatches(body.code)) return json({ error: "That is not the teacher code." }, 401);
      await db.throttleRelease(src); await db.throttleRelease(glob);
      const expires = new Date(Date.now() + TEACHER_MS), t = await db.createTeacherSession(expires), res = json({ ok: true });
      res.cookies.set(COOKIE, t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires }); return res;
    }
    if (body.action === "teacher_status") return json({ authed: await db.teacherSessionValid(token), configured: configured() });
    if (body.action === "teacher_logout") { await db.deleteTeacherSession(token); const res = json({ ok: true }); res.cookies.delete(COOKIE); return res; }
    const codeAuth = await db.teacherSessionValid(token);
    const user = await getCurrentUser().catch(() => undefined), marginsTeacher = user && user.role === "teacher" ? user : undefined;
    if (!codeAuth && !marginsTeacher) return json({ error: "Sign in as a teacher.", signedOut: true }, 401);
    const ownedClass = async (id: unknown) => { const c = marginsTeacher && typeof id === "string" ? await getClassById(id).catch(() => undefined) : undefined; return c && marginsTeacher && c.teacher_id === marginsTeacher.id ? c : undefined; };
    const ownedLink = async (id: unknown) => { const l = typeof id === "string" ? await db.getLinkById(id).catch(() => undefined) : undefined; if (!l) return undefined; if (l.class_id === null) return codeAuth ? l : undefined; return (await ownedClass(l.class_id)) ? l : undefined; };
    const date = (v: unknown, d: Date) => { const t = typeof v === "string" ? new Date(v) : null; return t && !isNaN(t.getTime()) ? t : d; };
    switch (body.action) {
      case "main": { if (!codeAuth) return json({ error: "Enter the teacher code." }, 401); return json({ link: await db.ensureMainLink() }); }
      case "open_links": { if (!codeAuth) return json({ error: "Enter the teacher code." }, 401); await db.ensureMainLink(); return json({ links: await listOpenLinks() }); }
      case "demo_load": { if (!codeAuth) return json({ error: "Enter the teacher code." }, 401); const d = await loadDemo(); return json({ link: d.link, students: d.students, demoStudent: DEMO_STUDENT, slug: DEMO_SLUG }); }
      case "demo_remove": { if (!codeAuth) return json({ error: "Enter the teacher code." }, 401); await removeDemo(); return json({ ok: true }); }
      case "classes": return marginsTeacher ? json({ classes: await getClassesByTeacher(marginsTeacher.id) }) : json({ error: "Sign in with your Margins teacher account for class links." }, 401);
      case "links": { const c = await ownedClass(body.classId); if (!c) return json({ error: "Class not found." }, 404); return json({ class: { id: c.id, name: c.name }, links: await db.listLinksByClass(c.id) }); }
      case "create": { const c = await ownedClass(body.classId); if (!c) return json({ error: "Class not found." }, 404); const archive = date(body.archiveAt, new Date(Date.now() + 90 * 864e5)); if (archive.getTime() < Date.now()) return json({ error: "Pick an archive date in the future." }, 400); return json({ link: await db.createLink(c.id, { title: String(body.title || ""), archiveAt: archive, aiEnabled: !!body.aiEnabled }) }); }
      case "update": { const l = await ownedLink(body.linkId); if (!l) return json({ error: "Not found." }, 404); return json({ link: await db.updateLink(l.id, { title: typeof body.title === "string" ? body.title : undefined, enabled: typeof body.enabled === "boolean" ? body.enabled : undefined, aiEnabled: typeof body.aiEnabled === "boolean" ? body.aiEnabled : undefined, archiveAt: body.archiveAt ? date(body.archiveAt, l.archive_at) : undefined, deleteAfter: body.deleteAfter ? date(body.deleteAfter, l.delete_after ?? l.archive_at) : undefined }) }); }
      case "report": { const l = await ownedLink(body.linkId); if (!l) return json({ error: "Not found." }, 404); return json({ link: l, report: await teacherReport(l) }); }
      case "reset_code": case "archive_attempt": case "label": case "resolve_help": {
        const l = await ownedLink(body.linkId); if (!l) return json({ error: "Not found." }, 404);
        const a = typeof body.attemptId === "string" ? await db.getAttempt(body.attemptId) : undefined; if (!a || a.link_id !== l.id) return json({ error: "Not found." }, 404);
        if (body.action === "reset_code") { try { return json({ code: await db.resetAttemptCode(a.id) }); } catch (e) { if ((e as Error).name === "CodeSpaceExhausted") return json({ error: "Every four-digit code is in use for this link. Archive old attempts first." }, 409); throw e; } }
        if (body.action === "archive_attempt") { await db.archiveAttempt(a.id); return json({ ok: true }); }
        if (body.action === "label") { await db.setAttemptLabel(a.id, String(body.label || "")); return json({ ok: true }); }
        await db.resolveHelp(a.id); return json({ ok: true });
      }
      default: return json({ error: "Unknown action." }, 400);
    }
  } catch (e) { console.error("final-review teacher error", (e as Error)?.name); return json({ error: "Something went wrong." }, 500); }
}
