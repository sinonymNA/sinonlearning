// Museum pictures anyone may use: an index of the Smithsonian's CC0 pictures
// that ships with the Studio (made by scripts/studio-museum.mjs). Searching it
// happens in this browser. Only the small pictures shown, and the one that is
// chosen, are fetched from the Smithsonian.
import type { FreePicture } from "./commons.ts";

export type Row = [title: string, maker: string, date: string, museum: number, id: string, page: string, words: string];
// In the order the index was made in.
const museums = [
  { code: "NPG", name: "National Portrait Gallery, Smithsonian", page: "https://npg.si.edu/object/npg_" },
  { code: "NMAH", name: "National Museum of American History, Smithsonian", page: "https://n2t.net/ark:/65665/ng49ca746" },
  { code: "SAAM", name: "Smithsonian American Art Museum", page: "https://americanart.si.edu/collections/search/artwork/?id=" },
  { code: "NMAAHC", name: "National Museum of African American History and Culture, Smithsonian", page: "https://nmaahc.si.edu/object/nmaahc_" },
  { code: "NPM", name: "National Postal Museum, Smithsonian", page: "https://postalmuseum.si.edu/object/npm_" },
  { code: "NASM", name: "National Air and Space Museum, Smithsonian", page: "https://n2t.net/ark:/65665/nv9" },
];
const SMALL = "https://ids.si.edu/ids/deliveryService", WHOLE = "https://smithsonian-open-access.s3-us-west-2.amazonaws.com/media";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tokens = (s: string) => plain(s).split(/[^a-z0-9$]+/).filter(Boolean);
const LITTLE = new Set(["a", "an", "the", "of", "and", "in", "on", "for", "with", "by"]);
// "banks" finds "bank" and the other way round.
const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

let texts: { rows: Row[]; title: string[]; rest: string[] } | null = null;
// Every word has to be there somewhere; in the title it counts for more.
export function searchRows(rows: Row[], query: string, limit = 60): Row[] {
  const words = [...new Set(tokens(query).filter((w) => !LITTLE.has(w)).map(stem))];
  if (!words.length) return [];
  if (texts?.rows !== rows) texts = { rows, title: rows.map((r) => " " + tokens(r[0]).join(" ")), rest: rows.map((r) => " " + tokens(`${r[1]} ${r[2]} ${r[6]}`).join(" ")) };
  const found: { row: Row; score: number }[] = [];
  for (let i = 0; i < rows.length; i++) {
    let score = 0;
    for (const w of words) {
      const t = texts.title[i], at = t.indexOf(" " + w);
      if (at >= 0) score += 6 + (at === 0 ? 2 : 0) + (/^s?( |$)/.test(t.slice(at + 1 + w.length)) ? 3 : 0);
      else {
        const r = texts.rest[i], there = r.indexOf(" " + w);
        if (there < 0) {
          score = -1;
          break;
        }
        score += /^s?( |$)/.test(r.slice(there + 1 + w.length)) ? 2 : 1;
      }
    }
    // Short titles are about the thing itself: "Andrew Jackson", not a letter to him.
    if (score > 0) found.push({ row: rows[i], score: score - Math.min(4, texts.title[i].length / 24) });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, limit).map((f) => f.row);
}

export function pictureOf([title, maker, date, museum, id, page]: Row): FreePicture {
  const m = museums[museum], whole = `${m.code}-${id}`;
  return {
    id: whole, title, licence: [date, "CC0"].filter(Boolean).join(", "),
    thumb: `${SMALL}?id=${whole}&max=320`,
    full: `${SMALL}?id=${whole}&max=2400`,
    spare: `${WHOLE}/${m.code.toLowerCase()}/${whole}.jpg`, // the archive's own file: large, and always there
    page: page.startsWith("https:") ? page : m.page + page,
    credit: [title, maker, date, m.name, "CC0"].filter(Boolean).join(", "),
  };
}

// The object a Smithsonian link is about: the picture's own address has its
// number in it, and an object's page ends in the number or name kept here.
export function rowOfLink(rows: Row[], link: string): Row | null {
  let url = link;
  try { url = decodeURIComponent(link); } catch {}
  if (!/^https?:\/\/(?:[\w-]+\.)*si\.edu\/|^https?:\/\/n2t\.net\/ark:\/65665\//i.test(url)) return null;
  const id = /[?&]id=([\w.-]+)/.exec(url)?.[1] ?? "", bare = url.split("#")[0].replace(/\/$/, "").toLowerCase();
  return rows.find((r) => id === `${museums[r[3]].code}-${r[4]}`)
    ?? rows.find((r) => {
      const page = r[5].toLowerCase(), m = museums[r[3]].code;
      if (page.startsWith("https:")) return bare === page.replace(/\/$/, "");
      // Art is known by a plain number, which means nothing on another museum's pages.
      if (m === "SAAM") return /americanart\.si\.edu/.test(bare) && new RegExp(`[-/=]${page}$`).test(bare);
      return m === "NASM" || m === "NMAH" ? bare.endsWith(page) : bare.endsWith(`_${page}`);
    }) ?? null;
}

let loading: Promise<Row[]> | null = null;
const load = () =>
  (loading ??= fetch("/studio/museum.json").then((r) => {
    if (!r.ok) throw new Error("The museum list did not load.");
    return r.json() as Promise<Row[]>;
  }).catch((e) => {
    loading = null; // so that the next search tries again
    throw e;
  }));
export const searchMuseums = async (words: string) => searchRows(await load(), words).map(pictureOf);
export async function museumByLink(link: string): Promise<FreePicture | null> {
  if (!/\bsi\.edu\/|\/ark:\/65665\//i.test(link)) return null;
  const row = rowOfLink(await load(), link);
  if (!row) throw new Error("That one is not in the studio's list of free Smithsonian pictures. Look for it in Media, under Museums.");
  return pictureOf(row);
}
