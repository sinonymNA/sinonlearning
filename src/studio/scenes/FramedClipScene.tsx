// Clips and pictures as evidence: a taped print, torn paper, a polaroid, a
// newspaper, an old television, or the whole screen.
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { FramedClipScene as FramedClipData } from "../schema";
import { playable } from "../media";
import { displayType, fill, fitSize, lift, MapBackdrop, MovingType, Paper, Picture, progress, Strip, Tape, torn, usePop, usePortrait, useStyle } from "./shared";

function Media({ scene }: { scene: FramedClipData }) {
  const { length } = useStyle();
  const frame = useCurrentFrame();
  const src = playable(scene.mediaUrl);
  if (!src && scene.layers.some((l) => l.kind === "image")) return <MapBackdrop />; // a cut-out stands here instead
  if (!src) return <Placeholder scene={scene} />;
  const t = frame / length;
  const zoom = scene.move === "in" ? interpolate(t, [0, 1], [1, 1.1]) : scene.move === "out" ? interpolate(t, [0, 1], [1.12, 1]) : scene.move === "still" ? 1 : 1.12;
  const pan = scene.move === "left" ? interpolate(t, [0, 1], [4.5, -4.5]) : scene.move === "right" ? interpolate(t, [0, 1], [-4.5, 4.5]) : 0;
  const common = { src, type: scene.mediaType, look: scene.look, startFrom: scene.startFromSeconds, speed: scene.speed } as const;
  const whole = scene.fit === "contain" && scene.frameStyle !== "fullBleed";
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
  return (
    <div style={{ ...fill, backgroundColor: t.ocean, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: 60, textAlign: "center" }}>
      <svg width={150} height={150} viewBox="0 0 150 150">
        <rect x={12} y={28} width={126} height={94} rx={10} fill="none" stroke={t.accent} strokeWidth={9} strokeDasharray="22 14" />
        <path d="M75 52V98M52 75H98" stroke={t.accent} strokeWidth={10} strokeLinecap="round" />
      </svg>
      <div style={{ ...displayType(f, 44), color: t.ink }}>{scene.mediaName ? `Add ${scene.mediaName} again` : "Drop a clip or picture here"}</div>
    </div>
  );
}

type FrameProps = { w: number; h: number; children: ReactNode };

function Print({ w, h, children }: FrameProps) {
  return (
    <div style={{ position: "relative", width: w, height: h, backgroundColor: "#FFFFFF", boxShadow: "0 30px 70px rgba(0,14,8,0.5)" }}>
      <div style={{ position: "absolute", left: 20, top: 20, right: 20, bottom: 20, overflow: "hidden", backgroundColor: "#06281C" }}>{children}</div>
      <Tape w={200} style={{ left: -62, top: 14, transform: "rotate(-38deg)" }} />
      <Tape w={200} style={{ right: -62, top: 14, transform: "rotate(38deg)" }} />
    </div>
  );
}

function Polaroid({ w, h, caption, children }: FrameProps & { caption: string }) {
  return (
    <div style={{ position: "relative", width: w, height: h + 90, backgroundColor: "#FFFFFF", boxShadow: "0 30px 70px rgba(0,14,8,0.5)" }}>
      <div style={{ position: "absolute", left: 30, top: 30, right: 30, bottom: 128, overflow: "hidden", backgroundColor: "#06281C" }}>{children}</div>
      <div style={{ position: "absolute", left: 40, right: 40, bottom: 28, textAlign: "center", fontFamily: '"Studio Hand", cursive', fontSize: caption.length > 40 ? 46 : 62, lineHeight: 1.05, color: "#0B2E21" }}>{caption}</div>
    </div>
  );
}

