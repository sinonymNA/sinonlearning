// Fetching a page a writer wants to cite, safely: only the public web, the address that was checked is the address that is used, few redirects, a small size and a short time.
import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { gunzipSync, inflateSync, brotliDecompressSync } from "node:zlib";

const no = new BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) no.addSubnet(a, n, "ipv4");
/** Only ordinary public addresses. In IPv6 that is 2000::/3, without the ranges that can carry an IPv4 address inside. */
export function isPublic(ip: string): boolean { const v = isIP(ip); if (v === 4) return !no.check(ip, "ipv4"); if (v !== 6) return false; const h = ip.toLowerCase(); return /^[23][\da-f]{3}:/.test(h) && !/^(?:2001:0{0,3}:|2001::|2001:0?db8:|2002:)/.test(h); }
export class FetchProblem extends Error {}
const LOCAL = () => process.env.NODE_ENV !== "production" && process.env.MARGINALIA_FETCH_LOCAL === "1"; // browser tests only
const MAX = 3_000_000;

function once(u: URL, accept: string, ms: number): Promise<{ status: number; to: string; type: string; body: Buffer }> {
  return new Promise((ok, fail) => {
    const lib = u.protocol === "https:" ? https : http, bad = (m: string) => fail(new FetchProblem(m)), host = u.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && !isPublic(host) && !LOCAL()) return bad("private");
    const req = lib.request(u, { method: "GET", agent: false, headers: { accept, "accept-language": "en-US,en;q=0.8", "accept-encoding": "gzip, deflate, br", "user-agent": "Mozilla/5.0 (compatible; CitationHelper/1.0)" },
      lookup: (name, options, done) => dnsLookup(name, { ...options, all: true }, (e, all) => { const cb = done as (e: Error | null, a?: unknown, f?: number) => void; if (e) return cb(e); const good = all.filter((a) => LOCAL() || isPublic(a.address)); if (!good.length || (!LOCAL() && good.length !== all.length)) return cb(new FetchProblem("private")); if ((options as { all?: boolean }).all) cb(null, good); else cb(null, good[0].address, good[0].family); }),
    }, (res) => {
      const status = res.statusCode ?? 0, type = String(res.headers["content-type"] ?? ""), to = String(res.headers.location ?? ""); if (status >= 300 && status < 400 && to) { res.destroy(); clearTimeout(clock); return ok({ status, to, type, body: Buffer.alloc(0) }); }
      const parts: Buffer[] = []; let n = 0; const end = () => { clearTimeout(clock); const raw = Buffer.concat(parts), enc = String(res.headers["content-encoding"] ?? ""), o = { maxOutputLength: 12_000_000 }; try { ok({ status, to: "", type, body: n >= MAX && enc ? Buffer.alloc(0) : /br/.test(enc) ? brotliDecompressSync(raw, o) : /gzip/.test(enc) ? gunzipSync(raw, o) : /deflate/.test(enc) ? inflateSync(raw, o) : raw }); } catch { bad("unreadable"); } };
      res.on("data", (d: Buffer) => { parts.push(d); n += d.length; if (n >= MAX) { end(); res.destroy(); } }); res.on("end", end); res.on("error", () => bad("unreachable"));
    });
    const clock = setTimeout(() => { req.destroy(); bad("slow"); }, ms); req.on("error", (e) => { clearTimeout(clock); bad(e instanceof FetchProblem ? e.message : "unreachable"); }); req.end();
  });
}
export async function getPage(address: string, accept = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"): Promise<{ url: string; type: string; body: Buffer }> {
  let u = new URL(address); const until = Date.now() + 12000; for (let hop = 0; hop < 6; hop++) {
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !["80", "443"].includes(u.port) && !LOCAL())) throw new FetchProblem("private"); const r = await once(u, accept, Math.max(500, until - Date.now()));
    if (r.to) { u = new URL(r.to, u); continue; } if (r.status >= 400 || r.status < 200) throw new FetchProblem(r.status === 404 || r.status === 410 ? "missing" : "refused"); return { url: u.href, type: r.type, body: r.body };
  } throw new FetchProblem("unreachable");
}
export const textFrom = (body: Buffer, type: string) => { const head = body.subarray(0, 3000).toString("latin1"), cs = (/charset=["']?([\w-]+)/i.exec(type) ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head))?.[1] ?? "utf-8"; try { return new TextDecoder(cs).decode(body); } catch { return body.toString("utf8"); } };
