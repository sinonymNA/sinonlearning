// Title cards, quotations, timelines, head-to-heads and the empty stage.
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { playable } from "../media";
import { timelineAt } from "../sound";
import { metricAt } from "../text";
import { ContourBackdrop, displayType, fitSize, inkOn, MapBackdrop, MovingType, Paper, PaperBackdrop, Picture, PictureBackdrop, progress, smooth, standOut, Strip, usePop, usePortrait, useStyle, Vignette } from "./shared";
import { useWorld, makeProjection } from "../geo";
import { geoGraticule10, geoPath } from "d3-geo";

const graticule = geoGraticule10();

// A slowly turning globe, half off the screen.
function TurningGlobe({ centered }: { centered: boolean }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const world = useWorld("110m");
  const size = Math.min(width, height);
  const zoom = centered ? 1.02 : 1.32;
  const at: [number, number] = centered ? [0.5, 0.5] : height > width ? [0.64, 0.95] : [0.87, 0.62];
  const rise = progress(frame, 0, 26);
  const proj = makeProjection("orthographic", { lon: 30 + frame * 0.22, lat: 18, zoom }, width, height, at);
  const path = geoPath(proj);
  const land = world ? (geoPath(proj.precision(0.2))({ type: "MultiPolygon", coordinates: world.prepared.polygons.map((rings) => rings.map((r) => r.pts)) }) ?? "") : "";
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - rise) * size * 0.25}px)`, opacity: centered ? 0.4 : 1 }}>
      <circle cx={width * at[0]} cy={height * at[1]} r={size * 0.42 * zoom + 24} fill={t.contour} />
      <circle cx={width * at[0]} cy={height * at[1]} r={size * 0.42 * zoom} fill={t.ocean} />
      <path d={path(graticule) ?? ""} fill="none" stroke={t.waterline} strokeOpacity={0.4} strokeWidth={2.5} />
      <path d={land} fill={t.landSide} transform="translate(0 9)" />
      <path d={land} fill={t.land} stroke={t.waterline} strokeWidth={2} />
    </svg>
  );
}

export function TitleScene({ scene }: { scene: SceneOf<"title"> }) {
  const { t, f } = useStyle();
  const portrait = usePortrait();
  const mid = scene.align === "center";
  // Pictures placed on the right keep that side; otherwise the title may run wide.
  const beside = !mid && !portrait && (scene.backdrop === "map" || scene.layers.some((l) => l.x > 0.6));
  // In a tall video the words move up to make room for a picture standing below them.
  const above = portrait && scene.layers.some((l) => l.kind === "image" && l.y > 0.5);
  const w = portrait ? 920 : beside ? 960 : 1560;
  const size = fitSize(scene.title, f, w, above ? 470 : portrait ? 760 : 560, portrait ? 158 : 176);
  return (
    <AbsoluteFill>
      {scene.backdrop === "picture" && scene.mediaUrl ? <PictureBackdrop url={scene.mediaUrl} type={scene.mediaType} /> : <ContourBackdrop />}
      {scene.backdrop === "map" && <TurningGlobe centered={mid} />}
      <Vignette />
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", justifyContent: above ? "flex-start" : "center", alignItems: mid ? "center" : "flex-start", padding: above ? "170px 80px 0" : portrait ? "0 80px 360px" : "0 100px 110px" }}>
        {scene.kicker && (
          <Strip start={0} bg={t.accent} color={t.onAccent} size={42} style={{ marginBottom: 30 }}>
            {scene.kicker}
          </Strip>
        )}
        <div style={{ width: w }}>
          <MovingType text={scene.title} size={size} start={6} align={mid ? "center" : "left"} />
        </div>
        {scene.subtitle && (
          <Strip start={26} bg={t.card} color={t.onCard} size={44} style={{ marginTop: 34 }}>
            {scene.subtitle}
          </Strip>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function QuoteScene({ scene }: { scene: SceneOf<"quote"> }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const src = playable(scene.mediaUrl);
  const s = pop(2);
  const w = portrait ? 900 : src ? 1040 : 1500;
  const end = 14 + scene.quote.split(/\s+/).length * 2.2;
  return (
    <AbsoluteFill>
      <ContourBackdrop />
      <Vignette />
      <AbsoluteFill style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "center", justifyContent: "center", gap: portrait ? 50 : 90, padding: portrait ? "60px 80px 380px" : "0 90px 130px" }}>
        {src && (
          <div style={{ opacity: Math.min(1, s * 1.5), transform: `translateX(${(1 - s) * -200}px) rotate(${-2.5 - (1 - s) * 8 + (frame / fps) * 0.15}deg)` }}>
            <Paper w={portrait ? 620 : 600} h={portrait ? 660 : 740} pad={22} rough={13}>
              <Picture src={src} type={scene.mediaType} look="bw" />
            </Paper>
          </div>
        )}
        <div style={{ width: w }}>
          <svg width={150} height={104} viewBox="0 0 150 104" style={{ display: "block", marginBottom: 22, transform: `scale(${pop(5)})` }}>
            <path d="M0 104V58Q0 8 54 0V26Q32 32 32 54H60V104ZM84 104V58Q84 8 138 0V26Q116 32 116 54H144V104Z" fill={t.accent} />
          </svg>
          <MovingType text={scene.quote} size={fitSize(scene.quote, f, w, portrait ? 560 : 520, 104)} start={10} />
          {scene.speaker && (
            <div style={{ marginTop: 36 }}>
              <Strip start={end} bg={t.card} color={t.onCard} size={44} display>
                {scene.speaker}
              </Strip>
              {scene.role && (
                <Strip start={end + 6} bg={t.accent} color={t.onAccent} size={31}>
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
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const n = scene.events.length;
  const at = (i: number) => timelineAt(i, n, length / fps) * fps;
  // Position along the line, in events: it glides on as each one arrives.
  let along = 0;
  for (let i = 1; i < n; i++) along += progress(frame, at(i) - 14, at(i) + 8, smooth);
  // A few dates fit side by side; a longer line slides past.
  const slides = !portrait && n > 4;
  const gap = portrait ? Math.min(420, 1240 / n) : slides ? 700 : Math.min(620, (width - 200) / n);
  const x0 = portrait ? 150 : slides ? width * 0.3 - along * gap : (width - gap * n) / 2 + 40;
  const y0 = portrait ? 400 : height * 0.56;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <ContourBackdrop />
      <Vignette />
      {portrait ? (
        <div style={{ position: "absolute", left: 143, top: 340, width: 14, height: 60 + along * gap, backgroundColor: t.accent }} />
      ) : (
        <>
          <div style={{ position: "absolute", left: 0, top: y0 - 7, width, height: 14, backgroundColor: t.contour }} />
          <div style={{ position: "absolute", left: 0, top: y0 - 7, width: x0 + along * gap, height: 14, backgroundColor: t.accent }} />
        </>
      )}
      {scene.events.map((e, i) => {
        const s = pop(at(i));
        if (s <= 0.01) return null;
        const src = playable(e.mediaUrl);
        const x = portrait ? x0 : x0 + i * gap;
        const y = portrait ? y0 + i * gap : y0;
        const now = Math.max(0, 1 - Math.abs(along - i));
        const dim = !slides ? 1 : 0.45 + 0.55 * now;
        return (
          <div key={i} style={{ position: "absolute", left: 0, top: 0, opacity: dim }}>
            <div style={{ position: "absolute", left: x - 24, top: y - 24, width: 48, height: 48, borderRadius: 24, backgroundColor: t.card, border: `11px solid ${t.accent}`, transform: `scale(${s})` }} />
            {src && (
              <div style={{ position: "absolute", left: portrait ? 700 : x - 30, top: portrait ? y - gap * 0.36 : y - 400, width: portrait ? 280 : 330, height: portrait ? gap * 0.72 : 330, transform: `translateY(${(1 - s) * 90}px) rotate(${i % 2 ? 3 : -3}deg) scale(${0.6 + s * 0.4})` }}>
                <Img src={src} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              </div>
            )}
            <div style={{ position: "absolute", left: portrait ? 220 : x - 24, top: portrait ? y - 56 : y + 48, width: portrait ? (src ? 470 : 780) : Math.min(600, gap - 50), opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 50}px)` }}>
              <div style={{ ...displayType(f, portrait ? 92 : 122), color: t.accent, whiteSpace: "nowrap" }}>{e.date}</div>
              <div style={{ fontFamily: f.text, fontWeight: 700, fontSize: portrait ? 38 : 40, lineHeight: 1.22, color: t.ink, marginTop: 4 }}>{e.label}</div>
            </div>
          </div>
        );
      })}
      {scene.headline && (
        <div style={{ position: "absolute", left: portrait ? 80 : 90, top: portrait ? 130 : 76, maxWidth: portrait ? 920 : 1500 }}>
          <Strip start={4} bg={t.card} color={t.onCard} size={fitSize(scene.headline, f, portrait ? 860 : 1300, 130, 76)} display>
            {scene.headline}
          </Strip>
        </div>
      )}
    </AbsoluteFill>
  );
}

