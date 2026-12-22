// Sinon Story Studio storyboard schema. One JSON document describes a whole
// episode, so a script written by hand or by an LLM can be pasted straight
// into the JSON tab. The zod schema is the single source of truth: types are
// inferred from it and every edit is validated through it.
import { z } from "zod";

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const color = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Use a hex colour like #F59E0B");

export const palette = {
  ocean: "#0F172A",
  landDark: "#1E293B",
  landParchment: "#E5DEC9",
  border: "#334155",
  gold: "#F59E0B",
  crimson: "#EF4444",
  ink: "#F8FAFC",
  muted: "#94A3B8",
} as const;

const base = {
  id: z.string().default(""), // parseStoryboard fills in missing or repeated ids
  durationInSeconds: z.number().min(1).max(120),
  narrationText: z.string().default(""),
};

export const pinSchema = z.object({
  label: z.string(),
  coords: lonLat,
  color: color.default(palette.gold),
});

export const routeSchema = z.object({
  from: lonLat,
  to: lonLat,
  label: z.string().optional(),
  color: color.default(palette.gold),
});

export const mapSceneSchema = z.object({
  ...base,
  type: z.literal("map"),
  projection: z.enum(["naturalEarth1", "orthographic", "mercator"]).default("naturalEarth1"),
  focusCoords: lonLat,
  zoom: z.number().min(0.5).max(40).default(3),
  pins: z.array(pinSchema).default([]),
  routes: z.array(routeSchema).default([]),
  headline: z.string().optional(),
  subtitle: z.string().optional(),
});

export const framedClipSceneSchema = z.object({
  ...base,
  type: z.literal("framedClip"),
  // A blob: URL from an upload, a site path or an https URL. Empty shows a
  // placeholder card so a storyboard can be drafted before the clip exists.
  mediaUrl: z.string().default(""),
  // Blob URLs have no name or extension, so uploads record both.
  mediaType: z.enum(["video", "image"]).optional(),
  mediaName: z.string().optional(),
  startFromSeconds: z.number().min(0).default(0),
  // "contain" never crops evidence; "cover" fills the window.
  fit: z.enum(["contain", "cover"]).default("contain"),
  muted: z.boolean().default(true),
  frameStyle: z.enum(["evidenceCard", "vintageTV", "newspaper"]).default("evidenceCard"),
  sourceLabel: z.string().default(""),
  caption: z.string().default(""),
  highlightQuote: z.string().optional(),
});

export const dataCalloutSceneSchema = z.object({
  ...base,
  type: z.literal("dataCallout"),
  headline: z.string(),
  metric: z.union([z.string(), z.number().transform(String)]).optional(),
  sublabel: z.string().optional(),
  chartPoints: z.array(z.number()).optional(),
  // Shown under the chart. Say where the numbers come from, or that they are illustrative.
  chartLabel: z.string().optional(),
  bulletPoints: z.array(z.string()).optional(),
  accentColor: color.optional(),
});

export const sceneSchema = z.discriminatedUnion("type", [mapSceneSchema, framedClipSceneSchema, dataCalloutSceneSchema]);

export const metaSchema = z.object({
  title: z.string().default("Untitled episode"),
  fps: z.number().int().min(12).max(60).default(30),
  width: z.number().int().min(320).max(3840).default(1920),
  height: z.number().int().min(320).max(3840).default(1080),
  aspectRatio: z.enum(["16:9", "9:16"]).default("16:9"),
  voiceoverUrl: z.string().optional(),
  voiceoverName: z.string().optional(),
  // Land colour for every map in the episode.
  landStyle: z.enum(["charcoal", "parchment"]).default("charcoal"),
  // Burn the narration text in as subtitles (useful before a voiceover exists).
  showCaptions: z.boolean().default(true),
});

export const storyboardSchema = z.object({
  meta: metaSchema.prefault({}),
  scenes: z.array(sceneSchema).min(1, "An episode needs at least one scene"),
});

