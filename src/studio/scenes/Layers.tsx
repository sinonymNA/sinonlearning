// Layers: the photos, words, hand-drawn marks and icons placed on a scene.
import { Sheet } from "./Sheet";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { Halo, Layer, LayerOf } from "../schema";
import { fontPairs, handFont } from "../themes";
import { icons } from "../icons";
import { isLink, playable } from "../media";
import { cutAspect } from "../host";
import { HostLayer } from "./HostLayer";
import { dice, displayType, inkOn, lift, Paper, Picture, progress, smooth, Tape, usePop, useStyle } from "./shared";

// Strokes for each hand-drawn mark, in a w by h box, in drawing order.
export function strokes(shape: LayerOf<"mark">["shape"], w: number, h: number): string[] {
  const p = (x: number, y: number) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`;
  switch (shape) {
    case "circle":
      return [`M${p(0.62, 0.05)}C${p(0.2, -0.04)} ${p(-0.03, 0.3)} ${p(0.03, 0.58)}C${p(0.1, 0.95)} ${p(0.55, 1.06)} ${p(0.82, 0.86)}C${p(1.08, 0.66)} ${p(1.02, 0.2)} ${p(0.7, 0.07)}C${p(0.52, 0)} ${p(0.34, 0.03)} ${p(0.22, 0.12)}`];
    case "underline":
      return [`M${p(0, 0.35)}C${p(0.3, 0.1)} ${p(0.7, 0.05)} ${p(1, 0.22)}`, `M${p(0.94, 0.5)}C${p(0.65, 0.48)} ${p(0.35, 0.62)} ${p(0.12, 0.85)}`];
    case "arrow":
      return [`M${p(0, 0.55)}C${p(0.3, 0.42)} ${p(0.65, 0.56)} ${p(0.98, 0.5)}`, `M${p(0.76, 0.14)}L${p(1, 0.5)}L${p(0.74, 0.88)}`];
    case "curve":
      return [`M${p(0.02, 0.04)}C${p(0.45, 0)} ${p(0.88, 0.25)} ${p(0.92, 0.94)}`, `M${p(0.66, 0.7)}L${p(0.93, 1)}L${p(1.06, 0.62)}`];
    case "highlight":
      return [`M${p(0, 0.5)}L${p(1, 0.46)}`];
    case "cross":
      return [`M${p(0.05, 0.05)}C${p(0.4, 0.38)} ${p(0.65, 0.62)} ${p(0.96, 0.96)}`, `M${p(0.94, 0.03)}C${p(0.6, 0.4)} ${p(0.36, 0.62)} ${p(0.04, 0.97)}`];
    case "box":
      return [`M${p(0.02, 0.05)}L${p(0.99, 0.02)}L${p(0.97, 0.98)}L${p(0.03, 0.95)}L${p(0.01, 0)}`];
    case "scribble":
      return [`M${p(0, 0.3)}L${p(0.16, 0.95)}L${p(0.22, 0.05)}L${p(0.38, 0.98)}L${p(0.44, 0.04)}L${p(0.6, 0.96)}L${p(0.66, 0.05)}L${p(0.82, 0.96)}L${p(0.88, 0.06)}L${p(1, 0.75)}`];
  }
}

export function Mark({ shape, w, h, color, thickness, t }: { shape: LayerOf<"mark">["shape"]; w: number; h: number; color: string; thickness: number; t: number }) {
  const list = strokes(shape, w, h);
  const wide = shape === "highlight" ? h : thickness;
  return (
    <div style={{ position: "relative", width: w, height: h }}><Sheet W={w} H={h} pad={thickness * 2 + 12}>
      {list.map((d, i) => {
        const part = Math.min(1, Math.max(0, t * list.length - i));
        if (part <= 0) return null;
        return (
          <path key={i} d={d} pathLength={1} strokeDasharray="1 1.2" strokeDashoffset={1 - part} fill="none" stroke={color} strokeOpacity={shape === "highlight" ? 0.55 : 1}
            strokeWidth={wide} strokeLinecap={shape === "highlight" ? "butt" : "round"} strokeLinejoin="round" />
        );
      })}
    </Sheet></div>
  );
}

export const haloColors: Record<Exclude<Halo, "none">, string> = { gold: "#FFC94A", red: "#FF5A4E", lime: "#C4F54A", blue: "#5CC8FF", pink: "#FF8FC7", white: "#FFFFFF" };
// The circle lands a moment after the picture, and the strokes after that.
function Pop({ l, w, h, children }: { l: LayerOf<"image">; w: number; h: number; children: ReactNode }) {
  const pop = usePop();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (l.halo === "none" && !l.sparks) return children;
  const from = l.start * fps;
  // Around the head and shoulders of someone tall, and around all of anything else.
  const size = Math.max(w * 1.12, Math.min(h * 0.94, w * 1.75));
  const y = h > w * 1.2 ? size * 0.44 : h / 2;
  const grow = Math.max(0.001, pop(from + 3));
  const reach = size * 0.2, r = size / 2;
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      {l.halo !== "none" && <Img src={`/studio/halo/${l.halo}.webp`} style={{ position: "absolute", left: w / 2 - r, top: y - r, width: size, height: size, maxWidth: "none", transform: `scale(${grow})`, pointerEvents: "none" }} />}
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>{children}</div>
      {l.sparks && (
        <svg width={reach * 2} height={reach * 2} viewBox="-50 -50 100 100" style={{ position: "absolute", left: w / 2 + r * 0.74 - reach / 2, top: y - r * 0.74 - reach * 1.5, overflow: "visible", pointerEvents: "none" }}>
          {[-68, -45, -22].map((a, i) => {
            const t = progress(frame, from + 8 + i * 2, from + 15 + i * 2);
            const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)], long = i === 1 ? 40 : 30;
            return t > 0 && <line key={a} x1={-20 + c * 8} y1={20 + s * 8} x2={-20 + c * (8 + long * t)} y2={20 + s * (8 + long * t)} stroke={l.halo === "none" ? "#FFFFFF" : haloColors[l.halo]} strokeWidth={8} strokeLinecap="round" />;
          })}
        </svg>
      )}
    </div>
  );
}

function ImageLayer({ l, w, h }: { l: LayerOf<"image">; w: number; h: number }) {
  const { t, f } = useStyle();
  const src = playable(l.mediaUrl);
  const picture = src ? (
    <Picture src={src} type={l.mediaType} look={l.look} crop={l} flip={l.flip} startFrom={l.startFromSeconds} muted={l.muted} fit="cover" />
  ) : (
    <div style={{ position: "absolute", inset: 0, backgroundColor: t.contour, color: t.ink, fontFamily: f.text, fontSize: 26, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 12 }}>
      {!l.mediaName || isLink(l.mediaUrl) ? "Waiting for a picture" : `${l.mediaName} is not in this browser`}
    </div>
  );
  if (l.style === "torn") return <Paper torn w={w} h={h} seed={w} pad={Math.max(8, w * 0.028)}>{picture}</Paper>;
  // On the wall in the museum; pinned to the page anywhere else.
  if (l.style === "frame")
    return (
      <div style={{ position: "relative", width: w, height: h }}>
        <Paper w={w} h={h} seed={5} pad={Math.max(10, w * 0.034)} rough={7}>{picture}</Paper>
        {t.world !== "museum" && <Tape w={Math.min(170, w * 0.36)} style={{ left: w / 2 - Math.min(170, w * 0.36) / 2, top: -20, transform: "rotate(-3deg)" }} />}
      </div>
    );
  if (l.style === "print" || l.style === "polaroid") {
    const pad = Math.max(8, w * 0.035);
    const low = l.style === "polaroid" ? pad * 4 : pad;
    return (
      <div style={{ position: "relative", width: w, height: h + low - pad, backgroundColor: "#FFFFFF", boxShadow: l.shadow ? "0 18px 40px rgba(0,14,8,0.45)" : undefined }}>
        <div style={{ position: "absolute", left: pad, top: pad, right: pad, bottom: low, overflow: "hidden" }}>{picture}</div>
        {l.style === "print" && <Tape w={Math.min(170, w * 0.4)} style={{ left: w / 2 - Math.min(170, w * 0.4) / 2, top: -22, transform: "rotate(-3deg)" }} />}
      </div>
    );
  }
  const round = l.style === "circle";
  return (
    <div style={{ position: "relative", width: w, height: h, filter: l.shadow ? lift : undefined }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: round ? "50%" : 0, border: round ? `${Math.max(6, w * 0.025)}px solid #FFFFFF` : undefined }}>{picture}</div>
    </div>
  );
}

