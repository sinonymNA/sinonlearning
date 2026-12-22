// Animated atlas map: the camera flies to the focus, highlighted countries
// fill in, routes draw themselves with something travelling along them, then
// pins and labels land.
import { geoGraticule10, geoPath } from "d3-geo";
import { useContext } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { MapScene as MapSceneData, Pin } from "../schema";
import { cameraAt, detailFor, makeProjection, screenPoint, settled, useWorld, viewOf, type LonLat } from "../geo";
import { simplifyFor, thinLand } from "../lod";
import { highlightAt, mapArrival, pinAt, routeAt } from "../sound";
import { oldMap } from "../era";
import { cameraAt as closeIn } from "../camera";
import { icons } from "../icons";
import { widthOf } from "../type";
import { BehindWords, displayType, GiltFrame, inkOn, isDark, Neatline, progress, smooth, standOut, TitleStrips, useMount, usePop, usePortrait, useStyle, WorldBackdrop } from "./shared";

const graticule = geoGraticule10();

// Where the camera's target sits on screen, clear of the title block.
export const focusSpot = (scene: MapSceneData, portrait: boolean): LonLat => {
  const wide = scene.projection !== "orthographic" && scene.zoom < 2;
  if (!(scene.headline || scene.subtitle) || wide) return [0.5, 0.47];
  return portrait ? [0.5, 0.52] : [0.58, 0.47];
};

export function mapCamera(scene: MapSceneData, previous: MapSceneData | null, frame: number, length: number, fps: number) {
  const drift = frame / length;
  if (scene.camera === "still") return settled(scene);
  if (scene.camera === "push" && !previous) return { ...settled(scene), zoom: scene.zoom * (0.82 + 0.23 * smooth(Math.min(1, drift))) };
  return cameraAt(scene, previous, progress(frame, 0, mapArrival(scene) * fps, smooth), drift);
}

// The projection on screen at a frame, for clicks and drags on the map.
export function mapProjection(scene: MapSceneData, previous: MapSceneData | null, frame: number, length: number, fps: number, width: number, height: number) {
  const cam = mapCamera(scene, previous, frame, length, fps);
  const proj = makeProjection(scene.projection, cam, width, height, focusSpot(scene, height > width));
  return { proj, toScreen: (c: LonLat) => screenPoint(scene.projection, proj, cam, c) };
}

