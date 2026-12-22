// Animated map: the camera flies to the focus, routes draw themselves with
// stroke-dashoffset, then pins and labels pop in.
import { geoGraticule10, geoInterpolate, geoPath } from "d3-geo";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { palette, type MapScene as MapSceneData, type Meta } from "../schema";
import { cameraAt, detailFor, makeProjection, screenPoint, useWorld, viewOf, type LonLat } from "../geo";
import { simplifyFor } from "../lod";
import { fonts, HeadlineCard, landColors, progress, usePop, usePortrait, Vignette } from "./shared";

const graticule = geoGraticule10();
const pill = {
  position: "absolute",
  whiteSpace: "nowrap",
  fontFamily: fonts.sans,
  color: palette.ink,
  backgroundColor: "rgba(15,23,42,0.92)",
  borderRadius: 10,
  lineHeight: 1.2,
} as const;

export function MapScene({ scene, meta, previous }: { scene: MapSceneData; meta: Meta; previous: MapSceneData | null }) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames, fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const world = useWorld(detailFor(scene.zoom));
  const c = landColors[meta.landStyle];

  // Timing: arrive by 45% of the scene (3 s at most), then routes, then pins.
  const arrive = Math.min(durationInFrames * 0.45, fps * 3);
  const cam = cameraAt(scene, previous, progress(frame, 0, arrive), frame / durationInFrames);
  // Keep the target clear of the headline card.
  const titled = !!(scene.headline || scene.subtitle);
  const wide = scene.projection !== "orthographic" && scene.zoom < 2;
  const focusAt: LonLat = !titled || wide ? [0.5, 0.5] : portrait ? [0.5, 0.54] : [0.6, 0.5];
  const proj = makeProjection(scene.projection, cam, width, height, focusAt);
  const path = geoPath(proj);
  const shown = world && simplifyFor(world.prepared, viewOf(scene.projection, proj, cam, width, height));
  // Outlines have points enough of their own; only long lines need bending.
  const outline = geoPath(makeProjection(scene.projection, cam, width, height, focusAt).precision(0));
  const at = (p: LonLat) => screenPoint(scene.projection, proj, cam, p);

  const drawFor = Math.min(fps * 1.4, durationInFrames * 0.25);
  const routeStart = (i: number) => arrive * 0.85 + i * fps * 0.35;
  const pinStart = (i: number) => arrive * 0.75 + i * fps * 0.2;

  // A route label sits at the middle of the part of the route that is on screen.
  const labelSpot = (r: MapSceneData["routes"][number]) => {
    const along = geoInterpolate(r.from, r.to);
    const spots = Array.from({ length: 41 }, (_, i) => at(along(i / 40))).filter(
      (p): p is LonLat => !!p && p[0] > width * 0.08 && p[0] < width * 0.92 && p[1] > height * 0.08 && p[1] < height * 0.8,
    );
    return spots.length ? spots[Math.floor(spots.length / 2)] : null;
  };

  // Labels go on the outer side of the group, so neighbours do not collide.
  const pins = scene.pins.map((pin, i) => ({ ...pin, i, p: at(pin.coords) }));
  const seen = pins.filter((x) => x.p);
  const meanX = seen.reduce((n, x) => n + x.p![0], 0) / (seen.length || 1);

  return (
    <AbsoluteFill style={{ backgroundColor: scene.projection === "orthographic" ? "#0B1120" : palette.ocean }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <path d={path({ type: "Sphere" }) ?? ""} fill={palette.ocean} stroke={palette.border} strokeWidth={2} />
        <path d={path(graticule) ?? ""} fill="none" stroke={palette.border} strokeOpacity={0.4} strokeWidth={1} />
        {shown && (
          <>
            <path d={outline(shown.land) ?? ""} fill={c.land} stroke={c.coast} strokeWidth={2} strokeLinejoin="round" />
            <path d={outline(shown.borders) ?? ""} fill="none" stroke={c.border} strokeWidth={1.5} strokeLinejoin="round" />
          </>
        )}
        {scene.routes.map((r, i) => {
          const t = progress(frame, routeStart(i), routeStart(i) + drawFor);
          if (t <= 0) return null;
          const d = path({ type: "LineString", coordinates: [r.from, r.to] }) ?? "";
          const head = at(geoInterpolate(r.from, r.to)(t));
          const dash = { pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - t, fill: "none", stroke: r.color };
          return (
            <g key={i}>
              <path d={d} {...dash} strokeWidth={16} strokeOpacity={0.22} />
              <path d={d} {...dash} strokeWidth={6} />
              {head && t < 1 && <circle cx={head[0]} cy={head[1]} r={10} fill={palette.ink} stroke={r.color} strokeWidth={5} />}
            </g>
          );
        })}
        {pins.map(({ i, p, color }) => {
          const s = pop(pinStart(i));
          if (!p || s <= 0.01) return null;
          const ring = ((frame + i * 13) % 60) / 60;
          return (
            <g key={i}>
              <circle cx={p[0]} cy={p[1]} r={14 + ring * 34} fill="none" stroke={color} strokeWidth={3} strokeOpacity={(1 - ring) * 0.8 * Math.min(1, s)} />
              <circle cx={p[0]} cy={p[1]} r={14 * s} fill={color} stroke={palette.ocean} strokeWidth={4} />
            </g>
          );
        })}
      </svg>
      <Vignette strength={0.35} />
      {scene.routes.map((r, i) => {
        const p = labelSpot(r);
        const t = progress(frame, routeStart(i) + drawFor * 0.6, routeStart(i) + drawFor * 0.6 + 12);
        if (!r.label || !p || t <= 0) return null;
        return (
          <div
            key={i}
            style={{ ...pill, left: p[0], top: p[1] + 56, padding: "8px 16px", fontSize: 26, color: r.color, opacity: t, transform: "translateX(-50%)" }}
          >
            {r.label}
          </div>
        );
      })}
      {seen.map(({ i, p, label, color }) => {
        const s = pop(pinStart(i) + 4);
        if (!label || s <= 0.01) return null;
        const left = seen.length > 1 && p![0] < meanX;
        return (
          <div
            key={i}
            style={{
              ...pill,
              left: p![0] + (left ? -34 : 34),
              top: p![1],
              padding: "10px 20px",
              fontSize: 32,
              fontWeight: 600,
              border: `2px solid ${color}`,
              opacity: Math.min(1, s),
              transform: `translate(${left ? "-100%" : "0%"}, -50%)`,
            }}
          >
            {label}
          </div>
        );
      })}
      <HeadlineCard
        headline={scene.headline}
        subtitle={scene.subtitle}
        style={portrait ? { left: 60, right: 60, top: 130 } : { left: 80, top: 80, maxWidth: 760 }}
      />
    </AbsoluteFill>
  );
}