function VintageTV({ w, h, children }: FrameProps) {
  const frame = useCurrentFrame();
  const side = 132, screen = w - side - 84;
  let lines = "";
  for (let y = 2; y < h; y += 6) lines += `M0 ${y}H${screen}`;
  return (
    <div style={{ width: w, borderRadius: 48, border: "4px solid #0A2A1E", backgroundColor: "#7A4A26", boxShadow: "0 30px 70px rgba(0,14,8,0.5)", padding: 28, display: "flex", justifyContent: "space-between" }}>
      <div style={{ padding: 10, borderRadius: 48, backgroundColor: "#1A120C" }}>
        <div style={{ position: "relative", width: screen, height: h - 76, borderRadius: 40, overflow: "hidden", backgroundColor: "#04140C" }}>
          {children}
          <svg width={screen} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={lines} stroke="#04140C" strokeOpacity={0.24} strokeWidth={2} />
            <rect x={0} y={((frame * 5) % (h + 200)) - 200} width={screen} height={120} fill="#FFFFFF" fillOpacity={0.045} />
          </svg>
          <div style={{ ...fill, background: "radial-gradient(ellipse at 50% 50%, rgba(0,14,8,0) 55%, rgba(0,14,8,0.6) 100%)" }} />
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
        <div style={{ position: "relative", width: w - 68, height: h - 160, overflow: "hidden", backgroundColor: "#06281C" }}>{children}</div>
        <svg width={w - 68} height={70} style={{ display: "block", marginTop: 16 }}>
          <path d={text} stroke={ink} strokeOpacity={0.35} strokeWidth={6} />
        </svg>
      </div>
    </div>
  );
}

export function FramedClipScene({ scene }: { scene: FramedClipData }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const portrait = usePortrait();
  const pop = usePop();
  const quote = scene.highlightQuote?.trim();
  const style = scene.frameStyle;
  const credit = scene.sourceLabel && (
    <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: 25, lineHeight: 1.3, color: style === "fullBleed" ? "#FFFFFF" : t.muted, opacity: progress(frame, 24, 40) }}>{scene.sourceLabel}</div>
  );
  const caption = scene.caption && style !== "polaroid" && (
    <Strip start={16} bg={t.card} color={t.onCard} size={36} style={{ marginBottom: 12 }}>
      {scene.caption}
    </Strip>
  );
  if (style === "fullBleed") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#04140C", overflow: "hidden" }}>
        <Media scene={scene} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,14,8,0.1) 0%, rgba(0,14,8,0.1) 45%, rgba(0,14,8,0.82) 100%)" }} />
        <div style={{ position: "absolute", left: portrait ? 70 : 90, right: portrait ? 70 : 90, bottom: portrait ? 420 : 170 }}>
          {quote && (
            <div style={{ marginBottom: 26, maxWidth: 1350 }}>
              <MovingType text={quote} size={fitSize(quote, f, portrait ? 900 : 1350, 330, 92)} start={12} color="#FFFFFF" />
            </div>
          )}
          {caption}
          {credit}
        </div>
      </AbsoluteFill>
    );
  }
  const w = portrait ? 960 : quote ? 1080 : 1240;
  const h = portrait ? 760 : quote ? 680 : 730;
  // A cut-out standing on the scene takes the place of an empty frame.
  const bare = !playable(scene.mediaUrl) && scene.layers.some((l) => l.kind === "image");
  const s = pop(1);
  const tilt = (style === "vintageTV" ? 0 : -1.6) + (1 - s) * -7;
  const media = <Media scene={scene} />;
  const card: CSSProperties = { opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 240}px) rotate(${tilt}deg) scale(${1 + (frame / length) * 0.025})` };
  return (
    <AbsoluteFill>
      <MapBackdrop />
      <AbsoluteFill style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "center", justifyContent: "center", gap: portrait ? 50 : 80, padding: portrait ? "60px 50px 380px" : "0 80px 130px" }}>
        {!bare && <div>
          <div style={card}>
            {style === "torn" && <Paper w={w} h={h} seed={w} pad={24} rough={13}>{media}</Paper>}
            {style === "evidenceCard" && <Print w={w} h={h}>{media}</Print>}
            {style === "polaroid" && <Polaroid w={w * 0.86} h={h - 30} caption={scene.caption}>{media}</Polaroid>}
            {style === "vintageTV" && <VintageTV w={w} h={h}>{media}</VintageTV>}
            {style === "newspaper" && <Newspaper w={w} h={h}>{media}</Newspaper>}
          </div>
          <div style={{ position: "relative", marginTop: style === "polaroid" ? 26 : -34, marginLeft: 34, maxWidth: w - 60 }}>
            {caption}
            {credit}
          </div>
        </div>}
        {quote && (
          <div style={{ width: portrait ? 900 : 600 }}>
            <MovingType text={quote} size={fitSize(quote, f, portrait ? 900 : 600, portrait ? 300 : 620, 84)} start={16} />
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
