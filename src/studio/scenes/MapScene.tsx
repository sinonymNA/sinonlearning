// Animated atlas map: the camera flies to the focus, highlighted countries
// fill in, routes draw themselves with something travelling along them, then
// pins and labels land.
import { geoGraticule10, geoPath, type GeoPath } from "d3-geo";
import { useContext, useId, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { MapScene as MapSceneData, Pin } from "../schema";
import { cameraAt, detailFor, landsNow, makeProjection, screenPoint, settled, useLands, useWater, useWorld, viewOf, type LonLat, type Water } from "../geo";
import { simplifyFor, thinLand, thinLines, type View } from "../lod";
import { highlightAt, mapArrival, pinAt, routeAt, yearAt, yearName } from "../sound";
import { oldMap } from "../era";
import { cameraAt as closeIn } from "../camera";
import { icons } from "../icons";
import { widthOf } from "../type";
import { contrast } from "../tidy";
import { followed } from "./follow";
import { nameSpot, TerritoryLand, useTerritories } from "./Territories";
import { BehindWords, displayType, inkOn, isDark, MapBed, MapRim, progress, smooth, standOut, TitleStrips, useMount, usePop, usePortrait, useStyle, WorldBackdrop } from "./shared";

const graticule = geoGraticule10();

// Where the camera's target sits on screen, clear of the title block.
export const focusSpot = (scene: MapSceneData, portrait: boolean): LonLat => {
  // Following, it has framed the land itself: only room for the title is left.
  if (scene.camera === "follow" && scene.areas.length) return [0.5, scene.headline || scene.subtitle ? 0.56 : 0.5];
  const wide = scene.projection !== "orthographic" && scene.zoom < 2;
  if (!(scene.headline || scene.subtitle) || wide) return [0.5, 0.47];
  return portrait ? [0.5, 0.52] : [0.58, 0.47];
};

export function mapCamera(scene: MapSceneData, previous: MapSceneData | null, frame: number, length: number, fps: number, width: number, height: number) {
  const drift = frame / length;
  const chase = followed(scene, landsNow(), frame / fps, width, height);
  if (chase) return chase;
  if (scene.camera === "still") return settled(scene);
  if ((scene.camera === "push" || scene.camera === "follow") && !previous) return { ...settled(scene), zoom: scene.zoom * (0.82 + 0.23 * smooth(Math.min(1, drift))) };
  return cameraAt(scene, previous, progress(frame, 0, mapArrival(scene) * fps, smooth), drift);
}

// The projection on screen at a frame, for clicks and drags on the map.
export function mapProjection(scene: MapSceneData, previous: MapSceneData | null, frame: number, length: number, fps: number, width: number, height: number) {
  const cam = mapCamera(scene, previous, frame, length, fps, width, height);
  const proj = makeProjection(scene.projection, cam, width, height, focusSpot(scene, height > width));
  return { proj, toScreen: (c: LonLat) => screenPoint(scene.projection, proj, cam, c) };
}

const apart = (a: string, b: string) => Math.hypot(...[1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)));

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

// An army on the march: narrow where it sets out, broad where it arrives.
function marchPath(a: P, c: P, b: P, go: number): string {
  const on = (u: number) => lerp(lerp(a, c, u), lerp(c, b, u), u), way = (u: number): P => {
    const p = lerp(a, c, u), q = lerp(c, b, u), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
  };
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]), size = Math.min(1.25, Math.max(0.55, far / 620)), head = 62 * size;
  const end = Math.max(0.02, go - (head * 0.8) / Math.max(far, head)), left: P[] = [], right: P[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = (i / 18) * end, [x, y] = on(u), [dx, dy] = way(u), w = (7 + 17 * (i / 18) * Math.min(1, go * 1.6)) * size;
    left.push([x - dy * w, y + dx * w]);
    right.unshift([x + dy * w, y - dx * w]);
  }
  const [nx, ny] = on(end), [dx, dy] = way(end), k = head * 0.82, tip: P = [nx + dx * head, ny + dy * head];
  return "M" + [...left, [nx - dy * k, ny + dx * k], tip, [nx + dy * k, ny - dx * k], ...right].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L") + "Z";
}

