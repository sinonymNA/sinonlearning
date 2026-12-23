// Two sides set against each other, eight ways. All of them read the same
// words and pictures, so changing the arrangement never loses anything.
import { useMemo, type ReactNode } from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { playable } from "../media";
import { versusTimes } from "../sound";
import { metricAt } from "../text";
import { comparable, linesOf, metricParts, spoken } from "../type";
import { ContourBackdrop, displayType, fitLine, fitSize, inkOn, Lines, MovingType, Paper, Picture, progress, smooth, standOut, Strip, Tape, usePop, usePortrait, useStyle, Vignette } from "./shared";

type Data = SceneOf<"versus">;
type Side = Data["left"];

// The room between the headline and the captions, and where things stand.
function useRoom(scene: Data) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const tall = H > W, square = H === W, floor = t.world === "museum" ? (tall ? 1690 : H * 0.9) : tall ? 1540 : H * 0.86;
  const v = versusTimes(scene), settle = scene.winner === "none" ? 0 : progress(frame, v.verdict * fps, v.verdict * fps + 14, smooth);
  return {
    W, H, fps, frame, tall, square, floor, top: scene.headline ? (tall ? 370 : 235) : tall ? 170 : 140, bottom: tall ? 1540 : H * 0.86,
    // A side that has a moment of its own is not there before it.
    fade: (k: "left" | "right") => (scene[k].at === undefined ? 1 : progress(frame, v[k] * fps, v[k] * fps + 12)) * (scene.winner !== "none" && scene.winner !== k ? 1 - settle * 0.45 : 1),
    at: (k: "left" | "right", usual: number) => v[k] * fps + usual,
  };
}

function Room({ scene, children }: { scene: Data; children: ReactNode }) {
  const portrait = usePortrait();
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <ContourBackdrop />
      <Vignette />
      {children}
      {scene.headline && (
        <div style={{ position: "absolute", left: 0, right: 0, top: portrait ? 150 : 62, display: "flex", justifyContent: "center" }}>
          <Strip start={4} kind="accent" fit={portrait ? [900, 130, 92] : [900, 92, 62]}>{scene.headline}</Strip>
        </div>
      )}
    </AbsoluteFill>
  );
}

// The figure, what it counts, the name and the note, each as large as it can be.
function Words({ s, w, figure: most, label, at = 8, align = "center", paper }: { s: Side; w: number; figure: number; label: number; at?: number; align?: "center" | "left" | "right"; paper?: boolean }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const value = s.value?.trim(), [figure, unit] = value ? metricParts(value) : ["", undefined];
  const ink = paper ? t.onCard : t.ink, on = progress(frame, at, at + 14), bold = paper ? standOut(t.card, t.accent, t.highlight, ink) : (t.bright ?? t.accent);
  return (
    <div style={{ width: w, textAlign: align, opacity: on, transform: `translateY(${(1 - on) * 30}px)` }}>
      {figure && <div style={{ ...displayType(f, fitLine(figure, f, w, most)), lineHeight: 1.02, color: bold, whiteSpace: "nowrap" }}>{metricAt(figure, progress(frame, at, at + 34))}</div>}
      {unit && <Lines text={unit} w={w} h={most * 0.7} max={most * 0.46} style={{ color: bold, marginBottom: 6 }} />}
      <Lines text={s.label} w={w} h={label * 2.6} max={label} style={{ color: ink }} />
      {spoken(s.note) && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: Math.max(32, label * 0.46), lineHeight: 1.22, color: paper ? t.cardMuted : t.muted, marginTop: 8 }}>{spoken(s.note)}</div>}
    </div>
  );
}

