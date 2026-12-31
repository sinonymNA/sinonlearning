import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LIMIT, askFor, sift } from "@/lib/marginalia/editor";
import { cleanItem, essayWords, type Source } from "@/lib/marginalia/model";
import { noStore, requireUser } from "@/lib/pacerHttp";
import { isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const say = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore }), DAY = 24 * 60 * 60 * 1000;
const Shape = z.object({ remarks: z.array(z.object({ quote: z.string(), note: z.string() })) });
/** One press, one reading. Teacher accounts only, with a daily limit for each writer and for the whole site. Nothing is stored and nothing is logged; the answer has no place for prose. */
export async function POST(req: NextRequest) {
  const a = await requireUser(req, true); if ("res" in a) return a.res; if (a.user.role !== "teacher") return say({ error: "The AI editor is for teacher accounts." }, 403); if (!process.env.ANTHROPIC_API_KEY) return say({ error: "The AI editor isn’t set up on this server." }, 503);
  const raw = await req.text(); if (raw.length > 3_000_000) return say({ error: "That’s too long to read in one go." }, 413); let json: { job?: unknown; essay?: unknown; sources?: unknown }; try { json = JSON.parse(raw) ?? {}; } catch { return say({ error: "That could not be read." }, 400); }
  const e = cleanItem(json.essay), sources = (Array.isArray(json.sources) ? json.sources : []).slice(0, 80).map(cleanItem).filter((s): s is Source => s?.kind === "source"); if (e?.kind !== "essay") return say({ error: "That could not be read." }, 400);
  if (essayWords(e) < 40 && !sources.some((s) => s.notes || s.quotes.length)) return say({ error: "Write a paragraph or two first, so there’s something to read." }, 400);
  const ask = askFor(String(json.job), e, sources); if (!ask) return say({ error: "That could not be read." }, 400); if (ask.user.length > LIMIT) return say({ error: "This essay is too long to read in one go. Up to about 15,000 words works." }, 413);
  if (isRateLimited(`marginalia-ai:${a.user.id}`, DAY, 40) || isRateLimited("marginalia-ai:all", DAY, 300)) return say({ error: "The editor has read enough for one day. It’s back tomorrow." }, 429);
  try {
    const r = await new Anthropic({ maxRetries: 1 }).messages.stream({ model: "claude-opus-5-6", max_tokens: 16000, system: ask.system, messages: [{ role: "user", content: ask.user }], output_config: { effort: "medium", format: zodOutputFormat(Shape) } } as Anthropic.MessageStreamParams, { timeout: 110_000 }).finalMessage();
    if (r.stop_reason !== "end_turn") return say({ error: r.stop_reason === "refusal" ? "The editor wouldn’t read this one. Your essay is fine where it is." : "The editor stopped halfway. Try again." }, 502);
    const parsed = Shape.safeParse(JSON.parse(r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""))); if (!parsed.success) return say({ error: "The editor’s answer couldn’t be read. Try again." }, 502); return say({ remarks: sift(parsed.data.remarks, e, true) });
  } catch (err) { const status = err instanceof Anthropic.APIError ? err.status : 0; console.error("marginalia editor", err instanceof Error ? err.name : "", status); return say({ error: status === 429 || status === 529 ? "The editor is busy. Try again in a minute." : "The editor couldn’t be reached. Try again." }, 502); }
}
