// Clips and pictures as evidence: a taped print, torn paper, a polaroid, a
// newspaper, an old television, or the whole screen.
import { useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { FramedClipScene as FramedClipData } from "../schema";
import { playable } from "../media";
import { TubeLive, TubePlayer } from "./TubeLive";
import { isNote, spoken, wanted } from "../type";
import { clockOf, tubeBox, watchUrl } from "../tube";
import { clipFrame, sweeps } from "../upright";
import { displayType, fill, lift, Lines, MapBackdrop, MovingType, Paper, Picture, progress, Strip, Tape, torn, usePop, usePortrait, useShape, useStyle } from "./shared";

function Media({ scene }: { scene: FramedClipData }) {
  const { length } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const src = playable(scene.mediaUrl);
  if (!src && scene.layers.some((l) => l.kind === "image")) return <MapBackdrop />; // a cut-out stands here instead
  if (!src) return <Placeholder scene={scene} />;
  const t = frame / length;
  const zoom = scene.move === "in" ? interpolate(t, [0, 1], [1, 1.1]) : scene.move === "out" ? interpolate(t, [0, 1], [1.12, 1]) : scene.move === "still" ? 1 : 1.12;
  const pan = scene.move === "left" ? interpolate(t, [0, 1], [4.5, -4.5]) : scene.move === "right" ? interpolate(t, [0, 1], [-4.5, 4.5]) : 0;
  const common = { src, type: scene.mediaType, look: scene.look, startFrom: scene.startFromSeconds, speed: scene.speed } as const;
  const whole = scene.fit === "contain" && scene.frameStyle !== "fullBleed";
  if (sweeps(scene)) {
    // Never faster than the eye can follow: about a window in five seconds.
    const over = Math.max(0.01, scene.aspect! / 1.7 - 1), reach = Math.min(1, (length / fps) * 0.2 / over), from = Math.max(0, Math.min(1 - reach, scene.cropX - reach / 2)), at = scene.move === "right" ? from + reach * (1 - t) : from + reach * t;
    return <Picture {...common} fit="cover" crop={{ cropX: at, cropY: scene.cropY, cropZoom: 1 }} />;
  }
  return (
    <>
      {/* The picture's own colours, out of focus, fill any gap around it. */}
      {whole && scene.mediaType !== "video" && <Picture {...common} style={{ filter: "blur(26px)", opacity: 0.55 }} />}
      <Picture {...common} fit={whole ? "contain" : "cover"} crop={scene} muted={scene.muted} volume={scene.volume} style={{ transform: `translateX(${pan}%) scale(${zoom})` }} />
    </>
  );
}

function Placeholder({ scene }: { scene: FramedClipData }) {
  const { t, f } = useStyle();
  const ask = [scene.caption, scene.sourceLabel].find(isNote); // what to look for
  return (
    <div style={{ ...fill, backgroundColor: t.world ? "#D9CBA8" : t.ocean, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: 60, textAlign: "center" }}>
      <svg width={150} height={150} viewBox="0 0 150 150">
        <rect x={12} y={28} width={126} height={94} rx={10} fill="none" stroke={t.accent} strokeWidth={9} strokeDasharray="22 14" />
        <path d="M75 52V98M52 75H98" stroke={t.accent} strokeWidth={10} strokeLinecap="round" />
      </svg>
      <div style={{ ...displayType(f, 50), color: t.world ? "#2A1A0E" : t.ink }}>{scene.mediaName ? `Add ${scene.mediaName} again` : ask ? wanted(ask) : "Drop a clip or picture here"}</div>
    </div>
  );
}

type FrameProps = { w: number; h: number; children: ReactNode };

function Print({ w, h, children }: FrameProps) {
  const { t } = useStyle();
  return (
    <div style={{ position: "relative", width: w, height: h, backgroundColor: t.world === "journal" ? t.card : "#FFFFFF", boxShadow: "0 30px 70px rgba(12,8,4,0.5)" }}>
      <div style={{ position: "absolute", left: 20, top: 20, right: 20, bottom: 20, overflow: "hidden", backgroundColor: t.world ? "#E4D6B4" : "#15120E" }}>{children}</div>
      <Tape w={200} style={{ left: -62, top: 14, transform: "rotate(-38deg)" }} />
      <Tape w={200} style={{ right: -62, top: 14, transform: "rotate(38deg)" }} />
    </div>
  );
}

function Polaroid({ w, h, caption, children }: FrameProps & { caption: string }) {
  const { t } = useStyle();
  return (
    <div style={{ position: "relative", width: w, height: h + 90, backgroundColor: t.world === "journal" ? t.card : "#FFFFFF", boxShadow: "0 30px 70px rgba(12,8,4,0.5)" }}>
      <div style={{ position: "absolute", left: 30, top: 30, right: 30, bottom: 128, overflow: "hidden", backgroundColor: t.world ? "#E4D6B4" : "#15120E" }}>{children}</div>
      <div style={{ position: "absolute", left: 40, right: 40, bottom: 28, textAlign: "center", fontFamily: '"Studio Hand", cursive', fontSize: caption.length > 40 ? 46 : 62, lineHeight: 1.05, color: "#1D1712" }}>{caption}</div>
    </div>
  );
}

function VintageTV({ w, h, children }: FrameProps) {
  const frame = useCurrentFrame();
  const side = 132, screen = w - side - 84;
  let lines = "";
  for (let y = 2; y < h; y += 6) lines += `M0 ${y}H${screen}`;
  return (
    <div style={{ width: w, borderRadius: 48, border: "4px solid #241509", backgroundColor: "#7A4A26", boxShadow: "0 30px 70px rgba(12,8,4,0.5)", padding: 28, display: "flex", justifyContent: "space-between" }}>
      <div style={{ padding: 10, borderRadius: 48, backgroundColor: "#1A120C" }}>
        <div style={{ position: "relative", width: screen, height: h - 76, borderRadius: 40, overflow: "hidden", backgroundColor: "#0B0A08" }}>
          {children}
          <svg width={screen} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={lines} stroke="#0B0A08" strokeOpacity={0.24} strokeWidth={2} />
            <rect x={0} y={((frame * 5) % (h + 200)) - 200} width={screen} height={120} fill="#FFFFFF" fillOpacity={0.045} />
          </svg>
          <div style={{ ...fill, background: "radial-gradient(ellipse at 50% 50%, rgba(12,8,4,0) 55%, rgba(12,8,4,0.6) 100%)" }} />
        </div>
      </div>
      <svg width={side} height={h - 60}>
        {[70, 180].map((y, i) => (
          <g key={y} transform={`rotate(${i ? 40 : -30} 66 ${y})`}>
            <circle cx={66} cy={y} r={38} fill="#E9D3A9" stroke="#2A170B" strokeWidth={6} />
            <path d={`M66 ${y - 28}V${y}`} stroke="#2A170B" strokeWidth={8} strokeLinecap="round" />
          </g>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M28 ${262 + i * 18}H104`} stroke="#2A170B" strokeWidth={7} strokeLinecap="round" />
        ))}
      </svg>
    </div>
  );
}

function Newspaper({ w, h, children }: FrameProps) {
  const ink = "#16241D";
  const paper = useMemo(() => torn(w, h + 60, 5, 7), [w, h]);
  let text = "";
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) text += `M${c * (w / 4 - 12)} ${r * 17 + 6}h${(w / 4 - 44) * (r === 3 ? 0.6 : 1)}`;
  return (
    <div style={{ filter: lift }}>
      <div style={{ width: w, height: h + 60, backgroundColor: "#F3F4EC", clipPath: paper, padding: "26px 34px" }}>
        <div style={{ textAlign: "center", fontFamily: '"Studio Abril", serif', fontSize: 58, lineHeight: 1, color: ink }}>The Daily Archive</div>
        <div style={{ height: 4, backgroundColor: ink, marginTop: 14 }} />
        <div style={{ height: 2, backgroundColor: ink, marginTop: 4, marginBottom: 16 }} />
        <div style={{ position: "relative", width: w - 68, height: h - 160, overflow: "hidden", backgroundColor: "#15120E" }}>{children}</div>
        <svg width={w - 68} height={70} style={{ display: "block", marginTop: 16 }}>
          <path d={text} stroke={ink} strokeOpacity={0.35} strokeWidth={6} />
        </svg>
      </div>
    </div>
  );
}

// A YouTube clip cannot be copied into a video, so the picture names it: which
// video, which part and where to watch. In the editor, YouTube's own player lies
// over the dark box and plays that part (editor/Tube.tsx).
function TubeCard({ scene }: { scene: FramedClipData }) {
  const { f, length } = useStyle();
  const { fps, width, height } = useVideoConfig();
  const frame = useCurrentFrame(), live = useContext(TubeLive);
  const b = tubeBox(width, height), x = b.x * width, y = b.y * height, w = b.w * width, h = b.h * height, from = scene.startFromSeconds;
  const under = [spoken(scene.caption), spoken(scene.sourceLabel)].filter(Boolean);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0A08", color: "#FFFFFF", fontFamily: f.text }}>
      <div style={{ position: "absolute", left: x, top: y, width: w, height: h, backgroundColor: "#1C1B1F", borderRadius: 18, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: h > 500 ? 30 : 12 }}>
        <svg width={150} height={106} viewBox="0 0 150 106"><rect width={150} height={106} rx={30} fill="#FFFFFF" fillOpacity={0.16} /><path d="M60 30L102 53L60 76Z" fill="#FFFFFF" /></svg>
        <Lines text={scene.tube!.title || "A clip from YouTube"} w={w * 0.86} h={h * 0.3} max={64} style={{ textAlign: "center", fontWeight: 800 }} />
        <div style={{ fontSize: 36, fontWeight: 600, opacity: 0.85 }}>{clockOf(from)} to {clockOf(from + length / fps)}</div>
        <div style={{ fontSize: 32, opacity: 0.65 }}>{watchUrl(scene.tube!.id, from).replace("https://", "")}</div>
        {live !== null && <TubePlayer id={scene.tube!.id} at={from + Math.min(frame, length) / fps} over={frame >= length - 1} muted={scene.muted} volume={scene.volume} />}
      </div>
      {under.length > 0 && (
        <div style={{ position: "absolute", left: x, top: y + h + 22 }}>
          <Lines text={under.join("  ·  ")} w={w} h={64} max={36} style={{ textAlign: "center", fontWeight: 600 }} />
        </div>
      )}
    </AbsoluteFill>
  );
}

export function FramedClipScene({ scene }: { scene: FramedClipData }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const portrait = usePortrait();
  const square = useShape() === "square", stack = portrait || square;
  const pop = usePop();
  const quote = scene.highlightQuote?.trim();
  const says = spoken(scene.caption), from = spoken(scene.sourceLabel);
  const hung = t.world === "museum"; // already on the wall
  const style = scene.frameStyle;
  const credit = from && (
    <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: portrait ? 34 : 27, lineHeight: 1.3, color: style === "fullBleed" ? "#FFFFFF" : t.muted, opacity: progress(frame, 24, 40) }}>{from}</div>
  );
  const caption = says && style !== "polaroid" && (
    <Strip start={16} kind="card" size={portrait ? 48 : 38} style={{ marginBottom: 12 }}>
      {says}
    </Strip>
  );
  if (scene.tube) return <TubeCard scene={scene} />;
  if (style === "fullBleed") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#0B0A08", overflow: "hidden" }}>
        <Media scene={scene} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(12,8,4,0.1) 0%, rgba(12,8,4,0.1) 45%, rgba(12,8,4,0.82) 100%)" }} />
        <div style={{ position: "absolute", left: portrait ? 70 : 90, right: portrait ? 70 : 90, bottom: portrait ? 420 : 170 }}>
          {quote && (
            <div style={{ marginBottom: 26, maxWidth: stack ? 920 : 1350 }}>
              <MovingType text={quote} w={stack ? 920 : 1350} h={portrait ? 520 : 330} max={portrait ? 120 : square ? 92 : 104} start={12} color="#FFFFFF" />
            </div>
          )}
          {caption}
          {credit}
        </div>
      </AbsoluteFill>
    );
  }
  // A frame takes the shape of its picture, as a framer would cut it.
  const { w, h } = clipFrame(scene, { tall: portrait, square }, t.world);
  // A cut-out standing on the scene takes the place of an empty frame.
  const bare = !playable(scene.mediaUrl) && scene.layers.some((l) => l.kind === "image");
  const s = hung ? 1 : pop(1);
  const tilt = (style === "vintageTV" || hung ? 0 : -1.6) + (1 - s) * -7;
  const media = <Media scene={scene} />;
  const card: CSSProperties = { opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 240}px) rotate(${tilt}deg) scale(${1 + (frame / length) * 0.025})` };
  return (
    <AbsoluteFill>
      <MapBackdrop />
      <AbsoluteFill style={{ display: "flex", flexDirection: stack ? "column" : "row", alignItems: "center", justifyContent: "center", gap: portrait ? 50 : square ? 24 : 80, padding: square ? "70px 60px 110px" : portrait ? "120px 50px 330px" : hung ? "80px 80px 120px" : "0 80px 130px" }}>
        {!bare && <div>
          <div style={card}>
            {style === "torn" && <Paper lamp w={w} h={h} seed={w} pad={24} rough={13}>{media}</Paper>}
            {style === "evidenceCard" && (hung || t.world === "comic" || t.world === "newsreel" ? <Paper lamp w={w} h={h} pad={26}>{media}</Paper> : <Print w={w} h={h}>{media}</Print>)}
            {style === "polaroid" && <Polaroid w={w * 0.86} h={h - 30} caption={says}>{media}</Polaroid>}
            {style === "vintageTV" && <VintageTV w={w} h={h}>{media}</VintageTV>}
            {style === "newspaper" && <Newspaper w={w} h={h}>{media}</Newspaper>}
          </div>
          <div style={{ position: "relative", marginTop: style === "polaroid" ? 26 : hung ? 58 : -34, marginLeft: hung ? 0 : 34, width: "max-content", maxWidth: Math.max(w - 60, portrait ? 800 : 700) }}>
            {caption}
            {credit}
          </div>
        </div>}
        {quote && (
          <div style={{ width: stack ? 900 : 600 }}>
            <MovingType text={quote} w={stack ? 900 : 600} h={square ? 130 : portrait ? 330 : 620} max={square ? 76 : portrait ? 104 : 92} start={16} />
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
