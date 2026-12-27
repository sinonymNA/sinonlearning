// A screen appears in the middle of the picture, the camera goes into it, and
// the clip plays as if we were inside: an old television, a computer from the
// 1990s, a cinema, or a painting that turns out to be alive.
//
// Everything is placed in frame pixels from one camera (`k`, `cx`, `cy`), not
// with a CSS scale, so the set stays sharp however close the camera gets.
import type { ReactNode } from "react";
import { AbsoluteFill, Easing, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { playable } from "../media";
import { diveTimes } from "../sound";
import { FilmDirt, ScanLines, Static } from "./Effects";
import { spoken } from "../type";
import { ContourBackdrop, dice, displayType, fill, Picture, progress, smooth, Strip, usePop, usePortrait, useStyle } from "./shared";

type Data = SceneOf<"dive">;
type Rect = { x: number; y: number; w: number; h: number };
// Each set is drawn in its own units; `glass` is where its picture goes and
// `bulge` how square the corners are (0: a plain rectangle).
const sets: Record<Data["screen"], { w: number; h: number; glass: Rect; bulge: number }> = {
  tv: { w: 1000, h: 880, glass: { x: 100, y: 254, w: 580, h: 440 }, bulge: 5.5 },
  computer: { w: 860, h: 860, glass: { x: 160, y: 90, w: 540, h: 405 }, bulge: 9 },
  cinema: { w: 1040, h: 700, glass: { x: 70, y: 90, w: 900, h: 506 }, bulge: 0 },
  painting: { w: 900, h: 760, glass: { x: 110, y: 100, w: 680, h: 450 }, bulge: 0 },
};

// A rectangle with bowed sides, like a picture tube.
function tube({ x, y, w, h }: Rect, bulge: number): [number, number][] {
  if (!bulge) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const n = 72, bow = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / bulge);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + w / 2 + (bow(Math.cos(a)) * w) / 2, y + h / 2 + (bow(Math.sin(a)) * h) / 2];
  });
}
const line = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z";
const grow = ({ x, y, w, h }: Rect, by: number): Rect => ({ x: x - by, y: y - by, w: w + by * 2, h: h + by * 2 });

