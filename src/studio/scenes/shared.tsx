// Shared look for every scene ("Clean Editorial Map"): fonts, easing,
// backdrops and the headline card. Rendering only, driven by the frame.
//
// The MP4 exporter redraws the DOM on a canvas, so keep to what it supports:
// one gradient per element, and SVG (never tiled CSS gradients) for patterns.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { geoPath } from "d3-geo";
import { palette, type Meta } from "../schema";
import { makeProjection, useWorld, viewOf } from "../geo";
import { simplifyFor } from "../lod";

export const fonts = {
  serif: "var(--font-fraunces), Georgia, 'Times New Roman', serif",
  sans: "var(--font-inter), system-ui, -apple-system, 'Segoe UI', sans-serif",
};

export const landColors = {
  charcoal: { land: palette.landDark, border: palette.border, coast: "#5B6B82" },
  parchment: { land: palette.landParchment, border: "#A89F86", coast: "#FAF6EA" },
} as const satisfies Record<Meta["landStyle"], unknown>;

const ease = Easing.bezier(0.33, 0, 0.2, 1);

// 0 → 1 between two frames, eased and clamped.
export function progress(frame: number, start: number, end: number, easing = ease) {
  return interpolate(frame, [start, Math.max(start + 1, end)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
}

export function usePop() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 14, mass: 0.6 } });
}

export const usePortrait = () => {
  const { width, height } = useVideoConfig();
  return height > width;
};

function gridPath(width: number, height: number, step: number, shift = 0) {
  let d = "";
  for (let x = shift; x <= width; x += step) d += `M${x} 0V${height}`;
  for (let y = shift; y <= height; y += step) d += `M0 ${y}H${width}`;
  return d;
}

export function Vignette({ strength = 0.55 }: { strength?: number }) {
  return (
    <AbsoluteFill
      style={{ background: `radial-gradient(ellipse at 50% 50%, rgba(2,6,23,0) 45%, rgba(2,6,23,${strength}) 100%)` }}
    />
  );
}

// Dark editorial grid with a soft accent glow.
export function GridBackdrop({ accent = palette.gold }: { accent?: string }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: palette.ocean }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="studio-glow" cx="0.78" cy="0.18" r="0.7">
            <stop offset="0" stopColor={accent} stopOpacity="0.16" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={gridPath(width, height, 80, (frame * 0.15) % 80)} stroke={palette.border} strokeOpacity="0.45" />
        <rect width={width} height={height} fill="url(#studio-glow)" />
      </svg>
      <Vignette />
    </AbsoluteFill>
  );
}

// A wide world map, blurred and dimmed, behind framed clips, so footage of any
// resolution sits on the same surface.
export function MapBackdrop({ landStyle }: { landStyle: Meta["landStyle"] }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const world = useWorld("110m");
  const zoom = height > width ? 3.4 : 1.5;
  const cam = { lon: 20 + frame * 0.03, lat: 22, zoom };
  const proj = makeProjection("naturalEarth1", cam, width, height).precision(0);
  const path = geoPath(proj);
  // The blur hides anything finer than a few pixels.
  const view = viewOf("naturalEarth1", proj, cam, width, height);
  const land = world && simplifyFor(world.prepared, { ...view, pixel: view.pixel * 6 }).land;
  const c = landColors[landStyle];
  return (
    <AbsoluteFill style={{ backgroundColor: palette.ocean }}>
      <AbsoluteFill style={{ filter: "blur(6px)", opacity: landStyle === "parchment" ? 0.32 : 0.8 }}>
        <svg width={width} height={height}>
          {land && <path d={path(land) ?? ""} fill={c.land} stroke={c.coast} strokeWidth={1.5} />}
        </svg>
      </AbsoluteFill>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <path d={gridPath(width, height, 80)} stroke={palette.border} strokeOpacity="0.3" />
      </svg>
      <Vignette strength={0.75} />
    </AbsoluteFill>
  );
}

// Serif headline, accent rule and sans subtitle, slid in from the left.
export function HeadlineCard({ headline, subtitle, style }: { headline?: string; subtitle?: string; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const t = progress(frame, 8, 26);
  const sub = progress(frame, 20, 38);
  if (!headline && !subtitle) return null;
  return (
    <div
      style={{
        position: "absolute",
        padding: "28px 38px 30px",
        borderRadius: 18,
        backgroundColor: "rgba(15,23,42,0.88)",
        border: `1px solid ${palette.border}`,
        boxShadow: "0 24px 60px rgba(2,6,23,0.55)",
        opacity: t,
        transform: `translateX(${(1 - t) * -40}px)`,
        ...style,
      }}
    >
      {headline && (
        <div style={{ fontFamily: fonts.serif, fontWeight: 600, fontSize: 72, lineHeight: 1.06, color: palette.ink }}>{headline}</div>
      )}
      <div
        style={{ height: 5, width: 140 * progress(frame, 14, 36), backgroundColor: palette.gold, borderRadius: 3, marginTop: 18 }}
      />
      {subtitle && (
        <div style={{ fontFamily: fonts.sans, fontSize: 32, lineHeight: 1.3, color: "#CBD5E1", opacity: sub, marginTop: 16 }}>
          {subtitle}
        </div>
      )}
    </div>
  );
}

export function Badge({ children, color = palette.gold }: { children: ReactNode; color?: string }) {
  return (
    <div
      style={{
        padding: "7px 16px",
        borderRadius: 999,
        border: `2px solid ${color}`,
        color,
        fontFamily: fonts.sans,
        fontWeight: 700,
        fontSize: 20,
        lineHeight: 1.2,
        letterSpacing: 2,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
}
