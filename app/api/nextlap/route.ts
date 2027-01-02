import { NextRequest, NextResponse } from "next/server";
import { allFacts, putFact, setFact, type Fact } from "@/lib/nextlapDb";
import { clean, keyOf } from "@/lib/nextlap/facts.mjs";
import { hashOf } from "@/lib/nextlap/gate.mjs";
import hashes from "@/lib/nextlap/hashes.json";

export const runtime = "nodejs"; export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const ok = (body: object) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
async function role(req: NextRequest): Promise<"coach" | "team" | null> { const p = req.headers.get("x-lap") ?? ""; if (!/^[0-9a-f]{64}$/.test(p)) return null; const h = await hashOf(p); return h === hashes.coach ? "coach" : h === hashes.team ? "team" : null; }
// Everybody writes into one small book, so the whole team shares one limit.
let spent: number[] = [];
export async function GET(req: NextRequest) { const who = await role(req); if (!who) return no("Type the team code first.", 401); try { const all = await allFacts(); return ok({ role: who, facts: all }); } catch { return no("The team notes can’t be reached right now. Everything else still works.", 503); } }
export async function POST(req: NextRequest) {
  const who = await role(req); if (!who) return no("Type the team code first.", 401);
  const now = Date.now(); spent = spent.filter((t) => now - t < 3600000); if (who === "team" && spent.length >= 200) return no("The team has written a lot this hour. Try again later.", 429); spent.push(now);
  const text = await req.text(); if (text.length > 4000) return no("That is too long.", 413); let b: { act?: string; key?: string }; try { b = JSON.parse(text); } catch { return no("That could not be read.", 400); } if (!b || typeof b !== "object") return no("That could not be read.", 400);
  try {
    if (b.act === "keep" || b.act === "drop") { if (who !== "coach") return no("Only a coach can do that.", 403); await setFact(String(b.key ?? "").slice(0, 200), b.act === "keep"); return ok({ facts: await allFacts() }); }
    const c = clean(b) as { error?: string } & Omit<Fact, "key" | "ok" | "on">; if (c.error) return no(c.error, 400);
    const r = await putFact({ kind: c.kind, ref: c.ref, body: c.body, key: keyOf(c), ok: who === "coach" }, who === "coach"); if (r === "full") return no("The team notes are full. Ask a coach to clear some.", 507);
    return ok({ kept: r === "kept", facts: await allFacts() });
  } catch { return no("That didn’t save. Try again in a minute.", 503); }
}