function Television({ turn }: { turn: number }) {
  const { t } = useStyle();
  const g = sets.tv.glass;
  let grain = "";
  for (let i = 0; i < 11; i++) grain += `M52 ${204 + i * 53}q220 ${i % 2 ? 16 : -14} 450 2t446 ${i % 3 ? 6 : -8}`;
  return (
    <>
      <ellipse cx={500} cy={866} rx={430} ry={20} fill="#000A05" fillOpacity={0.4} />
      <g stroke="#C9CFCB" strokeWidth={9} strokeLinecap="round"><path d="M470 178L300 14M530 178L742 34" /></g>
      <circle cx={300} cy={14} r={12} fill={t.accent} /><circle cx={742} cy={34} r={12} fill={t.accent} />
      <path d="M410 190a90 62 0 0 1 180 0Z" fill="#23211E" />
      <path d="M170 760L118 866h34L236 760ZM830 760L882 866h-34L764 760Z" fill="#4A2A12" />
      <rect x={34} y={196} width={932} height={594} rx={66} fill="#4A2A12" />
      <rect x={34} y={184} width={932} height={590} rx={66} fill="#96592B" />
      <path d={grain} fill="none" stroke="#7A4520" strokeWidth={7} strokeLinecap="round" />
      <rect x={66} y={216} width={868} height={526} rx={46} fill="#EBDDBD" />
      <path d={line(tube(grow(g, 30), 6))} fill="#CDBB92" />
      <path d={line(tube(grow(g, 20), 6))} fill="#1C1A17" />
      <path d="M722 236V722" stroke="#CDBB92" strokeWidth={5} />
      {[[828, 318, 58, turn], [828, 462, 44, 40]].map(([x, y, r, a]) => (
        <g key={y}>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${x} ${y - r - 8}v-9`} stroke="#6B5B3B" strokeWidth={4} transform={`rotate(${i * 30} ${x} ${y})`} />)}
          <circle cx={x} cy={y + 5} r={r} fill="#8D7B52" /><circle cx={x} cy={y} r={r} fill="#23211E" /><circle cx={x} cy={y} r={r * 0.68} fill="#3A3732" />
          <path d={`M${x} ${y}V${y - r + 7}`} stroke={t.accent} strokeWidth={9} strokeLinecap="round" transform={`rotate(${a} ${x} ${y})`} />
        </g>
      ))}
      <path d={Array.from({ length: 8 }, (_, i) => `M762 ${556 + i * 21}H894`).join("")} stroke="#8D7B52" strokeWidth={9} strokeLinecap="round" />
    </>
  );
}

function Computer({ busy }: { busy: boolean }) {
  const g = sets.computer.glass;
  let keys = "";
  for (let r = 0; r < 4; r++) for (let c = 0; c < 15; c++) keys += `M${118 + c * 42 - r * 5} ${762 + r * 20}h31`;
  return (
    <>
      <ellipse cx={430} cy={848} rx={420} ry={16} fill="#000A05" fillOpacity={0.4} />
      <path d="M300 590H560L600 652H260Z" fill="#A79F88" />
      <rect x={90} y={646} width={680} height={82} rx={10} fill="#D8D0B8" /><rect x={90} y={716} width={680} height={14} fill="#A79F88" />
      <rect x={520} y={672} width={190} height={12} rx={6} fill="#4B473B" /><rect x={128} y={668} width={90} height={20} rx={3} fill="#C3BAA0" />
      <circle cx={746} cy={678} r={6} fill={busy ? "#5CFF8A" : "#3B6B48"} />
      <rect x={76} y={26} width={708} height={580} rx={34} fill="#A79F88" />
      <rect x={76} y={18} width={708} height={576} rx={34} fill="#DDD5BE" />
      <rect x={120} y={52} width={620} height={482} rx={22} fill="#C3BAA0" />
      <path d={line(tube(grow(g, 16), 10))} fill="#191B19" />
      <rect x={640} y={552} width={72} height={18} rx={9} fill="#A79F88" /><circle cx={736} cy={561} r={7} fill="#5CFF8A" />
      <path d="M96 742H764L806 846H54Z" fill="#D8D0B8" /><path d="M54 846H806V856H54Z" fill="#A79F88" />
      <path d={keys} stroke="#F2ECDB" strokeWidth={14} strokeLinecap="round" />
    </>
  );
}

function Cinema({ light }: { light: number }) {
  const g = sets.cinema.glass;
  const roll = dice(12);
  const heads = Array.from({ length: 15 }, (_, i) => ({ x: -380 + i * 128 + roll() * 40, y: 706 + roll() * 26, r: 40 + roll() * 9 }));
  return (
    <>
      <rect x={-3000} y={-3000} width={7000} height={7000} fill="#0C0709" />
      <rect x={-3000} y={616} width={7000} height={4000} fill="#070405" />
      {[-1, 1].map((s) => (
        <g key={s} transform={s > 0 ? "translate(1040 0) scale(-1 1)" : undefined}>
          {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${42 - i * 58} -2000V640h-58V-2000Z`} fill={i % 2 ? "#7B1320" : "#A51C2B"} />)}
          <path d="M42 -2000V640" stroke="#3F0810" strokeWidth={12} /><rect x={-900} y={626} width={942} height={14} fill="#D9A441" />
        </g>
      ))}
      <rect x={-900} y={-2000} width={2840} height={2062} fill="#8E1725" />
      <path d={"M-900 60" + "q71 62 142 0".repeat(20) + "V-10H-900Z"} fill="#C22A3A" />
      <path d={"M-900 60" + "q71 62 142 0".repeat(20)} fill="none" stroke="#D9A441" strokeWidth={8} />
      <rect x={g.x - 14} y={g.y - 14} width={g.w + 28} height={g.h + 28} fill="#050505" />
      <path d="M520 1500L-40 596H1080Z" fill="#FFF6DC" fillOpacity={0.05 * light} />
      {heads.map((h, i) => <path key={i} d={`M${h.x - h.r * 2} 1200V${h.y + h.r * 1.9}q${h.r * 0.2} ${-h.r * 0.8} ${h.r * 1.4} ${-h.r}a${h.r} ${h.r * 1.1} 0 1 1 ${h.r * 1.2} 0q${h.r * 1.2} ${h.r * 0.2} ${h.r * 1.4} ${h.r}V1200Z`} fill="#020101" />)}
    </>
  );
}