export function VersusScene({ scene }: { scene: SceneOf<"versus"> }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const slide = progress(frame, 0, 18);
  const lean = portrait ? height * 0.05 : width * 0.05;
  const settle = scene.winner === "none" ? 0 : progress(frame, length * 0.62, length * 0.62 + 14, smooth);
  const panel = (k: "left" | "right") => {
    const s = scene[k];
    const first = k === "left";
    const bg = first ? t.ocean : t.card;
    const ink = inkOn(bg);
    const src = playable(s.mediaUrl);
    const lost = settle > 0 && scene.winner !== k ? settle : 0;
    const off = (1 - slide) * (first ? -100 : 100);
    const clip = portrait
      ? first ? `polygon(0 0,100% 0,100% ${height / 2 - lean}px,0 ${height / 2 + lean}px)` : `polygon(0 ${height / 2 + lean}px,100% ${height / 2 - lean}px,100% 100%,0 100%)`
      : first ? `polygon(0 0,${width / 2 + lean}px 0,${width / 2 - lean}px 100%,0 100%)` : `polygon(${width / 2 + lean}px 0,100% 0,100% 100%,${width / 2 - lean}px 100%)`;
    const arrive = pop(first ? 8 : 13);
    const value = s.value?.trim();
    return (
      <AbsoluteFill style={{ clipPath: clip, backgroundColor: bg, transform: portrait ? `translateY(${off}%)` : `translateX(${off}%)` }}>
        <div
          style={{
            position: "absolute", left: portrait ? 60 : first ? 0 : width / 2, width: portrait ? width - 120 : width / 2, top: portrait && !first ? height / 2 + 30 : 0, height: portrait ? height / 2 - (first ? 0 : 320) : height,
            padding: portrait ? `${first ? 190 : 60}px 0 ${first ? 90 : 0}px` : first ? "150px 110px 170px 80px" : "150px 80px 170px 110px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, textAlign: "center", opacity: 1 - lost * 0.65,
          }}
        >
          {src && (
            <div style={{ position: "relative", width: "100%", flex: "0 1 auto", height: value ? 240 : portrait ? 330 : 380, transform: `scale(${arrive}) rotate(${first ? -3 : 3}deg)` }}>
              <Picture src={src} type={s.mediaType} fit="contain" />
            </div>
          )}
          {value && <div style={{ ...displayType(f, fitSize(value, f, portrait ? 860 : 700, 260, 210)), color: standOut(bg, first ? t.accent : t.highlight, t.accent, ink), whiteSpace: "nowrap" }}>{metricAt(value, progress(frame, 14, 50))}</div>}
          <div style={{ ...displayType(f, fitSize(s.label, f, portrait ? 860 : 700, 170, 84)), color: ink, opacity: Math.min(1, arrive) }}>{s.label}</div>
          {s.note && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: 38, lineHeight: 1.25, color: ink, opacity: progress(frame, 26, 42) * 0.86 }}>{s.note}</div>}
        </div>
      </AbsoluteFill>
    );
  };
  const vs = pop(20);
  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      {panel("left")}
      {panel("right")}
      <div style={{ position: "absolute", left: width / 2 - 85, top: height / 2 - 85 - (portrait ? 0 : 30), width: 170, height: 170, borderRadius: 85, backgroundColor: t.accent, border: `12px solid ${t.landSide}`, color: t.onAccent, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${vs}) rotate(${-8 + (1 - vs) * 90}deg)`, ...displayType(f, 72) }}>
        VS
      </div>
      {scene.headline && (
        <div style={{ position: "absolute", left: 0, right: 0, top: portrait ? 110 : 60, display: "flex", justifyContent: "center" }}>
          <Strip start={6} bg={t.accent} color={t.onAccent} size={fitSize(scene.headline, f, portrait ? 860 : 1300, 120, 66)} display>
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
