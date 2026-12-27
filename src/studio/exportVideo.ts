// Renders the episode to a video file inside this tab (WebCodecs).
import { cutTimes, endOf } from "./play/stage";
import { table } from "./scenes/TabletopScene";
import { canRenderMediaOnWeb, renderMediaOnWeb, renderStillOnWeb } from "@remotion/web-renderer";
import type { WebRendererContainer, WebRendererVideoCodec } from "@remotion/web-renderer";
import { VideoComposition } from "./VideoComposition";
import { POSTER_FRAME, PosterComposition, posterSize } from "./Poster";
import { slidesOf } from "./formats";
import { ThumbComposition } from "./Thumb";
import { sceneStarts, totalFrames, type Post, type Storyboard } from "./schema";
import { hasMusic } from "./music";
import { fontPairs, type FontPairId } from "./themes";

// A slow computer may need a while to read a frame of a clip. The film waits for it.
const patient = { delayRenderTimeoutInMilliseconds: 120_000 };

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
  scenes.some((s) => !!s.voiceUrl || s.sounds.length > 0 || ((s.type === "framedClip" || s.type === "dive") && s.mediaType === "video" && !s.muted) || s.layers.some((l) => l.kind === "image" && l.mediaType === "video" && !l.muted));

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
  const still = await renderStillOnWeb({ ...patient, composition: compositionOf(storyboard), inputProps: { storyboard }, frame, scale: 1, licenseKey });
  return still.blob({ format: "png" });
}

// Every shot of an acted story in one picture, numbered, for somebody to look over.
export async function shotSheet(sb: Storyboard, tell: (i: number, n: number) => void): Promise<Blob> {
  await loadStudioFonts(sb);
  const storyboard: Storyboard = { ...sb, meta: { ...sb.meta, captions: "off" } }, { fps, width, height } = sb.meta, starts = sceneStarts(sb);
  const shots = sb.scenes.flatMap((s, i) => (s.type === "credits" || s.audience === "class" ? [] : s.type === "play" ? cutTimes(s).map((t, k) => ({ at: starts[i] + Math.floor((t + (endOf(s, k) - t) * 0.62) * fps), say: k ? "" : s.narrationText })) : [{ at: starts[i] + Math.floor(s.durationInSeconds * 0.7 * fps), say: s.narrationText }])).slice(0, 40);
  const across = width > height ? 4 : 6, w = width > height ? 420 : 270, h = Math.round((w * height) / width), foot = 86, c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = across * (w + 12) + 12; c.height = Math.ceil(shots.length / across) * (h + foot) + 12;
  g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, c.width, c.height); g.textBaseline = "top";
  const was = table.size; table.size = Math.min(1, (w / width) * 1.2); // no larger than it is shown
  try { for (const [i, s] of shots.entries()) {
    tell(i + 1, shots.length);
    const still = await renderStillOnWeb({ ...patient, composition: compositionOf(storyboard), inputProps: { storyboard }, frame: s.at, scale: w / width, licenseKey }), img = await createImageBitmap(await still.blob({ format: "png" })), x = 12 + (i % across) * (w + 12), y = 12 + Math.floor(i / across) * (h + foot);
    g.drawImage(img, x, y, w, h); img.close();
    g.fillStyle = "#111111"; g.font = "700 20px sans-serif"; g.fillText(String(i + 1), x, y + h + 5);
    g.font = "15px sans-serif"; let line = "", row = 0;
    for (const word of s.say.split(/\s+/)) { const next = line ? `${line} ${word}` : word; if (g.measureText(next).width > w - 30 && line) { if (row < 4) g.fillText(line, x + 30, y + h + 6 + row++ * 18); line = word; } else line = next; }
    if (row < 4) g.fillText(line, x + 30, y + h + 6 + row * 18);
  } } finally { table.size = was; }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("The picture could not be made."))), "image/jpeg", 0.86));
}

