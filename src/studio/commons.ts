// Free pictures from Wikimedia Commons. The search words go from this browser
// to Wikimedia (Commons and Wikipedia), and nothing else does. Only pictures
// whose licence allows reuse are shown, each with the credit it needs.
import { fits, waysToAsk, type Ask } from "./search.ts";
export type FreePicture = { id: string; title: string; thumb: string; full: string; spare?: string; page: string; credit: string; licence: string; about?: string; width?: number; aspect?: number; fit?: number };

type Field = { value?: string };
type Info = { url: string; thumburl?: string; width: number; height?: number; size?: number; mime: string; descriptionurl: string; extmetadata?: Record<string, Field> };
type Page = { pageid?: number; index?: number; title: string; imageinfo?: Info[]; pageimage?: string };
// Outside a browser (the tests) the tags are only taken out.
const strip = (html = "") => (typeof DOMParser === "undefined" ? html.replace(/<[^>]*>/g, " ") : new DOMParser().parseFromString(html, "text/html").body.textContent!).replace(/\s+/g, " ").trim();
const FREE = /^(public domain|pd|cc0|cc[- ]by(?:[- ]sa)?[- ]\d|no restrictions)/i;
const KINDS = /^image\/(jpeg|png|webp|gif)$/;
async function ask(site: "commons.wikimedia" | "en.wikipedia", q: Record<string, string>, signal?: AbortSignal): Promise<Page[]> {
  const res = await fetch(`https://${site}.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", origin: "*", ...q })}`, { signal });
  if (!res.ok) throw new Error(`Wikimedia answered ${res.status}.`);
  const json = (await res.json()) as { query?: { pages?: Record<string, Page> } };
  return Object.values(json.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}
const creditOf = (i: Info) => { const licence = strip(i.extmetadata?.LicenseShortName?.value), artist = strip(i.extmetadata?.Artist?.value).slice(0, 60); return { licence, credit: [artist, licence, "Wikimedia Commons"].filter(Boolean).join(", ") }; };
const details = { prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "LicenseShortName|Artist|ImageDescription" };
const free = (pages: Page[]): FreePicture[] => pages.flatMap((p) => {
  const i = p.imageinfo?.[0];
  if (!i?.thumburl) return [];
  const { licence, credit } = creditOf(i);
  if (!FREE.test(licence) || !KINDS.test(i.mime)) return [];
  const title = p.title.replace(/^File:/, "").replace(/\.\w+$/, "").replace(/_/g, " "), aspect = i.height ? i.width / i.height : undefined;
  // Wikimedia makes scaled copies at fixed widths; small originals are used whole. A long scroll needs a wider copy to have any height.
  const wide = aspect && aspect > 2.4 ? 3840 : 1920, full = i.width > wide && i.thumburl.includes("/330px-") ? i.thumburl.replace("/330px-", `/${wide}px-`) : i.url;
  return [{ id: String(p.pageid), title, thumb: i.thumburl, full, page: i.descriptionurl, licence, credit, about: strip(i.extmetadata?.ImageDescription?.value).slice(0, 400), width: i.width, aspect }];
});

export const searchCommons = async (words: string, signal?: AbortSignal): Promise<FreePicture[]> =>
  free(await ask("commons.wikimedia", { ...details, generator: "search", gsrnamespace: "6", gsrsearch: `${words} filetype:bitmap`, gsrlimit: "30", iiurlwidth: "330" }, signal));

// The picture at the top of a Wikipedia article was chosen by people to show
// that very thing. Articles are found by name, or by a search for the words.
async function fromArticles(how: Record<string, string>, signal?: AbortSignal): Promise<(FreePicture & { article: string })[]> {
  const pages = (await ask("en.wikipedia", { ...how, prop: "pageimages", piprop: "name", pilimit: "10" }, signal)).filter((p) => p.pageimage);
  if (!pages.length) return [];
  const name = (s: string) => s.replace(/_/g, " "), files = await ask("commons.wikimedia", { ...details, titles: pages.map((p) => `File:${name(p.pageimage!)}`).join("|"), iiurlwidth: "330" }, signal);
  return pages.flatMap((p) => { const f = free(files.filter((x) => name(x.title) === `File:${name(p.pageimage!)}`))[0]; return f ? [{ ...f, article: p.title }] : []; });
}

// Where a place is, for a name that is on none of our own lists: an island, a
// pass, a battlefield. Wikipedia keeps the coordinates of nearly all of them.
export async function whereIs(names: string[], signal?: AbortSignal): Promise<Record<string, [number, number]>> {
  const one = async (name: string): Promise<[string, [number, number]][]> => {
    const pages = (await ask("en.wikipedia", { titles: name, redirects: "1", prop: "coordinates" }, signal).catch(() => [])) as (Page & { coordinates?: { lat: number; lon: number; globe?: string }[] })[];
    const c = pages.find((p) => p.coordinates?.length)?.coordinates![0];
    return c && (c.globe ?? "earth") === "earth" ? [[name, [Math.round(c.lon * 100) / 100, Math.round(c.lat * 100) / 100]]] : [];
  };
  return Object.fromEntries((await Promise.all(names.slice(0, 16).map(one))).flat());
}

// A sliver of a long scroll, a page of a book or a tiny scan makes a poor picture.
// An article about a place, a force or an office often opens with its badge.
const EMBLEM = /\b(patch|insignia|emblem|badge|coat of arms|heraldry|ssi|csib|dui|crest|logo|wordmark|locator map|location map|seal of|flag of|service ribbon)\b/i, SIGN = /\b(flag|seal|arms|map|patch|insignia|emblem|badge|logo|crest)s?\b/i;
const flaw = (p: FreePicture, asked: string) => (p.aspect && (p.aspect > 5 || p.aspect < 0.25) ? 0.7 : p.aspect && (p.aspect > 2.8 || p.aspect < 0.45) ? 0.15 : 0) + ((p.width ?? 999) < 500 ? 0.2 : 0) + (!SIGN.test(asked) && EMBLEM.test(`${p.title} ${p.credit}`) ? 0.9 : 0) + (/\b(logo|icon|book|page|pdf|cover|stamp|sign|plaque|screenshot|map|diagram|flag|seal|grave|statue of liberty|cosplay|gift shop|museum exterior)\b/i.test(p.title) ? 0.25 : 0);
export function ranked(words: string, found: FreePicture[]): FreePicture[] {
  // What it is called says more than what is written about it.
  return found.map((p, i) => ({ ...p, fit: Math.max(fits(words, p.title), fits(words, `${p.title} ${p.about ?? ""}`) * 0.85) - flaw(p, words) - i * 0.004 })).sort((a, b) => b.fit - a.fit);
}
// Below this a picture is only something to choose from, and never put in by itself.
export const SURE = 0.4;
export const pickBest = (words: string, found: FreePicture[]): FreePicture | null => ranked(words, found).find((p) => p.fit! >= SURE) ?? null;

// Everything that could serve, best first. Too many words find nothing, so the
// last ones are dropped until something is there.
export async function picturesFor(what: Ask, signal?: AbortSignal, enough = 24): Promise<FreePicture[]> {
  const out = new Map<string, FreePicture>(), add = (list: FreePicture[]) => list.forEach((p) => { const was = out.get(p.id); if (!was || (was.fit ?? 0) < (p.fit ?? 0)) out.set(p.id, p); });
  let wrong: unknown = null, answered = false;
  const tried = async (f: () => Promise<void>) => { try { await f(); answered = true; } catch (e) { if (signal?.aborted) throw e; wrong = e; } };
  const good = () => [...out.values()].filter((p) => (p.fit ?? 0) >= SURE).length;
  if (what.article) await tried(async () => add((await fromArticles({ titles: what.article!, redirects: "1" }, signal)).map((p) => ({ ...p, fit: 1.2 - flaw(p, what.words) }))));
  for (const way of waysToAsk(what)) {
    await tried(async () => add((await fromArticles({ generator: "search", gsrsearch: way, gsrlimit: "6" }, signal)).map((p) => ({ ...p, fit: Math.min(1, Math.max(fits(way, p.article), fits(way, `${p.title} ${p.about ?? ""}`) * 0.9)) - flaw(p, way) }))));
    const all = way.split(/\s+/).filter(Boolean);
    for (const n of [...new Set([all.length, Math.ceil(all.length * 0.7), 3, 2])].filter((n) => n > 0 && n <= all.length)) {
      const had = out.size;
      await tried(async () => add(ranked(way, await searchCommons(all.slice(0, n).join(" "), signal))));
      if (out.size > had && good()) break;
    }
    if (good() >= (enough > 1 ? 6 : 1)) break;
  }
  if (!answered && wrong) throw wrong;
  return [...out.values()].sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0)).slice(0, enough);
}
// The one to put in, or nothing: a hole can be seen, and a wrong picture under a right caption cannot.
export const bestOf = async (what: Ask, signal?: AbortSignal): Promise<FreePicture | null> => (await picturesFor(what, signal, 1)).find((p) => (p.fit ?? 0) >= SURE) ?? null;

