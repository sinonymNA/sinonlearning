// Movy storyboard schema. One JSON document describes a whole
// episode, so a script written by hand or by an LLM can be pasted straight
// into the JSON tab. The zod schema is the single source of truth: types are
// inferred from it and every edit is validated through it.
import { readerIds } from "./readers.ts";
import { z } from "zod";
import { fontPairIds, themeIds } from "./themes.ts";
import { trackIds } from "./tracks.ts";
import { econSceneFields, econSchema } from "./econ/schema.ts";
import { playFields } from "./play/schema.ts";
import { lookIds, tabletopFields } from "./table/schema.ts";
import { hostSchema, poses } from "./host.ts";

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const color = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Use a hex colour like #C4F54A");
// Left out, a colour follows the theme.
const themed = color.optional();
// Seconds into the scene at which something lands, set by hand or from the
// voice. Left out, the scene keeps its own rhythm.
const when = z.number().min(0).max(120).optional();

export const transitions = ["auto", "cut", "fade", "wipe", "push", "zoom", "paper", "iris", "static", "film", "burn", "ink", "flash", "clock", "blinds", "curtain", "glitch", "page", "walk"] as const;
export const enters = ["pop", "fade", "up", "down", "left", "right", "stamp", "draw", "type", "none", "bounce", "toss", "swing", "spin", "flip", "unroll", "focus", "neon", "glitch", "letters"] as const;
export const exits = ["none", "fade", "shrink", "down", "left", "right", "up", "spin", "tear", "burn", "focus", "glitch"] as const;
export const motions = ["none", "float", "wiggle", "pulse", "grow", "swing", "shake", "spin", "heartbeat", "stopMotion", "flicker"] as const;
// Weather, dirt and light over a whole scene. They can be combined.
export const effects = ["film", "vhs", "dust", "snow", "rain", "embers", "smoke", "confetti", "money", "spotlight", "shake"] as const;
export const marks = ["circle", "underline", "arrow", "curve", "highlight", "cross", "box", "scribble"] as const;
export const iconNames = [
  "crown", "swords", "shield", "ship", "anchor", "train", "plane", "truck", "factory", "landmark", "castle", "church", "coins", "banknote", "gem", "wheat",
  "scroll", "book", "feather", "gavel", "scale", "vote", "flag", "globe", "compass", "map", "bomb", "flame", "skull", "biohazard", "handshake", "megaphone",
  "newspaper", "radio", "tv", "camera", "search", "lightbulb", "clock", "hourglass", "trendUp", "trendDown", "users", "user", "home", "zap", "star", "heart",
  "question", "alert", "check", "x",
] as const;

// Anything placed on top of a scene. Positions are fractions of the frame, so
// a layer keeps its place when the video changes shape.
const layerBase = {
  id: z.string().default(""),
  x: z.number().min(-1).max(2).default(0.5), // centre
  y: z.number().min(-1).max(2).default(0.5),
  w: z.number().min(0.01).max(3).default(0.3), // width, as a fraction of the frame's width
  rotation: z.number().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
  start: z.number().min(0).max(120).default(0.3), // seconds into the scene
  end: z.number().min(0).max(120).optional(), // left out: until the scene ends
  enter: z.enum(enters).default("pop"),
  exit: z.enum(exits).default("none"),
  motion: z.enum(motions).default("none"),
  // Glides here by the end of its time on screen.
  moveTo: z.object({ x: z.number().min(-1).max(2), y: z.number().min(-1).max(2), scale: z.number().min(0.1).max(5).default(1), rotation: z.number().min(-360).max(360).default(0) }).optional(),
};
const media = {
  // "media:<id>" from the library, a site path, or an https URL.
  mediaUrl: z.string().default(""),
  mediaType: z.enum(["video", "image"]).optional(),
  mediaName: z.string().optional(),
};
const crop = {
  cropX: z.number().min(0).max(1).default(0.5),
  cropY: z.number().min(0).max(1).default(0.5),
  cropZoom: z.number().min(1).max(6).default(1),
};
// The printed halftone circle behind a cut-out.
export const halos = ["none", "gold", "red", "lime", "blue", "pink", "white"] as const;
export const looks = ["none", "bw", "sepia", "green", "faded", "punchy"] as const;