// Letters drop in one by one. Words stay whole when a line breaks.
function Letters({ text, start }: { text: string; start: number }) {
  const pop = usePop();
  let n = 0;
  return text.split(/(\s+)/).map((word, i) =>
    /^\s*$/.test(word) ? word : (
      <span key={i} style={{ display: "inline-block", whiteSpace: "nowrap" }}>
        {[...word].map((c, j) => {
          const s = pop(start + n++ * 1.5);
          return <span key={j} style={{ display: "inline-block", opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * -90}%) rotate(${(1 - s) * (n % 2 ? 24 : -24)}deg)` }}>{c}</span>;
        })}
      </span>
    ),
  );
}

// Torn down the middle, the halves swing apart and fall.
const jag = (() => {
  const roll = dice(4);
  return Array.from({ length: 24 }, (_, i) => `${(50 + (roll() - 0.5) * 7).toFixed(1)}% ${(-30 + (i / 23) * 160).toFixed(1)}%`);
})();
function Tear({ p, children }: { p: number; children: ReactNode }) {
  if (p <= 0) return children;
  return (
    <>
      <div style={{ clipPath: `polygon(-40% -30%,${jag.join(",")},-40% 130%)`, transform: `translate(${-p * 26}%, ${p * p * 90}%) rotate(${-p * 24}deg)` }}>{children}</div>
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", clipPath: `polygon(140% -30%,${jag.join(",")},140% 130%)`, transform: `translate(${p * 26}%, ${p * p * 110}%) rotate(${p * 24}deg)` }}>{children}</div>
    </>
  );
}

// Fire climbs from the bottom edge.
function Burn({ p, w, h, children }: { p: number; w: number; h?: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  if (p <= 0) return children;
  const roll = dice(8), y = 116 - p * 150;
  const edge = Array.from({ length: 26 }, (_, i): [number, number] => [-20 + (i / 25) * 140, y + Math.sin(i * 0.9 + p * 5) * 7 + roll() * 9 + Math.sin(frame * 0.9 + i) * 1.2]);
  return (
    <>
      <div style={{ clipPath: `polygon(-20% -40%,120% -40%,${[...edge].reverse().map(([a, b]) => `${a.toFixed(1)}% ${b.toFixed(1)}%`).join(",")})` }}>{children}</div>
      {h && (
        <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "hidden" }}>
          {([["#1C0A02", 0.07], ["#FF7A18", 0.032], ["#FFE3A0", 0.012]] as const).map(([c, k]) => <path key={c} d={"M" + edge.map(([a, b]) => `${((a * w) / 100).toFixed(1)} ${((b * h) / 100).toFixed(1)}`).join("L")} fill="none" stroke={c} strokeWidth={w * k} strokeLinejoin="round" />)}
        </svg>
      )}
    </>
  );
}

function TextLayer({ l, w }: { l: LayerOf<"text">; w: number }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const size = l.size * Math.min(width, height);
  const block = l.fill === "label" || l.fill === "tape" || l.fill === "highlight";
  const bg = l.fillColor ?? (l.fill === "label" ? t.card : t.accent);
  const color = l.color ?? (block ? inkOn(bg) : l.font === "hand" ? t.accent : t.ink);
  const type: CSSProperties =
    l.font === "hand" ? { fontFamily: handFont, fontSize: size * 1.12, lineHeight: 1.05 } : l.font === "text" ? { fontFamily: f.text, fontWeight: 600, fontSize: size, lineHeight: 1.25 } : displayType(l.font === "display" ? f : fontPairs[l.font], size);
  // Typed text keeps its final layout; letters just switch on.
  const shown = l.enter === "type" ? Math.floor(((frame - l.start * fps) / fps) * 26) : Infinity;
  const outline: CSSProperties = l.fill === "outline" ? { WebkitTextStroke: `${size * 0.16}px ${l.fillColor ?? inkOn(color)}`, paintOrder: "stroke fill" } : {};
  return (
    <div style={{ width: w, display: "flex", justifyContent: l.align === "center" ? "center" : l.align === "right" ? "flex-end" : "flex-start" }}>
      <div
        style={{
          ...type,
          ...outline,
          color,
          textAlign: l.align,
          whiteSpace: "pre-wrap",
          padding: block ? `${size * 0.18}px ${size * 0.38}px` : 0,
          backgroundColor: block && l.fill !== "highlight" ? bg : undefined,
          backgroundImage: l.fill === "highlight" ? `linear-gradient(180deg, transparent 0%, transparent 42%, ${bg} 42%, ${bg} 92%, transparent 92%)` : undefined,
          opacity: l.fill === "tape" ? 0.95 : 1,
          clipPath: l.fill === "tape" ? "polygon(0 0,1.5% 20%,0 40%,1.5% 60%,0 80%,1% 100%,100% 100%,98.5% 80%,100% 60%,98.5% 40%,100% 20%,99% 0)" : undefined,
        }}
      >
        {l.enter === "letters" ? <Letters text={l.text} start={l.start * fps} /> : shown === Infinity ? l.text : [<span key="on">{l.text.slice(0, Math.max(0, shown))}</span>, <span key="off" style={{ opacity: 0 }}>{l.text.slice(Math.max(0, shown))}</span>]}
      </div>
    </div>
  );
}

function IconLayer({ l, w }: { l: LayerOf<"icon">; w: number }) {
  const { t } = useStyle();
  const Icon = icons[l.icon];
  if (!l.badge) return <Icon width={w} height={w} color={l.color ?? t.accent} strokeWidth={2.2} style={{ display: "block" }} />;
  return (
    <div style={{ width: w, height: w, borderRadius: "50%", backgroundColor: l.color ?? t.accent, border: `${w * 0.05}px solid #FFFFFF`, boxShadow: "0 14px 30px rgba(0,14,8,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon width={w * 0.52} height={w * 0.52} color={inkOn(l.color ?? t.accent)} strokeWidth={2.3} />
    </div>
  );
}

function LayerView({ l, said }: { l: Layer; said: [number, number][] }) {
  const { t, length } = useStyle();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const pop = usePop();
  const from = l.start * fps;
  const to = Math.min(length, l.end === undefined ? length : l.end * fps);
  if (frame < from || (frame >= to && to < length)) return null;

  const w = l.w * width;
  const h = l.kind === "image" || l.kind === "mark" ? w / l.aspect : l.kind === "icon" ? w : l.kind === "host" ? w / cutAspect : undefined;
  const local = frame - from;
  const inn = progress(local, 0, 15);
  let dx = 0, dy = 0, scale = 1, turn = l.rotation, opacity = l.opacity;
  if (l.enter === "pop") scale = pop(from);
  else if (l.enter === "fade") opacity *= inn;
  else if (l.enter === "up") dy = (1 - inn) * height * 0.5;
  else if (l.enter === "down") dy = (inn - 1) * height * 0.5;
  else if (l.enter === "left") dx = (inn - 1) * width * 0.6;
  else if (l.enter === "right") dx = (1 - inn) * width * 0.6;
  else if (l.enter === "stamp") {
    const hit = progress(local, 0, 8, (x) => x * x);
    scale = 1 + (1 - hit) * 1.4;
    opacity *= hit;
    // The page shakes a little where the stamp lands.
    if (local > 8 && local < 16) turn += Math.sin(local * 2.4) * (16 - local) * 0.35;
  }
  if (["up", "down", "left", "right"].includes(l.enter)) opacity *= Math.min(1, inn * 3);
  let clip: string | undefined, blur = 0, glow = false, hinge = false, tall = 1;
  if (l.enter === "bounce") {
    dy = (progress(local, 0, 26, Easing.bounce) - 1) * height * 0.75;
    opacity *= Math.min(1, local / 3);
  } else if (l.enter === "toss") {
    // Thrown onto the page from the near corner.
    dx = (1 - inn) * width * 0.55;
    dy = (1 - inn) * height * 0.7;
    turn += (1 - inn) * 95;
    scale = 1 + (1 - inn) * 0.9;
  } else if (l.enter === "swing") {
    hinge = true;
    turn += 85 * Math.exp((-local / fps) * 2.7) * Math.cos((local / fps) * 7.5);
    opacity *= Math.min(1, local / 4);
  } else if (l.enter === "spin") {
    scale = inn;
    turn -= (1 - inn) * 540;
  } else if (l.enter === "flip") {
    tall = Math.max(0.02, Math.abs(Math.cos((1 - progress(local, 0, 20)) * Math.PI * 1.5)));
    opacity *= Math.min(1, local / 3);
  } else if (l.enter === "unroll") clip = `inset(-30% ${((1 - progress(local, 0, 20, smooth)) * 112 - 12).toFixed(1)}% -30% -12%)`;
  else if (l.enter === "focus") {
    blur = (1 - progress(local, 0, 20)) * 26;
    opacity *= Math.min(1, local / 8);
    scale = 1.16 - 0.16 * inn;
  } else if (l.enter === "neon") {
    glow = true;
    opacity *= local > 26 ? 1 : [0.1, 0.9, 0.15, 0.15, 1, 0.3, 0.1, 0.8, 1][Math.floor(local / 3)];
  } else if (l.enter === "glitch" && local < 14) {
    const roll = dice(Math.floor(local / 2) + 5);
    dx = (roll() - 0.5) * width * 0.09;
    opacity *= roll() > 0.25 ? 1 : 0.2;
    clip = `inset(${(roll() * 45).toFixed(0)}% -20% ${(roll() * 45).toFixed(0)}% -20%)`;
  }
  let rip = 0, fire = 0;
  if (l.exit !== "none") {
    const slow = l.exit === "tear" || l.exit === "burn";
    const out = progress(frame, to - (slow ? 24 : 12), to - 1, slow ? (x) => x : (x) => x * x);
    if (l.exit === "up") dy -= out * height;
    if (l.exit === "spin") {
      scale *= 1 - out;
      turn += out * 540;
    }
    if (l.exit === "tear") rip = out * out;
    if (l.exit === "burn") fire = out;
    if (l.exit === "focus") {
      blur = Math.max(blur, out * 26);
      opacity *= 1 - out;
    }
    if (l.exit === "glitch" && out > 0) {
      const roll = dice(frame + 5);
      dx += (roll() - 0.5) * width * 0.1;
      opacity *= roll() > out ? 1 : 0;
      clip = `inset(${(roll() * 45).toFixed(0)}% -20% ${(roll() * 45).toFixed(0)}% -20%)`;
    }
    if (l.exit === "fade") opacity *= 1 - out;
    if (l.exit === "shrink") scale *= 1 - out;
    if (l.exit === "down") dy += out * height;
    if (l.exit === "left") dx -= out * width;
    if (l.exit === "right") dx += out * width;
  }
  let x = l.x, y = l.y;
  if (l.moveTo) {
    const go = progress(frame, from + 8, to - 4, smooth);
    x += (l.moveTo.x - l.x) * go;
    y += (l.moveTo.y - l.y) * go;
    scale *= 1 + (l.moveTo.scale - 1) * go;
    turn += (l.moveTo.rotation - l.rotation) * go;
  }
  const sec = local / fps;
  if (l.motion === "float") dy += Math.sin(sec * 1.9) * 12;
  if (l.motion === "wiggle") turn += Math.sin(sec * 5.2) * 3;
  if (l.motion === "pulse") scale *= 1 + Math.sin(sec * 5) * 0.04;
  if (l.motion === "grow") scale *= 1 + (local / Math.max(1, to - from)) * 0.14;

  if (l.motion === "swing") {
    hinge = true;
    turn += Math.sin(sec * 2.4) * 6;
  }
  if (l.motion === "shake") {
    dx += Math.sin(sec * 43) * 5;
    dy += Math.cos(sec * 37) * 5;
  }
  if (l.motion === "spin") turn += sec * 60;
  if (l.motion === "heartbeat") {
    const b = sec % 1.1;
    scale *= 1 + 0.11 * Math.exp(-(((b - 0.12) / 0.06) ** 2)) + 0.07 * Math.exp(-(((b - 0.36) / 0.07) ** 2));
  }
  if (l.motion === "stopMotion") {
    // Moved by hand between frames, eight times a second.
    const roll = dice(Math.floor(frame / 4) + l.x * 100);
    turn += (roll() - 0.5) * 3;
    dx += (roll() - 0.5) * 8;
    dy += (roll() - 0.5) * 8;
  }
  if (l.motion === "flicker") {
    const roll = dice(Math.floor(frame / 3) + 31);
    glow = true;
    opacity *= roll() > 0.88 ? 0.35 : 0.92 + roll() * 0.08;
  }

  let body: ReactNode;
  if (l.kind === "image") body = <Pop l={l} w={w} h={h!}><ImageLayer l={l} w={w} h={h!} /></Pop>;
  else if (l.kind === "text") body = <TextLayer l={l} w={w} />;
  else if (l.kind === "icon") body = <IconLayer l={l} w={w} />;
  else if (l.kind === "host") body = <HostLayer l={l} w={w} seconds={frame / fps} said={said} />;
  else body = <Mark shape={l.shape} w={w} h={h!} thickness={l.thickness} color={l.color ?? (l.shape === "highlight" ? t.accent : t.alert)} t={l.enter === "draw" ? progress(local, 0, 18, smooth) : 1} />;
  return (
    <div
      data-layer={l.id}
      style={{
        position: "absolute",
        left: x * width - w / 2 + dx,
        top: y * height + dy,
        width: w,
        height: h,
        opacity: Math.max(0, opacity),
        transform: `translateY(-50%) rotate(${turn}deg) scale(${Math.max(0.001, scale)}, ${Math.max(0.001, scale * tall)})`,
        transformOrigin: hinge ? "50% 0%" : undefined,
        clipPath: clip,
        filter: blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : glow ? `drop-shadow(0 0 ${Math.round(Math.min(width, height) * 0.02)}px ${("color" in l && l.color) || t.accent})` : undefined,
      }}
    >
      {rip > 0 ? <Tear p={rip}>{body}</Tear> : fire > 0 ? <Burn p={fire} w={w} h={h}>{body}</Burn> : body}
    </div>
  );
}

const QUIET: [number, number][] = [];
export function Layers({ layers, said = QUIET }: { layers: Layer[]; said?: [number, number][] }) {
  if (!layers.length) return null;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {layers.map((l) => (
        <LayerView key={l.id} l={l} said={said} />
      ))}
    </AbsoluteFill>
  );
}