function GoldFrame({ label }: { label: string }) {
  const g = sets.painting.glass;
  const bar = (by: number, color: string) => <rect x={g.x - by} y={g.y - by} width={g.w + by * 2} height={g.h + by * 2} fill={color} />;
  return (
    <>
      <path d={`M450 -40V${g.y - 88}`} stroke="#8A6A22" strokeWidth={5} />
      <rect x={g.x - 84} y={g.y - 66} width={g.w + 176} height={g.h + 176} fill="#000A05" fillOpacity={0.38} />
      {bar(88, "#8A6018")}{bar(82, "#D9A83C")}{bar(62, "#B5852A")}{bar(54, "#F1CB66")}{bar(26, "#A87820")}{bar(16, "#5E410E")}{bar(6, "#E9BE58")}
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (
        <g key={`${a}${b}`} transform={`translate(${g.x + g.w / 2 + (a * (g.w + 112)) / 2} ${g.y + g.h / 2 + (b * (g.h + 112)) / 2})`}>
          <circle r={50} fill="#B5852A" /><circle r={42} fill="#F1CB66" />
          {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cy={-23} rx={9} ry={17} fill="#C8953A" transform={`rotate(${i * 45})`} />)}
          <circle r={10} fill="#8A6018" />
        </g>
      ))}
      {label && (
        <>
          <rect x={250} y={668} width={400} height={64} rx={5} fill="#8A6018" /><rect x={250} y={664} width={400} height={62} rx={5} fill="#E9BE58" />
          <text x={450} y={704} textAnchor="middle" fontFamily='"Studio Hanken", sans-serif' fontWeight={700} fontSize={Math.min(28, 640 / label.length)} fill="#3B2806">{label}</text>
        </>
      )}
    </>
  );
}

// "Picture start", then three, two, one, with the sweeping hand.
function Leader({ w, h, at, label }: { w: number; h: number; at: number; label: string }) {
  const { f } = useStyle();
  const n = at < 0 ? null : 3 - Math.min(2, Math.floor(at * 3)), turn = at < 0 ? 0 : (at * 3) % 1;
  const r = Math.hypot(w, h), a = turn * Math.PI * 2;
  const wedge = `M${w / 2} ${h / 2}V${h / 2 - r}` + Array.from({ length: 16 }, (_, i) => `L${w / 2 + Math.sin((a * (i + 1)) / 16) * r} ${h / 2 - Math.cos((a * (i + 1)) / 16) * r}`).join("") + "Z";
  const size = n ? h * 0.42 : Math.min(h * 0.12, (h * 1.15) / label.length);
  return (
    <div style={{ ...fill, backgroundColor: "#DCD6C3", overflow: "hidden" }}>
      <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        {turn > 0 && <path d={wedge} fill="#8F8A7A" />}
        <path d={`M0 ${h / 2}H${w}M${w / 2} 0V${h}`} stroke="#1B1A16" strokeWidth={h * 0.006} />
        {[0.42, 0.36].map((k) => <circle key={k} cx={w / 2} cy={h / 2} r={h * k} fill={n ? "none" : "#DCD6C3"} stroke="#1B1A16" strokeWidth={h * 0.011} />)}
      </svg>
      <div style={{ ...fill, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: '"Studio Anton", sans-serif', fontSize: size, lineHeight: 1, color: "#1B1A16", letterSpacing: n ? 0 : size * 0.05 }}>{n ?? (label.toUpperCase() || f.name)}</div>
    </div>
  );
}