export const layerSchema = z.discriminatedUnion("kind", [
  z.object({
    ...layerBase,
    ...media,
    ...crop,
    kind: z.literal("image"),
    aspect: z.number().min(0.05).max(20).default(1), // width / height
    style: z.enum(["plain", "print", "polaroid", "torn", "circle", "frame"]).default("plain"),
    look: z.enum(looks).default("none"),
    shadow: z.boolean().default(true),
    flip: z.boolean().default(false),
    muted: z.boolean().default(true),
    startFromSeconds: z.number().min(0).default(0),
    originalUrl: z.string().optional(), // the picture before its background was removed
    halo: z.enum(halos).default("none"),
    sparks: z.boolean().default(false), // three quick strokes beside it, in the halo's colour
  }),
  z.object({
    ...layerBase,
    kind: z.literal("text"),
    text: z.string().default("Text"),
    font: z.enum(["display", "text", "hand", ...fontPairIds]).default("display"),
    size: z.number().min(0.01).max(0.6).default(0.08), // fraction of the frame's shorter side
    color: themed,
    fill: z.enum(["none", "label", "highlight", "tape", "outline"]).default("none"),
    fillColor: themed,
    align: z.enum(["left", "center", "right"]).default("center"),
  }),
  z.object({
    ...layerBase,
    kind: z.literal("mark"),
    shape: z.enum(marks).default("circle"),
    aspect: z.number().min(0.05).max(20).default(1.6),
    color: themed,
    thickness: z.number().min(1).max(40).default(10),
  }),
  z.object({
    ...layerBase,
    kind: z.literal("icon"),
    icon: z.enum(iconNames).default("star"),
    badge: z.boolean().default(true),
    color: themed,
  }),
  z.object({
    ...layerBase,
    kind: z.literal("host"), // the author as a cartoon, on top of any scene
    pose: z.enum(poses).default("explain"),
    flip: z.boolean().default(false),
  }),
]);

const base = {
  id: z.string().default(""), // parseStoryboard fills in missing or repeated ids
  durationInSeconds: z.number().min(1).max(120),
  narrationText: z.string().default(""),
  // This scene's own recording, in place of one voiceover for the whole episode.
  voiceUrl: z.string().optional(),
  voiceSeconds: z.number().min(0).optional(),
  // Where in the recording somebody is talking, so captions wait in the pauses.
  speech: z.array(z.tuple([z.number().min(0), z.number().min(0)])).max(600).optional(),
  // Set when the recording was made by the narrator: what it was made from, so
  // that changed words can be told from finished ones.
  voiceBy: z.string().optional(),
  reader: z.enum(readerIds).optional(), // somebody else reads this scene
  // Camera moves: at a moment it glides to a point (0..1 across and down) and closes in.
  shots: z.array(z.object({ at: z.number().min(0).max(120).default(0), x: z.number().min(0).max(1).default(0.5), y: z.number().min(0).max(1).default(0.5), zoom: z.number().min(1).max(5).default(1.8), glide: z.number().min(0.05).max(20).default(0.9) })).max(20).default([]),
  score: z.enum(["keep", "none", ...trackIds]).default("keep"), // the music from this scene on
  hushAt: when, // the big line: the music stops just before it
  audience: z.enum(["all", "class"]).default("all"), // "class" scenes are only in the classroom version
  transition: z.enum(transitions).optional(), // how the scene arrives; left out: the episode's choice
  effects: z.array(z.enum(effects)).default([]),
  // Beside the pictures (strips.ts), in seconds from the start of the scene.
  captions: z.array(z.object({ id: z.string(), at: z.number().min(0), to: z.number().min(0), text: z.string().max(400).default("") })).max(1500).default([]), // the author's own, in place of the narration's words
  markers: z.array(z.object({ id: z.string(), at: z.number().min(0), name: z.string().max(60).default("") })).max(60).default([]),
  sounds: z.array(z.object({ id: z.string(), url: z.string(), name: z.string().default("Sound"), at: z.number().min(0), seconds: z.number().min(0.05).max(3600).default(2), skip: z.number().min(0).default(0), volume: z.number().min(0).max(2).default(0.8), fadeIn: z.number().min(0).max(30).default(0), fadeOut: z.number().min(0).max(30).default(0) })).max(40).default([]),
  layers: z.array(layerSchema).default([]),
};

// A date as one number: 1941 is a year, a fraction of it the month and day
// (dates.ts reads and writes them). Below 0: BCE.
const year = z.number().min(-5000).max(2101).optional();

export const pinSchema = z.object({
  label: z.string().default(""),
  coords: lonLat,
  color: themed,
  style: z.enum(["dot", "flag", "city", "burst"]).default("dot"),
  year, // it appears when the clock on the map gets there
  at: when,
});

export const routeSchema = z.object({
  from: lonLat,
  to: lonLat,
  label: z.string().optional(),
  color: themed,
  style: z.enum(["solid", "dashed", "army"]).default("solid"),
  arrow: z.boolean().default(true),
  bend: z.number().min(-1).max(1).default(0.22),
  via: z.array(lonLat).max(24).default([]), // stops on the way: it halts at each
  smooth: z.boolean().optional(), // those are only turns in the way: one easy curve past them, no halts
  takes: z.number().min(0.2).max(60).optional(), // seconds from start to end
  left: z.number().min(0.03).max(1).optional(), // an army: the share of it that arrives, drawn as its width
  traveller: z.enum(["none", "ship", "train", "plane", "truck", "coins", "wheat", "swords", "scroll"]).default("none"),
  year,
  at: when,
});

