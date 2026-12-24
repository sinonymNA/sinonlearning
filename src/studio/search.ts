// Words to find a picture with, kept as the address of that search on Wikimedia
// Commons, so that a picture on its way travels like any other link. Pure.
const SEARCH = "https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=";
export const searchFor = (words: string) => (words.trim() ? SEARCH + encodeURIComponent(words.trim().replace(/\s+/g, " ").slice(0, 120)).replace(/%20/g, "+") : "");
export function searchIn(link: string): string | null {
  if (!/^https:\/\/commons\.wikimedia\.org\/w\/index\.php\?/i.test(link)) return null;
  try { return new URL(link).searchParams.get("search")?.trim() || null; } catch { return null; }
}