function Split({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const v = versusTimes(scene);
  const portrait = usePortrait();
  const pop = usePop();
  const lean = portrait ? height * 0.05 : width * 0.05;
  const settle = scene.winner === "none" ? 0 : progress(frame, v.verdict * fps, v.verdict * fps + 14, smooth);
  const panel = (k: "left" | "right") => {
    const s = scene[k];
    const first = k === "left";
    const bg = t.sides?.[first ? 0 : 1] ?? (first ? t.ocean : t.card);
    const ink = inkOn(bg);
    const src = playable(s.mediaUrl);
    const lost = settle > 0 && scene.winner !== k ? settle : 0;
    const from = v[k] * fps, off = (1 - progress(frame, from, from + 18)) * (first ? -100 : 100);
    const clip = portrait
      ? first ? `polygon(0 0,100% 0,100% ${height / 2 - lean}px,0 ${height / 2 + lean}px)` : `polygon(0 ${height / 2 + lean}px,100% ${height / 2 - lean}px,100% 100%,0 100%)`
      : first ? `polygon(0 0,${width / 2 + lean}px 0,${width / 2 - lean}px 100%,0 100%)` : `polygon(${width / 2 + lean}px 0,100% 0,100% 100%,${width / 2 - lean}px 100%)`;
    const arrive = pop(from + (first ? 8 : 13));
    const value = s.value?.trim();
    const [figure, unit] = value ? metricParts(value) : ["", undefined];
    const room = portrait ? 900 : height === width ? 420 : 700;
    return (
      <AbsoluteFill style={{ clipPath: clip, backgroundColor: bg, transform: portrait ? `translateY(${off}%)` : `translateX(${off}%)` }}>
        {t.world && <Img src={t.world === "journal" ? "/studio/worlds/paper.webp" : `/studio/worlds/${t.world}-square.webp`} style={{ position: "absolute", left: 0, top: 0, width, height, maxWidth: "none", objectFit: "cover", opacity: t.world === "journal" && first ? 0.5 : 0.14 }} />}
        <div
          style={{
            position: "absolute", left: portrait ? 60 : first ? 0 : width / 2, width: portrait ? width - 120 : width / 2, top: portrait && !first ? height / 2 + 30 : 0, height: portrait ? height / 2 - (first ? 0 : 390) : height,
            padding: portrait ? `${first ? (scene.headline ? 280 : 110) : 60}px 0 ${first ? 95 : 0}px` : height === width ? (first ? "150px 70px 170px 40px" : "150px 40px 170px 70px") : first ? "150px 110px 170px 80px" : "150px 80px 170px 110px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: portrait ? 14 : 20, textAlign: "center", opacity: 1 - lost * 0.65,
          }}
        >
          {src && (
            <div style={{ position: "relative", width: "100%", flex: "0 1 auto", height: value ? 240 : portrait ? 330 : 380, minHeight: portrait && value ? 140 : undefined, transform: `scale(${arrive}) rotate(${first ? -3 : 3}deg)` }}>
              <Picture src={src} type={s.mediaType} fit="contain" />
            </div>
          )}
          {value && <div style={{ ...displayType(f, fitLine(figure, f, room, portrait ? (src ? 170 : scene.headline ? 220 : 270) : 230)), lineHeight: 1, color: standOut(bg, first ? (t.bright ?? t.accent) : t.highlight, t.bright ?? t.accent, ink), whiteSpace: "nowrap" }}>{metricAt(figure, progress(frame, from + 14, from + 50))}</div>}
          {unit && <Lines text={unit} w={room} h={110} max={92} style={{ color: standOut(bg, first ? (t.bright ?? t.accent) : t.highlight, t.bright ?? t.accent, ink) }} />}
          <Lines text={s.label} w={room} h={value ? (portrait && src ? 120 : 200) : 300} max={value ? (portrait && src ? 84 : 100) : 150} style={{ color: ink, opacity: Math.min(1, arrive) }} />
          {spoken(s.note) && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: portrait ? 46 : 38, lineHeight: 1.25, color: ink, opacity: progress(frame, from + 26, from + 42) * 0.86 }}>{spoken(s.note)}</div>}
        </div>
      </AbsoluteFill>
    );
  };
  const vs = pop(Math.max(v.left, v.right) * fps + 20);
  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      {panel("left")}
      {panel("right")}
      <div style={{ position: "absolute", left: width / 2 - 85, top: height / 2 - 85 - (portrait ? 0 : 30), width: 170, height: 170, borderRadius: 85, backgroundColor: t.accent, border: `12px solid ${t.landSide}`, color: t.onAccent, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${vs}) rotate(${-8 + (1 - vs) * 90}deg)`, ...displayType(f, 72) }}>
        VS
      </div>
      {scene.headline && (
        <div style={{ position: "absolute", left: 0, right: 0, top: portrait ? 110 : 60, display: "flex", justifyContent: "center" }}>
          <Strip start={6} kind="accent" fit={portrait ? [920, 120, 88] : height === width ? [920, 110, 72] : [1300, 120, 72]}>
            {scene.headline}
          </Strip>
        </div>
      )}
    </AbsoluteFill>
  );
}


// Two exhibits: framed on the wall, or taped to the page.
function Pair({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const r = useRoom(scene);
  const pop = usePop();
  const hung = t.world === "museum", row = (r.bottom - r.top) / 2;
  const side = (k: "left" | "right") => {
    const s = scene[k], first = k === "left", src = playable(s.mediaUrl), p = hung ? 1 : pop(r.at(k, first ? 2 : 10));
    const w = r.tall ? 440 : r.square ? 400 : 620, h = r.tall ? Math.min(500, row - 90) : r.square ? 380 : scene.headline ? 400 : 460;
    const [figure, unit] = metricParts(s.value ?? "");
    // With no picture, the figure itself is what hangs in the frame.
    const shown = src || figure, rest = src ? s : { ...s, value: undefined };
    const piece = (
      <div style={{ position: "relative", opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 160}px) rotate(${hung ? 0 : first ? -2.2 : 1.8}deg)` }}>
        <Paper w={w} h={h} pad={src ? 22 : 0} seed={first ? 4 : 11} rough={8} lamp={hung && !r.square && (!r.tall || !first)}>
          {src ? <Picture src={src} type={s.mediaType} fit="contain" /> : (
            <div style={{ width: w, height: h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 30, textAlign: "center", ...displayType(f, 100), color: t.world ? standOut(t.card, t.accent === "#E2B354" ? t.highlight : t.accent) : "#1D1712" }}>
              <div style={{ fontSize: fitLine(shown || "?", f, w - 80, r.tall ? 190 : 200) * f.scale, whiteSpace: "nowrap", lineHeight: 1 }}>{shown ? metricAt(shown, progress(r.frame, r.at(k, 10), r.at(k, 46))) : "?"}</div>
              {unit && <Lines text={unit} w={w - 80} h={150} max={92} />}
            </div>
          )}
        </Paper>
        {!hung && <Tape w={150} style={{ left: w / 2 - 75, top: -20, transform: `rotate(${first ? 3 : -4}deg)` }} />}
      </div>
    );
    const x = first ? 90 : r.W - 90 - w, y = r.top + (first ? 0 : row) + (row - h) / 2 - (r.tall ? 12 : 0);
    if (!r.tall) {
      const cx = r.W * (first ? 0.27 : 0.73), wide = r.square ? 440 : 700;
      return (
        <div key={k} style={{ opacity: r.fade(k) }}>
          <div style={{ position: "absolute", left: cx - w / 2, top: r.top + 20 }}>{piece}</div>
          <div style={{ position: "absolute", left: cx - wide / 2, top: r.top + h + 82 }}><Words s={rest} w={wide} figure={110} label={r.square ? 58 : 76} at={r.at(k, first ? 10 : 18)} /></div>
        </div>
      );
    }
    return (
      <div key={k} style={{ opacity: r.fade(k) }}>
        <div style={{ position: "absolute", left: x, top: y }}>{piece}</div>
        <div style={{ position: "absolute", left: first ? x + w + 60 : 80, top: y, width: r.W - w - 230, height: h, display: "flex", alignItems: "center" }}>
          <Words s={rest} w={r.W - w - 230} figure={150} label={88} at={r.at(k, first ? 10 : 18)} align={first ? "left" : "right"} />
        </div>
      </div>
    );
  };
  return <Room scene={scene}>{side("left")}{side("right")}</Room>;
}

