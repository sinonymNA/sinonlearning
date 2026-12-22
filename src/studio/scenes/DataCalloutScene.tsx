// The number that matters: it counts up big, beside a chart on a paper card
// that draws itself, or points that land one by one.
import { useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { DataCalloutScene as DataCalloutData } from "../schema";
import { drawnTo, metricAt } from "../text";
import { ContourBackdrop, displayType, fitSize, MovingType, Paper, progress, smooth, Strip, Tape, usePop, usePortrait, useStyle } from "./shared";

type ChartProps = { points: number[]; names?: string[]; color: string; ink: string; faint: string; w: number; h: number; t: number };

function Grid({ w, h, pad, foot, faint }: { w: number; h: number; pad: number; foot: number; faint: string }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${pad} ${pad + (i / 3) * (h - pad - foot)}H${w - pad}`} stroke={faint} strokeWidth={i === 3 ? 5 : 2} strokeOpacity={i === 3 ? 1 : 0.5} />
      ))}
    </>
  );
}

function Chart({ kind, points, names, color, ink, faint, w, h, t }: ChartProps & { kind: "line" | "bar" }) {
  const { f } = useStyle();
  const reveal = "reveal" + useId().replace(/\W/g, ""); // the page also shows this chart in the timeline
  const pad = 26, foot = names?.length ? 62 : 26;
  const lo = kind === "bar" ? Math.min(0, ...points) : Math.min(...points);
  const hi = Math.max(...points);
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo || 1)) * (h - pad - foot);
  const slot = (w - pad * 2) / points.length;
  const x = (i: number) => (kind === "bar" ? pad + slot * (i + 0.5) : pad + (i / (points.length - 1)) * (w - pad * 2));
  const xy = points.map((v, i) => [x(i), y(v)]);
  const line = xy.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("");
  const last = xy[xy.length - 1];
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <clipPath id={reveal}>
            <rect width={drawnTo(xy, t)} height={h} />
          </clipPath>
        </defs>
        <Grid w={w} h={h} pad={pad} foot={foot} faint={faint} />
        {kind === "line" ? (
          <>
            <path d={`${line}L${last[0]} ${h - foot}L${xy[0][0]} ${h - foot}Z`} fill={color} fillOpacity={0.22} clipPath={`url(#${reveal})`} />
            <path d={line} pathLength={1} strokeDasharray="1 1.2" strokeDashoffset={1 - t} fill="none" stroke={color} strokeWidth={13} strokeLinejoin="round" strokeLinecap="round" />
            {t >= 1 && <circle cx={last[0]} cy={last[1]} r={19} fill="#FFFFFF" stroke={color} strokeWidth={11} />}
          </>
        ) : (
          points.map((v, i) => {
            const grow = smooth(Math.min(1, Math.max(0, t * 1.6 - (i / points.length) * 0.6)));
            const top = y(v), base = y(0);
            const tall = Math.abs(base - top) * grow;
            return <rect key={i} x={x(i) - slot * 0.36} width={slot * 0.72} y={v >= 0 ? base - tall : base} height={tall} fill={color} fillOpacity={v === hi ? 1 : 0.55} />;
          })
        )}
      </svg>
      {names?.slice(0, points.length).map((n, i) => (
        <div key={i} style={{ position: "absolute", left: x(i) - 100, width: 200, top: h - foot + 12, textAlign: "center", fontFamily: f.text, fontWeight: 700, fontSize: 27, color: ink }}>
          {n}
        </div>
      ))}
    </div>
  );
}

export function DataCalloutScene({ scene }: { scene: DataCalloutData }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const accent = scene.accentColor ?? t.accent;
  const points = scene.chartPoints && scene.chartPoints.length > 1 ? scene.chartPoints : null;
  const bullets = scene.bulletPoints ?? [];
  const hasSide = !!points || bullets.length > 0;
  const span = Math.min(length * 0.35, fps * 1.8);
  const metric = scene.metric?.trim();
  const colW = portrait ? 920 : hasSide ? 800 : 1560;
  const size = metric ? fitSize(metric.replace(/\s/g, "\u00a0"), f, colW, 460, portrait ? 360 : hasSide ? 330 : 420) : 0;
  const land = pop(8);
  const bulletAt = (i: number) => fps * 0.8 + (points ? span * 0.6 : 0) + i * fps * 0.45;
  const card = pop(4);
  const cw = portrait ? 920 : 840, ch = portrait ? 560 : bullets.length ? 440 : 580;
  // The chart's own colour has to show on white paper.
  const ink = "#0B2E21";
  const chartColor = scene.accentColor ?? (t.accent === "#C4F54A" ? "#12A15E" : t.accent);
  return (
    <AbsoluteFill>
      <ContourBackdrop />
      <AbsoluteFill style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: portrait ? "flex-start" : "center", justifyContent: "center", gap: portrait ? 56 : 90, padding: portrait ? "0 80px 330px" : "0 90px 130px" }}>
        <div style={{ width: colW }}>
          <MovingType text={scene.headline} size={fitSize(scene.headline, f, colW, metric ? 170 : 420, metric ? 70 : 130)} />
          {metric && (
            <div style={{ ...displayType(f, size), color: accent, whiteSpace: "nowrap", opacity: Math.min(1, land * 2), transform: `scale(${0.7 + land * 0.3})`, transformOrigin: "0% 60%", margin: `${size * 0.04}px 0` }}>
              {metricAt(metric, progress(frame, 10, 10 + span))}
            </div>
          )}
          {scene.sublabel && (
            <Strip start={24} bg={t.card} color={t.onCard} size={38}>
              {scene.sublabel}
            </Strip>
          )}
        </div>
        {hasSide && (
          <div style={{ width: cw, display: "flex", flexDirection: "column", gap: 40 }}>
            {points && (
              <div style={{ position: "relative", opacity: Math.min(1, card * 1.6), transform: `translateY(${(1 - card) * 160}px) rotate(${1.4 + (1 - card) * 6}deg)` }}>
                <Paper w={cw} h={ch} pad={0} seed={9} rough={8}>
                  <div style={{ padding: "44px 40px 0" }}>
                    <Chart kind={scene.chartType} points={points} names={scene.chartNames} color={chartColor} ink={ink} faint="#B9D3C5" w={cw - 80} h={ch - (scene.chartLabel ? 140 : 84)} t={progress(frame, 16, 16 + span * 1.3, smooth)} />
                    {scene.chartLabel && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: 26, color: "#4F6F61", marginTop: 18, paddingLeft: 26 }}>{scene.chartLabel}</div>}
                  </div>
                </Paper>
                <Tape w={190} style={{ left: cw / 2 - 95, top: -24, transform: "rotate(-2deg)" }} />
              </div>
            )}
            {bullets.map((b, i) => {
              const on = progress(frame, bulletAt(i), bulletAt(i) + 14);
              return (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 24, opacity: on, transform: `translateX(${(1 - on) * 90}px)`, marginTop: i ? -14 : 0 }}>
                  <div style={{ width: 52, height: 52, flexShrink: 0, borderRadius: 26, backgroundColor: accent, color: t.onAccent, display: "flex", alignItems: "center", justifyContent: "center", ...displayType(f, 32) }}>{i + 1}</div>
                  <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: 38, lineHeight: 1.28, color: t.ink }}>{b}</div>
                </div>
              );
            })}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
