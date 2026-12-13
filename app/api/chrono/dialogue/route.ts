import { z } from "zod";
import { sites } from "@/components/chrono/data/atlas";
import { getArcadeUser } from "@/lib/arcadeAuth";
import { isRateLimited } from "@/lib/rateLimit";
import { callKoraStructured } from "@/lib/koraServer";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const site = sites.find((s) => s.id === body?.id);
  if (!site) return new Response(null, { status: 400 });
  const fallback = () => Response.json({ reply: site.evidence });
  if (process.env.CHRONO_AI !== "1" || !process.env.ANTHROPIC_API_KEY)
    return fallback();
  const user = await getArcadeUser();
  if (!user || isRateLimited("chrono-dialogue:" + user.id, 60000, 5))
    return fallback();
  // The model can select only reviewed text. The browser sends no student writing.
  const choices = [site.evidence, site.reply];
  try {
    const { data } = await callKoraStructured({
      model: "claude-sonnet-4-6",
      maxTokens: 128,
      schema: z.object({ choice: z.enum(["0", "1"]) }),
      system:
        "Choose the line that best directs an AP World History student to observable evidence at the location. Return its index.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            location: site.place,
            occupation: site.role,
            choices,
          }),
        },
      ],
    });
    return Response.json({ reply: choices[Number(data.choice)] });
  } catch {
    return fallback();
  }
}