// Solid; striped; an open outline; crossed by rival claims; a pale land that
// pays tribute; or known only roughly.
export const areaStyles = ["held", "occupied", "claimed", "disputed", "vassal", "uncertain"] as const;

// A front line: where two armies met, and how it moved. The teeth point at
// whoever is being pushed back.
export const frontSchema = z.object({
  label: z.string().default(""),
  color: themed,
  points: z.array(lonLat).min(2).max(80),
  year,
  steps: z.array(z.object({ year, at: when, points: z.array(lonLat).min(2).max(80) })).max(24).default([]),
  flip: z.boolean().default(false), // the teeth on the other side
  ground: z.boolean().default(true), // the ground it has crossed since the start is marked
  at: when,
  until: when,
});

// Land that somebody held. It is made of real provinces by name ("Virginia,
// United States of America", or a whole "France"), or drawn by hand as a ring
// of points that the coast trims. It can change in dated steps.
const lands = z.array(z.string().max(120)).max(600).default([]);
export const areaSchema = z.object({
  label: z.string().default(""),
  color: themed,
  lands,
  points: z.array(lonLat).max(80).default([]),
  year, // when it looked like this: the clock on the map reads it
  steps: z.array(z.object({ year, at: when, add: lands, drop: lands })).max(24).default([]),
  style: z.enum(areaStyles).default("held"),
  overSea: z.boolean().default(false),
  at: when,
  until: when, // when it is lost; left out: until the scene ends
  source: z.string().max(200).default(""), // the atlas or book its borders come from
});

export const cutSchema = z.object({ line: z.array(lonLat).min(2).max(80), lands: z.array(z.string().max(120)).max(600).optional() });

export const mapSceneSchema = z.object({
  ...base,
  type: z.literal("map"),
  projection: z.enum(["naturalEarth1", "orthographic", "mercator"]).default("naturalEarth1"),
  focusCoords: lonLat,
  zoom: z.number().min(0.5).max(40).default(3),
  camera: z.enum(["fly", "push", "still", "follow"]).default("fly"), // "follow" keeps the territories in frame as they change
  pins: z.array(pinSchema).default([]),
  routes: z.array(routeSchema).default([]),
  areas: z.array(areaSchema).max(24).default([]),
  fronts: z.array(frontSchema).max(8).default([]),
  cuts: z.array(cutSchema).max(24).default([]), // provinces divided along a line, in order
  oldBorder: z.boolean().default(false), // after a change, the border that was stays on as a broken line for a while
  oneHolder: z.boolean().default(false), // what one territory wins, another loses in the same moment
  clock: z.boolean().default(true), // the year on the map, when its land has years
  water: z.boolean().default(false), // rivers and lakes
  relief: z.boolean().default(false), // mountains, as shade
  // Figures by land: as a tint in even bands, or as circles by size.
  figures: z.object({
    items: z.array(z.object({ land: z.string().max(120), value: z.number() })).max(250),
    as: z.enum(["tint", "circles"]).default("tint"),
    label: z.string().default(""), // what is counted, and when
    unit: z.string().max(8).default(""), // "%", "$"
    source: z.string().default(""),
    color: themed,
    at: when,
  }).optional(),
  // Country names as in Natural Earth, e.g. "Japan", "United Kingdom". Modern borders.
  highlights: z.array(z.object({ country: z.string(), color: themed, label: z.string().optional(), at: when, quiet: z.boolean().default(false) })).default([]), // quiet: only tinted, so that the story on top of it leads
  // The land carries today's borders. "auto" says so on a map of an older time; "none" leaves them off.
  borders: z.enum(["auto", "plain", "none"]).default("auto"),
  headline: z.string().optional(),
  subtitle: z.string().optional(),
});

export const framedClipSceneSchema = z.object({
  ...base,
  ...media,
  ...crop,
  type: z.literal("framedClip"),
  aspect: z.number().min(0.05).max(20).optional(), // of the picture; the frame is cut to suit
  startFromSeconds: z.number().min(0).default(0),
  speed: z.number().min(0.25).max(4).default(1),
  volume: z.number().min(0).max(1).default(1),
  muted: z.boolean().default(true),
  // "contain" never crops evidence; "cover" fills the window.
  fit: z.enum(["contain", "cover"]).default("contain"),
  move: z.enum(["in", "out", "left", "right", "still"]).default("in"),
  look: z.enum(looks).default("none"),
  frameStyle: z.enum(["evidenceCard", "fullBleed", "torn", "polaroid", "vintageTV", "newspaper"]).default("evidenceCard"),
  sourceLabel: z.string().default(""),
  caption: z.string().default(""),
  highlightQuote: z.string().optional(),
  // A part of a YouTube video, from startFromSeconds for the scene's length. Only its id is kept (tube.ts).
  tube: z.object({ id: z.string().regex(/^[\w-]{11}$/), title: z.string().max(200).default("") }).optional(),
});

