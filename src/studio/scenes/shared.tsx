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
import { themeOf } from "../look";
import { playable } from "../media";
import type { Story } from "../era";
import { starred } from "../text";
import { fitSize, linesOf } from "../type";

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
export const inkOn = (hex: string) => (isDark(hex) ? "#FFFFFF" : "#1D1712");

type Style = { t: Theme; f: FontPair; length: number; story?: Story };
const StyleContext = createContext<Style>({ t: themes.atlas, f: fontPairs.chunky, length: 1 });
// `length` is the scene's own length in frames; the sequence around it runs on
// a little longer while the next scene arrives.
export function StyleProvider({ meta, length, story, children }: { meta: Meta; length: number; story?: Story; children: ReactNode }) {
  const { year } = story ?? {}, [lon, lat] = story?.place ?? [];
  const value = useMemo(() => {
    return { t: themeOf({ theme: meta.theme, own: meta.own, accent: meta.accent }), f: fontPairs[meta.fonts], length, story: { year, place: lon === undefined || lat === undefined ? undefined : ([lon, lat] as [number, number]) } };
  }, [meta.theme, meta.own, meta.accent, meta.fonts, length, year, lon, lat]);
  return <StyleContext.Provider value={value}>{children}</StyleContext.Provider>;
}
export const useStyle = () => useContext(StyleContext);
export { fitLine, fitSize } from "../type";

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

// ---- Worlds ----------------------------------------------------------------

export const useShape = () => {
  const { width, height } = useVideoConfig();
  return height > width ? "tall" : height === width ? "square" : "wide";
};
// The part of the frame a full-size piece takes up: the page inside its torn
// edge, or the picture inside its gilt frame, clear of the floor and captions.
export function useMount() {
  const { t } = useStyle();
  const { width: W, height: H } = useVideoConfig();
  const tall = H > W;
  if (t.world === "museum") return tall ? { x: 84, y: 150, w: W - 168, h: H - 150 - 440 } : { x: 150, y: 108, w: W - 300, h: H - 108 - 226 };
  if (t.world === "journal") {
    const m = Math.min(W, H) * 0.066;
    return { x: m, y: m, w: W - m * 2, h: H - m * 2 };
  }
  // A sheet on the table or the board, or a panel on the page.
  if (t.world === "warroom" || t.world === "casefile") return tall ? { x: 70, y: 110, w: W - 140, h: H - 110 - 330 } : { x: W * 0.07, y: H * 0.065, w: W * 0.86, h: H * 0.82 };
  if (t.world === "newsreel" || t.world === "comic") {
    const m = Math.min(W, H) * (t.world === "comic" ? 0.045 : 0.078);
    return { x: m, y: m, w: W - m * 2, h: H - m * 2 };
  }
  return { x: 0, y: 0, w: W, h: H };
}

// The journal page or the gallery wall. The camera is always moving a little:
// closing in on the page, or stepping up to the piece.
export function WorldBackdrop({ children }: { children?: ReactNode }) {
  const { t, length } = useStyle();
  const frame = useCurrentFrame();
  const shape = useShape();
  if (!t.world) return null;
  const near = t.world === "newsreel" ? 1 : t.world === "museum" ? 1 + progress(frame, 0, 40, smooth) * 0.02 + (frame / length) * 0.02 : 1 + (frame / length) * 0.022;
  return (
    <AbsoluteFill style={{ backgroundColor: t.landSide, overflow: "hidden" }}>
      <Img src={`/studio/worlds/${t.world}-${shape}.webp`} style={{ ...fill, objectFit: "cover", transform: `scale(${near})` }} />
      {children}
    </AbsoluteFill>
  );
}

