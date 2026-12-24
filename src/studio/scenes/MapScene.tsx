// Animated atlas map: the camera flies to the focus, highlighted countries
// fill in, routes draw themselves with something travelling along them, then
// pins and labels land.
import { geoGraticule10, geoPath, type GeoPath } from "d3-geo";
import { useContext, useId, useMemo, type CSSProperties } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { MapScene as MapSceneData, Pin } from "../schema";
import { cameraAt, detailFor, landsNow, makeProjection, screenPoint, settled, useLands, useWater, useWorld, viewOf, type LonLat, type Water } from "../geo";
import { simplifyFor, thinLand, thinLines, type View } from "../lod";
import { dateAt, figuresAt, highlightAt, mapArrival, pinAt, routeAt, routeSpan } from "../clock";
import { months, partsOf, yearName } from "../dates";
import { mapColors, mix, unlike, WASH, wordsOn } from "../palette";
import { oldMap } from "../era";
import { cameraAt as closeIn } from "../camera";
import { icons } from "../icons";
import type { Box } from "../place";
import type { FontPair } from "../themes";
import { fitSize, linesOf, widthOf } from "../type";
import { FLOOR } from "../upright";
import { contrast } from "../tidy";
import { cutTimes, followed, stand } from "./follow";
import { besideLine, drawnLine, keepIn, lerp, lineOf, lineThrough, marchOf, nameBox, nowAt, routeTag, shotsOf, tagWide, travelled, along, type P, type Shot } from "./labels";
import { FrontLines, frontNow, useFronts, type FrontNow } from "./Fronts";
import { Relief } from "./Relief";
import { Circles, Key, keyBox, Tints, useNumbers } from "./Figures";
import { nameShown, nameSpot, territoryAt, TerritoryLand, useDomains } from "./Territories";
import { BehindWords, displayType, inkOn, isDark, MapBed, MapRim, progress, smooth, standOut, TitleStrips, useMount, usePop, usePortrait, useStyle, WorldBackdrop } from "./shared";

const graticule = geoGraticule10();

// Where the camera's target sits on screen, clear of the title block.
export const focusSpot = (scene: MapSceneData, portrait: boolean): LonLat => {
  // Following, it has framed the land itself: only room for the title is left.
  if (scene.camera === "follow" && scene.areas.length + scene.pins.length + scene.routes.length + scene.fronts.length) return [0.5, stand(scene, portrait)[0]];
  const wide = scene.projection !== "orthographic" && scene.zoom < 2;
  if (!(scene.headline || scene.subtitle) || wide) return [0.5, 0.47];
  return portrait ? [0.5, 0.52] : [0.58, 0.47];
};

