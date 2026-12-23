import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { begin, finish, finishSignIn, fresh, isPlace, keysFor, seal, sendPiece, signInUrl, unseal, type Begun, type Keys, type Pass, type Place } from "@/lib/studioSocial";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
type Ctx = { params: Promise<{ place: string; step: string }> };
type Mine = Pass & { owner: string };

const no = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const jarOf = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/api/studio/social" };
// Behind a host's proxy the address in the request is not the one people type.
const siteOf = (req: NextRequest) => process.env.STUDIO_SITE_URL?.replace(/\/$/, "") || `${req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "")}://${req.headers.get("x-forwarded-host") ?? req.headers.get("host")}`;
async function enter(req: NextRequest, ctx: Ctx): Promise<{ place: Place; step: string; keys: Keys; owner: string } | NextResponse> {
  const { place, step } = await ctx.params;
  if (!isPlace(place)) return no("There is no such place.", 404);
  const keys = keysFor(place);
  if (!keys) return no("This has not been set up on the site yet.", 503);
  const user = await getCurrentUser().catch(() => undefined);
  if (user?.role !== "teacher") return no("Sign in with your teacher account first.", 401);
  // A page on another site must not be able to post with this browser's cookies.
  const from = req.headers.get("origin");
  if (req.method !== "GET" && from && from !== siteOf(req) && from !== req.nextUrl.origin) return no("That did not come from the studio.", 403);
  return { place, step, keys, owner: user.id };
}
const passOf = async (place: Place, keys: Keys, owner: string): Promise<Mine | null> => {
  const jar = await cookies(), had = unseal<Mine>(jar.get(`studio_${place}`)?.value, keys);
  if (!had || had.owner !== owner) return null;
  const now = { ...(await fresh(place, keys, had)), owner };
  if (now.access !== had.access) jar.set(`studio_${place}`, seal(now, keys), { ...jarOf, maxAge: 60 * 86400 });
  return now;
};
const closing = (word: string) => new NextResponse(`<!doctype html><meta charset="utf-8"><title>Story Studio</title><body style="font:600 18px system-ui;padding:40px">${word}<script>try{opener&&opener.postMessage({studio:"social"},location.origin)}catch(e){}setTimeout(function(){close()},700)</script>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, ctx: Ctx) {
  const at = await enter(req, ctx);
  if (at instanceof NextResponse) return at;
  const { place, step, keys, owner } = at, jar = await cookies(), back = `${siteOf(req)}/api/studio/social/${place}/back`;
  if (step === "connect") {
    const state = randomBytes(18).toString("base64url");
    jar.set("studio_state", seal({ state, place, owner }, keys), { ...jarOf, maxAge: 600 });
    return NextResponse.redirect(signInUrl(place, keys, back, state));
  }
  if (step === "back") {
    const kept = unseal<{ state: string; place: string; owner: string }>(jar.get("studio_state")?.value, keys), q = req.nextUrl.searchParams;
    jar.delete({ name: "studio_state", path: "/api/studio/social" });
    if (!kept || kept.state !== q.get("state") || kept.place !== place || kept.owner !== owner) return closing("That sign-in was too old. Close this and try again.");
    const code = q.get("code");
    if (!code) return closing("Nothing was connected. You can close this.");
    try {
      jar.set(`studio_${place}`, seal({ ...(await finishSignIn(place, keys, code, back)), owner }, keys), { ...jarOf, maxAge: 60 * 86400 });
      return closing("Connected. You can close this.");
    } catch {
      return closing("It did not let you in. Close this and try again.");
    }
  }
  return no("There is no such step.", 404);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const at = await enter(req, ctx);
  if (at instanceof NextResponse) return at;
  const { place, step, keys, owner } = at;
  if (step === "leave") {
    (await cookies()).delete({ name: `studio_${place}`, path: "/api/studio/social" });
    return NextResponse.json({ ok: true });
  }
  try {
    const pass = await passOf(place, keys, owner);
    if (!pass) return no("Connect your account first.", 401);
    if (step === "begin") {
      const body = (await req.json()) as { size?: number; words?: string }, size = Number(body.size);
      if (!Number.isInteger(size) || size < 1000 || size > 1e9) return no("That film is too large to send this way.");
      const begun = await begin(place, pass, size, String(body.words ?? "").slice(0, 2200));
      // The address it goes to stays sealed: the browser only hands it back.
      return NextResponse.json({ ticket: seal({ ...begun, size, owner }, keys), piece: begun.piece, count: begun.count });
    }
    const ticket = unseal<Begun & { size: number; owner: string }>(req.headers.get("x-ticket") ?? undefined, keys);
    if (!ticket || ticket.owner !== owner) return no("That film is no longer on its way. Send it again.");
    if (step === "piece") {
      const from = Number(req.headers.get("x-from")), to = Number(req.headers.get("x-to"));
      if (!req.body || !(from >= 0 && to > from && to <= ticket.size)) return no("That piece of the film is missing.");
      await sendPiece(place, pass, ticket, req.body, from, to, ticket.size, req.headers.get("content-type") === "video/webm" ? "video/webm" : "video/mp4");
      return NextResponse.json({ ok: true });
    }
    if (step === "finish") return NextResponse.json(await finish(place, pass, ticket.id));
    return no("There is no such step.", 404);
  } catch (e) {
    return no((e as Error).message || "It did not work.", 502);
  }
}
