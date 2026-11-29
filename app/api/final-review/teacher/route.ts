/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { getClassById, getClassesByTeacher } from "@/lib/marginsDb";
import * as db from "@/lib/finalReviewDb";
import { teacherReport } from "@/lib/finalReviewService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Teacher actions. Every one resolves the class and checks that the signed-in teacher owns it. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => undefined);
  if (!user || user.role !== "teacher") return json({ error: "Sign in as a teacher." }, 401);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  try {
    await db.ensureFinalReviewSchema();
    const ownedClass = async (id: unknown) => { const c = typeof id === "string" ? await getClassById(id).catch(() => undefined) : undefined; return c && c.teacher_id === user.id ? c : undefined; };
    const ownedLink = async (id: unknown) => { const l = typeof id === "string" ? await db.getLinkById(id).catch(() => undefined) : undefined; if (!l) return undefined; return (await ownedClass(l.class_id)) ? l : undefined; };
    const date = (v: unknown, d: Date) => { const t = typeof v === "string" ? new Date(v) : null; return t && !isNaN(t.getTime()) ? t : d; };
    switch (body.action) {
      case "classes": return json({ classes: await getClassesByTeacher(user.id) });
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