// A brass balance. It tips to the winner, or to the larger of two like figures.
function Balance({ scene }: { scene: Data }) {
  const { t } = useStyle();
  const r = useRoom(scene);
  const both = comparable(scene.left.value, scene.right.value);
  const lean = scene.winner === "left" ? -1 : scene.winner === "right" ? 1 : both ? Math.sign(both[1] - both[0]) : 0;
  const s = Math.max(0, r.frame / r.fps - versusTimes(scene).tip);
  const tilt = lean ? lean * (r.tall ? 11 : 8) * (1 - Math.exp(-2.1 * s) * Math.cos(5.2 * s)) : 1.6 * Math.sin((r.frame / r.fps) * 1.7);
  const up = progress(r.frame, 0, 18), cx = r.W / 2, arm = r.tall ? 285 : r.square ? 280 : 500, py = r.top + (r.tall ? 60 : 85), drop = r.tall ? 420 : 215;
  const iron = t.world === "museum" ? ["#7D7A74", "#A39F96", "#D8D3C6"] : ["#3B3632", "#5C554E", "#8B837A"];
  const brass = ["#8A6426", "#D3A24A", "#F2D694"], rad = (tilt * Math.PI) / 180;
  const end = (k: -1 | 1): [number, number] => [cx + k * arm * Math.cos(rad), py + k * arm * Math.sin(rad)];
  const pan = r.tall ? 190 : r.square ? 160 : 210;
  const Side = (k: "left" | "right") => {
    const [x, y] = end(k === "left" ? -1 : 1), side = scene[k], src = playable(side.mediaUrl), foot = y + drop, w = r.tall ? 440 : r.square ? 400 : 620;
    const size = src ? (r.tall ? 330 : 210) : (lean === (k === "left" ? -1 : 1) ? 1 : lean ? 0.68 : 0.85) * (r.tall ? 230 : 150);
    return (
      <div key={k} style={{ opacity: r.fade(k) }}>
        <svg width={r.W} height={r.H} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={`M${x} ${y}L${x - pan} ${foot}M${x} ${y}L${x + pan} ${foot}`} stroke={t.world === "museum" ? brass[1] : t.world ? "#6E4C1B" : brass[2]} strokeWidth={5} />
          {!src && (
            <g transform={`translate(${x} ${foot}) scale(${size / 100})`}>
              <path d="M-44 0L-34 -70H34L44 0Z" fill={iron[0]} /><path d="M-34 -70H-10L-16 0H-44Z" fill={iron[1]} />
              <path d="M-12 -70V-80H12V-70Z" fill={iron[0]} /><circle cy={-90} r={13} fill={iron[0]} /><circle cx={-4} cy={-94} r={4} fill={iron[2]} />
            </g>
          )}
          <path d={`M${x - pan - 14} ${foot}H${x + pan + 14}Q${x + pan * 0.7} ${foot + 54} ${x} ${foot + 56}Q${x - pan * 0.7} ${foot + 54} ${x - pan - 14} ${foot}Z`} fill={brass[1]} />
          <path d={`M${x - pan - 14} ${foot}H${x + pan + 14}L${x + pan + 6} ${foot + 12}H${x - pan - 6}Z`} fill={brass[2]} />
          <path d={`M${x + pan * 0.2} ${foot + 55}Q${x + pan * 0.8} ${foot + 46} ${x + pan + 6} ${foot + 12}H${x + pan * 0.6}Z`} fill={brass[0]} fillOpacity={0.7} />
        </svg>
        {src && <div style={{ position: "absolute", left: x - size / 2, top: foot - size + 4, width: size, height: size }}><Picture src={src} type={side.mediaType} fit="contain" /></div>}
        <div style={{ position: "absolute", left: Math.min(r.W - w - 24, Math.max(24, x - w / 2)), top: foot + 76 }}><Words s={side} w={w} figure={r.tall ? 175 : 110} label={r.tall ? 76 : 56} at={r.at(k, k === "left" ? 8 : 14)} /></div>
      </div>
    );
  };
  const foot = r.floor;
  return (
    <Room scene={scene}>
      <AbsoluteFill style={{ opacity: up }}>
        <svg width={r.W} height={r.H} style={{ position: "absolute", left: 0, top: 0 }}>
          <ellipse cx={cx} cy={foot + 6} rx={200} ry={20} fill="#0A0502" fillOpacity={0.35} />
          <path d={`M${cx - 15} ${py}H${cx + 15}L${cx + 21} ${foot - 40}H${cx - 21}Z`} fill={brass[1]} />
          <path d={`M${cx - 15} ${py}H${cx - 5}L${cx - 8} ${foot - 40}H${cx - 21}Z`} fill={brass[2]} />
          <path d={`M${cx - 160} ${foot}Q${cx - 140} ${foot - 44} ${cx} ${foot - 50}Q${cx + 140} ${foot - 44} ${cx + 160} ${foot}Z`} fill={brass[0]} />
          <path d={`M${cx - 160} ${foot}Q${cx - 140} ${foot - 44} ${cx} ${foot - 50}Q${cx - 90} ${foot - 30} ${cx - 104} ${foot}Z`} fill={brass[1]} />
          <g transform={`rotate(${tilt} ${cx} ${py})`}>
            <path d={`M${cx - arm - 12} ${py - 9}Q${cx} ${py - 58} ${cx + arm + 12} ${py - 9}V${py + 9}Q${cx} ${py + 4} ${cx - arm - 12} ${py + 9}Z`} fill={brass[1]} />
            <path d={`M${cx - arm - 12} ${py - 9}Q${cx} ${py - 58} ${cx + arm + 12} ${py - 9}Q${cx} ${py - 42} ${cx - arm - 12} ${py - 9}Z`} fill={brass[2]} />
            {[-1, 1].map((k) => <circle key={k} cx={cx + k * arm} cy={py} r={14} fill={brass[0]} />)}
            <path d={`M${cx - 7} ${py - 30}L${cx} ${py - 104}L${cx + 7} ${py - 30}Z`} fill={t.world ? t.accent : brass[2]} />
          </g>
          <circle cx={cx} cy={py - 14} r={26} fill={brass[0]} /><circle cx={cx} cy={py - 14} r={15} fill={brass[2]} />
        </svg>
        {Side("left")}{Side("right")}
      </AbsoluteFill>
    </Room>
  );
}