// A carved gilt frame around an opening of this size, with a brass lamp over it.
export function GiltFrame({ w, h, b = 34, lamp = true }: { w: number; h: number; b?: number; lamp?: boolean }) {
  const W = w + b * 2, H = h + b * 2;
  const band = (o: number, i: number, colors: [string, string, string, string]) => (
    <>
      <path d={`M${o} ${o}H${W - o}L${W - i} ${i}H${i}Z`} fill={colors[0]} />
      <path d={`M${W - o} ${o}V${H - o}L${W - i} ${H - i}V${i}Z`} fill={colors[1]} />
      <path d={`M${W - o} ${H - o}H${o}L${i} ${H - i}H${W - i}Z`} fill={colors[2]} />
      <path d={`M${o} ${H - o}V${o}L${i} ${i}V${H - i}Z`} fill={colors[3]} />
    </>
  );
  const beads = (n: number, at: (p: number) => [number, number]) => Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  const run = b * 0.62, nx = Math.round(w / run), ny = Math.round(h / run);
  const all = [...beads(nx, (p) => [b + p * w, b * 0.52]), ...beads(nx, (p) => [b + p * w, H - b * 0.52]), ...beads(ny, (p) => [b * 0.52, b + p * h]), ...beads(ny, (p) => [W - b * 0.52, b + p * h])];
  const dot = (r: number) => all.map(([x, y]) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`).join("");
  return (
    <svg width={W} height={H + 90} viewBox={`0 -90 ${W} ${H + 90}`} style={{ position: "absolute", left: -b, top: -b - 90 }}>
      {lamp && (
        <g>
          <path d={`M${W / 2} 4V-34Q${W / 2} -52 ${W / 2 + 4} -52`} fill="none" stroke="#7A5A24" strokeWidth={9} />
          <rect x={W / 2 - Math.min(150, W * 0.17)} y={-66} width={Math.min(300, W * 0.34)} height={24} rx={12} fill="#B98A3A" />
          <rect x={W / 2 - Math.min(150, W * 0.17) + 8} y={-62} width={Math.min(300, W * 0.34) - 16} height={6} rx={3} fill="#F2D694" />
        </g>
      )}
      {band(0, b * 0.2, ["#F0D08A", "#B98A3A", "#7B5520", "#D2A650"])}
      {band(b * 0.2, b * 0.8, ["#C79A46", "#A37630", "#8D6426", "#B98C3C"])}
      <path d={dot(b * 0.2)} fill="#6E4C1B" />
      <path d={dot(b * 0.13)} fill="#EBC97F" />
      {band(b * 0.8, b, ["#6B4A1A", "#E3BC6C", "#F2D694", "#8D6426"])}
      {[[b / 2, b / 2], [W - b / 2, b / 2], [W - b / 2, H - b / 2], [b / 2, H - b / 2]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={b * 0.52} fill="#8D6426" />
          <circle cx={x} cy={y} r={b * 0.42} fill="#E3BC6C" />
          <circle cx={x} cy={y} r={b * 0.2} fill="#A37630" />
        </g>
      ))}
    </svg>
  );
}

// A pushpin, a brass drawing pin.
export function Pushpin({ x, y, r = 15, brass }: { x: number; y: number; r?: number; brass?: boolean }) {
  return (
    <svg width={r * 4} height={r * 4} viewBox="-20 -20 40 40" style={{ position: "absolute", left: x - r * 2, top: y - r * 2 }}>
      <ellipse cx={5} cy={8} rx={11} ry={7} fill="#000000" fillOpacity={0.38} />
      <circle r={10} fill={brass ? "#A87A2E" : "#A81E1E"} />
      <circle r={7} fill={brass ? "#D9AE5C" : "#CE3A33"} />
      <circle cx={-3} cy={-3} r={3} fill={brass ? "#FBE7B4" : "#F6A89F"} />
    </svg>
  );
}

// What a world puts under a full-size map, and round it.
export function MapBed({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const { t } = useStyle();
  if (!t.world || t.world === "journal") return null;
  const m = t.world === "casefile" ? 16 : t.world === "warroom" ? 12 : 0;
  const shadow = t.world === "comic" ? "14px 16px 0 #111111" : t.world === "newsreel" ? "none" : "0 40px 60px rgba(2,8,10,0.6)";
  return <div style={{ position: "absolute", left: x - m, top: y - m, width: w + m * 2, height: h + m * 2, backgroundColor: m ? t.card : "#D8D2BC", boxShadow: shadow }} />;
}
export function MapRim({ x, y, w, h, lamp }: { x: number; y: number; w: number; h: number; lamp: boolean }) {
  const { t } = useStyle();
  const at: CSSProperties = { position: "absolute", left: x, top: y };
  if (t.world === "museum") return <div style={{ ...at, width: w, height: h }}><GiltFrame w={w} h={h} b={44} lamp={lamp} /></div>;
  if (t.world === "journal") return <div style={at}><Neatline w={w} h={h} /></div>;
  if (t.world === "comic") return <div style={{ ...at, width: w, height: h, border: "12px solid #111111" }} />;
  if (t.world === "newsreel") return <div style={{ ...at, width: w, height: h, border: `5px solid ${t.ink}` }} />;
  const pins = [[0, 0], [w, 0], [0, h], [w, h]] as const;
  return (
    <div style={at}>
      {t.world === "warroom" && <Neatline w={w} h={h} />}
      {t.world === "casefile" && <div style={{ width: w, height: h, border: `3px solid ${t.landSide}`, opacity: 0.6 }} />}
      {pins.map(([px, py], i) => <Pushpin key={i} x={px + (px ? -20 : 20)} y={py + (py ? -20 : 20)} r={17} brass={t.world === "warroom"} />)}
    </div>
  );
}

// The measured border of an old map.
export function Neatline({ w, h }: { w: number; h: number }) {
  const { t } = useStyle();
  const b = 15, nx = Math.round(w / 90) | 1, ny = Math.round(h / 90) | 1;
  let ticks = "";
  for (let i = 0; i < nx; i += 2) ticks += `M${(i / nx) * w} ${b / 2}h${w / nx}M${(i / nx) * w} ${h - b / 2}h${w / nx}`;
  for (let i = 0; i < ny; i += 2) ticks += `M${b / 2} ${(i / ny) * h}v${h / ny}M${w - b / 2} ${(i / ny) * h}v${h / ny}`;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <path d={ticks} stroke={t.ink} strokeWidth={b - 5} strokeOpacity={0.85} />
      <rect x={0} y={0} width={w} height={h} fill="none" stroke={t.ink} strokeWidth={3} />
      <rect x={b} y={b} width={w - b * 2} height={h - b * 2} fill="none" stroke={t.ink} strokeWidth={3} />
      <rect x={-9} y={-9} width={w + 18} height={h + 18} fill="none" stroke={t.ink} strokeWidth={2} strokeOpacity={0.6} />
    </svg>
  );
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
  if (t.world) return <WorldBackdrop>{behind}</WorldBackdrop>;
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
  const { t, story } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const world = useWorld("110m");
  if (t.world) return <WorldBackdrop>{behind}</WorldBackdrop>;
  const zoom = height > width ? 3.4 : height === width ? 2.4 : 1.5;
  const cam = { lon: (story?.place?.[0] ?? 20) + frame * 0.03, lat: 22, zoom };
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
  const { t } = useStyle();
  if (t.world) return null; // lit already
  // On a white page a shadow only looks like dirt.
  const strength = isDark(t.bg) ? 0.35 : 0.05;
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
  const { t, length } = useStyle();
  const zoom = crop?.cropZoom ?? 1;
  const at = crop ? `${crop.cropX * 100}% ${crop.cropY * 100}%` : "50% 50%";
  const wrap: CSSProperties = {
    ...fill,
    transform: `scale(${flip ? -zoom : zoom}, ${zoom})`,
    transformOrigin: at,
    filter: lookFilter[look === "none" && t.world === "newsreel" ? "bw" : look],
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

export function Paper({ w, h, lamp = false, seed = 3, pad = 22, color = "#FFFFFF", rough, children, torn: always }: { w: number; h: number; lamp?: boolean; seed?: number; pad?: number; color?: string; rough?: number; children?: ReactNode; torn?: boolean }) {
  const { t } = useStyle();
  const outer = useMemo(() => torn(w, h, seed, rough), [w, h, seed, rough]);
  const inner = useMemo(() => torn(w - pad * 2, h - pad * 2, seed + 7, rough), [w, h, seed, pad, rough]);
  // In the museum the same piece hangs in a frame, behind a mount.
  if (t.world === "museum" && !always)
    return (
      <div style={{ position: "relative", width: w, height: h, filter: "drop-shadow(0 26px 26px rgba(2,8,10,0.6))" }}>
        <GiltFrame w={w} h={h} lamp={lamp} />
        <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, backgroundColor: "#F3ECDA" }}>
          <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, overflow: "hidden" }}>{children}</div>
        </div>
      </div>
    );
  // A comic panel, or a card from the silent screen: straight edges and a rule.
  if ((t.world === "comic" || t.world === "newsreel") && !always)
    return (
      <div style={{ position: "relative", width: w, height: h, backgroundColor: color === "#FFFFFF" ? t.card : color, boxShadow: t.world === "comic" ? "14px 14px 0 #111111" : "0 24px 40px rgba(0,0,0,0.6)" }}>
        <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, overflow: "hidden" }}>{children}</div>
        <div style={{ position: "absolute", left: t.world === "comic" ? 0 : 7, top: t.world === "comic" ? 0 : 7, width: t.world === "comic" ? w : w - 14, height: t.world === "comic" ? h : h - 14, border: t.world === "comic" ? "10px solid #111111" : `3px solid ${t.onCard}` }} />
      </div>
    );
  // A print on the cork board, a sheet on the table: cut straight and pinned.
  if ((t.world === "casefile" || t.world === "warroom") && !always)
    return (
      <div style={{ position: "relative", width: w, height: h, backgroundColor: color === "#FFFFFF" ? t.card : color, boxShadow: "0 22px 34px rgba(8,4,0,0.55)" }}>
        <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, overflow: "hidden" }}>{children}</div>
        <Pushpin x={w / 2} y={6} r={19} brass={t.world === "warroom"} />
      </div>
    );
  return (
    <div style={{ width: w, height: h, filter: lift }}>
      <div style={{ position: "relative", width: w, height: h, backgroundColor: t.world && color === "#FFFFFF" ? t.card : color, clipPath: outer }}>
        <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, clipPath: inner, overflow: "hidden" }}>{children}</div>
      </div>
    </div>
  );
}

const tapes: Record<string, string | undefined> = { journal: "#DCC68C", casefile: "#E8DDA8", warroom: "#CBB989", newsreel: "#CFC9BB" };
export function Tape({ w = 170, style }: { w?: number; style?: CSSProperties }) {
  const { t } = useStyle();
  const zig = Array.from({ length: 6 }, (_, i) => `${i % 2 ? 6 : 0}px ${i * 20}%`).join(",");
  const zag = Array.from({ length: 6 }, (_, i) => `${i % 2 ? w - 6 : w}px ${100 - i * 20}%`).join(",");
  return <div style={{ position: "absolute", width: w, height: 46, backgroundColor: tapes[t.world ?? "none"] ?? t.accent, opacity: 0.88, clipPath: `polygon(${zig},${zag})`, ...style }} />;
}

// ---- Type ------------------------------------------------------------------

export const displayType = (f: FontPair, size: number): CSSProperties => ({
  fontFamily: f.display,
  fontWeight: f.weight,
  fontSize: size * f.scale,
  lineHeight: f.upper ? 1.08 : 1.12,
  textTransform: f.upper ? "uppercase" : "none",
});

// Words rise into place one after another, on lines of even length. Starred
// words get a block of accent colour that sweeps in behind them.
export function MovingType({ text, w, h, max, start = 0, gap = 2.2, color, align = "left" }: { text: string; w: number; h: number; max: number; start?: number; gap?: number; color?: string; align?: "left" | "center" }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { size, lines, parts } = useMemo(() => {
    const parts = starred(text).flatMap((p, k) => p.text.split(/\s+/).filter(Boolean).map((word) => ({ word, star: p.star, k })));
    const plain = parts.map((p) => p.word).join(" ");
    const size = fitSize(plain, f, w, h, max);
    return { size, parts, lines: linesOf(plain, f, w, size) };
  }, [text, f, w, h, max]);
  const s = size * f.scale;
  return (
    <div style={{ ...displayType(f, size), color: color ?? t.ink, textAlign: align, width: w }}>
      {lines.map((line, n) => (
        <div key={n} style={{ whiteSpace: "nowrap" }}>
          {line.map((i) => {
            const { word, star, k } = parts[i];
            const at = start + i * gap;
            const up = progress(frame, at, at + 14);
            const last = i === line[line.length - 1];
            const joined = star && !last && parts[i + 1].k === k; // the block runs on to the next starred word
            return (
              <span key={i} style={{ display: "inline-block", position: "relative", whiteSpace: "pre", padding: `${s * 0.05}px 0`, margin: `${s * -0.03}px 0` }}>
                {star && (
                  <span
                    style={{ position: "absolute", left: s * -0.1, right: joined ? 0 : s * (last ? -0.1 : 0.12), top: s * 0.08, bottom: s * 0.06, backgroundColor: t.accent, transform: `scaleX(${progress(frame, at + 3, at + 14)})`, transformOrigin: "0% 50%" }}
                  />
                )}
                <span style={{ display: "inline-block", overflow: "hidden", position: "relative", padding: `0 ${last ? s * 0.14 : 0}px ${s * 0.16}px 0`, margin: `0 ${last ? s * -0.14 : 0}px ${s * -0.16}px 0`, verticalAlign: "top" }}>
                  <span style={{ display: "inline-block", transform: `translateY(${(1 - up) * 125}%)`, color: star ? t.onAccent : undefined }}>{word + (last ? "" : " ")}</span>
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// Display type at the largest size for its box, on lines of even length.
export function Lines({ text, w, h, max, style }: { text: string; w: number; h: number; max: number; style?: CSSProperties }) {
  const { f } = useStyle();
  const { size, lines } = useMemo(() => {
    const size = fitSize(text, f, w, h, max), words = text.replace(/\*/g, "").split(/\s+/).filter(Boolean);
    return { size, lines: linesOf(text, f, w, size).map((l) => l.map((i) => words[i]).join(" ")) };
  }, [text, f, w, h, max]);
  return <div style={{ ...displayType(f, size), width: w, whiteSpace: "nowrap", ...style }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div>;
}

// The ragged edge of a paper label, for a box of any size.
const label = (() => {
  const roll = dice(5), pts: string[] = [];
  for (let i = 0; i <= 26; i++) pts.push(`${((i / 26) * 100).toFixed(1)}% ${(roll() * 5).toFixed(1)}%`);
  for (let i = 1; i <= 7; i++) pts.push(`${(100 - roll() * 1.3).toFixed(1)}% ${((i / 8) * 100).toFixed(1)}%`);
  for (let i = 26; i >= 0; i--) pts.push(`${((i / 26) * 100).toFixed(1)}% ${(100 - roll() * 5).toFixed(1)}%`);
  for (let i = 7; i >= 1; i--) pts.push(`${(roll() * 1.3).toFixed(1)}% ${((i / 8) * 100).toFixed(1)}%`);
  return `polygon(${pts.join(",")})`;
})();

// A label that opens from the left with its text on it: a strip of colour, a
// torn slip of paper in the journal, a wall label or a brass plate in the museum.
// `fit` sets display type to the largest size that suits a box of [w, h, max].
export function Strip({ children: given, start, kind, size = 40, fit, style }: { children: string; start: number; kind: "card" | "accent"; size?: number; fit?: [number, number, number]; style?: CSSProperties }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const open = progress(frame, start, start + 15), children = given.replace(/\*/g, ""); // the strip is the highlight
  const set = useMemo(() => {
    if (!fit) return null;
    const own = fitSize(children, f, fit[0], fit[1], fit[2], 0.96), words = children.split(/\s+/).filter(Boolean);
    return { size: own, lines: linesOf(children, f, fit[0] - own * 0.96, own).map((l) => l.map((i) => words[i]).join(" ")) };
  }, [children, f, fit?.[0], fit?.[1], fit?.[2]]); // eslint-disable-line react-hooks/exhaustive-deps -- the box is a fresh array each time
  if (open <= 0) return null;
  const at = set?.size ?? size, card = kind === "card";
  const skin: CSSProperties =
    t.world === "journal" ? { backgroundColor: card ? t.card : t.accent, clipPath: label }
    : t.world === "museum" ? card ? { backgroundColor: t.card, borderRadius: 3 } : { background: "linear-gradient(180deg,#F3D692 0%,#D9AC55 45%,#B98A3A 100%)", borderRadius: 5 }
    : t.world === "comic" ? { backgroundColor: card ? t.card : t.accent, border: "6px solid #111111", boxShadow: "8px 8px 0 #111111" }
    : t.world === "newsreel" ? { backgroundColor: card ? "#0F0E0D" : t.accent, border: `4px solid ${card ? t.ink : t.onAccent}` }
    : t.world === "casefile" ? card ? { backgroundColor: t.card, boxShadow: "0 7px 12px rgba(8,4,0,0.5)" } : { backgroundColor: t.accent, borderRadius: 5, boxShadow: "0 6px 10px rgba(8,4,0,0.5)" }
    : t.world === "warroom" ? { backgroundColor: card ? t.card : t.accent, boxShadow: "0 7px 12px rgba(4,4,0,0.5)" }
    : { backgroundColor: card ? t.card : t.accent };
  return (
    <div style={{ clipPath: open < 1 ? `inset(-20px ${(1 - open) * 100}% -20px -20px)` : undefined, width: "fit-content", maxWidth: "100%", ...style }}>
      <div
        style={{
          ...skin, color: card ? (t.world === "newsreel" ? t.ink : t.onCard) : t.onAccent, padding: `${at * (t.world ? 0.3 : 0.24)}px ${at * 0.46}px`,
          ...(set ? { ...displayType(f, at), whiteSpace: "nowrap" } : { fontFamily: f.text, fontWeight: 600, fontSize: at, lineHeight: 1.28 }),
          transform: `translateX(${(1 - open) * -30}px)`, boxShadow: t.world === "museum" ? "0 7px 12px rgba(2,8,10,0.45)" : undefined,
        }}
      >
        {set ? set.lines.map((l, i) => <div key={i}>{l}</div>) : children}
      </div>
    </div>
  );
}

// Headline on one strip, subtitle on a second: the map's title block.
export function TitleStrips({ headline, subtitle, w, style }: { headline?: string; subtitle?: string; w?: number; style?: CSSProperties }) {
  const portrait = usePortrait();
  if (!headline && !subtitle) return null;
  const wide = w ?? (portrait ? 900 : 940);
  return (
    <div style={{ position: "absolute", width: wide, ...style }}>
      {headline && <Strip start={6} kind="card" fit={[wide, portrait ? 260 : 210, portrait ? 116 : 98]}>{headline}</Strip>}
      {subtitle && <Strip start={13} kind="accent" size={portrait ? 46 : 38} style={{ marginTop: -4 }}>{subtitle}</Strip>}
    </div>
  );
}
