import { NextRequest, NextResponse } from "next/server";
import { doiOf, fromCrossref, fromHtml, fromOpenLibrary, isbnOf, tidyUrl } from "@/lib/marginalia/cite";
import { FetchProblem, getPage, textFrom } from "@/lib/marginaliaFetch";
import { noStore, sameOrigin } from "@/lib/pacerHttp";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const say = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });
const WHY: Record<string, string> = { private: "That address isn’t on the public web.", refused: "That site doesn’t let other programs read its pages. Fill in what you can see on the page.", missing: "That page isn’t there any more. Check the link.", slow: "That site took too long to answer. Fill in what you can see on the page.", unreachable: "That site couldn’t be reached. Fill in what you can see on the page.", unreadable: "That page couldn’t be read. Fill in what you can see on it." };
/** Paste a link, a DOI or an ISBN; get back what it says about itself. Only those few facts are returned, never the page. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return say({ error: "Cross-site request refused." }, 403); const ip = getClientIp(req); if (isRateLimited(`marginalia-source:${ip}`, 60 * 60 * 1000, 120) || isRateLimited("marginalia-source:all", 60 * 60 * 1000, 2000)) return say({ error: "That’s a lot of sources in one hour. Fill this one in by hand, or wait a little." }, 429);
  const body = await req.json().catch(() => null), what = typeof body?.what === "string" ? body.what.trim().slice(0, 3000) : "", isbn = isbnOf(what), doi = doiOf(what), url = tidyUrl(what);
  try {
    if (isbn) { const r = await getPage(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, "application/json"), found = fromOpenLibrary(JSON.parse(r.body.toString("utf8")), isbn); return found ? say({ found }) : say({ error: "Open Library doesn’t know that number. Fill in the title page by hand.", found: { type: "book", isbn } }); }
    if (doi) { const r = await getPage(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, "application/json"), found = fromCrossref(JSON.parse(r.body.toString("utf8"))); if (found) return say({ found }); }
    if (!url) return say({ error: "Paste a link, a DOI, or the ISBN from the back of a book." }, 400);
    const r = await getPage(url); if (/application\/pdf/i.test(r.type) || r.body.subarray(0, 5).toString("latin1") === "%PDF-") return say({ found: { type: "web", url, title: "", site: new URL(url).hostname.replace(/^www\./, "") }, error: "That’s a PDF, and it doesn’t say what it is. Type its title and author." });
    if (!/html|xml|^$/i.test(r.type)) return say({ found: { type: "web", url }, error: WHY.unreadable }); return say({ found: { ...fromHtml(textFrom(r.body, r.type), url) } });
  } catch (e) { return say({ found: isbn ? { type: "book", isbn } : url ? { type: "web", url, site: new URL(url).hostname.replace(/^www\./, "") } : {}, error: e instanceof FetchProblem ? WHY[e.message] ?? WHY.unreachable : WHY.unreadable }); }
}
