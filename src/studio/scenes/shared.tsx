// The look every scene shares: theme and fonts, easing, backdrops, torn paper,
// moving type. Rendering only, driven by the frame number.
//
// The MP4 exporter redraws the DOM on a canvas, so keep to what it supports:
// one gradient per element, and SVG (never tiled CSS gradients) for patterns.
import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { geoPath } from "d3-geo";
import type { Look, Meta } from "../schema";
import { fontPairs, themes, type FontPair, type Theme } from "../themes";
import { makeProjection, useWorld, viewOf } from "../geo";
import { simplifyFor } from "../lod";
import { playable } from "../media";
import { starred } from "../text";

export const isDark = (hex: string) => {
  const n = parseInt(hex.length < 7 ? [...hex.slice(1, 4)].map((c) => c + c).join("") : hex.slice(1, 7), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 150;
};
// The first colour that stands out from `on`, for marks on land or a card.
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
};
export const standOut = (on: string, ...colors: string[]) => colors.find((c) => Math.max(light(c), light(on)) / Math.min(light(c), light(on)) >= 1.9) ?? colors[0];
export const inkOn = (hex: string) => (isDark(hex) ? "#FFFFFF" : "#0B2E21");

type Style = { t: Theme; f: FontPair; length: number };
const StyleContext = createContext<Style>({ t: themes.atlas, f: fontPairs.chunky, length: 1 });
// `length` is the scene's own length in frames; the sequence around it runs on
// a little longer while the next scene arrives.
export function StyleProvider({ meta, length, children }: { meta: Meta; length: number; children: ReactNode }) {
  const value = useMemo(() => {
    const base: Theme = themes[meta.theme];
    return { t: meta.accent ? { ...base, accent: meta.accent, onAccent: inkOn(meta.accent) } : base, f: fontPairs[meta.fonts], length };
  }, [meta.theme, meta.accent, meta.fonts, length]);
  return <StyleContext.Provider value={value}>{children}</StyleContext.Provider>;
}
export const useStyle = () => useContext(StyleContext);

export const ease = Easing.bezier(0.22, 0.9, 0.25, 1);
export const smooth = Easing.bezier(0.45, 0, 0.15, 1);

// 0 → 1 between two frames, eased and clamped.
export function progress(frame: number, start: number, end: number, easing: (n: number) => number = ease) {
  return interpolate(frame, [start, Math.max(start + 1, end)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

export function usePop() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 12, mass: 0.6, stiffness: 130 } });
}

export const usePortrait = () => {
  const { width, height } = useVideoConfig();
  return height > width;
};

// Repeatable "random" numbers for hand-made edges.
export function dice(seed: number) {
  let s = (Math.round(seed * 1000) % 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---- Backdrops -------------------------------------------------------------

// Contour lines, like a relief map: rings of wobbling closed curves.
function contours(w: number, h: number) {
  const roll = dice(11);
  const step = Math.max(w, h) / 34;
  return [[0.16, 0.24], [0.84, 0.72], [0.62, 0.05]].map(([cx, cy], k) => {
    const a = roll() * 6, b = roll() * 6;
    let d = "";
    for (let ring = 1; ring < 17 - k * 3; ring++) {
      const r = ring * step;
      const pts = Array.from({ length: 40 }, (_, i) => {
        const th = (i / 40) * Math.PI * 2;
        const rr = r * (1 + 0.16 * Math.sin(th * 2 + a + ring * 0.12) + 0.09 * Math.sin(th * 3 + b - ring * 0.09));
        return `${(cx * w + Math.cos(th) * rr * 1.25).toFixed(0)} ${(cy * h + Math.sin(th) * rr).toFixed(0)}`;
      });
      d += `M${pts.join("L")}Z`;
    }
    return d;
  });
}

// What falls between the backdrop and the words, such as banknotes, which are
// big enough to hide a word. Every backdrop draws it last.
export const BehindWords = createContext<ReactNode>(null);

export function ContourBackdrop({ color, line }: { color?: string; line?: string }) {
  const behind = useContext(BehindWords);
  const { t, length } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const paths = useMemo(() => contours(width, height), [width, height]);
  return (
    <AbsoluteFill style={{ backgroundColor: color ?? t.bg, overflow: "hidden" }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, transform: `scale(${1.08 + (frame / length) * 0.05})` }}>
        {paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={line ?? t.contour} strokeWidth={3} strokeLinejoin="round" />
        ))}
      </svg>
      {behind}
    </AbsoluteFill>
  );
}

