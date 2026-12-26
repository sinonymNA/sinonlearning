import { NextRequest, NextResponse } from "next/server";
import { gunzipSync, gzipSync } from "zlib";
import { LIMITS, cleanBook, wordsOf } from "@/lib/outloud/book.mjs";
import { deleteBook, getBook, putBook } from "@/lib/outloudDb";
import { noStore, requireUser } from "@/lib/pacerHttp";
import { isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const say = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });
const read = (data: Buffer) => JSON.parse(gunzipSync(data, { maxOutputLength: LIMITS.bytes * 2 }).toString("utf8"));

export async function GET(req: NextRequest, { params }: Ctx) {
  const a = await requireUser(req); if ("res" in a) return a.res; const r = await getBook(a.user.id, (await params).id); return r ? say({ v: r.v, book: read(r.data) }) : say({ error: "Not found." }, 404);
}
/** Save a book under the signed-in writer. x-met is the last version this device saw; anything newer comes back with a 409 so the device can put the two together. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const a = await requireUser(req, true); if ("res" in a) return a.res; const { id } = await params;
  if (isRateLimited(`outloud:${a.user.id}`, 60 * 60 * 1000, 900)) return say({ error: "Too many saves. It will try again later." }, 429);
  if (Number(req.headers.get("content-length") || 0) > LIMITS.bytes) return say({ error: "That book is too large to save." }, 413);
  const raw = await req.text(); if (raw.length > LIMITS.bytes) return say({ error: "That book is too large to save." }, 413);
  let json: unknown; try { json = JSON.parse(raw); } catch { return say({ error: "That could not be read." }, 400); }
  const book = cleanBook(json); if (!book || book.id !== id) return say({ error: "That is not a book." }, 400);
  const r = await putBook(a.user.id, { id, title: book.title, words: wordsOf(book) }, gzipSync(Buffer.from(JSON.stringify(book))), Math.round(Number(req.headers.get("x-met"))) || 0);
  if (!r) { const now = await getBook(a.user.id, id); return now ? say({ v: now.v, book: read(now.data) }, 409) : say({ error: "Try again." }, 503); }
  return "full" in r ? say({ error: `An account can hold ${LIMITS.books} books.` }, 413) : say({ v: r.v });
}
export async function DELETE(req: NextRequest, { params }: Ctx) { const a = await requireUser(req, true); if ("res" in a) return a.res; return say({ ok: await deleteBook(a.user.id, (await params).id) }); }