// Two columns in true proportion. Only for figures that count the same thing.
function Bars({ scene, both }: { scene: Data; both: [number, number] }) {
  const { t } = useStyle();
  const r = useRoom(scene);
  const start = versusTimes(scene).tip * r.fps, big = Math.max(...both), small = Math.min(...both);
  const pics = !!(playable(scene.left.mediaUrl) || playable(scene.right.mediaUrl));
  const pic = pics ? (r.tall ? 280 : 170) : 0, words = r.tall ? 400 : 255;
  const most = r.floor - r.top - pic - words, w = r.tall ? 330 : r.square ? 280 : 380;
  const stone = t.world === "museum" ? ["#EFE5CC", "#D9CBA6", "#B9A67C"] : t.world ? ["#9B2C22", "#7C2119", "#5C1711"] : [t.accent, t.waterline, t.landSide];
  const other = t.world === "journal" ? ["#5A4028", "#47311D", "#2E1D10"] : stone;
  return (
    <Room scene={scene}>
      {(["left", "right"] as const).map((k, i) => {
        const h = Math.max(8, most * (both[i] / big)) * progress(r.frame, start, start + r.fps * 1.1, smooth), cx = r.W * (i ? 0.73 : 0.27), src = playable(scene[k].mediaUrl), c = i ? other : stone, room = r.tall ? 480 : r.square ? 460 : 700;
        return (
          <div key={k} style={{ opacity: r.fade(k) }}>
            <svg width={r.W} height={r.H} style={{ position: "absolute", left: 0, top: 0 }}>
              <ellipse cx={cx} cy={r.floor + 4} rx={w * 0.66} ry={18} fill="#0A0502" fillOpacity={0.35} />
              <rect x={cx - w / 2} y={r.floor - h} width={w} height={h} fill={c[0]} />
              <rect x={cx + w * 0.3} y={r.floor - h} width={w * 0.2} height={h} fill={c[1]} />
              <rect x={cx - w * 0.55} y={r.floor - h - 20} width={w * 1.1} height={26} fill={c[0]} />
              <rect x={cx - w * 0.55} y={r.floor - h + 6} width={w * 1.1} height={6} fill={c[2]} fillOpacity={h > 20 ? 0.6 : 0} />
              {h > 90 && <rect x={cx - w * 0.55} y={r.floor - 26} width={w * 1.1} height={26} fill={c[1]} />}
            </svg>
            <div style={{ position: "absolute", left: cx - room / 2, bottom: r.H - r.floor + h + 40, width: room, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <Words s={scene[k]} w={room} figure={r.tall ? 175 : 120} label={r.tall ? 70 : 56} at={r.at(k, i ? 12 : 6)} />
              {src && <div style={{ position: "relative", width: room * 0.7, height: pic, marginTop: 10 }}><Picture src={src} type={scene[k].mediaType} fit="contain" /></div>}
            </div>
          </div>
        );
      })}
      {small > 0 && big / small >= 1.5 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: r.floor - Math.min(most * 0.45, 260), display: "flex", justifyContent: "center" }}>
          <Strip start={start + r.fps * 1.1} kind="card" fit={[r.tall ? 300 : 360, 90, r.tall ? 56 : 58]}>{`${big / small >= 10 ? Math.round(big / small).toLocaleString("en-US") : (big / small).toFixed(1).replace(/\.0$/, "")} times`}</Strip>
        </div>
      )}
    </Room>
  );
}