// A wide world map, out of focus, so footage of any resolution sits on the same surface.
export function MapBackdrop() {
  const behind = useContext(BehindWords);
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const world = useWorld("110m");
  const zoom = height > width ? 3.4 : height === width ? 2.4 : 1.5;
  const cam = { lon: 20 + frame * 0.03, lat: 22, zoom };
  const proj = makeProjection("naturalEarth1", cam, width, height).precision(0);
  const path = geoPath(proj);
  // The blur hides anything finer than a few pixels.
  const view = viewOf("naturalEarth1", proj, cam, width, height);
  const d = world ? (path(simplifyFor(world.prepared, { ...view, pixel: view.pixel * 5 }).land) ?? "") : "";
  return (
    <AbsoluteFill style={{ backgroundColor: t.bg }}>
      <AbsoluteFill style={{ filter: "blur(4px)", opacity: 0.9 }}>
        <svg width={width} height={height}>
          <path d={d} fill={t.ocean} stroke={t.contour} strokeWidth={14} strokeLinejoin="round" />
          <path d={d} fill={t.contour} />
        </svg>
      </AbsoluteFill>
      {behind}
    </AbsoluteFill>
  );
}

export function PictureBackdrop({ url, type }: { url: string; type?: "image" | "video" }) {
  const behind = useContext(BehindWords);
  const { t, length } = useStyle();
  const frame = useCurrentFrame();
  const src = playable(url);
  if (!src) return <MapBackdrop />;
  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      <Picture src={src} type={type} style={{ transform: `scale(${1.04 + (frame / length) * 0.08})` }} look="bw" />
      <AbsoluteFill style={{ backgroundColor: t.bg, opacity: 0.62 }} />
      {behind}
    </AbsoluteFill>
  );
}

export function PaperBackdrop() {
  return <ContourBackdrop color="#F1F7F3" line="#DCEBE2" />;
}