export const dataCalloutSceneSchema = z.object({
  ...base,
  type: z.literal("dataCallout"),
  headline: z.string(),
  metric: z.union([z.string(), z.number().transform(String)]).optional(),
  sublabel: z.string().optional(),
  chartType: z.enum(["line", "bar"]).default("line"),
  chartPoints: z.array(z.number()).optional(),
  chartNames: z.array(z.union([z.string(), z.number().transform(String)])).optional(), // under each point or bar
  // Shown under the chart. Say where the numbers come from, or that they are illustrative.
  chartLabel: z.string().optional(),
  bulletPoints: z.array(z.string()).optional(),
  bulletTimes: z.array(z.number().min(0).max(120)).optional(),
  metricAt: when,
  accentColor: themed,
});

export const titleSceneSchema = z.object({
  ...base,
  ...media,
  type: z.literal("title"),
  kicker: z.string().optional(),
  title: z.string().default("Title"), // *stars* around words colour them
  subtitle: z.string().optional(),
  align: z.enum(["left", "center"]).default("left"),
  backdrop: z.enum(["contours", "map", "picture"]).default("map"),
  globe: lonLat.optional(), // what the globe turns to; left out: the story's first map
});

export const quoteSceneSchema = z.object({
  ...base,
  ...media,
  type: z.literal("quote"),
  quote: z.string().default(""), // *stars* around words highlight them
  speaker: z.string().default(""),
  role: z.string().optional(),
});

export const timelineSceneSchema = z.object({
  ...base,
  type: z.literal("timeline"),
  headline: z.string().optional(),
  events: z.array(z.object({ date: z.union([z.string(), z.number().transform(String)]), label: z.string().default(""), mediaUrl: z.string().optional(), at: when })).min(1).max(12),
});

const side = z.object({ ...media, label: z.string().default(""), value: z.union([z.string(), z.number().transform(String)]).optional(), note: z.string().optional(), at: when });
// How two sides are set against each other.
export const versusLayouts = ["split", "pair", "scale", "bars", "tape", "myth", "reveal", "accounts"] as const;
export const versusSceneSchema = z.object({
  ...base,
  type: z.literal("versus"),
  layout: z.enum(versusLayouts).default("split"),
  headline: z.string().optional(),
  left: side,
  right: side,
  winner: z.enum(["none", "left", "right"]).default("none"),
  verdict: z.string().default(""), // two accounts: what can be said for sure
  turnAt: when, // the myth is struck out, the scale tips, the loser fades
  // For the tale of the tape: what is compared, and each side's answer.
  rows: z.array(z.object({ label: z.string().default(""), left: z.union([z.string(), z.number().transform(String)]).default(""), right: z.union([z.string(), z.number().transform(String)]).default(""), at: when })).max(5).default([]),
});

// A letter, a treaty, a front page: read line by line.
export const documentSceneSchema = z.object({
  ...base,
  ...media,
  type: z.literal("document"),
  aspect: z.number().min(0.2).max(5).default(0.77),
  caption: z.string().default(""),
  sourceLabel: z.string().default(""),
  // Marked lines, as fractions of the page: the words as written, and in plain English.
  spots: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0.01).max(1), h: z.number().min(0.005).max(1), words: z.string().default(""), plain: z.string().default(""), at: when })).max(8).default([]),
});

