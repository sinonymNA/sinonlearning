import { NextRequest, NextResponse } from "next/server";
import { gunzipSync, gzipSync } from "zlib";
import { getCurrentUser } from "@/lib/marginsAuth";
import { sameOrigin, noStore } from "@/lib/pacerHttp";
import { getPublicData, putPublic, deletePublic, restorePublic, LICENSES, PUBLIC_LIMITS, type License } from "@/lib/pacerPublicDb";
import { validateBook, LIMITS } from "@/lib/pacer/validate.mjs";
import { isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });
import { canManage } from "@/lib/pacerPublicDb";
async function teacher(req: NextRequest, write: boolean) {
  if (!process.env.DATABASE_URL) return { res: err("The public library is not set up on this server.", 503) };
  if (write && !sameOrigin(req)) return { res: err("Cross-site request refused.", 403) };
  const user = await getCurrentUser().catch(() => undefined);
  if (!user) return { res: err("Sign in with a teacher account to manage the public library.", 401) };
  if (user.role !== "teacher") return { res: err("Only teacher accounts can add or remove public books.", 403) };
  if (!canManage(user)) return { res: err("This account is not on the list of people who manage the public library.", 403) };
  return { user };
}

/** Anyone can read a public book (no sign-in). Reported books are hidden from everyone except teachers. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!process.env.DATABASE_URL) return err("Not found.", 404); const { id } = await params;
  const user = await getCurrentUser().catch(() => undefined); const data = await getPublicData(id, !!user && canManage(user)); if (!data) return err("Not found.", 404);
  let text: string; try { text = gunzipSync(data, { maxOutputLength: LIMITS.maxInflated }).toString("utf8"); } catch { return err("The stored book could not be read.", 500); }
  return new Response(text, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
/** Add a book (teachers only). The body is the extracted book JSON (gzip or plain) plus x-pacer-license / x-pacer-source headers; the attestation header must be "yes". */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const a = await teacher(req, true); if ("res" in a) return a.res; const { id } = await params;
  if (isRateLimited(`pacer-pub:${a.user.id}`, 60 * 60 * 1000, 20)) return err("Too many uploads. Try again in a little while.", 429);
  const license = req.headers.get("x-pacer-license") as License | null; if (!license || !(license in LICENSES)) return err("Choose a licence for this book.", 400);
  const source = decodeURIComponent(req.headers.get("x-pacer-source") || "").trim().slice(0, 300); if (source.length < 4) return err("Say where this book comes from (a link or a short note).", 400);
  if (req.headers.get("x-pacer-attest") !== "yes") return err("Confirm that you have the right to share this book.", 400);
  const len = Number(req.headers.get("content-length") || 0); if (len > PUBLIC_LIMITS.maxBookBytes) return err("That book is too large for the public library.", 413);
  const buf = Buffer.from(await req.arrayBuffer()); if (buf.length > PUBLIC_LIMITS.maxBookBytes) return err("That book is too large for the public library.", 413);
  let raw: Buffer; try { raw = req.headers.get("content-type")?.includes("gzip") ? gunzipSync(buf, { maxOutputLength: LIMITS.maxInflated }) : buf; } catch { return err("The upload could not be read.", 400); }
  let json: unknown; try { json = JSON.parse(raw.toString("utf8")); } catch { return err("The upload is not valid.", 400); }
  const v = validateBook(json); if (!v.ok) return err(v.error ?? "Invalid book.", 400); const book = v.book!; if (book.id !== id) return err("The book id does not match.", 400);
  const stored = gzipSync(Buffer.from(JSON.stringify(book)), { level: 6 });
  const r = await putPublic({ id, title: book.title, author: book.author, words: book.words, license, source, userId: a.user.id, userName: a.user.name }, stored);
  if (!r.ok) return err(r.error, 413);
  return NextResponse.json({ ok: true, words: book.words }, { headers: noStore });
}
/** Any teacher can remove a public book (that is the takedown path). */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const a = await teacher(req, true); if ("res" in a) return a.res; const { id } = await params;
  return NextResponse.json({ ok: await deletePublic(id) }, { headers: noStore });
}
/** A teacher puts a reported book back after checking it. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const a = await teacher(req, true); if ("res" in a) return a.res; const { id } = await params;
  return NextResponse.json({ ok: await restorePublic(id) }, { headers: noStore });
}