// One file by its name. Whatever its licence, somebody chose it, and the
// credit says what the licence is.
export async function commonsFile(title: string, signal?: AbortSignal): Promise<FreePicture | null> {
  const p = (await ask("commons.wikimedia", { ...details, titles: `File:${title}`, redirects: "1", iiurlwidth: "1920" }, signal))[0], i = p?.imageinfo?.[0];
  if (!i) return null;
  if (/^video\//.test(i.mime) && (i.size ?? 0) > 120e6) throw new Error("That film is too large to bring in. Save a shorter piece of it by hand.");
  // The original when it is a size to use, and Wikimedia's own copy when it is a scan too large or a kind browsers do not draw.
  const whole = /^video\/(webm|mp4)$/.test(i.mime) || (KINDS.test(i.mime) && i.width <= 1920);
  const clean = p.title.replace(/^File:/, "").replace(/_/g, " "), name = /^image\/(png|svg)/.test(i.mime) ? clean.replace(/\.\w+$/, ".png") : clean.replace(/\.\w+$/, "");
  return { id: String(p.pageid ?? title), title: name, thumb: i.thumburl ?? i.url, full: whole ? i.url : (i.thumburl ?? i.url), page: i.descriptionurl, ...creditOf(i) };
}

// Museums keep pictures far larger than any video needs.
const MOST = 2400;
export async function shrink(blob: Blob): Promise<Blob> {
  const img = await createImageBitmap(blob).catch(() => null);
  if (!img) return blob;
  // A long scroll keeps enough of its height to be looked at.
  const long = Math.max(img.width, img.height), short = Math.min(img.width, img.height), k = long / short > 2.4 ? Math.min(1, 4000 / long, Math.max(MOST / long, 1100 / short)) : MOST / long;
  if (k >= 1) return blob;
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return (await new Promise<Blob | null>((ok) => c.toBlob(ok, blob.type === "image/png" ? "image/png" : "image/jpeg", 0.92))) ?? blob;
}

export async function fetchPicture(p: FreePicture): Promise<{ blob: Blob; name: string }> {
  for (const url of [p.full, p.spare, p.thumb]) {
    const res = url ? await fetch(url).catch(() => null) : null;
    const blob = res?.ok ? await res.blob().catch(() => null) : null;
    if (blob && /^image\//.test(blob.type)) return { blob: await shrink(blob), name: p.title.slice(0, 80) };
    if (blob && /^video\//.test(blob.type)) return { blob, name: p.title.slice(0, 80) };
  }
  throw new Error("That picture would not download. Open its page and save it by hand.");
}
