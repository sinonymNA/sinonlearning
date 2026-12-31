import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { HEAR, MOST, askHear } from "@/lib/marginalia/dictation";
import { noStore, requireUser } from "@/lib/pacerHttp";
import { isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const say = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore }), DAY = 24 * 60 * 60 * 1000;
const Ask = z.object({ paras: z.array(z.string().min(1)).min(1).max(60), title: z.string().max(1000).default(""), before: z.string().max(4000).default("") }), Shape = z.object({ paras: z.array(z.string()) });
/** Corrects dictated paragraphs. Teacher accounts only, on a press, with a daily limit; nothing is stored or logged. The page checks every answer again (`fair`) before a word changes. */
export async function POST(req: NextRequest) {
  const a = await requireUser(req, true); if ("res" in a) return a.res; if (a.user.role !== "teacher") return say({ error: "This is for teacher accounts." }, 403); if (!process.env.ANTHROPIC_API_KEY) return say({ error: "The AI isn’t set up on this server." }, 503);
  const raw = await req.text(); if (raw.length > 120_000) return say({ error: "That’s too much at once." }, 413); let json: unknown; try { json = JSON.parse(raw); } catch { json = null; }
  const got = Ask.safeParse(json); if (!got.success) return say({ error: "That could not be read." }, 400); const { paras, title, before } = got.data; if (paras.join("").length > MOST + 200) return say({ error: "That’s too much at once." }, 413);
  if (isRateLimited(`marginalia-hear:${a.user.id}`, DAY, 150) || isRateLimited("marginalia-hear:all", DAY, 600)) return say({ error: "That’s enough for one day. It’s back tomorrow." }, 429);
  try {
    const r = await new Anthropic({ maxRetries: 1 }).messages.stream({ model: "claude-opus-5-6", max_tokens: 16000, system: HEAR, messages: [{ role: "user", content: askHear(paras, title, before) }], output_config: { effort: "low", format: zodOutputFormat(Shape) } } as Anthropic.MessageStreamParams, { timeout: 50_000 }).finalMessage();
    if (r.stop_reason !== "end_turn") return say({ error: "The AI stopped halfway." }, 502);
    const parsed = Shape.safeParse(JSON.parse(r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""))); if (!parsed.success || parsed.data.paras.length !== paras.length) return say({ error: "The AI’s answer couldn’t be read." }, 502); return say({ paras: parsed.data.paras });
  } catch (err) { console.error("marginalia dictation", err instanceof Error ? err.name : "", err instanceof Anthropic.APIError ? err.status : 0); return say({ error: "The AI couldn’t be reached." }, 502); }
}
