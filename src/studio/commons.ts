// Free pictures from Wikimedia Commons. The search words go from this browser
// to Wikimedia, and nothing else does. Only pictures whose licence allows
// reuse are shown, each with the credit it needs.
export type FreePicture = { id: string; title: string; thumb: string; full: string; page: string; credit: string; licence: string };

type Field = { value?: string };
type Info = { url: string; thumburl?: string; width: number; mime: string; descriptionurl: string; extmetadata?: Record<string, Field> };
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

export async function fetchPicture(p: FreePicture): Promise<{ blob: Blob; name: string }> {
  for (const url of [p.full, p.thumb]) {
    const res = await fetch(url).catch(() => null);
    if (res?.ok) return { blob: await res.blob(), name: p.title.slice(0, 80) };
  }
  throw new Error("That picture would not download. Open its page and save it by hand.");
}
