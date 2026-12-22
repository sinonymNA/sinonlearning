// Big-number callout: the metric counts up, a line chart draws itself in and
// bullet points arrive one by one.
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { palette, type DataCalloutScene as DataCalloutData } from "../schema";
import { drawnTo, metricAt } from "../text";
import { fonts, GridBackdrop, progress, usePortrait } from "./shared";

function LineChart({ points, label, accent, w, h, t }: { points: number[]; label?: string; accent: string; w: number; h: number; t: number }) {
  const lo = Math.min(...points),
    hi = Math.max(...points);
  const pad = 30;
  const xy = points.map((v, i) => [
    pad + (i / (points.length - 1)) * (w - pad * 2),
    pad + (1 - (v - lo) / (hi - lo || 1)) * (h - pad * 2),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = xy[xy.length - 1];
  const done = progress(t, 0.9, 1.9, (x) => x);
  return (
    <div style={{ width: w }}>
      <svg width={w} height={h} style={{ display: "block" }}>
        <defs>
          <linearGradient id="studio-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={accent} stopOpacity="0.35" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </linearGradient>
          <clipPath id="studio-reveal">
            <rect width={drawnTo(xy, t)} height={h} />
          </clipPath>
        </defs>
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${pad} ${pad + (i / 3) * (h - pad * 2)}H${w - pad}`} stroke={palette.border} strokeWidth={1.5} />
        ))}
        <path d={`${line}L${last[0]} ${h - pad}L${pad} ${h - pad}Z`} fill="url(#studio-area)" clipPath="url(#studio-reveal)" />
        <path
          d={line}
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - t}
          fill="none"
          stroke={accent}
          strokeWidth={7}
          strokeLinejoin="round"
        />
        {t >= 1 && <circle cx={last[0]} cy={last[1]} r={12 * Math.max(0.4, done)} fill={palette.ink} stroke={accent} strokeWidth={6} />}
      </svg>
      {label && <div style={{ fontFamily: fonts.sans, fontSize: 24, color: palette.muted, marginTop: 8, paddingLeft: pad }}>{label}</div>}
    </div>
  );
}

export function DataCalloutScene({ scene }: { scene: DataCalloutData }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const portrait = usePortrait();
  const accent = scene.accentColor ?? palette.gold;
  const points = scene.chartPoints && scene.chartPoints.length > 1 ? scene.chartPoints : null;
  const bullets = scene.bulletPoints ?? [];
  const hasSide = !!points || bullets.length > 0;
  const span = Math.min(durationInFrames * 0.35, fps * 1.8);
  const head = progress(frame, 4, 22);
  const sub = progress(frame, 24, 42);
  const metric = scene.metric?.trim();
  const colW = portrait ? 920 : hasSide ? 780 : 1500;
  // Long metrics shrink to stay on one line.
  const size = metric ? Math.min(portrait ? 260 : 250, (colW * 1.6) / Math.max(4, metric.length)) : 0;
  const bulletAt = (i: number) => fps * 0.8 + (points ? span * 0.6 : 0) + i * fps * 0.45;
  return (
    <AbsoluteFill>
      <GridBackdrop accent={accent} />
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          alignItems: portrait ? "flex-start" : "center",
          justifyContent: "center",
          gap: portrait ? 70 : 100,
          padding: portrait ? "0 80px 220px" : "0 110px 110px",
        }}
      >
        <div style={{ width: colW }}>
          <div
            style={{
              fontFamily: fonts.serif,
              fontWeight: 600,
              fontSize: metric ? 62 : 92,
              lineHeight: 1.1,
              color: palette.ink,
              opacity: head,
              transform: `translateY(${(1 - head) * 30}px)`,
            }}
          >
            {scene.headline}
          </div>
          {metric && (
            <div style={{ fontFamily: fonts.serif, fontWeight: 700, fontSize: size, lineHeight: 1.1, color: accent, opacity: head, whiteSpace: "nowrap" }}>
              {metricAt(metric, progress(frame, 10, 10 + span))}
            </div>
          )}
          <div style={{ width: 160 * head, height: 6, borderRadius: 3, backgroundColor: accent, marginTop: 18 }} />
          {scene.sublabel && (
            <div style={{ fontFamily: fonts.sans, fontSize: 36, lineHeight: 1.35, color: "#CBD5E1", opacity: sub, marginTop: 24 }}>{scene.sublabel}</div>
          )}
        </div>
        {hasSide && (
          <div style={{ width: portrait ? 920 : 800, display: "flex", flexDirection: "column", gap: 40 }}>
            {points && (
              <div
                style={{
                  borderRadius: 24,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: "rgba(30,41,59,0.7)",
                  padding: "20px 24px 24px",
                  opacity: progress(frame, 8, 24),
                }}
              >
                <LineChart
                  points={points}
                  label={scene.chartLabel}
                  accent={accent}
                  w={portrait ? 870 : 750}
                  h={portrait ? 400 : 320}
                  t={progress(frame, 16, 16 + span * 1.3)}
                />
              </div>
            )}
            {bullets.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {bullets.map((b, i) => {
                  const t = progress(frame, bulletAt(i), bulletAt(i) + 14);
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 20, opacity: t, transform: `translateX(${(1 - t) * 40}px)` }}>
                      <div style={{ width: 14, height: 14, flexShrink: 0, borderRadius: 3, backgroundColor: accent, marginTop: 14 }} />
                      <div style={{ fontFamily: fonts.sans, fontSize: 33, lineHeight: 1.3, color: palette.ink }}>{b}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
