import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { keysFor, unseal, type Pass, type Place } from "@/lib/studioSocial";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// What can be sent to from here: set up by the site's owner, and connected by this teacher.
export async function GET() {
  const user = await getCurrentUser().catch(() => undefined), jar = await cookies();
  const about = (place: Place) => {
    const keys = keysFor(place), pass = keys && user ? unseal<Pass & { owner?: string }>(jar.get(`studio_${place}`)?.value, keys) : null;
    return { ready: !!keys, connected: !!pass && pass.owner === user?.id, name: pass?.owner === user?.id ? pass?.name ?? "" : "" };
  };
  return NextResponse.json({ teacher: user?.role === "teacher", tiktok: about("tiktok"), instagram: about("instagram") }, { headers: { "Cache-Control": "no-store" } });
}
