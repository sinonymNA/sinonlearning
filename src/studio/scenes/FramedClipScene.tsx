// The "Evidence Window": every clip or image sits in a styled card over the
// dimmed map, so mixed-resolution footage looks like one production.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { palette, type FramedClipScene as FramedClipData, type Meta } from "../schema";
import { playable } from "../media";
import { Badge, fonts, MapBackdrop, progress, usePop, usePortrait } from "./shared";

const isImage = (s: FramedClipData) =>
  s.mediaType ? s.mediaType === "image" : /\.(png|jpe?g|webp|gif|avif|svg)(\?|#|$)/i.test(s.mediaUrl);

const fill: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" };

function Media({ scene }: { scene: FramedClipData }) {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const src = playable(scene.mediaUrl);
  if (!src) return <Placeholder name={scene.mediaName} />;
  if (isImage(scene)) {
    const zoom = interpolate(frame, [0, durationInFrames], [1, 1.07]);
    return (
      <>
        {/* The image's own colours, blurred, fill any letterbox. */}
        {scene.fit === "contain" && (
          <div style={{ ...fill, filter: "blur(28px)", opacity: 0.5 }}>
            <Img src={src} style={{ ...fill, objectFit: "cover" }} />
          </div>
        )}
        <Img src={src} style={{ ...fill, objectFit: scene.fit, transform: `scale(${zoom})` }} />
      </>
    );
  }
  return (
    <Video
      src={src}
      muted={scene.muted}
      loop
      trimBefore={Math.round(scene.startFromSeconds * fps)}
      objectFit={scene.fit}
      style={fill}
    />
  );
}

// Drawn stand-in, so a draft reads as a storyboard rather than a broken frame.
function Placeholder({ name }: { name?: string }) {
  return (
    <div style={{ ...fill, backgroundColor: "#111C33", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <svg width={250} height={250} viewBox="0 0 250 250">
        <g transform="rotate(-6 125 125)">
          <rect x={52} y={22} width={146} height={206} rx={6} fill="#E5DEC9" />
          <path d="M76 56H174M76 84H174M76 112H156M76 140H168M76 168H128" stroke="#8B8168" strokeWidth={6} strokeLinecap="round" />
          <circle cx={164} cy={188} r={23} fill="none" stroke={palette.crimson} strokeWidth={6} />
          <path d="M152 188H176M164 176V200" stroke={palette.crimson} strokeWidth={5} />
        </g>
      </svg>
      <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: 26, color: palette.muted, marginTop: 10, textAlign: "center" }}>
        {name ? `Upload ${name} again` : "Your clip or image goes here"}
      </div>
    </div>
  );
}

function LowerThird({ scene }: { scene: FramedClipData }) {
  const frame = useCurrentFrame();
  const t = progress(frame, 18, 36);
  if (!scene.sourceLabel && !scene.caption) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 28,
        bottom: 28,
        maxWidth: "82%",
        padding: "16px 24px 18px",
        backgroundColor: "rgba(15,23,42,0.92)",
        borderLeft: `6px solid ${palette.gold}`,
        borderRadius: 8,
        opacity: t,
        transform: `translateY(${(1 - t) * 24}px)`,
      }}
    >
      {scene.sourceLabel && (
        <div style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: 21, letterSpacing: 1.5, color: palette.gold }}>{scene.sourceLabel}</div>
      )}
      {scene.caption && (
        <div style={{ fontFamily: fonts.sans, fontSize: 29, lineHeight: 1.3, color: palette.ink, marginTop: 4 }}>{scene.caption}</div>
      )}
    </div>
  );
}

type CardProps = { w: number; h: number; lower: ReactNode; children: ReactNode };
const shadow = "0 36px 90px rgba(2,6,23,0.7)";

