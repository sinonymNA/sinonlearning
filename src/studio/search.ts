// Words to find a picture with, kept as the address of that search on Wikimedia
// Commons, so that a picture on its way travels like any other link. With them
// go the Wikipedia article about the thing, whose own picture is the surest
// one, and what the caption says it is. Pure.
const SEARCH = "https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=";
export type Ask = { words: string; article?: string; about?: string };
const packed = (s: string, most: number) => encodeURIComponent(s.trim().replace(/\s+/g, " ").slice(0, most)).replace(/%20/g, "+");
export const searchFor = (words: string, more: Omit<Ask, "words"> = {}) => (words.trim() ? SEARCH + packed(words, 120) + (more.article?.trim() ? `&article=${packed(more.article, 100)}` : "") + (more.about?.trim() ? `&about=${packed(more.about, 100)}` : "") : "");
export function askIn(link: string): Ask | null {
  if (!/^https:\/\/commons\.wikimedia\.org\/w\/index\.php\?/i.test(link)) return null;
  try {
    const q = new URL(link).searchParams, words = q.get("search")?.trim();
    return words ? { words, article: q.get("article")?.trim() || undefined, about: q.get("about")?.trim() || undefined } : null;
  } catch { return null; }
}
export const searchIn = (link: string): string | null => askIn(link)?.words ?? null;

// How well a picture's own words fit what was asked for. A dynasty, a country
// or a metal is on thousands of pictures, so it says little; the thing itself
// has to be named. "Song dynasty bronze cannon" is not a bronze printing plate.
const EMPTY = /^(the|and|for|from|with|painting|paintings|picture|photo|photograph|portrait|image|drawing|illustration|print|file|jpg|png|original|detail|historical|famous|real|early|ancient|old|medieval|late|modern|scene|art|artwork|by|of|in|on|at|or)$/;
const ERA = /^(dynasty|empire|kingdom|era|period|century|republic|caliphate|sultanate|shogunate|bronze|gold|golden|silver|iron|wooden|stone|ceramic|china|japan|india|korea|europe|asia|africa|egypt|rome|greece|england|france|germany|spain|russia|turkey|\d+(st|nd|rd|th)?|\w+(ese|ish|ian|ean))$|^(roman|greek|ottoman|mongol|german|french|dutch|arab|arabic|american|korean|mexican|african)$/;
const key = (w: string) => w.replace(/(ies|es|s)$/, "");
export function weighed(words: string): Map<string, number> {
  const list = words.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 1), out = new Map<string, number>();
  // The name in front of "dynasty" is a date as well.
  list.forEach((w, i) => { if (!EMPTY.test(w)) out.set(key(w), ERA.test(w) || /^(dynasty|empire|era|period|century)$/.test(list[i + 1] ?? "") ? 0.3 : 1); });
  return out;
}
export function fits(asked: string, theirs: string): number {
  const mine = weighed(asked), has = weighed(theirs); let all = 0, hit = 0, named = false, needs = false;
  for (const [w, n] of mine) { all += n; needs ||= n === 1; if (has.has(w)) { hit += n; named ||= n === 1; } }
  return !all || (needs && !named) ? 0 : hit / all;
}
// "Great Wall or Song dynasty landscape painting" is two searches. The one
// that goes with the caption comes first, and one that has nothing to do with
// the caption is left out when another has.
export function waysToAsk({ words, about = "" }: Ask): string[] {
  const all = words.split(/\s+(?:or|OR)\s+|\s*[/;|]\s*/).map((s) => s.trim()).filter(Boolean);
  if (all.length < 2 || !about) return all;
  const known = weighed(about), near = (s: string) => [...weighed(s)].reduce((n, [w, k]) => n + (known.has(w) ? k : 0), 0) + (/paint|scroll/i.test(s) && /paint|scroll/i.test(about) ? 0.5 : 0), ranked = all.map((s) => ({ s, n: near(s) })).sort((a, b) => b.n - a.n);
  return ranked.filter((x) => x.n > 0 || !ranked[0].n).map((x) => x.s);
}