function Prompt({ w, on, label }: { w: number; on: number; label: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = `C:\\> FIND ARCHIVE\n1 FILE FOUND\n\nC:\\> ${label.toUpperCase()}\nLOADING...`;
  const shown = Math.floor((frame / fps - on) * 52);
  return (
    <div style={{ ...fill, backgroundColor: "#03130A", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: "9%", top: "13%", whiteSpace: "pre", fontFamily: '"Studio Press", monospace', fontSize: w * 0.036, lineHeight: 1.75, color: "#5CFF8A" }}>{text.slice(0, Math.max(0, shown)) + (Math.floor(frame / 8) % 2 ? "" : "_")}</div>
    </div>
  );
}

function Missing({ scene, w }: { scene: Data; w: number }) {
  const { t, f } = useStyle();
  return <div style={{ ...fill, backgroundColor: t.ocean, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "6%", ...displayType(f, w * 0.045), color: t.ink }}>{scene.mediaName ? `Add ${scene.mediaName} again` : "Drop the clip that plays in here"}</div>;
}

export function DiveScene({ scene }: { scene: Data }) {
  const { length } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = usePop();
  const kind = scene.screen, set = sets[kind], g = set.glass;
  const d = diveTimes(scene), sec = frame / fps;
  const f = (s: number) => Math.round(s * fps);

  // ---- The camera. `p` is 0 across the room and 1 inside the screen.
  const plunge = Easing.bezier(0.62, -0.16, 0.3, 1); // leans back before it goes
  let p = progress(frame, f(d.go), f(d.arrive), plunge);
  if (scene.ending === "back") p *= 1 - progress(frame, f(d.leave), f(d.leave + 1.1), smooth);
  const u = kind === "cinema" ? Math.min((W * (portrait ? 0.9 : 0.6)) / g.w, (H * 0.6) / g.h) : Math.min((W * (portrait ? 0.92 : 0.62)) / set.w, (H * (portrait ? 0.6 : 0.8)) / set.h);
  const deep = Math.max(W / (g.w * u), H / (g.h * u)) * (set.bulge ? 1.17 : 1.02);
  const s = deep ** p;
  // The glass starts where the set stands and ends filling the frame: one
  // straight push, so every point moves away from the same spot.
  const home = { x: W / 2 + (g.x + g.w / 2 - set.w / 2) * u, y: H * (portrait ? 0.42 : 0.455) + (g.y + g.h / 2 - set.h / 2) * u };
  const still = { x: (W / 2 - home.x * deep) / (1 - deep), y: (H / 2 - home.y * deep) / (1 - deep) };
  const land = kind === "cinema" ? 1 : pop(1);
  const k = u * s * (0.35 + 0.65 * land);
  const cx = still.x + (home.x - still.x) * s, cy = still.y + (home.y - still.y) * s + (1 - land) * H * 0.35;
  const inside = p > 0.999;
  const at = `translate(${cx - (g.x + g.w / 2) * k} ${cy - (g.y + g.h / 2) * k}) scale(${k})`;
  const full = { width: W, height: H, style: { position: "absolute", left: 0, top: 0 } as const };

  // ---- What is on the glass.
  const gw = g.w * k, gh = g.h * k;
  // Once inside, the picture is fitted to the frame rather than the glass.
  const q = Math.min(1, Math.max(0, p));
  const vw = gw + (W - gw) * q ** 3, vh = gh + (H - gh) * q ** 3;
  const roll = dice(frame + 11);
  const src = playable(scene.mediaUrl);
  const alive = kind === "painting" ? 0 : f(d.clear); // a painting shows its picture all along
  const clearing = progress(frame, f(d.clear), f(d.clear + 0.55), (x) => x);
  const on = progress(frame, f(d.on), f(d.on) + 7);
  const signal = kind === "tv" || kind === "computer";
  let interference: ReactNode = null;
  if (kind === "cinema" && sec < d.clear) interference = sec < d.on ? <div style={{ ...fill, backgroundColor: "#17130F" }} /> : <Leader w={vw} h={vh} at={sec < d.arrive ? -1 : (sec - d.arrive) / (d.clear - d.arrive)} label={scene.label || "Picture start"} />;
  if (signal && clearing < 1) {
    const typing = kind === "computer" && sec < d.arrive - 0.2;
    // The picture fights its way through in bursts.
    const fuzz = clearing === 0 ? 1 : Math.max(0, 1 - clearing * 1.15 + (roll() - 0.5) * 0.5 * (1 - clearing));
    interference = on <= 0 ? null : (
      <div style={{ position: "absolute", left: 0, width: "100%", top: `${(1 - on) * 49.6}%`, height: `${Math.max(0.8, on * 100)}%`, overflow: "hidden" }}>
        {typing ? <Prompt w={vw} on={d.on + 0.15} label={scene.label || "PLAY ARCHIVE"} /> : <Static opacity={fuzz} />}
        {on < 1 && <div style={{ ...fill, backgroundColor: "#F2FFF8", opacity: 1 - on }} />}
      </div>
    );
  }
  const jump = signal && clearing > 0 && clearing < 1 ? (roll() - 0.5) * vw * 0.12 * (1 - clearing) : 0;
  const off = scene.ending === "off" ? sec - d.leave : -1;
  const squash = off < 0 || !signal ? "" : `scale(${1 - progress(off * fps, 5, 11, (x) => x * x)}, ${Math.max(0.006, 1 - progress(off * fps, 0, 6))})`;
  const art = !inside && (
    kind === "tv" ? <Television turn={-60 + 150 * progress(frame, f(d.on) - 4, f(d.on) + 6)} /> : kind === "computer" ? <Computer busy={sec > d.on && Math.floor(frame / 3) % 2 === 0} /> : kind === "cinema" ? <Cinema light={0.7 + roll() * 0.3} /> : <GoldFrame label={scene.label} />
  );
  const words = sec > d.clear + 0.3 && sec < d.leave - 0.1 && (scene.caption || scene.sourceLabel);
  const glow = signal ? on * (1 - q) * (0.75 + roll() * 0.25) : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#020705", overflow: "hidden" }}>
      {!inside && kind !== "cinema" && (
        <>
          <ContourBackdrop />
          {signal && <AbsoluteFill style={{ backgroundColor: "#000A05", opacity: on * 0.5 }} />}
          <AbsoluteFill style={{ opacity: signal ? glow : 1, background: `radial-gradient(ellipse at ${cx.toFixed(0)}px ${cy.toFixed(0)}px, ${signal ? "rgba(178,226,255,0.5)" : "rgba(255,226,160,0.32)"} 0%, rgba(178,226,255,0) 62%)` }} />
        </>
      )}
      <AbsoluteFill style={{ transform: land < 1.2 && !inside ? `rotate(${((1 - land) * -9).toFixed(2)}deg)` : undefined }}>
        {art && <svg {...full}><g transform={at}>{art}</g></svg>}
        <div style={{ position: "absolute", left: cx - gw / 2, top: cy - gh / 2, width: gw, height: gh, overflow: "hidden", backgroundColor: signal ? "#0B1210" : "#050505", clipPath: inside || !set.bulge ? undefined : `polygon(${tube({ x: 0, y: 0, w: gw, h: gh }, set.bulge).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})` }}>
          <div style={{ position: "absolute", left: (gw - vw) / 2, top: (gh - vh) / 2, width: vw, height: vh, overflow: "hidden", transform: squash || undefined, backgroundColor: signal && on <= 0 ? "#141C19" : "#000000" }}>
            {frame >= alive && (
              <Sequence from={alive} layout="none">
                {src ? (
                  <>
                    {scene.fit === "contain" && <Picture src={src} type={scene.mediaType} look={scene.look} startFrom={scene.startFromSeconds} speed={scene.speed} style={{ filter: "blur(38px) brightness(0.55)", transform: "scale(1.16)" }} />}
                    <Picture
                      src={src} type={scene.mediaType} look={scene.look} crop={scene} fit={scene.fit} startFrom={scene.startFromSeconds} speed={scene.speed} muted={scene.muted} volume={scene.volume} until={(scene.ending === "stay" ? length : f(d.leave)) - alive} since={f(d.arrive) - alive}
                      style={{ left: jump, transform: scene.mediaType === "video" ? undefined : `scale(${1.02 + Math.max(0, frame - f(d.clear)) * 0.0006})` }}
                    />
                  </>
                ) : <Missing scene={scene} w={vw} />}
              </Sequence>
            )}
            {kind === "painting" && q < 1 && <div style={{ ...fill, backgroundColor: "#B07A24", opacity: 0.24 * (1 - q) }} />}
            {interference}
            {signal && kind === "tv" && scene.label && on >= 1 && sec < d.clear + 1.6 && (
              <div style={{ position: "absolute", right: "9%", top: "10%", fontFamily: '"Studio Press", monospace', fontSize: vw * 0.036, lineHeight: 1, color: "#6DFF9C", backgroundColor: "#04140C", padding: `${vw * 0.012}px ${vw * 0.014}px` }}>{scene.label}</div>
            )}
            {off >= 0 && <div style={{ ...fill, backgroundColor: signal ? "#F2FFF8" : "#000000", opacity: signal ? progress(off * fps, 0, 5) * 0.9 : progress(off * fps, 0, 14) }} />}
          </div>
        </div>
        {/* The glass in front of the picture. */}
        {!inside && set.bulge > 0 && (
          <svg {...full}>
            <g transform={at}>
              <path d={line(tube(grow(g, 1), set.bulge))} fill="none" stroke="#000A05" strokeOpacity={0.5} strokeWidth={12} />
              <path d={`M${g.x + g.w * 0.1} ${g.y + g.h * 0.36}Q${g.x + g.w * 0.09} ${g.y + g.h * 0.1} ${g.x + g.w * 0.4} ${g.y + g.h * 0.08}Q${g.x + g.w * 0.17} ${g.y + g.h * 0.16} ${g.x + g.w * 0.1} ${g.y + g.h * 0.36}Z`} fill="#FFFFFF" fillOpacity={0.3 * (1 - q)} />
            </g>
          </svg>
        )}
      </AbsoluteFill>
      {scene.overlay && signal && p > 0.9 && off < 0 && (
        <svg {...full} style={{ ...full.style, opacity: (p - 0.9) * 10 }}>
          <ScanLines w={W} h={H} gap={6} opacity={0.2} />
          <rect y={((frame * 6) % (H + 400)) - 300} width={W} height={H * 0.14} fill="#FFFFFF" fillOpacity={0.045} />
          <path fillRule="evenodd" d={`M-9 -9H${W + 9}V${H + 9}H-9Z${line(tube({ x: -W * 0.012, y: -H * 0.012, w: W * 1.024, h: H * 1.024 }, 11))}`} fill="#040806" />
          <path d={line(tube({ x: -W * 0.012, y: -H * 0.012, w: W * 1.024, h: H * 1.024 }, 11))} fill="none" stroke="#040806" strokeOpacity={0.35} strokeWidth={Math.min(W, H) * 0.05} />
          <path d={`M${W * 0.04} ${H * 0.34}Q${W * 0.035} ${H * 0.06} ${W * 0.3} ${H * 0.05}Q${W * 0.1} ${H * 0.1} ${W * 0.04} ${H * 0.34}Z`} fill="#FFFFFF" fillOpacity={0.09} />
        </svg>
      )}
      {scene.overlay && kind === "cinema" && inside && off < 0 && <FilmDirt />}
      {words && (
        <>
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,14,8,0) 0%, rgba(0,14,8,0) 55%, rgba(0,14,8,0.7) 100%)" }} />
          <div style={{ position: "absolute", left: portrait ? 80 : 110, right: portrait ? 80 : 110, bottom: portrait ? 420 : 180 }}>
            {spoken(scene.caption) && <Strip start={f(d.clear + 0.35)} kind="card" size={portrait ? 48 : 40} style={{ marginBottom: 12 }}>{spoken(scene.caption)}</Strip>}
            {scene.sourceLabel && <div style={{ fontFamily: '"Studio Hanken", sans-serif', fontWeight: 600, fontSize: 25, lineHeight: 1.3, color: "#FFFFFF", opacity: progress(frame, f(d.clear + 0.5), f(d.clear + 0.9)) }}>{scene.sourceLabel}</div>}
          </div>
        </>
      )}
    </AbsoluteFill>
  );
}