function Waters({ water, path, view, zoom, sea, line }: { water: Water; path: GeoPath; view: View; zoom: number; sea: string; line: string }) {
  // Only the great rivers from afar; the rest as the camera comes closer.
  const rank = zoom < 1.8 ? 2 : zoom < 3.2 ? 4 : 6;
  return (
    <>
      {water.rivers.filter((r) => r.rank <= rank).map((r) => <path key={r.rank} d={path(thinLines(r.lines, view)) ?? ""} fill="none" stroke={line} strokeWidth={Math.max(2, 5.5 - r.rank * 0.6)} strokeLinecap="round" strokeLinejoin="round" />)}
      <path d={path(thinLand(water.lakes, view)) ?? ""} fill={sea} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
    </>
  );
}

// The year, turning over as the borders move.
function Clock({ year, right, top, low, on }: { year: number; right: number; top: number; low: number | null; on: number }) {
  const { t, f } = useStyle(), text = yearName(year), size = low ? 104 : 92;
  // Figures of different widths must not make it shiver.
  const wide = Math.max(widthOf(text.replace(/\d/g, "0"), f, size), widthOf(text, f, size)) + size * 0.7;
  return (
    <div style={{ position: "absolute", ...(low ? { left: "50%", marginLeft: -wide / 2, top: low } : { right, top }), width: wide, textAlign: "center", opacity: on, backgroundColor: t.card, color: t.onCard, boxShadow: `0 10px 0 ${t.accent}`, padding: "6px 0 14px", whiteSpace: "nowrap", ...displayType(f, size) }}>{text}</div>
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
  const lands = useLands(scene.areas.some((a) => a.lands.length > 0 || a.steps.length > 0) || scene.camera === "follow"), water = useWater(scene.water);
  const cam = mapCamera(scene, previous, frame, length, fps, width, height);
  // A camera that moves a lot changes maps on the way only if it must.
  const world = useWorld(detailFor(scene.camera === "follow" ? cam.zoom : scene.zoom));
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

  const coast = "coast" + useId().replace(/\W/g, "");
  // Colours that stand out from the land and from each other.
  const landColors = useMemo(() => [t.accent, t.sides?.[0], t.highlight, t.sides?.[1], t.ocean].filter((c, i, all): c is string => !!c && contrast(c, t.land) >= 1.7 && all.slice(0, i).every((o) => !o || contrast(o, t.land) < 1.7 || apart(o, c) > 90)), [t]);
  const pins = scene.pins.map((pin, i) => ({ pin, i, p: at(pin.coords) })).filter((x) => x.p);
  const meanX = pins.reduce((n, x) => n + x.p![0], 0) / (pins.length || 1);
  // A pin's label sits beside it, or moved in and above it when the edge is too close.
  const letters = portrait ? 52 : 44;
  const tagOf = (pin: Pin, p: P) => {
    const left = pins.length > 1 && p[0] < meanX, flag = pin.style === "flag", wide = widthOf(pin.label, f, letters) + 48;
    const want = left ? p[0] - 40 - wide : p[0] + (flag ? 88 : 40), x = Math.min(mount.x + mount.w - wide - 24, Math.max(mount.x + 24, want));
    return { left, wide, x, y: p[1] + (Math.abs(x - want) > 1 ? -78 : flag ? -62 : 0) };
  };
  const tags = pins.map(({ pin, p }) => { const g = tagOf(pin, p!); return { l: Math.min(g.x, p![0] - 24), r: Math.max(g.x + (pin.label ? g.wide : 0), p![0] + 24), t: Math.min(g.y - letters * 0.8, p![1] - 24), b: Math.max(g.y + letters * 0.8, p![1] + 24) }; });
  const year = scene.clock ? yearAt(scene, frame / fps) : null;
  const territories = useTerritories(scene, lands, frame, fps, landColors), draw = { path: outline, proj, view, land: t.land, dark, coast, width, height, toScreen: at };
  const names: { l: number; r: number; t: number; b: number }[] = []; // taken by the names before
  const areas = territories.map((x) => ({ x, spot: x.area.label && x.on > 0 ? nameSpot(x, draw, ([a, b]) => a > mount.x + 90 && a < mount.x + mount.w - 90 && b > mount.y + 60 && b < mount.y + mount.h - 60) : null, color: x.color }))
  .map((a) => {
    if (!a.spot) return { ...a, name: null };
    // As large as its land allows, as a mapmaker letters it, and never past the map.
    const [l, r] = a.spot.room.map((v) => Math.min(mount.x + mount.w, Math.max(mount.x, v))), label = a.x.area.label, unit = widthOf(label, f, 1.02) + label.length * 0.04;
    const size = Math.min(Math.max(portrait ? 38 : 32, Math.min(96, ((r - l) * 0.84) / unit)), (mount.w - 48) / unit), wide = unit * size;
    const x = Math.min(mount.x + mount.w - wide - 20, Math.max(mount.x + 20, (l + r - wide) / 2)), y = Math.min(mount.y + mount.h - 90, Math.max(mount.y + 20, a.spot.mid[1] - size * 0.67));
    // Clear of the pins and their labels, if there is room above or below.
    const clear = [0, 1.7, -1.7, 2.8, -2.8, 4, -4].map((n) => y + n * size).find((top) => top > mount.y + 10 && top + size * 1.4 < mount.y + mount.h - 10 && [...tags, ...names].every((g) => x + wide + 14 < g.l || x - 14 > g.r || top + size * 1.5 < g.t || top - 8 > g.b)) ?? y;
    names.push({ l: x, r: x + wide, t: clear, b: clear + size * 1.4 });
    return { ...a, name: { size, wide, spills: a.x.area.style !== "held" || wide > (r - l) * 0.86 || clear !== y, x, y: clear } };
  });
  // Is there a territory's name where this label would go?
  const taken = (x: number, top: number, wide: number) => areas.some(({ name }) => name && x + wide / 2 > name.x - 14 && x - wide / 2 < name.x + name.wide + 14 && top + 62 > name.y && top < name.y + name.size * 1.4);
  // A route is never the colour of the land it crosses.
  const overLand = [route, t.sides?.[1], t.sides?.[0], t.highlight].find((c) => c && contrast(c, t.land) >= 1.7 && areas.every((a) => apart(a.color, c) > 90)) ?? dark;
  const routes = scene.routes.map((r, i) => {
    const a = at(r.from), b = at(r.to);
    const go = progress(frame, routeStart(i), routeStart(i) + drawFor, smooth);
    if (!a || !b || go <= 0) return null;
    const mid = lerp(a, b, 0.5);
    const c: P = [mid[0] + (b[1] - a[1]) * r.bend, mid[1] - Math.abs(b[0] - a[0]) * r.bend * 0.9 - Math.abs(b[1] - a[1]) * 0.05];
    // The part drawn so far is itself a curve, so dashes stay put as it grows.
    const c1 = lerp(a, c, go), c2 = lerp(c, b, go), tip = lerp(c1, c2, go);
    const angle = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
    const color = r.color ?? overLand;
    return { r, i, go, color, tip, angle, d: `M${a}Q${c1} ${tip}`, march: r.style === "army" ? marchPath(a, c, b, go) : "", label: lerp(lerp(a, c, 0.5), lerp(c, b, 0.5), 0.5), steep: Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) * 1.2 };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: globe ? t.bg : t.ocean }}>
      {t.world && <WorldBackdrop />}
      <MapBed {...mount} />
      {/* In a world the map is a piece of its own: on the page, or in a frame. */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, ...(t.world ? { clipPath: `inset(${mount.y}px ${width - mount.x - mount.w}px ${height - mount.y - mount.h}px ${mount.x}px)` } : {}) }}>
        {globe && cam.zoom < 2.2 && !t.world && <circle cx={width * spot[0]} cy={height * spot[1]} r={proj.scale() + 26} fill={t.contour} fillOpacity={0.55} />}
        {/* Close up, a flat map has no end: the sea goes on past the pole. */}
        {!globe && cam.zoom > 1.3 && <path d={`M0 0H${width}V${height}H0Z${path({ type: "Sphere" }) ?? ""}`} fillRule="evenodd" fill={t.ocean} fillOpacity={(t.world === "journal" ? 0.4 : 1) * progress(cam.zoom, 1.3, 1.8)} />}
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
        {territories.some((x) => x.on > 0) && <defs><clipPath id={coast}><path d={land} /></clipPath></defs>}
        <TerritoryLand list={territories} d={draw} />
        {water && <Waters water={water} path={outline} view={view} zoom={cam.zoom} sea={t.ocean} line={t.waterline} />}
        {territories.some((x) => x.on > 0) && t.world && <path d={land} fill="none" stroke={t.landSide} strokeWidth={2.5} strokeLinejoin="round" />}
        {routes.map((x) => {
          if (!x) return null;
          if (x.march) return <path key={x.i} d={x.march} fill={x.color} stroke={dark} strokeWidth={9} strokeLinejoin="round" paintOrder="stroke" />;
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
      {t.world && <MapRim {...mount} lamp={portrait} />}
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
      {areas.map(({ x, name, color }) => {
        const seen = x.on * (x.now > 0 ? 1 : progress(x.go, 0.25, 0.7));
        if (!name || seen <= 0) return null;
        return (
          <div key={x.i} style={{ position: "absolute", left: name.x, top: name.y, width: name.wide, textAlign: "center", whiteSpace: "nowrap", opacity: seen, color: color === t.accent ? t.onAccent : inkOn(color), ...displayType(f, name.size), letterSpacing: name.size * 0.035, ...(name.spills ? { backgroundColor: color, boxShadow: `0 0 0 ${name.size * 0.2}px ${color}` } : {}) }}>{x.area.label}</div>
        );
      })}
      {routes.map((x) => {
        if (!x) return null;
        const Icon = x.march || x.r.traveller === "none" ? null : icons[x.r.traveller];
        const on = progress(frame, routeStart(x.i) + drawFor * 0.6, routeStart(x.i) + drawFor * 0.6 + 12);
        // Above the line; beside it when the line runs up and down.
        const wide = widthOf(x.r.label ?? "", f, portrait ? 40 : 32) + 36, over = x.steep ? x.label[0] + (x.label[0] + wide + 60 < mount.x + mount.w ? 1 : -1) * (wide / 2 + 46) : x.label[0];
        const onScreen = x.label[0] > width * 0.06 && x.label[0] < width * 0.94 && x.label[1] > height * 0.06 && x.label[1] < height * 0.84;
        return (
          <div key={x.i}>
            {x.r.label && on > 0 && onScreen && (
              <div style={{ position: "absolute", left: over, top: x.label[1] + ((x.steep ? [-26, -90, 40] : [-78, 40, 90, -140]).find((by) => !taken(over, x.label[1] + by, wide)) ?? -78), transform: `translate(-50%, 0) rotate(-2deg) scale(${0.8 + on * 0.2})`, opacity: on, whiteSpace: "nowrap", padding: "7px 18px 9px", backgroundColor: x.color, color: inkOn(x.color), fontFamily: f.text, fontWeight: 700, fontSize: portrait ? 40 : 32, lineHeight: 1.2 }}>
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
        const { left, wide, x, y } = tagOf(pin, p!);
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: x, width: wide, textAlign: "center", top: y, whiteSpace: "nowrap",
              transform: `translateY(-50%) scale(${s})`, transformOrigin: left ? "100% 50%" : "0% 50%",
              backgroundColor: t.card, color: t.onCard, padding: "8px 0 10px", boxShadow: t.world ? "0 5px 9px rgba(20,8,0,0.45)" : `0 7px 0 ${dark}`, ...displayType(f, letters),
            }}
          >
            {pin.label}
          </div>
        );
      })}
      {year !== null && <Clock year={year} right={width - mount.x - mount.w + (t.world ? 40 : 70)} top={mount.y + (t.world ? 40 : 76)} low={portrait ? mount.y + mount.h * 0.86 : null} on={progress(frame, 6, 18)} />}
      <TitleStrips headline={scene.headline} subtitle={scene.subtitle} w={portrait ? Math.min(900, mount.w - 80) : 900} style={{ opacity: Math.max(0, 1 - (closeIn(scene.shots, frame / fps).zoom - 1) * 2.5), left: mount.x + (t.world ? 40 : portrait ? 70 : 80), top: mount.y + (t.world ? 40 : portrait ? 150 : 76) }} />
    </AbsoluteFill>
  );
}
