import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, noStore } from "@/lib/pacerHttp";
import { reportPublic } from "@/lib/pacerPublicDb";
import { isRateLimited, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
/** Anyone can report a public book (a copyright or content problem). It disappears from the shelf at once, for everyone but teachers, until a teacher reviews it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Not available." }, { status: 503, headers: noStore });
  if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-site request refused." }, { status: 403, headers: noStore });
  if (isRateLimited(`pacer-report:${getClientIp(req)}`, 60 * 60 * 1000, 10)) return NextResponse.json({ error: "Too many reports. Try again later." }, { status: 429, headers: noStore });
  const { id } = await params; return NextResponse.json({ ok: await reportPublic(id) }, { headers: noStore });
}
