// Renders the episode to a video file inside this tab (WebCodecs).
import { canRenderMediaOnWeb, renderMediaOnWeb } from "@remotion/web-renderer";
import type { WebRendererContainer, WebRendererVideoCodec } from "@remotion/web-renderer";
import { VideoComposition } from "./VideoComposition";
import { totalFrames, type Storyboard } from "./schema";
import { fonts } from "./scenes/shared";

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

export const hasSound = (sb: Storyboard) => !!sb.meta.voiceoverUrl || sb.scenes.some((s) => s.type === "framedClip" && !s.muted && !!s.mediaUrl);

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

// The page only downloads a font weight once something on screen uses it.
export async function loadStudioFonts() {
  const probe = document.createElement("span");
  document.body.append(probe);
  try {
    const jobs = Object.entries({ serif: [500, 600, 700], sans: [400, 500, 600, 700] }).flatMap(([k, weights]) => {
      probe.style.fontFamily = fonts[k as keyof typeof fonts];
      const family = getComputedStyle(probe).fontFamily;
      return weights.map((w) => document.fonts.load(`${w} 40px ${family}`));
    });
    await Promise.allSettled(jobs);
  } finally {
    probe.remove();
  }
}

export async function exportVideo(
  storyboard: Storyboard,
  { format, scale, signal, onProgress }: { format: Format; scale: number; signal: AbortSignal; onProgress: (p: number) => void },
): Promise<Blob> {
  await loadStudioFonts();
  const { fps, width, height } = storyboard.meta;
  const { getBlob } = await renderMediaOnWeb({
    composition: {
      id: "sinon-story",
      component: VideoComposition,
      fps,
      width,
      height,
      durationInFrames: totalFrames(storyboard),
      defaultProps: { storyboard },
    },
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