// A battle from above. Places are fractions of the field; 0 degrees faces up.
export const unitKinds = ["foot", "horse", "guns", "tanks", "ships", "planes", "command"] as const;
// What a unit of ships sails in. Left out: what suits the soldiers' arms.
export const vessels = ["galley", "warship", "steamer", "junk", "carrier", "destroyer"] as const;
export const groundKinds = ["river", "road", "wall", "hill", "wood", "town", "marsh", "sea", "island", "chain"] as const;
export const soils = ["grass", "dry", "desert", "snow", "mud"] as const;
export const lights = ["day", "dawn", "dusk", "night", "storm"] as const;
const across = z.number().min(-0.5).max(1.5), men = z.number().min(0).max(1e8).optional(), degrees = z.number().min(-360).max(720);
export const battleSceneSchema = z.object({
  ...base,
  ...media, // an old map of the field, to trace over
  type: z.literal("battle"),
  mapShown: z.number().min(0).max(1).default(0.5), // how strongly that map shows in the video
  look: z.enum(["model", "flat"]).default("model"), // a scale model with light and shadow, or a drawing on paper
  light: z.enum(lights).default("day"),
  soil: z.enum(soils).default("grass"), // what the model stands on
  troops: z.enum(["men", "blocks"]).default("men"), // little soldiers, or the map maker's blocks
  dress: z.enum(["shields", "muskets", "modern"]).default("shields"), // what they carry
  intro: z.string().default(""), // who is fighting and why, for somebody who has never heard of it
  outcome: z.string().default(""), // who won
  outcomeNote: z.string().default(""), // and what it cost, or changed
  outcomeAt: when,
  headline: z.string().optional(),
  opens: z.string().default(""), // the date or hour at which it begins
  place: z.string().default(""),
  coords: lonLat.optional(), // given: the camera comes down to the field from the map
  back: z.boolean().default(false), // and goes back up at the end
  sides: z.array(z.object({ name: z.string().default(""), note: z.string().default(""), color: themed })).min(1).max(4).default([{ name: "", note: "" }, { name: "", note: "" }]),
  units: z.array(z.object({
    id: z.string().min(1), side: z.number().int().min(0).max(3).default(0), kind: z.enum(unitKinds).default("foot"),
    name: z.string().default(""), commander: z.string().default(""), men,
    x: across, y: across, angle: degrees.default(0), w: z.number().min(0.02).max(0.6).default(0.12),
    vessel: z.enum(vessels).optional(),
    sure: z.boolean().default(true), // false: nobody knows exactly where, and it is drawn so
    enters: z.number().int().min(0).max(12).default(0), // the phase in which it arrives; 0: there from the start
  })).max(40).default([]),
  phases: z.array(z.object({
    time: z.string().default(""), title: z.string().default(""), at: when,
    moves: z.array(z.object({ unit: z.string(), x: across, y: across, angle: degrees.optional(), men, bend: z.number().min(-1).max(1).default(0), status: z.enum(["stands", "fights", "breaks", "gone"]).default("stands") })).max(40).default([]),
    light: z.enum(lights).optional(), // the hour has changed
    focus: z.array(z.string()).max(40).default([]), // the turning point: the others step back
  })).max(12).default([]),
  ground: z.array(z.object({ kind: z.enum(groundKinds), label: z.string().default(""), points: z.array(z.tuple([across, across])).min(2).max(80) })).max(40).default([]),
  source: z.string().default(""),
});

// An empty stage for collages: only its layers.
export const canvasSceneSchema = z.object({
  ...base,
  ...media,
  type: z.literal("canvas"),
  backdrop: z.enum(["contours", "map", "picture", "paper"]).default("contours"),
});

// A screen appears, the camera goes into it, and the clip plays from inside.
export const diveSceneSchema = z.object({
  ...base,
  ...media,
  ...crop,
  type: z.literal("dive"),
  screen: z.enum(["tv", "computer", "cinema", "painting"]).default("tv"),
  diveAt: z.number().min(0.6).max(20).default(1.6), // seconds before the camera goes in
  ending: z.enum(["stay", "back", "off"]).default("stay"), // stay inside, pull back out, or switch the set off
  startFromSeconds: z.number().min(0).default(0),
  speed: z.number().min(0.25).max(4).default(1),
  volume: z.number().min(0).max(1).default(1),
  muted: z.boolean().default(true),
  look: z.enum(looks).default("none"),
  fit: z.enum(["cover", "contain"]).default("cover"), // "contain" shows all of the clip, on a soft copy of itself
  overlay: z.boolean().default(true), // scan lines, curved glass or film dirt over the clip
  label: z.string().default(""), // on the screen: a channel, a date
  caption: z.string().default(""),
  sourceLabel: z.string().default(""),
});

// Several pictures or clips in one scene.
export const photosSceneSchema = z.object({
  ...base,
  type: z.literal("photos"),
  layout: z.enum(["pile", "board", "reel"]).default("pile"),
  headline: z.string().optional(),
  items: z.array(z.object({ ...media, aspect: z.number().min(0.2).max(5).default(1.33), caption: z.string().default(""), credit: z.string().optional(), at: when })).max(12).default([]),
});

// Who made it, and where everything came from.
export const creditsSceneSchema = z.object({
  ...base,
  type: z.literal("credits"),
  headline: z.string().default("Made by"),
  people: z.array(z.object({ role: z.string().default(""), name: z.string().default("") })).max(6).default([]),
  sourcesTitle: z.string().default("Sources and pictures"),
  sources: z.array(z.string()).max(24).default([]),
});