// The picture people see before they press play, 1280 by 720 for a wide film.
export async function exportThumb(sb: Storyboard, post: Post): Promise<Blob> {
  await loadStudioFonts(sb);
  const still = await renderStillOnWeb({ ...patient, composition: { id: "sinon-thumb", component: ThumbComposition, fps: 30, width: sb.meta.width, height: sb.meta.height, durationInFrames: 30, defaultProps: { storyboard: sb, post } }, inputProps: { storyboard: sb, post }, frame: 20, scale: 1280 / Math.max(sb.meta.width, sb.meta.height), licenseKey });
  return still.blob({ format: "jpeg", quality: 0.92 });
}

// The poster, 1600 by 2400: sharp enough for a page of paper.
export async function exportPoster(sb: Storyboard): Promise<Blob> {
  await loadStudioFonts(sb);
  const still = await renderStillOnWeb({ ...patient, composition: { id: "sinon-poster", component: PosterComposition, fps: 30, ...posterSize, durationInFrames: POSTER_FRAME + 1, defaultProps: { storyboard: sb } }, inputProps: { storyboard: sb }, frame: POSTER_FRAME, scale: 1, licenseKey });
  return still.blob({ format: "png" });
}

const dataUrl = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result as string);
  r.onerror = () => no(new Error("A slide could not be read."));
  r.readAsDataURL(b);
});
// A PowerPoint file: every scene as a full picture, the script as speaker notes.
export async function exportSlides(sb: Storyboard, onSlide: (n: number, of: number) => void): Promise<Blob> {
  const [{ default: Deck }] = await Promise.all([import("pptxgenjs"), loadStudioFonts(sb)]);
  const storyboard: Storyboard = { ...sb, meta: { ...sb.meta, captions: "off" } }, slides = slidesOf(storyboard), { width, height, title } = sb.meta;
  const deck = new Deck(), k = 13.333 / Math.max(width, height), w = width * k, h = height * k;
  deck.title = title;
  deck.defineLayout({ name: "STORY", width: w, height: h });
  deck.layout = "STORY";
  for (const [i, s] of slides.entries()) {
    onSlide(i + 1, slides.length);
    const still = await renderStillOnWeb({ ...patient, composition: compositionOf(storyboard), inputProps: { storyboard }, frame: s.frame, scale: 1, licenseKey });
    const slide = deck.addSlide();
    slide.addImage({ data: await dataUrl(await still.blob({ format: "jpeg", quality: 0.9 })), x: 0, y: 0, w, h, altText: s.notes.slice(0, 200) });
    if (s.notes) slide.addNotes(s.notes);
  }
  return (await deck.write({ outputType: "blob" })) as Blob;
}

// What a stopped export says when it was a clip or a voice that could not be read.
const plainly = (e: unknown) => (e instanceof Error && /Extracting (frame|audio)/.test(e.message) ? new Error("one of your clips or recordings could not be read. Reload the page and try again. If it stops at the same place, take that clip out and add it once more.") : e);

export async function exportVideo(
  storyboard: Storyboard,
  { format, scale, silent = false, signal, onProgress }: { format: Format; scale: number; silent?: boolean; signal: AbortSignal; onProgress: (p: number) => void },
): Promise<Blob> {
  await loadStudioFonts(storyboard);
  table.size = scale;
  try {
    const { getBlob } = await renderMediaOnWeb({
      ...patient,
      composition: compositionOf(storyboard),
      inputProps: { storyboard },
      container: format.container,
      videoCodec: format.videoCodec,
      videoBitrate: "high",
      muted: silent || !hasSound(storyboard),
      scale,
      signal,
      licenseKey,
      ...(process.env.NEXT_PUBLIC_STUDIO_PIECES ? (window as { __studioPiece?: object }).__studioPiece : {}), // builds that render one video in several browsers
      onProgress: (p) => onProgress(p.progress),
    });
    return await getBlob();
  } catch (e) {
    throw plainly(e);
  } finally {
    table.size = 1;
  }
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
