import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { listPublic, canManage, LICENSES } from "@/lib/pacerPublicDb";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** The public shelf. No sign-in needed to read it. Teachers also get reported books (marked) and can add. */
export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ enabled: false, teacher: false, books: [], licenses: LICENSES }, { headers });
  const user = await getCurrentUser().catch(() => undefined), teacher = !!user && canManage(user);
  try { return NextResponse.json({ enabled: true, teacher, books: await listPublic(teacher), licenses: LICENSES }, { headers }); }
  catch { return NextResponse.json({ enabled: false, teacher: false, books: [], licenses: LICENSES }, { headers }); }
}
