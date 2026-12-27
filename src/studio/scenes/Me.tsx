// The author as a graphic: a few flat shapes, designed for this studio and
// moved like a paper puppet. The arms bend at the shoulder and the elbow, and
// the mouth, the brows and the head follow the words. The four styles share the
// shapes and differ in paint. One drawing serves the editor, the preview and
// the finished film.
import { useId, type CSSProperties, type ReactNode } from "react";
import { armsAt, ME, type Acting, type Arm, type Hand, type Host, type Pt } from "../host";

const SKULL = "M238,112 C237,72 262,50 302,50 C343,50 365,73 364,113 C364,148 358,176 341,194 C330,205 316,210 303,210 C289,210 273,205 261,193 C245,176 239,148 238,112 Z";
const HAIR = "M240,150 C233,138 229,120 230,102 C226,92 229,80 237,74 C237,60 248,50 260,50 C266,38 284,32 298,36 C310,28 332,28 342,40 C356,42 366,54 365,68 C373,80 373,100 369,114 C368,126 366,134 363,142 C361,130 360,116 354,104 C350,99 346,94 344,88 C339,93 330,94 322,89 C312,92 302,88 298,82 C288,88 275,87 266,92 C255,100 249,116 247,136 C247,142 244,148 240,150 Z";
const WAVES = ["M252,76 C262,62 280,58 292,68", "M296,56 C310,45 328,48 336,62", "M312,78 C324,68 342,70 351,86"];
// Kept short: it follows the jaw and leaves the cheeks clear.
const BEARD = "M239,132 C241,154 247,178 261,193 C273,205 289,211 303,211 C316,211 330,205 341,194 C355,179 361,156 363,136 C360,152 355,166 347,176 C340,185 331,191 320,193 C309,195 296,195 286,193 C274,191 264,186 257,177 C249,166 243,150 239,132 Z";
const TASH = "M303,166 C296,160 284,161 277,169 C274,173 276,177 280,175 C287,171 296,171 303,173 C310,171 319,171 326,175 C330,177 332,173 329,169 C322,161 310,160 303,166 Z";
const EARS = ["M242,122 C231,113 219,119 220,134 C221,149 231,160 243,156 Z", "M361,124 C370,118 377,124 375,136 C373,148 366,156 359,153 Z"];
const LENSES = ["M258,117 C268,113 288,113 297,117 C299,130 296,141 290,145 C281,148 270,148 264,145 C258,140 256,128 258,117 Z", "M314,117 C323,113 343,113 352,117 C354,129 351,140 346,145 C338,148 327,148 320,145 C314,140 312,129 314,117 Z"];
const TORSO = "M272,232 C250,240 224,244 212,254 C206,262 208,276 214,290 C220,330 230,390 234,468 L366,468 C370,390 380,330 386,290 C392,276 394,262 388,254 C376,244 350,240 328,232 Z";
const LEGS = "M233,476 C229,560 236,690 244,808 L290,808 C293,735 297,655 301,578 C305,655 309,735 312,808 L358,808 C366,690 371,560 367,476 Z";
const SHOE = "M-24,806 L22,806 C24,818 34,822 46,828 C54,832 54,844 48,844 L-24,844 C-29,830 -28,816 -24,806 Z", SOLE = "M-26,838 L50,838 C51,844 50,848 46,848 L-24,848 C-27,845 -27,841 -26,838 Z";
const COLLAR = ["M275,208 C267,216 262,226 260,236 L281,280 L303,259 C290,248 280,230 275,208 Z", "M331,208 C339,216 344,226 346,236 L325,280 L303,259 C316,248 326,230 331,208 Z"];
// Hands reach to the right from the wrist, with the thumb on the upper side.
const HANDS: Record<Hand, string> = {
  open: "M-8,-13 C4,-15 11,-17 16,-22 L23,-37 C27,-44 37,-41 35,-33 L31,-18 L57,-26 C65,-27 67,-17 60,-15 L38,-8 L66,-10 C74,-10 74,0 66,1 L39,2 L62,8 C69,11 66,19 59,18 L35,12 L50,21 C56,26 51,33 44,30 L22,18 C12,15 4,14 -8,13 Z",
  point: "M-8,-13 C4,-15 10,-17 15,-21 L20,-37 C23,-43 32,-41 31,-34 L28,-18 L66,-18 C75,-18 75,-5 66,-5 L38,-4 C45,-2 46,4 41,6 C44,9 43,14 38,15 C37,20 32,21 28,20 C16,19 6,15 -8,13 Z",
  hip: "M-8,-13 C6,-14 18,-14 28,-10 L46,-2 C52,1 49,9 43,7 L34,5 L44,15 C48,20 42,25 37,21 L28,13 L32,22 C34,29 27,31 24,26 L16,15 C8,14 0,14 -8,13 Z",
  fist: "M-8,-13 C6,-15 18,-17 28,-15 C40,-14 44,-6 42,2 C42,12 34,18 24,17 C12,16 2,14 -8,13 Z",
  thumb: "M-8,-13 C0,-16 6,-19 14,-20 L54,-22 C64,-22 64,-8 54,-7 L36,-5 C43,-1 42,17 32,19 C20,23 2,20 -8,13 Z",
  chin: "M-8,-13 C4,-15 12,-18 18,-20 L40,-30 C47,-33 50,-24 44,-21 L33,-14 L40,-13 C47,-12 47,-4 41,-3 C45,1 43,8 37,8 C38,13 33,17 27,16 C14,17 4,15 -8,13 Z",
  down: "M-8,-13 C6,-14 12,-15 18,-19 L31,-23 C38,-24 39,-15 33,-13 L28,-10 L48,-10 C58,-9 59,4 50,6 L44,14 C38,18 22,17 -8,13 Z",
};
const CREASES: Partial<Record<Hand, string>> = { thumb: "M9,-2 L10,13 M18,-3 L19,16 M27,-3 L28,15" };
const HEAD = "translate(303 214) scale(1.2) translate(-303 -212)";

