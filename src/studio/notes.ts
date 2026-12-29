// Notes on a draft, the way a demanding producer would give them. Fixed rules,
// no AI: they look at the opening, the pace, the variety and the proof.
import { econNotes } from "./econ/check.ts";
import { choppy } from "./text.ts";
import type { Scene, Storyboard } from "./schema.ts";
import { readingTime } from "./script.ts";
import { fieldAt } from "./battle.ts";
import { creditOf } from "./credits.ts";
import { isLink } from "./media.ts";
import { oldMap, outOfTime, sceneYears, storyAt, yearsIn } from "./era.ts";
import { momentsOf } from "./moments.ts";
import { musicPlan } from "./music.ts";
import { cutoutOf } from "./pack.ts";
import { diveTimes, questionTimes, versusTimes } from "./sound.ts";
import { playNotes } from "./play/check.ts";
import { tableNotes } from "./table/check.ts";
import { FH, FW, landOf, seaAt, WATER } from "./terrain.ts";
import { comparable, todoIn, wanted } from "./type.ts";

export type Note = { scene: string | null; kind: "Hook" | "Pace" | "Flow" | "Variety" | "Proof" | "Missing"; text: string };

const DULL = /^\s*(in this video|today,? (we|i)\b|welcome|hello|hi\b|hey\b|my name is|let'?s talk about|since the (dawn|beginning))/i;
const named: Record<Scene["type"], string> = { title: "title cards", play: "acted scenes", map: "maps", framedClip: "clip scenes", dataCallout: "number scenes", quote: "quotes", timeline: "timelines", versus: "versus scenes", canvas: "collages", dive: "screen dives", photos: "photo scenes", credits: "credits", question: "question cards", document: "documents", battle: "battles", econ: "economics scenes", tabletop: "tabletop scenes" };

// The moments at which something new appears in a scene, in seconds. Two
// exhibits that open a scene are not news, nor is a move of the camera.
function beats(s: Scene, before: Scene | null = null): number[] {
  const v = s.type === "versus" ? versusTimes(s) : null;
  const own = momentsOf(s, before).filter((m) => m.key !== "hushAt" && !(s.type === "versus" && (m.key === "left" || m.key === "right") && m.at < 0.5) && !(m.key === "metricAt" && !m.own)).map((m) => m.at);
  const more = s.type === "dive" ? [diveTimes(s).clear] : v && s.type === "versus" && s.layout === "reveal" ? [v.sweep + 1.6] : s.type === "map" ? [Math.min(s.durationInSeconds * 0.45, 2.6)] : s.type === "question" ? [questionTimes(s).up, s.durationInSeconds] : [];
  const ends = s.layers.flatMap((l) => (l.end === undefined ? [] : [l.end]));
  return [0, ...own, ...more, ...ends, s.durationInSeconds].map((t) => Math.min(t, s.durationInSeconds)).sort((x, y) => x - y);
}
// Every picture in a scene, with where it came from.
function pictures(s: Scene): { url: string; name: string; credit: string }[] {
  const all = [
    ...("mediaUrl" in s && s.mediaUrl ? [{ url: s.mediaUrl, name: s.mediaName, credit: s.type === "framedClip" || s.type === "dive" || s.type === "document" ? s.sourceLabel : "" }] : []),
    ...(s.type === "photos" ? s.items.map((p) => ({ url: p.mediaUrl, name: p.mediaName, credit: p.credit ?? "" })) : []),
    ...(s.type === "versus" && s.layout !== "reveal" ? [s.left, s.right].map((x) => ({ url: x.mediaUrl, name: x.mediaName, credit: "" })) : []),
    ...(s.type === "timeline" ? s.events.map((e) => ({ url: e.mediaUrl ?? "", name: "", credit: "" })) : []),
    ...s.layers.flatMap((l) => (l.kind === "image" ? [{ url: l.mediaUrl, name: l.mediaName, credit: "" }] : [])),
  ];
  return all.filter((p) => p.url).map((p) => ({ url: p.url, name: (cutoutOf(p.url)?.name ?? p.name ?? "").replace(/\.\w{2,5}$/, ""), credit: p.credit || (creditOf(p.url) ?? "") }));
}
const moving = (s: Scene) => (s.type === "framedClip" || s.type === "dive") && s.mediaType === "video" || s.type === "framedClip" && !!s.tube || s.type === "econ" && s.dates.some((d) => d.over >= 2); // a clip supplies its own change, and so do passing years

export function notesFor(sb: Storyboard): Note[] {
  const { meta, scenes } = sb;
  const notes: Note[] = [];
  const add = (scene: Scene | null, kind: Note["kind"], text: string) => notes.push({ scene: scene?.id ?? null, kind, text });
  const first = scenes[0], music = musicPlan(sb), starts = scenes.map((_, i) => scenes.slice(0, i).reduce((n, s) => n + s.durationInSeconds, 0));
  const words = (s: Scene) => [s.narrationText, s.type === "title" ? s.title : "", "headline" in s ? (s.headline ?? "") : ""].join(" ");

  if (first.durationInSeconds > 5.5) add(first, "Hook", `The opening lasts ${first.durationInSeconds} s. People decide in about three. Cut it, or land the surprise sooner.`);
  if (DULL.test(first.narrationText)) add(first, "Hook", "This opening clears its throat. Start with the strangest true sentence in the story.");
  // A film that follows one thing through is held together by it, not by variety.
  const follows = scenes.filter((s) => s.type === "econ" || s.type === "play").length >= scenes.length / 2;
  if (!follows && scenes.length > 3 && !scenes.slice(0, 3).some((s) => words(s).includes("?"))) add(first, "Hook", "No question in the first three scenes. Give people something they need answered.");

  scenes.forEach((s, i) => {
    for (const p of pictures(s)) if (isLink(p.url)) add(s, "Missing", `${p.name ? `“${p.name}”` : "A picture"} is still only a link to ${/^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(p.url)?.[1] ?? "a site"}. Open it, save the picture, and drop it on this scene.`);
    if (s.type === "versus" && s.layout === "bars" && !comparable(s.left.value, s.right.value)) add(s, "Proof", "These cannot be drawn to scale. Give both sides a number of the same thing, or pick another arrangement.");
    if (s.type === "versus" && s.layout === "reveal" && !(s.left.mediaUrl && s.right.mediaUrl)) add(s, "Missing", "Then and now needs two pictures, ideally taken from the same spot.");
    if (s.type === "versus" && s.layout === "tape" && !s.rows.length) add(s, "Missing", "The tale of the tape has no rows yet.");
    const gaps = beats(s, s.type === "econ" ? (scenes[i - 1] ?? null) : null);
    const still = Math.max(...gaps.slice(1).map((b, k) => b - gaps[k]));
    if (still >= 6.5 && !moving(s) && s.type !== "question") add(s, "Pace", `Nothing new appears for ${Math.round(still)} s. Circle something, drop in a picture, or split the scene.`);
    if (!s.voiceUrl && s.narrationText.trim() && readingTime(s.narrationText) > s.durationInSeconds + 0.5) add(s, "Pace", `The words need about ${readingTime(s.narrationText)} s and the scene is ${s.durationInSeconds} s.`);
    const told = [s.narrationText, ...(s.type === "battle" ? [s.intro, ...s.phases.map((p) => p.title), s.outcomeNote] : [])].map(choppy).find(Boolean);
    if (told) add(s, "Flow", `This stops and starts: “${told}” Join it into one sentence and read it aloud.`);
    if (s.type === "econ") for (const n of econNotes(sb, s)) add(s, n.kind, n.text);
    if (s.type !== "econ" && s.type !== "play" && i > 1 && scenes[i - 1].type === s.type && scenes[i - 2].type === s.type && scenes[i - 3]?.type !== s.type) add(s, "Variety", `Three ${named[s.type]} in a row. Change what the eye is looking at.`);
    if ((s.type === "framedClip" || s.type === "dive" || s.type === "document") && !s.mediaUrl && !(s.type === "framedClip" && s.tube) && !s.layers.some((l) => l.kind === "image")) add(s, "Missing", todoIn(s.caption) ? `Find: ${wanted(s.caption)}` : s.type === "dive" ? "The screen is waiting for a clip." : s.type === "document" ? "This scene is waiting for a picture of the document." : "This scene is waiting for a picture or clip.");
    if (s.type === "play") for (const n of playNotes(s)) add(s, n.kind, n.text);
    if (s.type === "tabletop") for (const n of tableNotes(s, storyAt(sb, i).year)) add(s, n.kind, n.text);
    if (s.type === "photos" && !s.items.length) add(s, "Missing", "This photo scene has no pictures yet.");
    if ((s.type === "framedClip" || s.type === "dive" || s.type === "document") && s.mediaUrl && !s.sourceLabel.trim()) add(s, "Proof", "Say where this comes from. A named source is what separates history from rumour.");
    if (s.type === "dataCallout" && s.chartPoints && !s.chartLabel) add(s, "Proof", "This chart has no source.");
    if (s.type === "dataCallout") for (const text of [s.sublabel, s.chartLabel]) if (todoIn(text)) add(s, "Proof", `Your note to yourself: “${todoIn(text)}” It stays out of the video. Check it, then say where the figure is from.`);
    if (s.type === "credits" && !s.people.some((p) => p.name.trim())) add(s, "Missing", "Put your name on it.");
    if (s.type === "quote" && !s.speaker.trim()) add(s, "Proof", "Who said this?");
    if (s.type === "question" && !s.question.trim()) add(s, "Missing", "This card has no question yet.");
    const late = momentsOf(s).find((m) => m.key.startsWith("layer:") && m.at >= s.durationInSeconds - 0.3);
    if (late) add(s, "Missing", `${late.name} arrives after the scene is over, so nobody sees it. Bring it forward under “When things land”.`);
    if (s.hushAt !== undefined && !music.stretches.some((m) => m.from < starts[i] + s.durationInSeconds && m.to > starts[i])) add(s, "Missing", "The music is meant to fall silent here, but none is playing. Pick a soundtrack in Sound.");
    if (s.type === "document" && s.mediaUrl && !s.spots.length) add(s, "Pace", "Mark the line that matters. The camera will go to it.");
    if (s.type === "versus" && s.layout === "accounts") for (const x of [s.left, s.right]) if (!x.label.trim() || !x.value?.trim()) add(s, "Proof", "Say who gives each account, and where they stood when it happened.");
    if (s.type === "battle") {
      if (!s.units.length) add(s, "Missing", "Nobody has taken the field yet. Start from a plan, or add units.");
      else if (!s.phases.length) add(s, "Pace", "Nothing happens in this battle yet. Add a phase and drag the units to where they went.");
      if (s.units.length && !s.source.trim()) add(s, "Proof", "Say whose account this battle follows. Accounts of battles disagree about nearly everything.");
      if (s.units.some((u) => u.men !== undefined) && s.units.some((u) => u.men === undefined)) add(s, "Proof", "Some units have numbers and others do not, so the totals are left out. Fill them in, or say on screen that nobody knows.");
      const land = landOf(s.ground), sea = s.ground.some((g) => g.kind === "sea"), last = fieldAt(s, 1e4).filter((n) => n.status !== "gone");
      if (last.some((n) => n.unit.kind !== "ships" && n.unit.kind !== "planes" && seaAt(land, n.x * FW, n.y * FH) < -20)) add(s, "Missing", "An army ends the battle out at sea, so it sits there in boats. Drag it ashore.");
      if (sea && last.some((n) => n.unit.kind === "ships" && land.high(n.x * FW, n.y * FH) > WATER + 8)) add(s, "Missing", "A ship ends the battle on dry land. Drag it to the water.");
      if (s.phases.length > 1 && !s.phases.some((p) => p.focus.length)) add(s, "Pace", "Which moment decided it? Mark the turning point, and the rest of the field steps back.");
    }
    // History has to hold up.
    const { year } = storyAt(sb, i);
    const wrong = s.type === "map" ? s.highlights.map((h) => outOfTime(h.country, year)).find(Boolean) : null;
    if (wrong) add(s, "Proof", `${wrong} A pin or a label is safer than the colour, or say so out loud.`);
    if (s.type === "map" && [...s.areas, ...s.fronts].some((a) => [a.year, ...a.steps.map((x) => x.year)].filter((y) => y !== undefined).some((y, i, all) => i > 0 && y < all[i - 1]))) add(s, "Proof", "The years on this map run backwards. Put its changes in order.");
    if (s.type === "map" && s.borders === "plain" && oldMap(year)) add(s, "Proof", `These borders are today's, and the story is in ${year}. Let the map say so, or leave the borders off.`);
    const own = sceneYears(s), when = own.length ? [Math.min(...own), Math.max(...own)] : year === undefined ? null : [year, year];
    if (when) for (const p of pictures(s)) {
      // The oldest year in a credit is when the thing was made; later ones are scans and gifts.
      const made = Math.min(...yearsIn(p.credit));
      if (!Number.isFinite(made)) continue;
      const by = made > when[1] ? made - when[1] : 0;
      if (by >= 20) add(s, "Proof", `${p.name || "This picture"} is from about ${made}, ${by} years after the ${when[1]} in this scene. Find one from the time, or say on screen when it was made.`);
    }
  });

  const kinds = new Set(scenes.map((s) => s.type));
  if (!follows && scenes.length >= 6 && kinds.size < 4) add(null, "Variety", `Only ${kinds.size} kinds of scene in ${scenes.length}. Try a versus, a timeline, a photo board or a dive into a screen.`);
  if (scenes.length >= 5 && !scenes.some((s) => s.type === "credits") && (!follows || sb.econ?.sources.length)) add(null, "Proof", "Nobody can see who made this or where it comes from. End on a credits card.");
  const dives = scenes.filter((s) => s.type === "dive");
  if (dives.length > 2) add(dives[2], "Variety", "Third dive into a screen. It is a trick that works once or twice.");
  const total = scenes.filter((s) => s.audience !== "class").reduce((n, s) => n + s.durationInSeconds, 0);
  if (meta.aspectRatio === "9:16" && total > 90) add(null, "Pace", `A tall video of ${Math.round(total)} s is long. Could the best 60 stand alone?`);
  const order = ["Hook", "Missing", "Pace", "Flow", "Proof", "Variety"];
  return notes.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}