export function mapCamera(scene: MapSceneData, previous: MapSceneData | null, frame: number, length: number, fps: number, width: number, height: number) {
  const drift = frame / length;
  const chase = followed(scene, landsNow(scene.cuts), frame / fps, width, height);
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

// The date, turning over as things happen. Figures and months of different
// widths must not make it shiver.
const clockSize = (date: number, f: FontPair, size: number) => {
  const p = partsOf(date), zero = (x: string) => x.replace(/\d/g, "0"), text = yearName(date);
  const all = p.month === undefined ? [text, zero(text)] : months.map((m) => zero(text).replace(months[p.month!], m));
  return Math.max(...all.map((x) => widthOf(x, f, size))) + size * 0.7;
};
function Clock({ date, box, size, on }: { date: number; box: Box; size: number; on: number }) {
  const { t, f } = useStyle(), width = useVideoConfig().width, wide = clockSize(date, f, size), x = usePortrait() ? (box.l + box.r) / 2 - wide / 2 : box.r < width * 0.7 ? box.l : box.r - wide;
  return (
    <div style={{ position: "absolute", left: x, top: box.t, width: wide, textAlign: "center", opacity: on, backgroundColor: t.card, color: t.onCard, boxShadow: `0 10px 0 ${t.accent}`, padding: "6px 0 14px", whiteSpace: "nowrap", ...displayType(f, size) }}>{yearName(date)}</div>
  );
}
// Words that the author put on the map: names keep off them.
function noteBox(l: MapSceneData["layers"][number], f: FontPair, w: number, h: number): Box | null {
  if (l.kind !== "text") return null;
  const size = l.size * Math.min(w, h), wide = l.w * w, one = widthOf(l.text, f, size) * (l.font === "hand" ? 0.8 : 1), rows = Math.max(1, Math.ceil(one / Math.max(1, wide - size * 0.76))), across = Math.min(wide, one + size * 0.8), high = rows * size * 1.2 + size * 0.4;
  return { l: l.x * w - across / 2 - 30, r: l.x * w + across / 2 + 30, t: l.y * h - high / 2 - 20, b: l.y * h + high / 2 + 20 };
}
// The room the title block takes.
export function titleBox(scene: Pick<MapSceneData, "headline" | "subtitle">, f: FontPair, x: number, y: number, w: number, tall: boolean): Box | null {
  if (!scene.headline && !scene.subtitle) return null;
  let wide = 0, high = 0;
  if (scene.headline) {
    const words = scene.headline.replace(/\*/g, "").split(/\s+/).filter(Boolean), size = fitSize(scene.headline, f, w, tall ? 260 : 210, tall ? 116 : 98, 0.96), lines = linesOf(scene.headline, f, w - size * 0.96, size);
    wide = Math.max(...lines.map((l) => widthOf(l.map((i) => words[i]).join(" "), f, size))) + size;
    high = lines.length * size * f.scale * 1.16 + size * 0.6;
  }
  if (scene.subtitle) {
    const size = tall ? 46 : 38, long = scene.subtitle.length * size * 0.54 + size;
    wide = Math.max(wide, Math.min(w, long));
    high += Math.ceil(long / w) * size * 1.28 + size * 0.6;
  }
  return { l: x, t: y, r: x + Math.min(w, wide), b: y + high };
}

export function MapScene({ scene, previous }: { scene: MapSceneData; previous: MapSceneData | null }) {
  const behind = useContext(BehindWords);
  const { t, f, length, story } = useStyle();
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const mount = useMount();
  const lands = useLands(scene.areas.some((a) => a.lands.length > 0 || a.steps.length > 0) || scene.camera === "follow" || !!scene.figures, scene.cuts), water = useWater(scene.water);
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
  const dark = t.landSide, seconds = frame / fps;

  // On pale land the dark casing carries the line; on land of its own colour it would vanish.
  const route = isDark(t.land) ? standOut(t.land, t.accent, "#FFFFFF") : t.accent;
  const pinStart = (i: number) => pinAt(scene, i) * fps;
  const fillStart = (i: number) => highlightAt(scene, i) * fps;

  const coast = "coast" + useId().replace(/\W/g, "");
  const colors = useMemo(() => mapColors(t), [t]);
  // Neighbours in the background each have a tint of their own.
  const washOf = (i: number) => { const n = scene.highlights.slice(0, i).filter((h) => h.quiet).length; return mix(t.land, scene.highlights[i].color ?? colors[(n + 1) % colors.length], isDark(t.land) ? 0.24 : 0.3); };
  const domains = useDomains(scene, lands, colors), territories = domains.map((x) => territoryAt(x, seconds));
  const lines = useFronts(scene, colors), fronts = lines.map((x) => frontNow(x, scene, seconds)).filter((x): x is FrontNow => !!x);
  const numbers = useNumbers(scene, lands, seconds, colors[0]), key = keyBox(scene, mount, portrait, height);
  const letters = portrait ? 52 : 44, titleX = mount.x + (t.world ? 40 : portrait ? 70 : 80), titleY = mount.y + (t.world ? 40 : portrait ? 150 : 76), titleW = portrait ? Math.min(900, mount.w - 80) : 900;
  const date = scene.clock ? dateAt(scene, seconds) : null, dated = date !== null, clockType = portrait ? 104 : 92;
  // The clock keeps room for its longest reading.
  const clockBox = useMemo((): Box | null => {
    if (!dated) return null;
    const wide = Math.max(...[...scene.areas.flatMap((a) => [a.year, ...a.steps.map((x) => x.year)]), ...scene.fronts.flatMap((a) => [a.year, ...a.steps.map((x) => x.year)]), ...scene.pins.map((p) => p.year), ...scene.routes.map((r) => r.year)].filter((y) => y !== undefined).map((y) => clockSize(y, f, clockType)));
    const beside = portrait ? scene.layers.map((l) => noteBox(l, f, width, height)).find((b) => b && b.b > height * 0.68 && b.t < height * 0.82) : null;
    const x = beside ? ((beside.l + beside.r) / 2 > width / 2 ? mount.x + 40 : mount.x + mount.w - 40 - wide) : portrait ? width / 2 - wide / 2 : mount.x + mount.w - (t.world ? 40 : 70) - wide, y = portrait ? Math.min(mount.y + mount.h * 0.86, FLOOR - clockType * 1.5) : mount.y + (t.world ? 40 : 76);
    // On a narrower picture the headline reaches as far as the date, which then stands under it.
    const title = portrait ? null : titleBox(scene, f, titleX, titleY, titleW, portrait), under = title && title.r + 30 > x;
    return under ? { l: titleX, t: title.b + 30, r: titleX + wide, b: title.b + 30 + clockType * 1.5 } : { l: x, t: y, r: x + wide, b: y + clockType * 1.5 };
  }, [dated, scene, f, clockType, portrait, width, height, mount.x, mount.y, mount.w, mount.h, t.world, titleX, titleY, titleW]);
  const shots = useMemo((): Shot[] => {
    const title = titleBox(scene, f, titleX, titleY, titleW, portrait), centres = scene.highlights.map((h) => world?.countries.get(h.country)?.center ?? null);
    const fixed = [title, clockBox, keyBox(scene, { x: mount.x, y: mount.y, w: mount.w, h: mount.h }, portrait, height), { l: width * 0.12, r: width * 0.88, t: height * (portrait ? 0.825 : 0.87), b: height }, ...scene.layers.map((l) => noteBox(l, f, width, height))].filter((b): b is Box => !!b);
    return shotsOf({
      scene, domains, centres, fronts: lines, f, frame: { x: mount.x, y: mount.y, w: mount.w, h: mount.h }, tall: portrait, letters, fixed, arrive: mapArrival(scene),
      breaks: [...lines.flatMap((x) => x.at.slice(1)), ...domains.flatMap((x) => x.stages.map((s) => s.at)), ...cutTimes(scene, lands, width, height)],
      lens: (sec) => {
        const c = mapCamera(scene, previous, sec * fps, length, fps, width, height), q = makeProjection(scene.projection, c, width, height, focusSpot(scene, portrait));
        return { at: (p) => screenPoint(scene.projection, q, c, p) as P | null, view: viewOf(scene.projection, q, c, width, height) };
      },
    });
  }, [scene, previous, domains, lines, lands, world, f, mount.x, mount.y, mount.w, mount.h, titleX, titleY, titleW, portrait, letters, clockBox, width, height, fps, length]);
  const mixed = (a: P, b: P, u: number): P => lerp(a, b, u);

  const pins = scene.pins.map((pin, i) => ({ pin, i, p: at(pin.coords) })).filter((x) => x.p).map((x) => {
    const spot = nowAt(shots, seconds, (s) => s.pins.get(x.i), (a, b, u) => ({ by: mixed(a.by, b.by, u), far: b.far })), w = tagWide(x.pin.label, f, letters);
    return { ...x, p: x.p!, tag: spot && { x: x.p![0] + spot.by[0], y: x.p![1] + spot.by[1], w, far: spot.far, by: spot.by } };
  });
  const draw = { path: outline, proj, view, land: t.land, dark, coast, width, height, toScreen: at };
  const names = territories.map((x) => {
    const seen = x.area.label ? nameShown(x) : 0, spot = seen > 0 ? nameSpot(x, draw, ([a, b]) => a > mount.x + 90 && a < mount.x + mount.w - 90 && b > mount.y + 60 && b < mount.y + mount.h - 60) : null;
    if (!spot) return null;
    const box = nameBox(x.area.label, spot, f, mount, portrait), by = nowAt(shots, seconds, (s) => s.names.get(x.i), mixed) ?? [0, 0];
    return { land: x, seen, ...box, x0: box.x + by[0] * box.wide, y0: box.y + by[1] * box.size, moved: Math.hypot(by[0] * box.wide, by[1] * box.size) > box.size * 1.2, mid: spot.mid, ink: wordsOn(box.over || x.area.style !== "held" || Math.hypot(...by) > 0.05 ? x.color : mix(t.land, x.color, WASH)), spills: box.over || x.area.style !== "held" || Math.hypot(...by) > 0.05 };
  });
  // A route is never the colour of the land it crosses.
  const overLand = [route, ...colors].find((c) => contrast(c, t.land) >= 1.7 && territories.every((a) => unlike(a.color, c) > 0.12)) ?? dark;
  const routes = scene.routes.map((r, i) => {
    const start = routeAt(scene, i), u = (seconds - start) / routeSpan(scene, i), l = u > 0 ? lineOf(r, at) : null;
    if (!l) return null;
    const go = travelled(l, Math.min(1, u)), { p: tip, dir } = along(l, go), pts = drawnLine(l, go), color = r.color ?? overLand, all = l.long[l.long.length - 1];
    const spot = r.label ? nowAt(shots, seconds, (s) => s.routes.get(i), mixed) : undefined, size = routeTag(r.label ?? "", f, portrait), held = spot && keepIn(besideLine(l, spot, size.w, size.h, r.style === "army" ? 34 : 16), size.w, size.h, mount);
    return { r, i, go, color, tip, angle: Math.atan2(dir[1], dir[0]), d: "M" + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L"), march: r.style === "army" ? marchOf(l, go, r.left) : "",
      stops: (r.smooth ? [] : r.via).map((v, k) => ({ p: at(v)!, on: go * all >= l.long[l.stops[k]] - 1 })), tag: spot && held && { ...size, at: held.at, on: held.seen * progress(u, spot[0] * 0.8, spot[0] * 0.8 + 0.2) } };
  });

  const paper: CSSProperties = { position: "absolute", inset: 0, ...(t.world ? { clipPath: `inset(${mount.y}px ${width - mount.x - mount.w}px ${height - mount.y - mount.h}px ${mount.x}px)` } : {}) };
  const under = (
    <>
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
          return <path key={i} d={outline(thinLand(country.strands, view)) ?? ""} fill={h.quiet ? washOf(i) : (h.color ?? t.highlight)} fillOpacity={on} />;
        })}
        {numbers && scene.figures?.as === "tint" && <Tints n={numbers} d={draw} />}
        {shown && scene.borders !== "none" && <path d={outline(shown.borders) ?? ""} fill="none" stroke={t.border} strokeWidth={2.5} strokeLinejoin="round" />}
        {(territories.some((x) => x.on > 0) || fronts.length > 0) && <defs><clipPath id={coast}><path d={land} /></clipPath></defs>}
        <TerritoryLand list={territories} d={draw} newest={scene.oneHolder} seconds={seconds} oldBorder={scene.oldBorder} />
    </>
  );
  const over = (
    <>
        {water && <Waters water={water} path={outline} view={view} zoom={cam.zoom} sea={t.ocean} line={t.waterline} />}
        {territories.some((x) => x.on > 0) && t.world && <path d={land} fill="none" stroke={t.landSide} strokeWidth={2.5} strokeLinejoin="round" />}
        {fronts.length > 0 && <defs><clipPath id={coast + "b"}><path d={land} /></clipPath></defs>}
        <FrontLines list={fronts} at={at} path={outline} dark={dark} coast={coast + "b"} />
        {numbers && scene.figures?.as === "circles" && <Circles n={numbers} unit={scene.figures.unit} at={at} dark={dark} frame={mount} />}
        {/* A name that had to step aside is tied to its land. */}
        {names.map((n) => n?.moved && <path key={n.land.i} d={`M${n.mid[0]} ${n.mid[1]}L${n.x0 + n.wide / 2} ${n.y0 + n.size * 0.7}`} stroke={n.land.color} strokeWidth={6} strokeLinecap="round" opacity={n.seen} />)}
        {routes.map((x) => {
          if (!x) return null;
          if (x.march) return <path key={x.i} d={x.march} fill={x.color} stroke={dark} strokeWidth={9} strokeLinejoin="round" paintOrder="stroke" />;
          const dashes = x.r.style === "dashed" ? "26 20" : undefined;
          const head = `translate(${x.tip[0]} ${x.tip[1]}) rotate(${(x.angle * 180) / Math.PI})`;
          return (
            <g key={x.i}>
              <path d={x.d} fill="none" stroke={dark} strokeWidth={19} strokeLinecap="round" strokeLinejoin="round" />
              {x.r.arrow && x.r.traveller === "none" && <path d="M-30 -27L10 0L-30 27Z" transform={head} fill={x.color} stroke={dark} strokeWidth={11} strokeLinejoin="round" paintOrder="stroke" />}
              <path d={x.d} fill="none" stroke={x.color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashes} />
              {x.stops.map((s, k) => s.on && <circle key={k} cx={s.p[0]} cy={s.p[1]} r={11} fill={t.card} stroke={dark} strokeWidth={6} />)}
            </g>
          );
        })}
        {pins.map(({ i, p, tag }) => tag?.far && frame > pinStart(i) + 6 && <path key={i} d={`M${p[0]} ${p[1]}L${tag.x} ${tag.y}`} stroke={dark} strokeWidth={5} />)}
        {pins.map(({ pin, i, p }) => {
          const s = pop(pinStart(i));
          return s > 0.01 && <PinMark key={i} pin={pin} p={p} s={s} frame={frame} i={i} color={pin.color ?? (pin.style === "burst" ? t.alert : route)} dark={dark} />;
        })}
    </>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: globe ? t.bg : t.ocean }}>
      {t.world && <WorldBackdrop />}
      <MapBed {...mount} />
      {/* In a world the map is a piece of its own: on the page, or in a frame. */}
      {scene.relief ? (
        <>
          <svg width={width} height={height} style={paper}>{under}</svg>
          <Relief proj={proj} cam={cam} globe={globe} box={mount} shade={t.landSide} strength={isDark(t.land) ? 1.1 : 0.85} />
          <svg width={width} height={height} style={paper}>{over}</svg>
        </>
      ) : <svg width={width} height={height} style={paper}>{under}{over}</svg>}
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
        if (h.quiet) {
          // As an atlas letters a country: wide, pale and under everything else.
          const wash = washOf(i), size = portrait ? 38 : 32, half = h.label.length * size * 0.5 + 40, y = titleBox(scene, f, titleX, titleY, titleW, portrait)?.b ?? mount.y;
          if (p[0] < mount.x || p[0] > mount.x + mount.w || p[1] < y + size || p[1] > mount.y + mount.h - 50) return null;
          const x = Math.max(mount.x + half, Math.min(mount.x + mount.w - half, p[0]));
          return <div key={i} style={{ position: "absolute", left: x - 400, width: 800, top: p[1] - size * 0.6 + (nowAt(shots, seconds, (s) => s.countries.get(i), (a, b, u) => a + (b - a) * u) ?? 0), textAlign: "center", opacity: on * 0.85, color: isDark(wash) ? mix(wash, "#FFFFFF", 0.72) : mix(wash, dark, 0.78), fontFamily: f.text, fontWeight: 700, fontSize: size, lineHeight: 1.2, letterSpacing: size * 0.22, textTransform: "uppercase" }}>{h.label}</div>;
        }
        const ink = inkOn(h.color ?? t.highlight);
        return (
          <div key={i} style={{ position: "absolute", left: p[0] - 400, top: p[1] - 34 + (nowAt(shots, seconds, (s) => s.countries.get(i), (a, b, u) => a + (b - a) * u) ?? 0), width: 800, textAlign: "center", opacity: on, color: ink, ...displayType(f, 52), letterSpacing: 2 }}>
            {h.label}
          </div>
        );
      })}
      {names.map((n) => n && (
        <div key={n.land.i} style={{ position: "absolute", left: n.x0, top: n.y0, width: n.wide, textAlign: "center", whiteSpace: "nowrap", opacity: n.seen, color: n.ink, ...displayType(f, n.size), letterSpacing: n.size * 0.035, ...(n.spills ? { backgroundColor: n.land.color, boxShadow: `0 0 0 ${n.size * 0.2}px ${n.land.color}` } : {}) }}>{n.land.area.label}</div>
      ))}
      {routes.map((x) => {
        if (!x) return null;
        const Icon = x.march || x.r.traveller === "none" ? null : icons[x.r.traveller];
        return (
          <div key={x.i}>
            {x.tag && x.tag.on > 0 && (
              <div style={{ position: "absolute", left: x.tag.at[0], top: x.tag.at[1], transform: `translate(-50%, -50%) rotate(-2deg) scale(${0.8 + x.tag.on * 0.2})`, opacity: x.tag.on, whiteSpace: "nowrap", padding: "7px 18px 9px", backgroundColor: x.color, color: wordsOn(x.color), fontFamily: f.text, fontWeight: 700, fontSize: x.tag.size, lineHeight: 1.2 }}>
                {x.r.label}
              </div>
            )}
            {Icon && (
              <div style={{ position: "absolute", left: x.tip[0] - 42, top: x.tip[1] - 42 + Math.sin(frame / 5) * 3, width: 84, height: 84, borderRadius: 42, backgroundColor: x.color, border: `6px solid ${dark}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon width={44} height={44} color={wordsOn(x.color)} strokeWidth={2.4} />
              </div>
            )}
          </div>
        );
      })}
      {fronts.map((x) => {
        const l = x.label ? lineThrough(x.line.map(at)) : null, spot = l && nowAt(shots, seconds, (s) => s.fronts.get(x.i), mixed), size = routeTag(x.label, f, portrait), p = l && spot && keepIn(besideLine(l, spot, size.w, size.h, 34), size.w, size.h, mount);
        return p && p.seen > 0 && <div key={x.i} style={{ position: "absolute", left: p.at[0], top: p.at[1], transform: "translate(-50%, -50%)", opacity: p.seen * x.on * progress(x.draw, 0.5, 1), whiteSpace: "nowrap", padding: "7px 18px 9px", backgroundColor: x.color, color: wordsOn(x.color), border: `4px solid ${dark}`, fontFamily: f.text, fontWeight: 700, fontSize: size.size, lineHeight: 1.2 }}>{x.label}</div>;
      })}
      {pins.map(({ pin, i, tag }) => {
        const s = pop(pinStart(i) + 4);
        if (!tag || s <= 0.01) return null;
        // Off the paper while the camera is on its way: its name waits with it.
        if (tag.x - tag.w / 2 < mount.x - 30 || tag.x + tag.w / 2 > mount.x + mount.w + 30 || tag.y < mount.y || tag.y > mount.y + mount.h) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: tag.x - tag.w / 2, width: tag.w, textAlign: "center", top: tag.y, whiteSpace: "nowrap",
              transform: `translateY(-50%) scale(${s})`, transformOrigin: `${50 - (tag.by[0] / tag.w) * 100}% ${50 - (tag.by[1] / (letters * 1.62)) * 100}%`,
              backgroundColor: t.card, color: t.onCard, padding: "8px 0 10px", boxShadow: t.world ? "0 5px 9px rgba(20,8,0,0.45)" : `0 7px 0 ${dark}`, ...displayType(f, letters),
            }}
          >
            {pin.label}
          </div>
        );
      })}
      {numbers && key && <Key n={numbers} scene={scene} box={key} land={t.land} on={progress(seconds, figuresAt(scene), figuresAt(scene) + 0.5)} />}
      {date !== null && clockBox && <Clock date={date} box={clockBox} size={clockType} on={progress(frame, 6, 18)} />}
      <TitleStrips headline={scene.headline} subtitle={scene.subtitle} w={titleW} style={{ opacity: Math.max(0, 1 - (closeIn(scene.shots, seconds).zoom - 1) * 2.5), left: titleX, top: titleY }} />
    </AbsoluteFill>
  );
}