type Paint = { ink?: string; w: number; dots?: string; skin: string; shade: string; deep: number; blush?: string; nose: string; hair: string; wave: string; brow: string; beard: string; mouth: string; eye: string; rim: string; glass: string; glassy: number; polo: string; collar: string; trim: string; seam: string; khaki: string; fold: string; belt: string; buckle: string; shoe: string; sole: string };
export const dim = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("")}`;
const bright = (hex: string) => [0.3, 0.59, 0.11].reduce((n, k, i) => n + (k * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) / 255, 0);
function paintOf(host: Host): Paint {
  const polo = host.polo, pale = bright(polo) > 0.72, dark = bright(polo) < 0.3, trim = pale ? "#1F3350" : "#F7F1E3", shirt = { polo, collar: dim(polo, 0.88), trim, seam: dim(polo, 0.74) };
  if (host.style === "print") return { ink: "#1F3350", w: 3.5, dots: "#1F3350", skin: "#F3E7CC", shade: "#1F3350", deep: 0, nose: "#1F3350", hair: "#1F3350", wave: "#F3E7CC", brow: "#1F3350", beard: "#1F3350", mouth: "#1F3350", eye: "#1F3350", rim: "#1F3350", glass: "#FFFFFF", glassy: 0.6, ...shirt, collar: polo, seam: dark ? "#F3E7CC" : "#1F3350", khaki: "#E9C46A", fold: "#1F3350", belt: "#1F3350", buckle: "#F3E7CC", shoe: "#1F3350", sole: "#F3E7CC" };
  if (host.style === "line") return { ink: "#211B1A", w: 4.5, skin: "#FBF8F1", shade: "#211B1A", deep: 0.07, nose: "#211B1A", hair: "#211B1A", wave: "#FBF8F1", brow: "#211B1A", beard: "#B9AFA3", mouth: "#211B1A", eye: "#211B1A", rim: "#211B1A", glass: "#FFFFFF", glassy: 0, ...shirt, collar: polo, seam: dark ? "#FBF8F1" : "#211B1A", khaki: "#FBF8F1", fold: "#211B1A", belt: "#211B1A", buckle: "#FBF8F1", shoe: "#211B1A", sole: "#FBF8F1" };
  if (host.style === "bold") return { w: 0, skin: "#E3A078", shade: "#3A1420", deep: 0.18, nose: "#BE7453", hair: "#1B1B2B", wave: "#1B1B2B", brow: "#1B1B2B", beard: "#5F3A34", mouth: "#5F3A34", eye: "#1B1B2B", rim: "#1B1B2B", glass: "#FFFFFF", glassy: 0.94, ...shirt, khaki: "#EAD7AE", fold: "#C9B284", belt: "#1B1B2B", buckle: "#F2B63C", shoe: "#1B1B2B", sole: "#FFFFFF" };
  return { w: 0, skin: "#E9AE85", shade: "#7A2E2A", deep: 0.15, blush: "#D77E63", nose: "#C97F5E", hair: "#2C1F1E", wave: "#4B3632", brow: "#2C1F1E", beard: "#7B4F37", mouth: "#A8443C", eye: "#231A1C", rim: "#1C2430", glass: "#FFFFFF", glassy: 0.3, ...shirt, khaki: "#D8BE8C", fold: "#B79A66", belt: "#6B4029", buckle: "#E5C15C", shoe: "#6B4029", sole: "#F7F1E3" };
}

const P = (p: Pt) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
// A short sleeve down to a little above the elbow. `edge` is its outline, open
// where it joins the shirt, and `band` the stripe near its hem.
function sleeveOf(a: Arm, left: boolean) {
  const l = Math.hypot(a.elbow[0] - a.shoulder[0], a.elbow[1] - a.shoulder[1]) || 1, d: Pt = [(a.elbow[0] - a.shoulder[0]) / l, (a.elbow[1] - a.shoulder[1]) / l], o = left ? 1 : -1, end = l * 0.6;
  const at = (along: number, side: number) => P([a.shoulder[0] + d[0] * along - d[1] * side * o, a.shoulder[1] + d[1] * along + d[0] * side * o]);
  return {
    shape: `M${at(-2, 19)} L${at(end, 22)} L${at(end, -22)} L${at(-2, -19)} C${at(-18, -17)} ${at(-18, 17)} ${at(-2, 19)} Z`,
    edge: `M${at(-14, 0)} C${at(-14, 9)} ${at(-10, 18)} ${at(-2, 19)} L${at(end, 22)} L${at(end, -22)} L${at(l * 0.3, -20)}`,
    band: `M${at(end - 9.5, 20.4)} L${at(end - 9.5, -20.4)}`,
  };
}
const handAt = (a: Arm) => `translate(${P(a.wrist)}) rotate(${a.turn.toFixed(1)}) scale(0.86 ${a.flip ? -0.86 : 0.86})`, boneOf = (a: Arm) => `M${P(a.shoulder)} L${P(a.elbow)} L${P(a.wrist)}`;

type Tone = (hex: string) => string;
const both = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Face({ acting, c, q, faceless, fill }: { acting: Acting; c: Paint; q: Tone; faceless: boolean; fill: string }) {
  const now = acting.u < 0.5 ? acting.from : acting.to, wow = now === "wow", think = now === "think", point = now === "point", look: Pt = think ? [3.5, -4] : point ? [3, -1] : [0, 0], raise = wow ? -6 : acting.mouth ? -acting.mouth : 0, open = acting.mouth, stroke = { fill: "none", ...both };
  return (
    <>
      <path d={BEARD} fill={fill} /><path d={TASH} fill={q(c.dots ? c.hair : c.beard)} />
      {c.blush && <g fill={q(c.blush)} fillOpacity={0.4}><ellipse cx={262} cy={156} rx={10} ry={6} /><ellipse cx={345} cy={155} rx={8} ry={6} /></g>}
      {wow ? <ellipse cx={303} cy={187} rx={9.5} ry={open ? 10 : 8.5} fill={q(faceless ? c.beard : c.ink ?? "#5A1F22")} />
        : open ? <><path d={open === 2 ? "M288,178 C297,181 310,181 318,177 C319,190 312,197 303,197 C294,197 287,190 288,178 Z" : "M289,179 C297,182 310,182 317,178 C317,187 311,190 303,190 C295,190 289,187 289,179 Z"} fill={q(faceless ? c.beard : c.ink ?? "#5A1F22")} />{!faceless && <path d="M291,181 C299,183 309,183 316,180.5" stroke={q("#FFFFFF")} strokeWidth={3.4} {...stroke} />}</>
          : now === "thumb" ? <><path d="M285,177 C296,182 311,182 321,176 C319,190 311,194 303,194 C294,194 287,189 285,177 Z" fill={q(faceless ? c.beard : "#FFFFFF")} stroke={q(c.mouth)} strokeWidth={3} strokeLinejoin="round" /></>
            : !faceless && <path d={think ? "M292,183 C299,180 309,180 316,182" : "M287,179 C295,186 311,186 319,178"} stroke={q(c.mouth)} strokeWidth={4} {...stroke} />}
      <path d="M308,131 C313,141 321,148 316,154 C312,157 306,157 302,155" stroke={q(c.nose)} strokeWidth={4.5} {...stroke} />
      <g fill={q(c.glass)} fillOpacity={c.glassy} stroke={q(c.rim)} strokeWidth={6} strokeLinejoin="round">{LENSES.map((d) => <path key={d} d={d} />)}</g>
      <g stroke={q(c.rim)} {...stroke}><path d="M297,121 C302,117 309,117 314,121" strokeWidth={5.5} /><path d="M258,119 L240,126" strokeWidth={6} /><path d="M257,116 C268,112 288,112 298,116 M313,116 C323,112 343,112 353,116" strokeWidth={8} /></g>
      {!faceless && (acting.blink ? <path d="M274,131 q6,3 12,0 M327,131 q6,3 12,0" stroke={q(c.eye)} strokeWidth={4} {...stroke} /> : <g fill={q(c.eye)}><circle cx={280 + look[0]} cy={130.5 + look[1]} r={wow ? 5.6 : 4.7} /><circle cx={333 + look[0]} cy={130.5 + look[1]} r={wow ? 5.6 : 4.7} /></g>)}
      <g stroke={q(c.brow)} strokeWidth={7.5} {...stroke}><path d="M266,101 C274,95 285,95 294,99" transform={`translate(0 ${raise}) rotate(${think ? 9 : 0} 279 98)`} /><path d="M316,100 C324,95 334,95 342,99" transform={`translate(0 ${think ? -5 : raise})`} /></g>
    </>
  );
}

// `edge` is a rim of paper round the whole figure, for busy pictures; `print`
// draws it in the two inks of a banknote; `inked` outlines
// it as in a comic; `half` shows it from the belt up.
export function Me({ host, acting, height, flip = false, half = false, edge, print, inked, style }: { host: Host; acting: Acting; height: number; flip?: boolean; half?: boolean; edge?: string | null; print?: [string, string]; inked?: string; style?: CSSProperties }) {
  const id = "me" + useId().replace(/[^\w-]/g, ""), c = { ...paintOf(print ? { ...host, style: "print" } : host), ...(inked && !print ? { ink: inked, w: 5, dots: host.style === "print" ? "#1F3350" : undefined } : {}) }, faceless = host.style === "bold" && !print, tall = half ? 520 : ME.h;
  const q: Tone = print ? (hex) => { const k = Math.min(1, bright(hex) * 1.12); return `#${[1, 3, 5].map((i) => Math.round(parseInt(print[0].slice(i, i + 2), 16) * (1 - k) + parseInt(print[1].slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`; } : (hex) => hex;
  const line = c.ink ? { stroke: q(c.ink), strokeWidth: c.w, ...both } : {}, thin = { fill: "none", ...both }, shade = (d: string): ReactNode => <path d={d} fill={c.dots ? `url(#${id})` : q(c.shade)} fillOpacity={c.dots ? 1 : c.deep} />;
  const { left, right, over } = armsAt(acting), turn = `translate(0 ${(-acting.up * 200).toFixed(2)}) rotate(${(acting.lean * 40).toFixed(2)} 300 470)`, nod = `translate(0 ${(-acting.breath * 0.8).toFixed(2)}) rotate(${(acting.lean * 70 + (acting.to === "think" ? 4 : acting.to === "wow" ? -3 : acting.to === "point" ? 2 : 0) * Math.min(1, acting.u) - acting.mouth * 0.8).toFixed(2)} 303 216)`;
  const armOf = (a: Arm, isLeft: boolean) => {
    const s = sleeveOf(a, isLeft), bone = boneOf(a);
    return (
      <g key={isLeft ? "left" : "right"}>
        {c.ink && <path d={bone} stroke={q(c.ink)} strokeWidth={27 + c.w * 2} {...thin} />}<path d={bone} stroke={q(c.skin)} strokeWidth={27} {...thin} />
        <g transform={handAt(a)}><path d={HANDS[a.hand]} fill={q(c.skin)} {...line} />{CREASES[a.hand] && <path d={CREASES[a.hand]} stroke={q(c.nose)} strokeWidth={2.6} {...thin} />}</g>
        {c.ink && <path d={`M${P(a.elbow)} L${P(a.wrist)}`} stroke={q(c.skin)} strokeWidth={27} {...thin} />}
        <path d={s.shape} fill={q(c.polo)} /><path d={s.band} stroke={q(c.trim)} strokeWidth={5} fill="none" />{!isLeft && shade(s.shape)}{c.ink && <path d={s.edge} fill="none" {...line} />}
      </g>
    );
  };
  const head = (
    <g transform={nod}><g transform={HEAD}>
      <path d={EARS[0]} fill={q(c.skin)} {...line} /><path d="M238,128 C230,126 227,134 230,142" stroke={q(c.blush ?? c.nose)} strokeWidth={3.5} {...thin} /><path d={EARS[1]} fill={q(c.skin)} {...line} /><path d={SKULL} fill={q(c.skin)} {...line} />
      {shade("M346,96 C352,130 344,168 318,186 C330,186 352,172 360,150 C366,128 364,110 361,100 Z")}
      <Face acting={acting} c={c} q={q} faceless={faceless} fill={c.dots ? `url(#${id})` : q(c.beard)} />
      <path d={HAIR} fill={q(c.hair)} {...line} />{!faceless && <g stroke={q(c.wave)} strokeWidth={3.5} {...thin}>{WAVES.map((d) => <path key={d} d={d} />)}</g>}
    </g></g>
  );
  return (
    <svg viewBox={`${ME.x} ${ME.y} ${ME.w} ${tall}`} width={(height * ME.w) / tall} height={height} style={{ display: "block", ...style }} aria-hidden>
      {c.dots && <defs><pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx={3.5} cy={3.5} r={2.05} fill={q(c.dots)} /></pattern></defs>}
      <ellipse cx={300} cy={847} rx={92} ry={9} fill="#000000" opacity={0.16} />
      <g transform={flip ? "translate(600 0) scale(-1 1)" : undefined}>
        {edge && (
          <g fill={edge} stroke={edge} strokeWidth={18} {...both}>
            <path d={LEGS} />{[-1, 1].map((f) => <path key={f} d={SHOE} transform={`translate(${f < 0 ? 270 : 331} 0) scale(${f} 1)`} />)}
            <g transform={turn}><path d={TORSO} />{[left, right].map((a, i) => <g key={i}><path d={boneOf(a)} fill="none" strokeWidth={45} /><path d={sleeveOf(a, !i).shape} /><path d={HANDS[a.hand]} transform={handAt(a)} strokeWidth={21} /></g>)}{COLLAR.map((d) => <path key={d} d={d} />)}<g transform={nod}><g transform={HEAD} strokeWidth={15}>{[SKULL, HAIR, ...EARS].map((d) => <path key={d} d={d} />)}</g></g></g>
          </g>
        )}
        {[-1, 1].map((f) => <g key={f} transform={`translate(${f < 0 ? 270 : 331} 0) scale(${f} 1)`}><path d={SHOE} fill={q(c.shoe)} {...line} /><path d={SOLE} fill={q(c.sole)} {...(c.ink ? { ...line, strokeWidth: 2.5 } : {})} /></g>)}
        <path d={LEGS} fill={q(c.khaki)} {...line} />{shade("M348,480 C350,590 346,705 341,808 L358,808 C366,690 371,560 367,480 Z")}{shade("M301,578 C297,655 293,735 290,808 L276,808 C279,705 282,625 301,578 Z")}
        <path d="M300,486 L300,560 M243,488 C246,506 252,518 262,524 M357,488 C354,506 348,518 338,524" stroke={q(c.fold)} strokeWidth={2.5} {...thin} />
        <g transform={turn}>
          <path d="M274,206 C284,218 322,218 332,206 L338,240 L268,240 Z" fill={q(c.collar)} {...line} /><path d="M278,190 L328,190 L330,238 L276,238 Z" fill={q(c.skin)} {...line} />{shade("M278,196 L328,196 L329,218 C314,232 292,230 278,216 Z")}
          <path d={TORSO} fill={q(c.polo)} {...line} />{shade("M334,236 C350,240 376,244 388,254 C394,262 392,276 386,290 C380,330 370,390 366,468 L330,468 C348,400 352,320 334,236 Z")}
          <path d="M276,226 L303,266 L330,226 Z" fill={q(c.skin)} /><path d="M293,258 L313,258 L312,338 L294,338 Z" fill={q(c.polo)} stroke={q(c.seam)} strokeWidth={2.5} />{[278, 300, 322].map((y) => <circle key={y} cx={303} cy={y} r={3.1} fill={q(c.trim)} />)}
          {COLLAR.map((d) => <path key={d} d={d} fill={q(c.collar)} {...line} />)}<path d="M266,238 L282,270 L296,257 M340,238 L324,270 L310,257" stroke={q(c.trim)} strokeWidth={3} {...thin} />
          <path d="M232,464 L368,464 L368,481 L232,481 Z" fill={q(c.belt)} {...line} /><rect x={289} y={462} width={22} height={21} rx={3} fill="none" stroke={q(c.buckle)} strokeWidth={4} />
          {armOf(left, true)}{!over && armOf(right, false)}{head}{over && armOf(right, false)}
        </g>
      </g>
    </svg>
  );
}