// Real things on a table: cut up, stacked, handed on, weighed, fought over.
export const playSceneSchema = z.object({ ...base, type: z.literal("play"), ...playFields });
export const tabletopSceneSchema = z.object({ ...base, type: z.literal("tabletop"), ...tabletopFields });

// Stop and think: a question, time to answer it, and (perhaps) the answer.
export const questionSceneSchema = z.object({
  ...base,
  audience: z.enum(["all", "class"]).default("class"),
  type: z.literal("question"),
  kicker: z.string().default("Stop and think"),
  question: z.string().default(""),
  choices: z.array(z.string()).max(4).default([]),
  answer: z.string().default(""), // shown when the time is up; one of the choices, or a sentence
});

const econSceneSchema = z.object({ ...base, type: z.literal("econ"), ...econSceneFields });

export const sceneSchema = z.discriminatedUnion("type", [
  mapSceneSchema, framedClipSceneSchema, dataCalloutSceneSchema, titleSceneSchema, quoteSceneSchema, timelineSceneSchema, versusSceneSchema, canvasSceneSchema, diveSceneSchema, photosSceneSchema, creditsSceneSchema, questionSceneSchema, documentSceneSchema, battleSceneSchema, econSceneSchema, tabletopSceneSchema, playSceneSchema,
]);

export const aspects = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080] } as const;

// A look taken from a picture (look.ts). It stands in for the theme's colours.
export const ownLookSchema = z.object({
  name: z.string().default("Your look"),
  bg: color, contour: color, ocean: color, waterline: color, land: color, landSide: color, border: color, highlight: color,
  ink: color, muted: color, accent: color, onAccent: color, alert: color, card: color, onCard: color, cardMuted: color,
});
export type OwnLook = z.infer<typeof ownLookSchema>;

export const metaSchema = z.object({
  title: z.string().default("Untitled episode"),
  fps: z.number().int().min(12).max(60).default(30),
  width: z.number().int().min(320).max(3840).default(1920),
  height: z.number().int().min(320).max(3840).default(1080),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  theme: z.enum(themeIds).default("atlas"),
  own: ownLookSchema.optional(),
  table: z.enum(["auto", ...lookIds]).default("auto"), // how the tabletop scenes are made; auto suits the theme
  accent: themed, // the owner's own accent colour
  fonts: z.enum(fontPairIds).default("chunky"),
  grain: z.boolean().default(true),
  transition: z.enum(transitions).default("auto"),
  soundEffects: z.boolean().default(true),
  // The narrator: a voice made in this browser, for anything not recorded.
  narrator: z.object({
    voice: z.enum(readerIds).default("heart"),
    blend: z.enum(readerIds).optional(), // a second voice mixed in
    mix: z.number().min(0).max(1).default(0.35), // how much of it
    pace: z.number().min(0.7).max(1.3).default(1),
    rest: z.number().min(0.4).max(2).default(1), // the length of the pauses
  }).prefault({}),
  sayAs: z.array(z.object({ word: z.string(), say: z.string() })).max(120).default([]),
  voiceoverUrl: z.string().optional(),
  voiceoverName: z.string().optional(),
  score: z.enum(["none", ...trackIds]).default("none"), // the studio's own music
  musicUrl: z.string().optional(), // or the owner's, which comes first
  musicName: z.string().optional(),
  musicVolume: z.number().min(0).max(1).default(0.35),
  // How loud each kind of sound is, 1 as recorded, and how the music starts and ends.
  mix: z.object({ voice: z.number().min(0).max(2).default(1), effects: z.number().min(0).max(2).default(1), musicIn: z.number().min(0).max(20).default(0.5), musicOut: z.number().min(0).max(20).default(1.2) }).prefault({}),
  duckMusic: z.boolean().default(true), // quieter while someone speaks
  watermark: z.string().optional(),
  host: hostSchema.optional(), // the author as a cartoon; left out, nobody stands in the picture
  captions: z.enum(["pop", "bold", "loud", "bar", "off"]).default("pop"),
  showCaptions: z.boolean().default(true), // older episodes; false turns captions off
});

