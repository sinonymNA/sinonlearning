import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/marginsAuth";
import { listBooks } from "@/lib/outloudDb";
import { noStore } from "@/lib/pacerHttp";

export const dynamic = "force-dynamic";
/** Is there an account here, and which books does it hold? Being signed out is a normal answer. */
export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ sync: false, user: false }, { headers: noStore });
  const user = await getCurrentUser().catch(() => undefined); if (!user) return NextResponse.json({ sync: true, user: false }, { headers: noStore });
  return NextResponse.json({ sync: true, user: true, books: await listBooks(user.id) }, { headers: noStore });
}
