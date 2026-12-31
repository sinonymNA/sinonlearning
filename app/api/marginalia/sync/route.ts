import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { eraseAll, save, since } from "@/lib/marginaliaDb";
import { LIMITS, cleanItem } from "@/lib/marginalia/model";
import { noStore, requireUser } from "@/lib/pacerHttp";
import { isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const say = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });
/** Without `since`: is there an account here, and may it ask the AI editor? With it: every item changed after that number. */
export async function GET(req: NextRequest) {
  const from = req.nextUrl.searchParams.get("since");
  if (from === null) { const db = !!process.env.DATABASE_URL, user = db ? await getCurrentUser().catch(() => undefined) : undefined; return say({ account: db, user: !!user, me: user?.id ?? "", editor: !!process.env.ANTHROPIC_API_KEY && user?.role === "teacher" }); }
  const a = await requireUser(req); if ("res" in a) return a.res; return say(await since(a.user.id, Math.max(0, Math.round(Number(from)) || 0)));
}
export async function POST(req: NextRequest) {
  const a = await requireUser(req, true); if ("res" in a) return a.res;
  if (isRateLimited(`marginalia:${a.user.id}`, 60 * 60 * 1000, 1500)) return say({ error: "Too many saves. It will try again later." }, 429);
  if (Number(req.headers.get("content-length") || 0) > LIMITS.batch * 1.1) return say({ error: "That is too much to save at once." }, 413);
  const raw = await req.text(); if (raw.length > LIMITS.batch * 1.1) return say({ error: "That is too much to save at once." }, 413);
  let json: { items?: unknown }; try { json = JSON.parse(raw) ?? {}; } catch { return say({ error: "That could not be read." }, 400); }
  if (!Array.isArray(json.items) || json.items.length > 500) return say({ error: "That could not be read." }, 400);
  const items = json.items.flatMap((x) => { const item = cleanItem((x as { item?: unknown })?.item), met = Number((x as { met?: unknown })?.met); return item ? [{ item, met: Number.isFinite(met) ? Math.max(0, Math.round(met)) : 0 }] : []; });
  if (items.length !== json.items.length || new Set(items.map((i) => i.item.id)).size !== items.length) return say({ error: "That could not be read." }, 400);
  return say(await save(a.user.id, items));
}
export async function DELETE(req: NextRequest) { const a = await requireUser(req, true); if ("res" in a) return a.res; await eraseAll(a.user.id); return say({ ok: true }); }