// What the film is going to be, and how far along it is (path.ts reads it).
export const planSchema = z.object({
  topic: z.string().max(300).default(""),
  minutes: z.number().min(0.25).max(30).default(4),
  subject: z.enum(["history", "money"]).default("history"),
  at: z.enum(["learn", "tell", "choose", "build"]).default("learn"), // the last of these that the author has reached
  acted: z.boolean().default(false), // a short story played by characters, instead of a film of maps and pictures
  shape: z.enum(["auto", "rule", "you", "inside", "follow", "lesson"]).default("auto"), // how such a story is told
  way: z.enum(["quick", "tell"]).default("tell"), // quick: a chatbot writes the whole film; tell: the author does, step by step
  know: z.string().max(20000).default(""), // what they knew before they read anything
  telling: z.string().max(60000).default(""), // the story in their own words, before there were scenes
});
// Where the film went, once it was sent. `id` is the place's own name for it.
export const sentSchema = z.object({
  to: z.enum(["youtube", "tiktok", "instagram", "elsewhere"]),
  cut: z.enum(["film", "short"]).default("film"),
  id: z.string().default(""),
  url: z.string().default(""),
  when: z.number().default(0),
  // The scenes as they were when it went out, with their lengths: later the
  // film can change, and a graph of who stayed still finds its scenes.
  cuts: z.array(z.tuple([z.string(), z.number()])).max(400).default([]),
});
// What is written next to the film where it is published. The author's words.
export const postSchema = z.object({
  title: z.string().max(100).default(""),
  about: z.string().max(4000).default(""),
  tags: z.array(z.string().max(60)).max(30).default([]),
  short: z.string().max(2000).default(""), // the caption of the short cut
  who: z.enum(["public", "unlisted", "private"]).default("public"),
  kids: z.boolean().default(false), // YouTube asks everybody
  cut: z.array(z.string()).max(400).default([]), // the scenes in the tall short; none: the ones the studio would pick
  chapters: z.boolean().default(true), // a line for each chapter under the video
  // The picture people see before they press play: a moment of the film, a few
  // words of the author's, and the author.
  thumb: z.object({
    at: z.number().min(0).max(7200).optional(), // seconds into the film; left out: a full moment near the start
    words: z.string().max(60).default(""),
    side: z.enum(["left", "right"]).default("left"), // where the words are; the author stands across from them
    you: z.enum(["none", ...poses]).default("wow"),
  }).prefault({}),
});

export const storyboardSchema = z.object({
  meta: metaSchema.prefault({}),
  plan: planSchema.optional(),
  post: postSchema.optional(),
  sent: z.array(sentSchema).max(40).default([]),
  econ: econSchema.optional(), // the numbers the economics scenes share
  scenes: z.array(sceneSchema).min(1, "An episode needs at least one scene"),
});

export type Pin = z.infer<typeof pinSchema>;
export type Route = z.infer<typeof routeSchema>;
export type Layer = z.infer<typeof layerSchema>;
export type LayerKind = Layer["kind"];
export type LayerOf<K extends LayerKind> = Extract<Layer, { kind: K }>;
export type Scene = z.infer<typeof sceneSchema>;
export type SceneType = Scene["type"];
export type SceneOf<T extends SceneType> = Extract<Scene, { type: T }>;
export type MapScene = SceneOf<"map">;
export type FramedClipScene = SceneOf<"framedClip">;
export type DataCalloutScene = SceneOf<"dataCallout">;
export type Meta = z.infer<typeof metaSchema>;
export type Plan = z.infer<typeof planSchema>;
export type Post = z.infer<typeof postSchema>;
export type Sent = z.infer<typeof sentSchema>;
// `sent` may be missing from a storyboard that was put together in code.
export type Storyboard = Omit<z.infer<typeof storyboardSchema>, "sent"> & { sent?: Sent[] };
export type VersusLayout = (typeof versusLayouts)[number];
export type Halo = (typeof halos)[number];
export type Front = z.infer<typeof frontSchema>;
export type Area = z.infer<typeof areaSchema>;
export type Shot = Scene["shots"][number];
export type Look = (typeof looks)[number];
export type Effect = (typeof effects)[number];
export type Transition = (typeof transitions)[number];

export type ParseResult = { ok: true; storyboard: Storyboard } | { ok: false; errors: string[] };

// Validate unknown JSON (pasted, imported or from localStorage). Defaults are
// filled in, and dimensions always follow the aspect ratio.
export function parseStoryboard(input: unknown): ParseResult {
  const res = storyboardSchema.safeParse(input);
  if (!res.success)
    return {
      ok: false,
      errors: res.error.issues.slice(0, 8).map((i) => (i.path.length ? i.path.join(".") + ": " : "") + i.message),
    };
  const scenes = uniqueIds(res.data.scenes, "scene").map((s) => ({ ...s, layers: uniqueIds(s.layers, "layer"), ...(s.type === "econ" ? { objects: uniqueIds(s.objects, "object") } : {}) }) as Scene);
  const meta = { ...res.data.meta, captions: res.data.meta.showCaptions ? res.data.meta.captions : ("off" as const), showCaptions: true };
  const { plan, post, sent, econ } = res.data;
  return { ok: true, storyboard: withAspect({ meta, ...(plan ? { plan } : {}), ...(post ? { post } : {}), ...(sent.length ? { sent } : {}), ...(econ ? { econ } : {}), scenes }, meta.aspectRatio) };
}