// The tale of the tape: a fight poster, row by row.
function TapeSheet({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const r = useRoom(scene);
  const v = versusTimes(scene), hung = t.world === "museum";
  const rows = scene.rows.length ? scene.rows : [{ label: "", left: scene.left.value ?? "", right: scene.right.value ?? "" }].filter((x) => x.left || x.right);
  const w = r.tall ? 900 : r.square ? 940 : 1500, most = r.bottom - r.top - (hung ? 40 : 10), pad = r.tall ? 40 : 56;
  const pics = playable(scene.left.mediaUrl) || playable(scene.right.mediaUrl);
  const face = pics ? Math.min(r.tall ? 330 : 190, most * 0.34) : 0, name = r.tall ? 92 : 72, inner = w - pad * 2;
  const top = pad + face + (r.tall ? name * 2.3 : name * 1.45), each = Math.min(r.tall ? 210 : 138, (most - top - pad * 0.6) / Math.max(1, rows.length));
  const h = top + each * rows.length + pad * 0.6; // the sheet is as long as its rows
  const red = standOut(t.card, t.world === "museum" ? t.highlight : t.accent, t.highlight, t.onCard), col = inner * (r.tall ? 0.33 : 0.36), mid = inner - col * 2;
  return (
    <Room scene={scene}>
      <div style={{ position: "absolute", left: (r.W - w) / 2, top: r.top + (hung ? 30 : 0) + (most - h) * 0.4 }}>
        <Paper w={w} h={h} pad={0} seed={8} rough={8} color={t.card}>
          {(["left", "right"] as const).map((k) => {
            const src = playable(scene[k].mediaUrl), half = inner / 2 - 60, x = k === "left" ? pad : w - pad - half, from = r.at(k, k === "left" ? 4 : 9), on = progress(r.frame, from, from + 16);
            return (
              <div key={k} style={{ position: "absolute", left: x, top: pad, width: half, textAlign: "center", opacity: r.fade(k) * on, transform: `translateX(${(1 - on) * (k === "left" ? -120 : 120)}px)` }}>
                {face > 0 && <div style={{ position: "relative", height: face, marginBottom: 8 }}>{src && <Picture src={src} type={scene[k].mediaType} fit="contain" />}</div>}
                <Lines text={scene[k].label} w={half} h={r.tall ? name * 2.2 : name * 1.3} max={name} style={{ color: t.onCard }} />
              </div>
            );
          })}
          <div style={{ position: "absolute", left: w / 2 - 50, top: pad + (face ? face * 0.5 : 0), width: 100, textAlign: "center", ...displayType(f, 58), color: red }}>vs</div>
          {rows.map((row, i) => {
            const at = v.row(i) * r.fps, on = progress(r.frame, at, at + 12), both = comparable(row.left, row.right), y = top + i * each;
            const cell = (text: string, wins: boolean, align: "left" | "right") => (
              <Lines text={text} w={col} h={each * 0.9} max={each * (r.tall ? 0.5 : 0.62)} style={{ textAlign: align === "left" ? "right" : "left", lineHeight: 1, color: wins ? red : t.onCard }} />
            );
            return (
              <div key={i} style={{ position: "absolute", left: pad, top: y, width: inner, height: each, opacity: on, transform: `translateY(${(1 - on) * 24}px)`, borderTop: `3px solid ${t.world ? "#B9A67C" : t.cardMuted}`, display: "flex", alignItems: "center" }}>
                {cell(row.left, !!both && both[0] > both[1], "left")}
                <div style={{ width: mid, padding: "0 16px", textAlign: "center", fontFamily: f.text, fontWeight: 700, fontSize: Math.min(each * 0.34, r.tall ? 36 : 34), lineHeight: 1.12, color: t.cardMuted }}>{row.label}</div>
                {cell(row.right, !!both && both[1] > both[0], "right")}
              </div>
            );
          })}
        </Paper>
      </div>
    </Room>
  );
}

// What people say, struck out; then what the evidence shows.
function Myth({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const r = useRoom(scene);
  const pop = usePop();
  const v = versusTimes(scene), strike = v.strike * r.fps, truth = v.truth * r.fps;
  const w = r.tall ? 900 : r.square ? 920 : 1500, half = (r.bottom - r.top) / 2, h = half - (r.tall ? 150 : 90), max = r.tall ? 150 : 124;
  const claim = scene.left.label || "The claim";
  const { size, lines, words } = useMemo(() => {
    const size = fitSize(claim, f, w, h, max);
    return { size, lines: linesOf(claim, f, w, size), words: claim.split(/\s+/).filter(Boolean) };
  }, [claim, f, w, h, max]);
  const gone = progress(r.frame, truth - 6, truth + 10);
  const stamp = (text: string, color: string, at: number, turn: number) => {
    const s = pop(at);
    return s > 0 && <div style={{ display: "inline-block", border: `9px solid ${color}`, borderRadius: 14, padding: "2px 24px 6px", color, opacity: Math.min(1, s * 2), transform: `rotate(${turn}deg) scale(${1 + (1 - s) * 1.1})`, ...displayType(f, r.tall ? 84 : 66) }}>{text}</div>;
  };
  const note = (s: Side, at: number) => spoken(s.note) && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: r.tall ? 46 : 36, lineHeight: 1.25, color: t.muted, marginTop: 14, opacity: progress(r.frame, at, at + 14) }}>{spoken(s.note)}</div>;
  const good = t.world === "journal" ? "#2F5A3C" : t.world === "museum" ? "#7FC4A0" : t.accent, bad = t.world === "museum" ? "#E8794E" : t.alert, x = (r.W - w) / 2;
  return (
    <Room scene={scene}>
      <div style={{ position: "absolute", left: x, top: r.top, width: w, height: half, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ opacity: 1 - gone * 0.5 }}>
          <div style={{ ...displayType(f, size), color: t.ink, whiteSpace: "nowrap" }}>
            {lines.map((line, i) => (
              <div key={i} style={{ position: "relative", width: "fit-content", opacity: progress(r.frame, 4 + i * 5, 16 + i * 5) }}>
                {line.map((k) => words[k]).join(" ")}
                <div style={{ position: "absolute", left: "-1.5%", top: "50%", width: "103%", height: Math.max(9, size * 0.085), backgroundColor: bad, transform: `rotate(${i % 2 ? 0.7 : -0.8}deg) scaleX(${progress(r.frame, strike + i * 4, strike + 9 + i * 4)})`, transformOrigin: "0% 50%" }} />
              </div>
            ))}
          </div>
          {note(scene.left, 16)}
        </div>
        <div style={{ position: "absolute", right: r.tall ? 0 : 40, bottom: r.tall ? 10 : 0 }}>{stamp(scene.left.value?.trim() || "Myth", bad, strike + 14, -9)}</div>
      </div>
      <div style={{ position: "absolute", left: x, top: r.top + half + 10, width: w, height: half, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
        <div style={{ marginBottom: 18, marginLeft: 6 }}>{stamp(scene.right.value?.trim() || "Fact", good, truth, -3)}</div>
        <Lines text={scene.right.label} w={w} h={h - 40} max={max} style={{ color: t.ink, opacity: progress(r.frame, truth + 6, truth + 18), transform: `translateY(${(1 - progress(r.frame, truth + 6, truth + 22)) * 50}px)` }} />
        {note(scene.right, truth + 18)}
      </div>
    </Room>
  );
}

// Then and now: one picture gives way to the other, and comes to rest halfway.
function Reveal({ scene }: { scene: Data }) {
  const { t } = useStyle();
  const r = useRoom(scene);
  const hung = t.world === "museum", at = versusTimes(scene).sweep * r.fps;
  const w = r.tall ? (hung ? 850 : 900) : r.square ? 860 : 1240, h = Math.min(r.bottom - r.top - (r.tall ? 60 : 30), r.tall ? 1120 : 720), pad = 24;
  const cut = 1 - progress(r.frame, at, at + r.fps * 1.1, smooth) * 0.9 + progress(r.frame, at + r.fps * 1.6, at + r.fps * 2.5, smooth) * 0.4;
  const iw = w - pad * 2, ih = h - pad * 2, edge = iw * cut;
  const look = (k: "left" | "right") => {
    const s = scene[k], src = playable(s.mediaUrl), bg = t.sides?.[k === "left" ? 0 : 1] ?? (k === "left" ? t.ocean : t.land);
    return src ? <Picture src={src} type={s.mediaType} fit="cover" crop={{ cropX: 0.5, cropY: 0.06, cropZoom: 1 }} /> : <div style={{ width: iw, height: ih, backgroundColor: bg, color: inkOn(bg), display: "flex", alignItems: "center", justifyContent: k === "left" ? "flex-start" : "flex-end", padding: 50 }}><Lines text={k === "left" ? "Add the picture from then" : "Add the picture from now"} w={iw / 2 - 110} h={300} max={60} /></div>;
  };
  const tag = (k: "left" | "right") => {
    const s = scene[k], text = [s.value, s.label].map((x) => x?.trim()).filter(Boolean).join(", ");
    return text && <Strip start={k === "left" ? 10 : at + 16} kind={k === "left" ? "card" : "accent"} fit={[iw * 0.48, r.tall ? 100 : 80, r.tall ? 62 : 54]}>{text}</Strip>;
  };
  return (
    <Room scene={scene}>
      <div style={{ position: "absolute", left: (r.W - w) / 2, top: r.top + (hung ? 40 : 10) }}>
        <Paper w={w} h={h} pad={pad} seed={6} rough={6}>
          <div style={{ position: "absolute", left: 0, top: 0, width: iw, height: ih, overflow: "hidden" }}>{look("right")}</div>
          <div style={{ position: "absolute", left: 0, top: 0, width: iw, height: ih, clipPath: `inset(0px ${iw - edge}px 0px 0px)` }}>{look("left")}</div>
          <div style={{ position: "absolute", left: edge - 5, top: 0, width: 10, height: ih, backgroundColor: t.card, opacity: cut < 0.995 ? 1 : 0 }} />
          <div style={{ position: "absolute", left: edge - 38, top: ih / 2 - 38, width: 76, height: 76, borderRadius: 38, backgroundColor: t.accent, border: `7px solid ${t.card}`, opacity: cut < 0.995 ? 1 : 0 }}>
            <svg width={62} height={62} viewBox="0 0 62 62"><path d="M23 19L11 31L23 43M39 19L51 31L39 43" fill="none" stroke={t.onAccent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </Paper>
        <div style={{ position: "absolute", left: 0, top: h - (r.tall ? 60 : 50), width: iw * 0.48 }}>{tag("left")}</div>
        <div style={{ position: "absolute", right: 0, top: h - (r.tall ? 60 : 50), width: iw * 0.48, display: "flex", justifyContent: "flex-end" }}>{tag("right")}</div>
      </div>
    </Room>
  );
}

// Two people saw it. Their words side by side, and what holds up underneath.
function Accounts({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const r = useRoom(scene);
  const pop = usePop();
  const v = versusTimes(scene), hung = t.world === "museum", settled = !!spoken(scene.verdict);
  const shelf = settled ? (r.tall ? 230 : r.square ? 170 : 150) : 0, gap = r.tall ? 34 : 50, space = r.bottom - r.top - shelf - (hung ? 40 : 10);
  const w = r.tall ? 900 : r.square ? 450 : 820, h = r.tall ? (space - gap) / 2 : space, pad = r.square ? 30 : 44, inner = w - pad * 2;
  const red = standOut(t.card, t.world === "museum" ? t.highlight : t.accent, t.highlight, t.onCard);
  const card = (k: "left" | "right", i: number) => {
    const s = scene[k], from = r.at(k, i ? 8 : 3), p = hung ? progress(r.frame, from, from + 14) : pop(from), src = playable(s.mediaUrl), face = src ? (r.square ? 110 : 150) : 0, words = spoken(s.note), about = spoken(s.value);
    const foot = Math.max(face, r.tall ? 150 : 140), x = r.tall ? (r.W - w) / 2 + (i ? 24 : -24) : r.W / 2 + (i ? gap / 2 : -gap / 2 - w), y = r.top + (hung ? 26 : 0) + (r.tall ? i * (h + gap) : 0);
    return p > 0.01 && (
      <div key={k} style={{ position: "absolute", left: x, top: y, opacity: Math.min(1, p * 1.4), transform: `translateX(${(1 - p) * (i ? 200 : -200)}px) rotate(${hung ? 0 : i ? 0.9 : -0.9}deg)` }}>
        <Paper w={w} h={h} pad={0} seed={i ? 12 : 5} rough={7} color={t.card}>
          <div style={{ position: "absolute", left: pad, top: pad * 0.8, width: inner, height: h - foot - pad * 1.8, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <MovingType text={words ? `“${words}”` : "Their own words"} w={inner} h={h - foot - pad * 2} max={r.tall ? 74 : r.square ? 50 : 66} start={from + 8} gap={1.6} color={words ? t.onCard : t.cardMuted} />
          </div>
          <div style={{ position: "absolute", left: pad, bottom: pad * 0.6, width: inner, height: foot, display: "flex", alignItems: "center", gap: 24, borderTop: `4px solid ${red}` }}>
            {src && <div style={{ position: "relative", width: face - 14, height: face - 14, flexShrink: 0 }}><Picture src={src} type={s.mediaType} fit="cover" /></div>}
            <div>
              <Lines text={s.label || (i ? "Second witness" : "First witness")} w={inner - (src ? face + 10 : 0)} h={foot * 0.5} max={r.square ? 44 : 58} style={{ color: red }} />
              {about && <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: r.tall ? 34 : r.square ? 26 : 29, lineHeight: 1.2, color: t.cardMuted, marginTop: 6 }}>{about}</div>}
            </div>
          </div>
        </Paper>
      </div>
    );
  };
  return (
    <Room scene={scene}>
      {card("left", 0)}{card("right", 1)}
      {settled && (
        <div style={{ position: "absolute", left: 0, right: 0, top: r.bottom - shelf + (hung ? 34 : 20), height: shelf - 20, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Strip start={v.agree * r.fps} kind="accent" fit={[r.tall ? 920 : r.square ? 940 : 1500, shelf - 50, r.tall ? 70 : 60]}>{spoken(scene.verdict)}</Strip>
        </div>
      )}
    </Room>
  );
}

export function VersusScene({ scene }: { scene: Data }) {
  const both = comparable(scene.left.value, scene.right.value);
  if (scene.layout === "scale") return <Balance scene={scene} />;
  if (scene.layout === "bars" && both) return <Bars scene={scene} both={both} />;
  if (scene.layout === "tape") return <TapeSheet scene={scene} />;
  if (scene.layout === "myth") return <Myth scene={scene} />;
  if (scene.layout === "reveal") return <Reveal scene={scene} />;
  if (scene.layout === "accounts") return <Accounts scene={scene} />;
  if (scene.layout === "split") return <Split scene={scene} />;
  return <Pair scene={scene} />;
}