type P = [number, number];
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function PinMark({ pin, p, s, frame, i, color, dark }: { pin: Pin; p: P; s: number; frame: number; i: number; color: string; dark: string }) {
  const [x, y] = p;
  if (pin.style === "flag")
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={0} cy={2} rx={15} ry={6} fill={dark} fillOpacity={0.35} />
        <path d="M0 2V-84" stroke={dark} strokeWidth={7} strokeLinecap="round" />
        <path d={`M3 -84Q24 -${92 + Math.sin(frame / 6) * 4} 40 -80T72 -${76 - Math.sin(frame / 6) * 4}V-44Q56 -40 40 -48T3 -50Z`} fill={color} stroke={dark} strokeWidth={5} strokeLinejoin="round" />
      </g>
    );
  if (pin.style === "burst")
    return (
      <g transform={`translate(${x} ${y}) scale(${s * (1 + Math.sin(frame / 5) * 0.05)}) rotate(${frame * 0.4})`}>
        <path d={"M" + Array.from({ length: 20 }, (_, k) => { const r = k % 2 ? 19 : 42; const a = (k / 20) * Math.PI * 2; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L") + "Z"} fill={color} stroke={dark} strokeWidth={5} strokeLinejoin="round" />
      </g>
    );
  if (pin.style === "city") return <rect x={x - 11 * s} y={y - 11 * s} width={22 * s} height={22 * s} fill="#FFFFFF" stroke={dark} strokeWidth={7} />;
  const ring = ((frame + i * 13) % 54) / 54;
  return (
    <g>
      <circle cx={x} cy={y} r={16 + ring * 44} fill="none" stroke={color} strokeWidth={5} strokeOpacity={(1 - ring) * Math.min(1, s)} />
      <circle cx={x} cy={y} r={19 * s} fill={color} stroke={dark} strokeWidth={6} />
      <circle cx={x} cy={y} r={6 * s} fill={dark} />
    </g>
  );
}

export function MapScene({ scene, previous }: { scene: MapSceneData; previous: MapSceneData | null }) {
  const behind = useContext(BehindWords);
  const { t, f, length, story } = useStyle();
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const mount = useMount();
  const world = useWorld(detailFor(scene.zoom));
  const cam = mapCamera(scene, previous, frame, length, fps);
  const globe = scene.projection === "orthographic";
  const spot = focusSpot(scene, portrait);
  const proj = makeProjection(scene.projection, cam, width, height, spot);
  const path = geoPath(proj);
  const view = viewOf(scene.projection, proj, cam, width, height);
  // Outlines have points enough of their own; only long lines need bending.
  const outline = geoPath(makeProjection(scene.projection, cam, width, height, spot).precision(0));
  const shown = world && simplifyFor(world.prepared, view);
  const land = shown ? (outline(shown.land) ?? "") : "";
  const at = (p: LonLat) => screenPoint(scene.projection, proj, cam, p) as P | null;
  const dark = t.landSide;

  const drawFor = Math.min(fps * 1.4, length * 0.28);
  // On pale land the dark casing carries the line; on land of its own colour it would vanish.
  const route = isDark(t.land) ? standOut(t.land, t.accent, "#FFFFFF") : t.accent;
  const routeStart = (i: number) => routeAt(scene, i) * fps;
  const pinStart = (i: number) => pinAt(scene, i) * fps;
  const fillStart = (i: number) => highlightAt(scene, i) * fps;

  const routes = scene.routes.map((r, i) => {
    const a = at(r.from), b = at(r.to);
    const go = progress(frame, routeStart(i), routeStart(i) + drawFor, smooth);
    if (!a || !b || go <= 0) return null;
    const mid = lerp(a, b, 0.5);
    const c: P = [mid[0] + (b[1] - a[1]) * r.bend, mid[1] - Math.abs(b[0] - a[0]) * r.bend * 0.9 - Math.abs(b[1] - a[1]) * 0.05];
    // The part drawn so far is itself a curve, so dashes stay put as it grows.
    const c1 = lerp(a, c, go), c2 = lerp(c, b, go), tip = lerp(c1, c2, go);
    const angle = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
    const color = r.color ?? route;
    return { r, i, go, color, tip, angle, d: `M${a}Q${c1} ${tip}`, label: lerp(lerp(a, c, 0.5), lerp(c, b, 0.5), 0.5) };
  });
  const pins = scene.pins.map((pin, i) => ({ pin, i, p: at(pin.coords) })).filter((x) => x.p);
  const meanX = pins.reduce((n, x) => n + x.p![0], 0) / (pins.length || 1);

  return (
    <AbsoluteFill style={{ backgroundColor: globe ? t.bg : t.ocean }}>
      {t.world && <WorldBackdrop />}
      {t.world === "museum" && <div style={{ position: "absolute", left: mount.x, top: mount.y, width: mount.w, height: mount.h, backgroundColor: "#D8D2BC", boxShadow: "0 40px 60px rgba(2,8,10,0.6)" }} />}
      {/* In a world the map is a piece of its own: on the page, or in a frame. */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, ...(t.world ? { clipPath: `inset(${mount.y}px ${width - mount.x - mount.w}px ${height - mount.y - mount.h}px ${mount.x}px)` } : {}) }}>
        {globe && cam.zoom < 2.2 && !t.world && <circle cx={width * spot[0]} cy={height * spot[1]} r={proj.scale() + 26} fill={t.contour} fillOpacity={0.55} />}
        <path d={path({ type: "Sphere" }) ?? ""} fill={t.ocean} fillOpacity={t.world === "journal" ? 0.4 : 1} stroke={t.world && globe ? t.landSide : "none"} strokeWidth={4} />
        <path d={path(graticule) ?? ""} fill="none" stroke={t.waterline} strokeOpacity={0.35} strokeWidth={2} />
        {/* Rings of colour around the coast, as on an engraved chart. */}
        <path d={land} fill="none" stroke={t.waterline} strokeOpacity={0.22} strokeWidth={58} strokeLinejoin="round" />
        <path d={land} fill="none" stroke={t.waterline} strokeOpacity={0.4} strokeWidth={26} strokeLinejoin="round" />
        <path d={land} fill={t.landSide} fillOpacity={t.world === "journal" ? 0.55 : 1} transform={`translate(0 ${t.world ? 5 : 11})`} />
        <path d={land} fill={t.land} stroke={t.world ? t.landSide : "none"} strokeWidth={2.5} strokeLinejoin="round" />
        {scene.highlights.map((h, i) => {
          const country = world?.countries.get(h.country);
          const on = progress(frame, fillStart(i), fillStart(i) + 16);
          if (!country || on <= 0) return null;
          return <path key={i} d={outline(thinLand(country.strands, view)) ?? ""} fill={h.color ?? t.highlight} fillOpacity={on} />;
        })}
        {shown && scene.borders !== "none" && <path d={outline(shown.borders) ?? ""} fill="none" stroke={t.border} strokeWidth={2.5} strokeLinejoin="round" />}
        {routes.map((x) => {
          if (!x) return null;
          const dashes = x.r.style === "dashed" ? "26 20" : undefined;
          const head = `translate(${x.tip[0]} ${x.tip[1]}) rotate(${(x.angle * 180) / Math.PI})`;
          return (
            <g key={x.i}>
              <path d={x.d} fill="none" stroke={dark} strokeWidth={19} strokeLinecap="round" />
              {x.r.arrow && x.r.traveller === "none" && <path d="M-30 -27L10 0L-30 27Z" transform={head} fill={x.color} stroke={dark} strokeWidth={11} strokeLinejoin="round" paintOrder="stroke" />}
              <path d={x.d} fill="none" stroke={x.color} strokeWidth={10} strokeLinecap="round" strokeDasharray={dashes} />
            </g>
          );
        })}
        {pins.map(({ pin, i, p }) => {
          const s = pop(pinStart(i));
          return s > 0.01 && <PinMark key={i} pin={pin} p={p!} s={s} frame={frame} i={i} color={pin.color ?? (pin.style === "burst" ? t.alert : route)} dark={dark} />;
        })}
      </svg>
      {t.world === "museum" && <div style={{ position: "absolute", left: mount.x, top: mount.y, width: mount.w, height: mount.h }}><GiltFrame w={mount.w} h={mount.h} b={44} lamp={portrait} /></div>}
      {t.world === "journal" && <div style={{ position: "absolute", left: mount.x, top: mount.y }}><Neatline w={mount.w} h={mount.h} /></div>}
      {behind}
      {/* Said in the margin, as printed maps do. */}
      {scene.borders === "auto" && oldMap(story?.year) && (
        <div style={{ position: "absolute", left: mount.x + mount.w - (t.world ? 62 : 52), top: mount.y + mount.h / 2 - 20, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ whiteSpace: "nowrap", transform: "rotate(-90deg)", fontFamily: f.text, fontWeight: 600, fontSize: portrait ? 28 : 24, color: isDark(t.ocean) ? "#FFFFFF" : t.landSide, opacity: 0.8 }}>Borders as they are today</div>
        </div>
      )}
      {scene.highlights.map((h, i) => {
        const country = world?.countries.get(h.country);
        const p = country && at(country.center);
        const on = progress(frame, fillStart(i) + 8, fillStart(i) + 22);
        // A country with a pin on it is already named by the pin.
        if (!h.label || !p || on <= 0) return null;
        const ink = inkOn(h.color ?? t.highlight);
        return (
          <div key={i} style={{ position: "absolute", left: p[0] - 400, top: p[1] - 34, width: 800, textAlign: "center", opacity: on, color: ink, ...displayType(f, 52), letterSpacing: 2 }}>
            {h.label}
          </div>
        );
      })}
      {routes.map((x) => {
        if (!x) return null;
        const Icon = x.r.traveller === "none" ? null : icons[x.r.traveller];
        const on = progress(frame, routeStart(x.i) + drawFor * 0.6, routeStart(x.i) + drawFor * 0.6 + 12);
        const onScreen = x.label[0] > width * 0.06 && x.label[0] < width * 0.94 && x.label[1] > height * 0.06 && x.label[1] < height * 0.84;
        return (
          <div key={x.i}>
            {x.r.label && on > 0 && onScreen && (
              <div style={{ position: "absolute", left: x.label[0], top: x.label[1] - 78, transform: `translate(-50%, 0) rotate(-2deg) scale(${0.8 + on * 0.2})`, opacity: on, whiteSpace: "nowrap", padding: "7px 18px 9px", backgroundColor: x.color, color: inkOn(x.color), fontFamily: f.text, fontWeight: 700, fontSize: portrait ? 40 : 32, lineHeight: 1.2 }}>
                {x.r.label}
              </div>
            )}
            {Icon && (
              <div style={{ position: "absolute", left: x.tip[0] - 42, top: x.tip[1] - 42 + Math.sin(frame / 5) * 3, width: 84, height: 84, borderRadius: 42, backgroundColor: x.color, border: `6px solid ${dark}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon width={44} height={44} color={inkOn(x.color)} strokeWidth={2.4} />
              </div>
            )}
          </div>
        );
      })}
      {pins.map(({ pin, i, p }) => {
        const s = pop(pinStart(i) + 4);
        if (!pin.label || s <= 0.01) return null;
        const left = pins.length > 1 && p![0] < meanX;
        const flag = pin.style === "flag";
        // Beside the pin, or moved in and above it when the edge is too close.
        const letters = portrait ? 52 : 44, wide = widthOf(pin.label, f, letters) + 48;
        const want = left ? p![0] - 40 - wide : p![0] + (flag ? 88 : 40);
        const x = Math.min(mount.x + mount.w - wide - 24, Math.max(mount.x + 24, want));
        const shift = Math.abs(x - want) > 1 ? -78 : flag ? -62 : 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: x, width: wide, textAlign: "center", top: p![1] + shift, whiteSpace: "nowrap",
              transform: `translateY(-50%) scale(${s})`, transformOrigin: left ? "100% 50%" : "0% 50%",
              backgroundColor: t.card, color: t.onCard, padding: "8px 0 10px", boxShadow: t.world ? "0 5px 9px rgba(20,8,0,0.45)" : `0 7px 0 ${dark}`, ...displayType(f, letters),
            }}
          >
            {pin.label}
          </div>
        );
      })}
      <TitleStrips headline={scene.headline} subtitle={scene.subtitle} w={portrait ? Math.min(900, mount.w - 80) : 900} style={{ opacity: Math.max(0, 1 - (closeIn(scene.shots, frame / fps).zoom - 1) * 2.5), left: mount.x + (t.world ? 40 : portrait ? 70 : 80), top: mount.y + (t.world ? 40 : portrait ? 150 : 76) }} />
    </AbsoluteFill>
  );
}