// An episode saved by an earlier version of the studio lacks the fields added
// since. Everything read back from the browser comes through here. If a part
// of it cannot be read, the rest is still brought up to date.
export function upToDate(old: Storyboard): Storyboard {
  const res = parseStoryboard(old);
  if (res.ok) return res.storyboard;
  return { ...old, scenes: old.scenes.map((s) => { const one = sceneSchema.safeParse(s); return one.success ? one.data : s; }) };
}

function uniqueIds<T extends { id: string }>(list: T[], name: string): T[] {
  const used = new Set<string>();
  return list.map((x, i) => {
    let id = x.id || `${name}-${i + 1}`;
    while (used.has(id)) id += "-b";
    used.add(id);
    return { ...x, id };
  });
}

// LLMs often wrap JSON in a code fence, with a sentence before or after it.
export function readStoryboard(text: string): ParseResult {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  try {
    return parseStoryboard(JSON.parse(fenced ? fenced[1] : text));
  } catch (e) {
    return { ok: false, errors: ["Not valid JSON: " + (e as Error).message] };
  }
}

export function withAspect(sb: Storyboard, aspectRatio: Meta["aspectRatio"]): Storyboard {
  const [width, height] = aspects[aspectRatio];
  return { ...sb, meta: { ...sb.meta, aspectRatio, width, height } };
}

export const sceneFrames = (s: Scene, fps: number) => Math.max(1, Math.round(s.durationInSeconds * fps));
export const totalFrames = (sb: Storyboard) => sb.scenes.reduce((n, s) => n + sceneFrames(s, sb.meta.fps), 0);
// First frame of every scene.
export function sceneStarts(sb: Storyboard): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const s of sb.scenes) {
    starts.push(at);
    at += sceneFrames(s, sb.meta.fps);
  }
  return starts;
}

export const newId = (name: string) => `${name}-${Math.random().toString(36).slice(2, 9)}`;

const starters: Record<SceneType, object> = {
  title: { durationInSeconds: 4, title: "Your *big* title", kicker: "Chapter one" },
  map: { durationInSeconds: 6, focusCoords: [15, 25], zoom: 1.4, headline: "Where it happened", water: true, relief: true, oneHolder: true, oldBorder: true },
  framedClip: { durationInSeconds: 6 },
  dataCallout: { durationInSeconds: 6, headline: "The number that matters", metric: "100" },
  quote: { durationInSeconds: 6, quote: "Type the quote, and star the *words that matter*.", speaker: "Who said it" },
  timeline: { durationInSeconds: 8, headline: "How it unfolded", events: [{ date: "1700", label: "First event" }, { date: "1750", label: "Second event" }, { date: "1800", label: "Third event" }] },
  versus: { durationInSeconds: 6, layout: "pair", left: { label: "This side" }, right: { label: "That side" } },
  canvas: { durationInSeconds: 6 },
  dive: { durationInSeconds: 9, label: "CH 3" },
  photos: { durationInSeconds: 8 },
  document: { durationInSeconds: 8 },
  battle: { durationInSeconds: 12, headline: "The battle", sides: [{ name: "Attackers" }, { name: "Defenders" }] },
  econ: { durationInSeconds: 6 },
  tabletop: { durationInSeconds: 8, act: "split", thing: "burger", headline: "Where does the money *go?*", invented: true, parts: [{ label: "Ingredients", amount: 4.5 }, { label: "Labor", amount: 4.5 }, { label: "Rent", amount: 2.1 }, { label: "Other costs", amount: 2.4 }, { label: "Profit", amount: 1.5, keep: true }] },
  play: { durationInSeconds: 6, cast: [{ name: "Ada", about: "young inventor, red dress", top: "#C93A32", robe: true, cut: "bun" }, { name: "Tom", about: "merchant, green coat, top hat", top: "#3E5C4A", hat: "top" }], cuts: [{ line: "Ada shows Tom a letter", acts: [{ who: "Ada", does: "show", to: "Tom", thing: "letter" }, { who: "Tom", does: "stand" }] }, { line: "Tom is shocked | close", frame: "close", acts: [{ who: "Tom", does: "gasp" }] }] },
  question: { durationInSeconds: 14, question: "What do *you* think happened next?" },
  credits: { durationInSeconds: 5, people: [{ role: "Researched, written and told by", name: "" }] },
};
export const blankScene = (type: SceneType, more: object = {}): Scene => sceneSchema.parse({ id: newId(type), type, ...starters[type], ...more });
export const newLayer = (kind: LayerKind, more: object = {}): Layer => layerSchema.parse({ id: newId(kind), kind, ...more });
