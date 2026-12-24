// Free pictures from Wikimedia Commons. The search words go from this browser
// to Wikimedia, and nothing else does. Only pictures whose licence allows
// reuse are shown, each with the credit it needs.
export type FreePicture = { id: string; title: string; thumb: string; full: string; spare?: string; page: string; credit: string; licence: string };

type Field = { value?: string };
type Info = { url: string; thumburl?: string; width: number; size?: number; mime: string; descriptionurl: string; extmetadata?: Record<string, Field> };
const strip = (html = "") => new DOMParser().parseFromString(html, "text/html").body.textContent!.replace(/\s+/g, " ").trim();
const FREE = /^(public domain|pd|cc0|cc[- ]by(?:[- ]sa)?[- ]\d|no restrictions)/i;

export async function searchCommons(words: string, signal?: AbortSignal): Promise<FreePicture[]> {
  const q = new URLSearchParams({
    action: "query", format: "json", origin: "*", generator: "search", gsrnamespace: "6", gsrsearch: `${words} filetype:bitmap`, gsrlimit: "30",
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "330", iiextmetadatafilter: "LicenseShortName|Artist|ImageDescription",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { signal });
  if (!res.ok) throw new Error(`Wikimedia answered ${res.status}.`);
  const json = (await res.json()) as { query?: { pages?: Record<string, { pageid: number; index: number; title: string; imageinfo?: Info[] }> } };
  return Object.values(json.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .flatMap((p) => {
      const i = p.imageinfo?.[0];
      const licence = strip(i?.extmetadata?.LicenseShortName?.value);
      if (!i?.thumburl || !FREE.test(licence) || !/^image\/(jpeg|png|webp|gif)$/.test(i.mime)) return [];
      const title = p.title.replace(/^File:/, "").replace(/\.\w+$/, "").replace(/_/g, " ");
      const artist = strip(i.extmetadata?.Artist?.value).slice(0, 60);
      // Wikimedia makes scaled copies at fixed widths; small originals are used whole.
      const full = i.width > 1920 && i.thumburl.includes("/330px-") ? i.thumburl.replace("/330px-", "/1920px-") : i.url;
      return [{ id: String(p.pageid), title, thumb: i.thumburl, full, page: i.descriptionurl, licence, credit: [artist, licence, "Wikimedia Commons"].filter(Boolean).join(", ") }];
    });
}

// The best free picture for some words. Too many words find nothing, so the
// last ones are dropped until something is there; of what is found, the one
// whose own name says most of the words.
const plainWords = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(the|and|of|for|from|with|painting|picture|photo|photograph|portrait|image)$/.test(w));
export function pickBest(words: string, found: FreePicture[]): FreePicture | null {
  const mine = plainWords(words), score = (p: FreePicture, i: number) => { const t = new Set(plainWords(p.title)); return mine.filter((w) => t.has(w)).length / Math.max(1, mine.length) - i * 0.04 - (/\b(logo|icon|book|page|pdf|cover|stamp|sign|plaque|screenshot)\b/i.test(p.title) ? 0.5 : 0); };
  return found.map((p, i) => ({ p, n: score(p, i) })).sort((a, b) => b.n - a.n)[0]?.p ?? null;
}
export async function bestOf(words: string, signal?: AbortSignal): Promise<FreePicture | null> {
  const all = words.split(/\s+/).filter(Boolean);
  for (const n of [...new Set([all.length, Math.ceil(all.length * 0.7), 3, 2])].filter((n) => n > 0 && n <= all.length)) {
    const best = pickBest(words, await searchCommons(all.slice(0, n).join(" "), signal));
    if (best) return best;
  }
  return null;
}

// One file by its name. Whatever its licence, somebody chose it, and the
// credit says what the licence is.
export async function commonsFile(title: string, signal?: AbortSignal): Promise<FreePicture | null> {
  const q = new URLSearchParams({
    action: "query", format: "json", origin: "*", titles: `File:${title}`, redirects: "1",
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1920", iiextmetadatafilter: "LicenseShortName|Artist",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { signal });
  if (!res.ok) throw new Error(`Wikimedia answered ${res.status}.`);
  const json = (await res.json()) as { query?: { pages?: Record<string, { pageid?: number; title: string; imageinfo?: Info[] }> } };
  const p = Object.values(json.query?.pages ?? {})[0], i = p?.imageinfo?.[0];
  if (!i) return null;
  if (/^video\//.test(i.mime) && (i.size ?? 0) > 120e6) throw new Error("That film is too large to bring in. Save a shorter piece of it by hand.");
  // The original when it is a size to use, and Wikimedia's own copy when it is a scan too large or a kind browsers do not draw.
  const whole = /^video\/(webm|mp4)$/.test(i.mime) || (/^image\/(jpeg|png|webp|gif)$/.test(i.mime) && i.width <= 1920);
  const clean = p.title.replace(/^File:/, "").replace(/_/g, " "), name = /^image\/(png|svg)/.test(i.mime) ? clean.replace(/\.\w+$/, ".png") : clean.replace(/\.\w+$/, "");
  const licence = strip(i.extmetadata?.LicenseShortName?.value), artist = strip(i.extmetadata?.Artist?.value).slice(0, 60);
  return { id: String(p.pageid ?? title), title: name, thumb: i.thumburl ?? i.url, full: whole ? i.url : (i.thumburl ?? i.url), page: i.descriptionurl, licence, credit: [artist, licence, "Wikimedia Commons"].filter(Boolean).join(", ") };
}

// Museums keep pictures far larger than any video needs.
const MOST = 2400;
export async function shrink(blob: Blob): Promise<Blob> {
  const img = await createImageBitmap(blob).catch(() => null);
  if (!img) return blob;
  const k = MOST / Math.max(img.width, img.height);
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
