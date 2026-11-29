/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import * as svc from "@/lib/finalReviewService";
import { ensureFinalReviewSchema, purgeExpired } from "@/lib/finalReviewDb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cookieName = (slug: string) => `fr_${slug}`;
const ip = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
type Handler = (slug: string, ctx: svc.Ctx, body: any) => Promise<svc.Out>;
const actions: Record<string, Handler> = {
  start: (s, c) => svc.start(s, c), form: (s, c) => svc.form(s, c), save: svc.save, early_code: (s, c) => svc.earlyCode(s, c), submit: (s, c) => svc.submit(s, c),
  review: (s, c) => svc.review(s, c), diag_item: svc.diagItem, lesson: svc.lesson, hint: svc.hint, practice: svc.practice, mixed: svc.mixed, followups: (s, c) => svc.followups(s, c),
  help: svc.help, resume: svc.resume, sign_out: () => svc.signOut(), tutor: svc.tutor,
};
let lastPurge = 0;
async function build(req: NextRequest, slug: string): Promise<svc.Ctx> {
  const user = await getCurrentUser().catch(() => undefined);
  return { ip: ip(req), token: req.cookies.get(cookieName(slug))?.value || "", user };
}
function respond(slug: string, out: svc.Out) {
  const res = NextResponse.json(out.body, { status: out.status, headers: { "Cache-Control": "no-store" } });
  if (out.setToken) res.cookies.set(cookieName(slug), out.setToken.token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: out.setToken.expires });
  if (out.clearToken) res.cookies.delete(cookieName(slug));
  return res;
}
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try { await ensureFinalReviewSchema(); return respond(slug, await svc.info(slug, await build(req, slug))); }
  catch { return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const text = await req.text(); if (text.length > 60_000) return NextResponse.json({ error: "Request too large." }, { status: 413 });
    let body: any = {}; try { body = text ? JSON.parse(text) : {}; } catch { return NextResponse.json({ error: "Bad request." }, { status: 400 }); }
    const fn = actions[String(body?.action)]; if (!fn) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    await ensureFinalReviewSchema();
    if (Date.now() - lastPurge > 6 * 3600e3) { lastPurge = Date.now(); void purgeExpired().catch(() => undefined); }
    return respond(slug, await fn(slug, await build(req, slug), body));
  } catch (e) {
    console.error("final-review error", (e as Error)?.name, process.env.NODE_ENV !== "production" ? (e as Error)?.message : ""); // never log request bodies, codes or tokens
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