export type Pin = z.infer<typeof pinSchema>;
export type Route = z.infer<typeof routeSchema>;
export type MapScene = z.infer<typeof mapSceneSchema>;
export type FramedClipScene = z.infer<typeof framedClipSceneSchema>;
export type DataCalloutScene = z.infer<typeof dataCalloutSceneSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type SceneType = Scene["type"];
export type Meta = z.infer<typeof metaSchema>;
export type Storyboard = z.infer<typeof storyboardSchema>;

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
  const used = new Set<string>();
  const scenes = res.data.scenes.map((s, i) => {
    let id = s.id || `scene-${i + 1}`;
    while (used.has(id)) id += "-b";
    used.add(id);
    return { ...s, id };
  });
  return { ok: true, storyboard: withAspect({ ...res.data, scenes }, res.data.meta.aspectRatio) };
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
  const [width, height] = aspectRatio === "16:9" ? [1920, 1080] : [1080, 1920];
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

export function blankScene(type: SceneType): Scene {
  const id = `${type}-${Math.random().toString(36).slice(2, 8)}`;
  if (type === "map")
    return mapSceneSchema.parse({
      id,
      type,
      durationInSeconds: 6,
      narrationText: "",
      focusCoords: [0, 20],
      zoom: 1.2,
      headline: "New map",
    });
  if (type === "framedClip")
    return framedClipSceneSchema.parse({
      id,
      type,
      durationInSeconds: 6,
      sourceLabel: "Source",
      caption: "Describe what the viewer is seeing.",
    });
  return dataCalloutSceneSchema.parse({ id, type, durationInSeconds: 6, headline: "New callout", metric: "100" });
}

// Demo episode: the Dojima Rice Exchange, Osaka, 1730. The chart in scene 3
// is labelled illustrative on purpose; replace it with sourced figures.
export const demoStoryboard: Storyboard = storyboardSchema.parse({
  meta: {
    title: "Rice, Promises and the First Futures Market",
    fps: 30,
    width: 1920,
    height: 1080,
    aspectRatio: "16:9",
    landStyle: "charcoal",
    showCaptions: true,
  },
  scenes: [
    {
      id: "osaka-map",
      type: "map",
      durationInSeconds: 7,
      narrationText:
        "In Tokugawa Japan, samurai were paid in rice. Osaka, known as the nation's kitchen, is where that rice became money.",
      projection: "orthographic",
      focusCoords: [136.5, 35.2],
      zoom: 14,
      pins: [
        { label: "Osaka · Dojima", coords: [135.5, 34.69], color: "#F59E0B" },
        { label: "Edo", coords: [139.69, 35.69], color: "#F8FAFC" },
      ],
      routes: [{ from: [135.5, 34.69], to: [139.69, 35.69], label: "Goods and credit to Edo", color: "#F59E0B" }],
      headline: "Osaka, 1730",
      subtitle: "Where rice became money",
    },
    {
      id: "rice-tickets",
      type: "framedClip",
      durationInSeconds: 6,
      narrationText:
        "Merchants did not haul bales around. They traded rice tickets: paper promises for rice sitting in Osaka warehouses.",
      mediaUrl: "/studio/rice-ticket.svg",
      mediaType: "image",
      muted: true,
      frameStyle: "newspaper",
      sourceLabel: "Illustration: Sinon Learning",
      caption: "Rice tickets promised rice stored in Osaka warehouses.",
      highlightQuote: "A paper promise, traded like the rice itself.",
    },
    {
      id: "futures-callout",
      type: "dataCallout",
      durationInSeconds: 7,
      narrationText:
        "In 1730 the shogunate officially recognised trading at Dojima, including contracts for rice not yet delivered: an early futures market.",
      headline: "An early futures market",
      metric: "1730",
      sublabel: "The shogunate officially recognises the Dojima Rice Exchange",
      chartPoints: [42, 47, 44, 55, 51, 63, 58, 71, 66, 74],
      chartLabel: "Illustrative price swings, not historical data",
      bulletPoints: [
        "Traders bought and sold rice for future delivery",
        "Prices were set by open bidding on the floor",
        "A price could be locked in before the harvest arrived",
      ],
      accentColor: "#F59E0B",
    },
  ],
});