export function Vignette() {
  // On a white page a shadow only looks like dirt.
  const strength = isDark(useStyle().t.bg) ? 0.35 : 0.05;
  return <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, rgba(0,12,7,0) 55%, rgba(0,12,7,${strength}) 100%)` }} />;
}

// Living film grain: one still texture, moved a few times a second.
export function Grain() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const roll = dice(Math.floor(frame / 3) + 5);
  const x = roll() * -0.12 * width, y = roll() * -0.12 * height;
  return (
    <Img
      src="/studio/grain.webp"
      style={{ position: "absolute", left: x, top: y, width: width * 1.12, height: height * 1.12, maxWidth: "none", objectFit: "cover", opacity: 0.34, pointerEvents: "none" }}
    />
  );
}

// ---- Pictures --------------------------------------------------------------

export const lookFilter: Record<Look, string | undefined> = {
  none: undefined,
  bw: "grayscale(1) contrast(1.12)",
  sepia: "sepia(0.75) contrast(1.05)",
  green: "grayscale(1) sepia(1) hue-rotate(95deg) saturate(1.7) brightness(0.92)",
  faded: "saturate(0.55) contrast(0.9) brightness(1.08)",
  punchy: "saturate(1.35) contrast(1.12)",
};

export const fill: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", maxWidth: "none" };

export type PictureProps = {
  src: string;
  type?: "image" | "video";
  fit?: "contain" | "cover";
  look?: Look;
  crop?: { cropX: number; cropY: number; cropZoom: number };
  flip?: boolean;
  startFrom?: number;
  speed?: number;
  muted?: boolean;
  volume?: number;
  since?: number; // frames between which it may be heard
  until?: number;
  style?: CSSProperties;
};
export const isImage = (url: string, type?: "image" | "video") => (type ? type === "image" : !/\.(mp4|webm|mov|m4v|mkv)(\?|#|$)/i.test(url));

// A picture or clip filling its parent, with crop, colour look and Ken Burns.
export function Picture({ src, type, fit = "cover", look = "none", crop, flip, startFrom = 0, speed = 1, muted = true, volume = 1, since = 0, until, style }: PictureProps) {
  const { fps } = useVideoConfig();
  const { length } = useStyle();
  const zoom = crop?.cropZoom ?? 1;
  const at = crop ? `${crop.cropX * 100}% ${crop.cropY * 100}%` : "50% 50%";
  const wrap: CSSProperties = {
    ...fill,
    transform: `scale(${flip ? -zoom : zoom}, ${zoom})`,
    transformOrigin: at,
    filter: lookFilter[look],
  };
  return (
    <div style={{ ...fill, ...style }}>
      <div style={wrap}>
        {isImage(src, type) ? (
          <Img src={src} style={{ ...fill, objectFit: fit, objectPosition: at }} />
        ) : (
          <Video
            src={src}
            loop
            muted={muted}
            // Silent once the scene is over and only its last frame is showing.
            volume={(f) => (f >= since && f < (until ?? length) ? volume : 0)}
            playbackRate={speed}
            trimBefore={Math.round(startFrom * fps)}
            objectFit={fit}
            style={{ ...fill, objectPosition: at }}
          />
        )}
      </div>
    </div>
  );
}

// ---- Paper -----------------------------------------------------------------

// A torn outline, as a clip-path. `rough` is the depth of the tear, in pixels.
export function torn(w: number, h: number, seed = 1, rough = 9): string {
  const roll = dice(seed);
  const pts: string[] = [];
  // A slow wander with small nicks on it: real tears are uneven.
  const edge = (n: number, f: (p: number, j: number) => [number, number]) => {
    const a = roll() * 6, b = roll() * 6;
    for (let i = 0; i < n; i++) {
      const p = (i + roll() * 0.7) / n;
      const wander = 0.5 + 0.28 * Math.sin(p * n * 0.31 + a) + 0.22 * Math.sin(p * n * 0.83 + b);
      const [x, y] = f(p, rough * (wander * 0.75 + (roll() < 0.14 ? 0.55 : 0.16) * roll()));
      pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    }
  };
  const nx = Math.max(8, Math.round(w / 13)), ny = Math.max(8, Math.round(h / 13));
  edge(nx, (p, j) => [p * w, j]);
  edge(ny, (p, j) => [w - j, p * h]);
  edge(nx, (p, j) => [w - p * w, h - j]);
  edge(ny, (p, j) => [j, h - p * h]);
  return `polygon(${pts.join(",")})`;
}

export const lift = "drop-shadow(0 18px 26px rgba(0,14,8,0.42))";

export function Paper({ w, h, seed = 3, pad = 22, color = "#FFFFFF", rough, children }: { w: number; h: number; seed?: number; pad?: number; color?: string; rough?: number; children?: ReactNode }) {
  const outer = useMemo(() => torn(w, h, seed, rough), [w, h, seed, rough]);
  const inner = useMemo(() => torn(w - pad * 2, h - pad * 2, seed + 7, rough), [w, h, seed, pad, rough]);
  return (
    <div style={{ width: w, height: h, filter: lift }}>
      <div style={{ position: "relative", width: w, height: h, backgroundColor: color, clipPath: outer }}>
        <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, clipPath: inner, overflow: "hidden" }}>{children}</div>
      </div>
    </div>
  );
}

export function Tape({ w = 170, style }: { w?: number; style?: CSSProperties }) {
  const { t } = useStyle();
  const zig = Array.from({ length: 6 }, (_, i) => `${i % 2 ? 6 : 0}px ${i * 20}%`).join(",");
  const zag = Array.from({ length: 6 }, (_, i) => `${i % 2 ? w - 6 : w}px ${100 - i * 20}%`).join(",");
  return <div style={{ position: "absolute", width: w, height: 46, backgroundColor: t.accent, opacity: 0.88, clipPath: `polygon(${zig},${zag})`, ...style }} />;
}

// ---- Type ------------------------------------------------------------------

export const displayType = (f: FontPair, size: number): CSSProperties => ({
  fontFamily: f.display,
  fontWeight: f.weight,
  fontSize: size * f.scale,
  lineHeight: f.upper ? 1.08 : 1.12,
  textTransform: f.upper ? "uppercase" : "none",
});

// The largest size at which the text fits a box, judged by average letter width.
export function fitSize(text: string, f: FontPair, w: number, h: number, max: number): number {
  const words = text.replace(/\*/g, "").split(/\s+/).filter(Boolean);
  const wide = f.em * f.scale;
  for (let size = max; size > 20; size *= 0.96) {
    const perLine = w / (size * wide);
    let lines = 1, used = 0;
    for (const word of words) {
      if (used && used + 1 + word.length > perLine) {
        lines++;
        used = word.length;
      } else used += (used ? 1 : 0) + word.length;
    }
    if (lines * size * f.scale * 1.18 <= h && Math.max(0, ...words.map((x) => x.length)) <= perLine) return size;
  }
  return 20;
}

// Words rise into place one after another. Starred words get a block of accent
// colour that sweeps in behind them.
export function MovingType({ text, size, start = 0, gap = 2.2, color, align = "left" }: { text: string; size: number; start?: number; gap?: number; color?: string; align?: CSSProperties["textAlign"] }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const parts = starred(text).flatMap((p, k) => p.text.split(/\s+/).filter(Boolean).map((word) => ({ word, star: p.star, k })));
  return (
    <div style={{ ...displayType(f, size), color: color ?? t.ink, textAlign: align }}>
      {parts.map(({ word, star, k }, i) => {
        const at = start + i * gap;
        const up = progress(frame, at, at + 14);
        const next = parts[i + 1];
        const joined = star && next?.k === k; // the block runs on to the next starred word
        const s = size * f.scale;
        return (
          <span key={i} style={{ display: "inline-block", position: "relative", whiteSpace: "pre", padding: `${s * 0.05}px 0`, margin: `${s * -0.03}px 0` }}>
            {star && (
              <span
                style={{ position: "absolute", left: s * -0.1, right: joined ? 0 : s * (next ? 0.12 : -0.1), top: s * 0.08, bottom: s * 0.06, backgroundColor: t.accent, transform: `scaleX(${progress(frame, at + 3, at + 14)})`, transformOrigin: "0% 50%" }}
              />
            )}
            <span style={{ display: "inline-block", overflow: "hidden", position: "relative", padding: `0 0 ${s * 0.16}px`, margin: `0 0 ${s * -0.16}px`, verticalAlign: "top" }}>
              <span style={{ display: "inline-block", transform: `translateY(${(1 - up) * 125}%)`, color: star ? t.onAccent : undefined }}>{word + (next ? " " : "")}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}

// A strip of colour that opens from the left with its text on it.
export function Strip({ children, start, bg, color, size, display, style }: { children: ReactNode; start: number; bg: string; color: string; size: number; display?: boolean; style?: CSSProperties }) {
  const { f } = useStyle();
  const frame = useCurrentFrame();
  const open = progress(frame, start, start + 15);
  if (open <= 0) return null;
  return (
    <div style={{ clipPath: `inset(0 ${(1 - open) * 100}% 0 0)`, width: "fit-content", maxWidth: "100%", ...style }}>
      <div
        style={{
          backgroundColor: bg,
          color,
          padding: `${size * 0.24}px ${size * 0.46}px`,
          ...(display ? displayType(f, size) : { fontFamily: f.text, fontWeight: 600, fontSize: size, lineHeight: 1.25 }),
          transform: `translateX(${(1 - open) * -30}px)`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Headline on one strip, subtitle on a second: the map's title block.
export function TitleStrips({ headline, subtitle, style }: { headline?: string; subtitle?: string; style?: CSSProperties }) {
  const { t, f } = useStyle();
  const portrait = usePortrait();
  if (!headline && !subtitle) return null;
  const size = headline ? fitSize(headline, f, portrait ? 860 : 900, 190, portrait ? 104 : 96) : 0;
  return (
    <div style={{ position: "absolute", ...style }}>
      {headline && (
        <Strip start={6} bg={t.card} color={t.onCard} size={size} display>
          {headline}
        </Strip>
      )}
      {subtitle && (
        <Strip start={13} bg={t.accent} color={t.onAccent} size={36} style={{ marginTop: -4 }}>
          {subtitle}
        </Strip>
      )}
    </div>
  );
}
