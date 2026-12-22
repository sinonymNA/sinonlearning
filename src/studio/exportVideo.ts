// Renders the episode to a video file inside this tab (WebCodecs).
import { canRenderMediaOnWeb, renderMediaOnWeb, renderStillOnWeb } from "@remotion/web-renderer";
import type { WebRendererContainer, WebRendererVideoCodec } from "@remotion/web-renderer";
import { VideoComposition } from "./VideoComposition";
import { totalFrames, type Storyboard } from "./schema";
import { hasMusic } from "./music";
import { fontPairs, type FontPairId } from "./themes";

export type Format = { container: WebRendererContainer & ("mp4" | "webm"); videoCodec: WebRendererVideoCodec; name: string };
export type Support = { format: Format | null; problems: string[] };

// H.264 MP4 plays everywhere, so it comes first. Some browsers cannot encode
// it (Firefox on some systems, open-source Chromium builds), so there are others.
const formats: Format[] = [
  { container: "mp4", videoCodec: "h264", name: "MP4 (H.264)" },
  { container: "mp4", videoCodec: "vp9", name: "MP4 (VP9)" },
  { container: "mp4", videoCodec: "av1", name: "MP4 (AV1)" },
  { container: "webm", videoCodec: "vp9", name: "WebM (VP9)" },
  { container: "webm", videoCodec: "vp8", name: "WebM (VP8)" },
];

export const hasSound = ({ meta, scenes }: Storyboard) =>
  meta.soundEffects || !!meta.voiceoverUrl || hasMusic({ meta, scenes }) ||
  scenes.some((s) => !!s.voiceUrl || ((s.type === "framedClip" || s.type === "dive") && s.mediaType === "video" && !s.muted) || s.layers.some((l) => l.kind === "image" && l.mediaType === "video" && !l.muted));

export async function checkSupport(width: number, height: number, scale: number, muted: boolean): Promise<Support> {
  const problems = new Set<string>();
  for (const format of formats) {
    const { container, videoCodec } = format;
    const res = await canRenderMediaOnWeb({ container, videoCodec, width, height, scale, muted, videoBitrate: "high" });
    if (res.canRender) return { format, problems: [] };
    res.issues.filter((i) => i.severity === "error").forEach((i) => problems.add(i.message));
  }
  return { format: null, problems: [...problems] };
}

// Remotion asks for a licence key: "free-license" for those its free licence
// covers, or a company key. Unset only logs a console warning. See STORY_STUDIO.md.
const licenseKey = process.env.NEXT_PUBLIC_REMOTION_LICENSE_KEY || null;

// The page only downloads a font once something on screen uses it, and an
// export must not start with a stand-in.
// Only the faces this episode uses are fetched.
export const loadStudioFonts = ({ meta, scenes }: Storyboard) => {
  const used = new Set(['400 40px "Studio Hand"', '400 40px "Studio Abril"', '400 40px "Studio Press"', '400 40px "Studio Anton"', '600 40px "Studio Hanken"']);
  const add = (id: FontPairId) => {
    const { display, weight, text } = fontPairs[id];
    used.add(`${weight} 40px ${display.split(",")[0]}`).add(`600 40px ${text.split(",")[0]}`).add(`800 40px ${text.split(",")[0]}`);
  };
  add(meta.fonts);
  for (const s of scenes) for (const l of s.layers) if (l.kind === "text" && l.font !== "display" && l.font !== "text" && l.font !== "hand") add(l.font);
  return Promise.allSettled([...used].flatMap((font) => ["Aa1", "ōé"].map((sample) => document.fonts.load(font, sample))));
};

const compositionOf = (storyboard: Storyboard) => ({
  id: "sinon-story",
  component: VideoComposition,
  fps: storyboard.meta.fps,
  width: storyboard.meta.width,
  height: storyboard.meta.height,
  durationInFrames: totalFrames(storyboard),
  defaultProps: { storyboard },
});

// One frame as a picture, for the video's thumbnail. Captions stay off it.
export async function exportStill(sb: Storyboard, frame: number): Promise<Blob> {
  await loadStudioFonts(sb);
  const storyboard: Storyboard = { ...sb, meta: { ...sb.meta, captions: "off" } };
  const still = await renderStillOnWeb({ composition: compositionOf(storyboard), inputProps: { storyboard }, frame, scale: 1, licenseKey });
  return still.blob({ format: "png" });
}

export async function exportVideo(
  storyboard: Storyboard,
  { format, scale, signal, onProgress }: { format: Format; scale: number; signal: AbortSignal; onProgress: (p: number) => void },
): Promise<Blob> {
  await loadStudioFonts(storyboard);
  const { getBlob } = await renderMediaOnWeb({
    composition: compositionOf(storyboard),
    inputProps: { storyboard },
    container: format.container,
    videoCodec: format.videoCodec,
    videoBitrate: "high",
    muted: !hasSound(storyboard),
    scale,
    signal,
    licenseKey,
    onProgress: (p) => onProgress(p.progress),
  });
  return getBlob();
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const slug = (title: string) =>
  title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "episode";
