// Every file of its own the studio may ask for, so that it can keep them all
// for working without the internet. The museum list is left out: its pictures
// need the internet anyway. A test holds this against the disk. Pure.
import { takeFiles } from "./opiumVoice.ts";
import { pack } from "./pack.ts";
import { readerIds } from "./readers.ts";
import { halos } from "./schema.ts";
import { soundNames } from "./sound.ts";
import { lookIds } from "./table/schema.ts";
import { poses } from "./host.ts";
import { themes, type Theme } from "./themes.ts";
import { trackIds } from "./tracks.ts";

export const ownFiles = (): string[] =>
  [
    "grain.webp", "static-1.webp", "static-2.webp", "rice-ticket.svg", "rice-news.mp4", "map/lands.json", "map/water.json", "map/relief.webp", "worlds/paper.webp",
    ...["gold-koban", "kura-warehouse", "rice-bale", "rice-ticket", "trading-ship"].map((n) => `stickers/${n}.svg`),
    ...["grass", "turf", "turf-n", "dirt", "sand", "rock", "wall", "roof", "plaster"].map((f) => `field/${f}.webp`),
    ...["canton", "den", "hong-bowl", "hong-bowl-photo", "letter", "porcelain", "silver-dollar", "victoria"].map((f) => `china/${f}.webp`), ...takeFiles,
    ...poses.map((p) => `host/${p}.webp`),
    ...lookIds.flatMap((id) => ["16x9", "9x16", "1x1"].map((s) => `table/${id}-${s}.webp`)),
    ...halos.flatMap((h) => (h === "none" ? [] : [`halo/${h}.webp`])),
    ...soundNames.map((n) => `sfx/${n}.wav`),
    ...readerIds.map((id) => `voices/${id}.mp3`),
    ...trackIds.map((id) => `music/${id}.mp3`),
    ...Object.values(themes as Record<string, Theme>).flatMap((t) => (t.world ? ["wide", "tall", "square"].map((s) => `worlds/${t.world}-${s}.webp`) : [])),
    ...pack.flatMap((c) => [`pack/${c.id}.webp`, `pack/t/${c.id}.webp`]),
  ].map((f) => `/studio/${f}`);