function EvidenceCard({ w, h, lower, children }: CardProps) {
  return (
    <div style={{ width: w, borderRadius: 24, border: `2px solid ${palette.border}`, backgroundColor: palette.ocean, boxShadow: shadow, padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 6px 14px" }}>
        <Badge>EVIDENCE</Badge>
        <svg width={74} height={18}>
          {[9, 37, 65].map((x, i) => (
            <circle key={x} cx={x} cy={9} r={7} fill={i ? palette.border : palette.gold} />
          ))}
        </svg>
      </div>
      <div style={{ position: "relative", width: w - 36, height: h, borderRadius: 14, overflow: "hidden", backgroundColor: "#020617" }}>
        {children}
        {lower}
      </div>
    </div>
  );
}

function VintageTV({ w, h, lower, children }: CardProps) {
  const frame = useCurrentFrame();
  const side = 132;
  const screen = w - side - 84;
  let lines = "";
  for (let y = 2; y < h; y += 6) lines += `M0 ${y}H${screen}`;
  return (
    <div
      style={{
        width: w,
        borderRadius: 48,
        border: "3px solid #8A5A34",
        background: "linear-gradient(180deg, #6B4226 0%, #3F2413 100%)",
        boxShadow: shadow,
        padding: 28,
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <div style={{ padding: 10, borderRadius: 48, backgroundColor: "#1C1410" }}>
        <div style={{ position: "relative", width: screen, height: h, borderRadius: 40, overflow: "hidden", backgroundColor: "#020617" }}>
          {children}
          <svg width={screen} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={lines} stroke="#020617" strokeOpacity={0.22} strokeWidth={2} />
            <rect x={0} y={((frame * 5) % (h + 200)) - 200} width={screen} height={120} fill="#FFFFFF" fillOpacity={0.035} />
          </svg>
          <div style={{ ...fill, background: "radial-gradient(ellipse at 50% 50%, rgba(2,6,23,0) 55%, rgba(2,6,23,0.6) 100%)" }} />
          {lower}
        </div>
      </div>
      <svg width={side} height={h + 20}>
        {[70, 180].map((y, i) => (
          <g key={y} transform={`rotate(${i ? 40 : -30} 66 ${y})`}>
            <circle cx={66} cy={y} r={38} fill="#D9B98A" stroke="#2A170B" strokeWidth={5} />
            <path d={`M66 ${y - 28}V${y}`} stroke="#2A170B" strokeWidth={7} strokeLinecap="round" />
          </g>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M28 ${270 + i * 18}H104`} stroke="#2A170B" strokeWidth={6} strokeLinecap="round" />
        ))}
        <circle cx={66} cy={h - 20} r={8} fill={palette.crimson} />
      </svg>
    </div>
  );
}

function Newspaper({ w, h, lower, children }: CardProps) {
  const ink = "#2B2418";
  return (
    <div style={{ width: w, borderRadius: 10, backgroundColor: "#EFE8D4", border: "2px solid #CFC4A3", boxShadow: shadow, padding: "18px 26px 26px" }}>
      <div style={{ textAlign: "center", fontFamily: fonts.serif, fontWeight: 700, fontSize: 46, lineHeight: 1.1, color: ink }}>From the Archive</div>
      <div style={{ height: 3, backgroundColor: ink, marginTop: 12 }} />
      <div style={{ height: 1, backgroundColor: ink, marginTop: 4, marginBottom: 16 }} />
      <div style={{ position: "relative", width: w - 56, height: h, overflow: "hidden", backgroundColor: "#020617", border: `2px solid ${ink}` }}>
        {children}
        {lower}
      </div>
    </div>
  );
}

const frames = { evidenceCard: EvidenceCard, vintageTV: VintageTV, newspaper: Newspaper };

export function FramedClipScene({ scene, meta }: { scene: FramedClipData; meta: Meta }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const Card = frames[scene.frameStyle];
  const quote = scene.highlightQuote?.trim();
  const w = portrait ? 980 : quote ? 1160 : 1300;
  const h = portrait ? 700 : quote ? 610 : 690;
  const s = pop(2);
  const push = 1 + (frame / durationInFrames) * 0.02;
  const words = quote ? quote.split(/\s+/) : [];
  return (
    <AbsoluteFill>
      <MapBackdrop landStyle={meta.landStyle} />
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: portrait ? 64 : 70,
          padding: portrait ? "0 50px 230px" : "0 70px 120px",
        }}
      >
        <div style={{ opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 60}px) scale(${(0.94 + s * 0.06) * push})` }}>
          <Card w={w} h={h} lower={<LowerThird scene={scene} />}>
            <Media scene={scene} />
          </Card>
        </div>
        {quote && (
          <div style={{ width: portrait ? 900 : 540 }}>
            <div style={{ width: 90 * progress(frame, 22, 40), height: 6, borderRadius: 3, backgroundColor: palette.gold, marginBottom: 26 }} />
            <div style={{ fontFamily: fonts.serif, fontWeight: 500, fontSize: portrait ? 60 : 54, lineHeight: 1.22, color: palette.ink }}>
              {words.map((word, i) => (
                <span key={i} style={{ opacity: progress(frame, 26 + i * 3, 36 + i * 3) }}>
                  {word + " "}
                </span>
              ))}
            </div>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
