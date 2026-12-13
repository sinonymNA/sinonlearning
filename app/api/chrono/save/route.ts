import { getArcadeUser } from "@/lib/arcadeAuth";
import { query } from "@/lib/db";
import { z } from "zod";
const data = z.object({
  checkpoint: z
    .object({
      x: z.number().finite(),
      z: z.number().finite(),
      yaw: z.number().finite(),
      walking: z.boolean(),
      px: z.number().finite(),
      pz: z.number().finite(),
      angle: z.number().finite(),
    })
    .optional(),
  version: z.literal(1),
  world: z.enum(["garage", "city"]),
  armed: z.boolean(),
  evidence: z
    .array(z.enum(["farm", "market", "tribute", "temple", "canal"]))
    .max(5),
  notes: z.string().max(6000),
  ace: z.array(z.string().max(2000)).length(3),
  complete: z.boolean(),
  returned: z.boolean(),
  at: z.number().finite(),
});
async function account() {
  const user = await getArcadeUser();
  if (!user || !process.env.DATABASE_URL) return null;
  await query(
    "CREATE TABLE IF NOT EXISTS chrono_fieldbooks (owner text PRIMARY KEY, record jsonb NOT NULL)",
  );
  return (user.kind || "arcade") + ":" + user.id;
}
export async function GET() {
  const owner = await account();
  if (!owner) return Response.json({ owner: null });
  const r = await query("SELECT record FROM chrono_fieldbooks WHERE owner=$1", [
    owner,
  ]);
  return Response.json(
    { owner, save: r.rows[0]?.record ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function PUT(req: Request) {
  if (
    req.headers.get("origin") &&
    new URL(req.headers.get("origin")!).host !== new URL(req.url).host
  )
    return new Response(null, { status: 403 });
  const owner = await account();
  if (!owner) return new Response(null, { status: 401 });
  const payload = await req.json().catch(() => null);
  if (owner !== payload?.owner) return new Response(null, { status: 409 });
  const parsed = data.safeParse(payload.save);
  if (!parsed.success) return new Response(null, { status: 400 });
  await query(
    "INSERT INTO chrono_fieldbooks(owner, record) VALUES ($1,$2) ON CONFLICT(owner) DO UPDATE SET record=excluded.record WHERE (chrono_fieldbooks.record->>'at')::float8 <= (excluded.record->>'at')::float8",
    [owner, JSON.stringify(parsed.data)],
  );
  return new Response(null, { status: 204 });
}
