// Title cards, quotations, timelines, head-to-heads and the empty stage.
import { useMemo } from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { playable } from "../media";
import { eventTimes } from "../sound";
import { linesOf, smallWidth, spoken } from "../type";
import { quoteTop } from "../upright";
import { ContourBackdrop, displayType, fitLine, fitSize, MapBackdrop, MovingType, Paper, PaperBackdrop, Picture, PictureBackdrop, progress, smooth, Strip, usePop, usePortrait, useShape, useStyle, Vignette } from "./shared";
import { useWorld, makeProjection } from "../geo";
import { geoGraticule10, geoPath } from "d3-geo";

const graticule = geoGraticule10();

// A globe that turns to where the story happens, half off the screen; in the museum, on its stand.
export function TurningGlobe({ centered, place }: { centered: boolean; place?: [number, number] }) {
  const { t, story } = useStyle();
  const [lon, lat] = place ?? story?.place ?? [30, 18];
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const world = useWorld("110m");
  const size = Math.min(width, height);
  const tall = height > width, stand = t.world === "museum" && !centered;
  const drawn = !!t.world && t.world !== "museum" && t.world !== "comic" && !centered; // whole, like an engraving on the page
  const zoom = centered ? 1.02 : stand ? (tall ? 0.76 : 0.72) : drawn ? (tall ? 0.92 : 0.8) : 1.32;
  const at: [number, number] = centered ? [0.5, 0.5] : stand ? (tall ? [0.5, 0.64] : [0.79, 0.45]) : drawn ? (tall ? [0.5, 0.71] : [0.77, 0.5]) : tall ? [0.64, 0.95] : [0.87, 0.62];
  const rise = stand || drawn ? 1 : progress(frame, 0, 26);
  const [cx, cy, r] = [width * at[0], height * at[1], size * 0.42 * zoom], floor = height * (tall ? 0.915 : 0.93);
  const proj = makeProjection("orthographic", { lon: lon - 75 * (1 - progress(frame, 0, 75)) + frame * 0.05, lat: Math.min(48, Math.max(-48, lat * 0.85)), zoom }, width, height, at);
  const path = geoPath(proj);
  const land = world ? (geoPath(proj.precision(0.2))({ type: "MultiPolygon", coordinates: world.prepared.polygons.map((rings) => rings.map((r) => r.pts)) }) ?? "") : "";
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - rise) * size * 0.25}px)`, opacity: centered ? (t.world ? 0.25 : 0.4) : 1 }}>
      {stand && (
        <g>
          <ellipse cx={cx} cy={floor + 4} rx={r * 0.72} ry={r * 0.09} fill="#050302" fillOpacity={0.55} />
          <path d={`M${cx - r * 0.13} ${cy + r}L${cx - r * 0.09} ${floor - r * 0.16}H${cx + r * 0.09}L${cx + r * 0.13} ${cy + r}Z`} fill="#4A2F1A" />
          <path d={`M${cx - r * 0.02} ${cy + r}L${cx - r * 0.02} ${floor - r * 0.16}H${cx + r * 0.03}L${cx + r * 0.05} ${cy + r}Z`} fill="#7A5232" />
          <path d={`M${cx - r * 0.5} ${floor}Q${cx - r * 0.45} ${floor - r * 0.17} ${cx} ${floor - r * 0.2}Q${cx + r * 0.45} ${floor - r * 0.17} ${cx + r * 0.5} ${floor}Z`} fill="#3B2413" />
          <circle cx={cx} cy={cy} r={r + 26} fill="none" stroke="#7A5A24" strokeWidth={22} />
          <circle cx={cx} cy={cy} r={r + 26} fill="none" stroke="#E3BC6C" strokeWidth={9} />
        </g>
      )}
      {!stand && !drawn && <circle cx={cx} cy={cy} r={r + 24} fill={t.contour} />}
      <circle cx={cx} cy={cy} r={r} fill={t.ocean} stroke={drawn ? t.landSide : "none"} strokeWidth={6} />
      {drawn && <circle cx={cx} cy={cy} r={r + 20} fill="none" stroke={t.landSide} strokeWidth={2.5} />}
      <path d={path(graticule) ?? ""} fill="none" stroke={t.waterline} strokeOpacity={0.4} strokeWidth={2.5} />
      <path d={land} fill={t.landSide} transform="translate(0 9)" />
      <path d={land} fill={t.land} stroke={t.waterline} strokeWidth={2} />
    </svg>
  );
}

export function TitleScene({ scene }: { scene: SceneOf<"title"> }) {
  const { t } = useStyle();
  const portrait = usePortrait();
  const square = useShape() === "square";
  const mid = scene.align === "center";
  // Pictures placed on the right keep that side; otherwise the title may run wide.
  const beside = !mid && !portrait && !square && (scene.backdrop === "map" || scene.layers.some((l) => l.x > 0.6));
  // In a tall video the words move up to make room for a picture standing below them.
  const joined = scene.layers.some((l) => l.kind === "image" && l.y > 0.5);
  const above = portrait && (joined || (!!t.world && scene.backdrop === "map" && !mid));
  const w = portrait || square ? 920 : beside ? 960 : 1560;
  return (
    <AbsoluteFill>
      {scene.backdrop === "picture" && scene.mediaUrl ? <PictureBackdrop url={scene.mediaUrl} type={scene.mediaType} /> : <ContourBackdrop />}
      {scene.backdrop === "map" && !(joined && t.world) && <TurningGlobe centered={mid || square} place={scene.globe} />}
      <Vignette />
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", justifyContent: above ? "flex-start" : "center", alignItems: mid ? "center" : "flex-start", padding: above ? `${t.world ? 190 : 170}px 80px 0` : portrait ? "0 80px 360px" : square ? "0 80px 110px" : "0 100px 110px" }}>
        {scene.kicker && (
          <Strip start={0} kind="accent" size={portrait ? 48 : 42} style={{ marginBottom: 30 }}>
            {scene.kicker}
          </Strip>
        )}
        <MovingType text={scene.title} w={w} h={above ? 500 : portrait ? 800 : square ? 520 : 580} max={portrait ? 190 : square ? 160 : 200} start={6} align={mid ? "center" : "left"} />
        {scene.subtitle && (
          <Strip start={26} kind="card" size={portrait ? 50 : 44} style={{ marginTop: 34 }}>
            {scene.subtitle}
          </Strip>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function QuoteScene({ scene }: { scene: SceneOf<"quote"> }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const src = playable(scene.mediaUrl);
  const hung = t.world === "museum"; // already on the wall
  const s = hung ? 1 : pop(2);
  const square = useShape() === "square";
  const w = portrait ? 900 : square ? (src ? 520 : 920) : src ? 1040 : 1500;
  const high = portrait && quoteTop(scene); // room for what stands under the words
  const end = 14 + scene.quote.split(/\s+/).length * 2.2;
  return (
    <AbsoluteFill>
      <ContourBackdrop />
      <Vignette />
      <AbsoluteFill style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "center", justifyContent: high ? "flex-start" : "center", gap: portrait || square ? 50 : 90, padding: high ? "110px 80px 340px" : portrait ? "130px 80px 340px" : square ? "30px 80px 130px" : hung ? "50px 90px 150px" : "0 90px 130px" }}>
        {src && (
          <div style={{ opacity: Math.min(1, s * 1.5), transform: `translateX(${(1 - s) * -200}px) rotate(${hung ? 0 : -2.5 - (1 - s) * 8 + (frame / fps) * 0.15}deg)` }}>
            <Paper w={portrait ? 560 : square ? 350 : hung ? 540 : 600} h={portrait ? 600 : square ? 440 : hung ? 660 : 740} pad={22} rough={13}>
              <Picture src={src} type={scene.mediaType} look={t.world === "journal" || t.world === "museum" ? "sepia" : t.world === "comic" ? "punchy" : "bw"} />
            </Paper>
          </div>
        )}
        <div style={{ width: w }}>
          <svg width={150} height={104} viewBox="0 0 150 104" style={{ display: "block", marginBottom: 22, transform: `scale(${pop(5)})` }}>
            <path d="M0 104V58Q0 8 54 0V26Q32 32 32 54H60V104ZM84 104V58Q84 8 138 0V26Q116 32 116 54H144V104Z" fill={t.bright ?? t.accent} />
          </svg>
          <MovingType text={scene.quote} w={w} h={portrait ? (src ? 470 : high ? 560 : 860) : 520} max={portrait ? 136 : square ? 104 : 124} start={10} />
          {scene.speaker && (
            <div style={{ marginTop: 36 }}>
              <Strip start={end} kind="card" fit={[w, 90, portrait ? 62 : 52]}>
                {scene.speaker}
              </Strip>
              {scene.role && (
                <Strip start={end + 6} kind="accent" size={portrait ? 42 : 34}>
                  {scene.role}
                </Strip>
              )}
            </div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function TimelineScene({ scene }: { scene: SceneOf<"timeline"> }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const square = useShape() === "square";
  const n = scene.events.length;
  const times = eventTimes(scene), at = (i: number) => times[i] * fps;
  // Position along the line, in events: it glides on as each one arrives.
  let along = 0;
  for (let i = 1; i < n; i++) along += progress(frame, at(i) - 14, at(i) + 8, smooth);
  // A few dates fit on the screen; a longer line slides past.
  const slides = n > (portrait ? 5 : square ? 3 : 4);
  const head = useMemo(() => (scene.headline ? fitSize(scene.headline, f, 920, 250, 112, 0.96) : 0), [scene.headline, f]);
  const headLines = head ? linesOf(scene.headline ?? "", f, 920 - head * 0.96, head).length : 0;
  // On a phone the first date starts below however many lines the headline takes.
  const first = head ? 150 + head * (0.6 + headLines * f.scale * 1.12) + 150 : 330;
  const lastRows = Math.max(1, Math.ceil(smallWidth(scene.events[n - 1]?.label ?? "", f, 58) / 790));
  const gap = portrait ? (slides ? 330 : Math.min(430, (1345 - (lastRows - 1) * 74 - first) / Math.max(1, n - 1))) : slides ? (square ? 480 : 700) : Math.min(620, (width - (square ? 110 : 200)) / n);
  const x0 = portrait ? 150 : slides ? width * 0.3 - along * gap : (width - gap * n) / 2 + 40;
  const y0 = portrait ? first + (slides ? 330 - along * gap : 0) : height * 0.56;
  const rim = t.world === "journal" ? 72 : t.world === "newsreel" ? 60 : 0; // the line stays on the page
  const dateMax = portrait ? Math.min(168, gap * 0.4) : square ? 96 : 122, labelSize = portrait ? Math.min(58, Math.max(38, gap * 0.15)) : square ? 32 : 40;
  const room = portrait ? 790 : Math.min(600, gap - (square ? 24 : 50));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <ContourBackdrop />
      <Vignette />
      {portrait ? (
        <div style={{ position: "absolute", left: 143, top: slides ? first - 60 : y0 - 60, width: 14, height: 60 + (slides ? 330 : along * gap), backgroundColor: t.accent }} />
      ) : (
        <>
          <div style={{ position: "absolute", left: rim, top: y0 - 7, width: width - rim * 2, height: 14, backgroundColor: t.contour }} />
          <div style={{ position: "absolute", left: rim, top: y0 - 7, width: Math.max(0, Math.min(width - rim * 2, x0 + along * gap - rim)), height: 14, backgroundColor: t.accent }} />
        </>
      )}
      {scene.events.map((e, i) => {
        const s = pop(at(i));
        if (s <= 0.01) return null;
        const src = playable(e.mediaUrl);
        const x = portrait ? x0 : x0 + i * gap;
        const y = portrait ? y0 + i * gap : y0;
        const now = Math.max(0, 1 - Math.abs(along - i));
        const dim = !slides ? 1 : portrait ? Math.min(1, Math.max(0, (y - first + 120) / 160)) : 0.45 + 0.55 * now;
        return (
          <div key={i} style={{ position: "absolute", left: 0, top: 0, opacity: dim }}>
            <div style={{ position: "absolute", left: x - 24, top: y - 24, width: 48, height: 48, borderRadius: 24, backgroundColor: t.card, border: `11px solid ${t.accent}`, transform: `scale(${s})` }} />
            {src && (
              <div style={{ position: "absolute", left: portrait ? 700 : x - 30, top: portrait ? y - gap * 0.36 : y - 400, width: portrait ? 280 : 330, height: portrait ? gap * 0.72 : 330, transform: `translateY(${(1 - s) * 90}px) rotate(${i % 2 ? 3 : -3}deg) scale(${0.6 + s * 0.4})` }}>
                <Img src={src} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              </div>
            )}
            <div style={{ position: "absolute", left: portrait ? 220 : x - 24, top: portrait ? y - dateMax * 0.56 : y + 48, width: src && portrait ? 470 : room, opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 50}px)` }}>
              <div style={{ ...displayType(f, fitLine(e.date, f, src && portrait ? 470 : room, dateMax)), color: t.bright ?? t.accent, whiteSpace: "nowrap" }}>{e.date}</div>
              <div style={{ fontFamily: f.text, fontWeight: 700, fontSize: labelSize, lineHeight: 1.22, color: t.ink, marginTop: 4 }}>{spoken(e.label)}</div>
            </div>
          </div>
        );
      })}
      {scene.headline && (
        <div style={{ position: "absolute", left: portrait || square ? 80 : 90, top: portrait ? 150 : 76 }}>
          <Strip start={4} kind="card" fit={portrait ? [920, 250, 112] : square ? [920, 200, 84] : [1500, 130, 84]}>
            {scene.headline}
          </Strip>
        </div>
      )}
    </AbsoluteFill>
  );
}

export function CanvasScene({ scene }: { scene: SceneOf<"canvas"> }) {
  if (scene.backdrop === "picture") return <PictureBackdrop url={scene.mediaUrl} type={scene.mediaType} />;
  if (scene.backdrop === "map") return <MapBackdrop />;
  if (scene.backdrop === "paper") return <PaperBackdrop />;
  return <ContourBackdrop />;
}
