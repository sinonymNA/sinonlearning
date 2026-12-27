// The props: original drawings, made here from plain shapes. They are printed
// in two plates, colour first and a little out of register, then ink over it.
// Every prop is one picture or a few that can be pulled apart. Pure: the same
// name and colours always give the same drawing.
export type Ink = { ink: string; paper: string; red: string; blue: string; gold: string; mint: string; line: "ink" | "soft" | "none"; dots: boolean };
export type Piece = { id: string; svg: string; apart: [number, number] }; // where it goes when the prop is taken apart, in drawing units
export type Art = { w: number; h: number; pieces: Piece[]; foot: number }; // foot: where it stands, for its shadow

type Pen = ReturnType<typeof pen>;
const pen = (c: Ink) => {
  const lw = c.line === "none" ? 0 : 6, off = c.line === "ink" ? 3.5 : 0, stroke = c.line === "soft" ? 0.45 : 1;
  // A filled shape: colour plate, then line plate.
  const s = (d: string, fill: string, w = lw) => `<path d="${d}" fill="${fill}"${off ? ` transform="translate(${off} ${off})"` : ""}/>` + (w ? `<path d="${d}" fill="none" stroke="${c.ink}" stroke-opacity="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>` : "");
  const l = (d: string, w = lw * 0.8, col = c.ink) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${Math.max(w, 3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const f = (d: string, fill: string, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ""}/>`;
  const shade = (d: string) => (c.dots ? `<path d="${d}" fill="url(#dots)"/>` : `<path d="${d}" fill="${c.ink}" opacity="0.13"/>`);
  const lit = (d: string, o = 0.5) => f(d, "#FFFFFF", o);
  const words = (x: number, y: number, size: number, text: string, fill = c.ink) => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${size}" text-anchor="middle" fill="${fill}">${text}</text>`;
  return { c, s, l, f, shade, lit, words };
};
const box = (x: number, y: number, w: number, h: number, r = 0) => (r ? `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`);
const disc = (x: number, y: number, r: number, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`;
type Draw = { w: number; h: number; foot?: number; make: (p: Pen) => string | [string, string, [number, number]][] };

const BUN = "#E3A04E", BUN2 = "#C97F33", MEAT = "#6B3B26", LEAF = "#6FA550", TOMATO = "#D6452F", CHEESE = "#F4C145", WOOD = "#B9814F", STEEL = "#AEB9C7", SKIN = ["#8D5A3C", "#E0A980", "#5F3B28"];

const drawings = {
  burger: { w: 440, h: 360, foot: 340, make: ({ s, f, l, shade, lit }) => [
    ["bun", s("M62 262H378Q388 262 386 276Q378 336 318 338H122Q62 336 54 276Q52 262 62 262Z", BUN) + shade("M250 268H384Q374 334 316 336H226Q262 312 250 268Z") + lit("M82 278H190Q194 286 188 288H92Q80 288 82 278Z", 0.4), [0, 40]],
    ["patty", s("M58 214Q48 214 46 230Q46 262 74 264H366Q394 262 394 230Q392 214 382 214Z", MEAT) + f("M90 232h16v8h-16zM150 246h20v7h-20zM214 230h14v8h-14zM276 246h22v7h-22zM338 230h16v8h-16z", "#4A2616") + shade("M250 218H388Q392 258 366 262H232Z"), [0, 22]],
    ["cheese", s("M56 200H384L372 214L330 214L300 246L268 214H172L150 232L126 214H70Z", CHEESE) + lit("M92 203H200V209H92Z", 0.55), [0, 4]],
    ["tomato", s("M74 176H214Q222 176 222 188Q222 200 214 200H74Q64 200 64 188Q64 176 74 176ZM234 176H366Q376 176 376 188Q376 200 366 200H234Q226 200 226 188Q226 176 234 176Z", TOMATO) + lit("M88 181H150V186H88ZM248 181H300V186H248Z", 0.5), [0, -18]],
    ["lettuce", s("M44 158Q60 146 84 152H356Q382 144 396 158Q402 172 384 178Q368 192 350 178Q328 196 306 178Q284 194 262 178Q240 196 216 178Q194 194 172 178Q150 194 128 178Q108 192 88 178Q66 190 56 176Q38 172 44 158Z", LEAF) + l("M110 164Q118 172 128 172M200 164Q208 172 216 172M290 164Q298 172 306 172", 3, "#3F6E2C"), [0, -40]],
    ["top", s("M54 150Q48 30 220 26Q392 30 386 150Q386 160 374 160H66Q54 160 54 150Z", BUN) + shade("M262 34Q386 42 382 150Q382 156 374 156H252Q318 116 262 34Z") + lit("M96 96Q116 56 176 48Q190 48 184 58Q136 68 112 106Q98 112 96 96Z", 0.55)
      + [[150, 86, -20], [204, 62, 10], [262, 74, 24], [312, 108, 40], [226, 106, -8], [176, 122, 14], [280, 128, -16], [116, 128, -30]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="6" transform="rotate(${a} ${x} ${y})" fill="#FFF0CC" stroke="${BUN2}" stroke-width="2.5"/>`).join(""), [0, -78]],
  ] },
  register: { w: 520, h: 420, foot: 400, make: ({ s, l, f, shade, lit, c, words }) =>
    s(box(330, 26, 128, 92, 12), "#2C3B57") + f(box(346, 44, 100, 56, 6), c.mint) + words(396, 81, 27, "TOTAL") + s("M382 118H408V176H382Z", STEEL)
    + s("M92 170H460Q474 170 478 184L496 292H36L74 184Q78 170 92 170Z", c.red) + shade("M300 174H458Q470 174 474 186L490 288H268Z")
    + s(box(112, 146, 136, 30, 6), "#2C3B57") + f(box(126, 155, 108, 8, 4), "#FFFFFF")
    + [0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => s(box(118 - r * 7 + k * 46, 196 + r * 30, 34, 20, 5), k === 3 ? c.gold : "#FFF8EA", 4)).join("")).join("")
    + s(box(330, 200, 112, 70, 8), "#FFF8EA", 4) + l("M346 220H426M346 236H410M346 252H420", 4)
    + s(box(24, 292, 484, 108, 12), mixInk(c.red, c.ink)) + s(box(48, 314, 436, 62, 8), c.red, 4) + lit("M60 320H300V327H60Z", 0.35) + s(box(228, 336, 76, 18, 9), c.gold, 4) },
  shop: { w: 440, h: 400, foot: 388, make: ({ s, l, f, shade, c, lit }) =>
    s(box(48, 96, 344, 288), "#FFF3DC") + shade(box(300, 100, 90, 282)) + s(box(34, 62, 372, 40, 4), c.blue) + f(box(150, 74, 140, 16, 4), "#FFFFFF")
    + [0, 1, 2, 3, 4, 5, 6].map((i) => s(`M${34 + i * 53.2} 102H${34 + (i + 1) * 53.2}V146Q${34 + (i + 0.5) * 53.2} 178 ${34 + i * 53.2} 146Z`, i % 2 ? "#FFFDF7" : c.red, 4)).join("")
    + s(box(76, 206, 154, 120), "#BFD9E6") + lit("M88 216H130L100 314H88Z", 0.6) + l("M153 206V326M76 266H230", 4) + s(box(66, 326, 174, 22, 3), WOOD, 4)
    + s(box(270, 206, 90, 178), c.blue) + s(box(286, 222, 58, 70), "#BFD9E6", 4) + f(disc(346, 312, 6), c.gold) + s("M24 384H416V396H24Z", "#8C96A6", 4) },
  building: { w: 360, h: 400, foot: 388, make: ({ s, l, f, shade, c }) =>
    s(box(70, 40, 220, 344), "#C98E6B") + shade(box(210, 44, 78, 336)) + s(box(56, 24, 248, 26, 3), mixInk("#C98E6B", c.ink)) + [0, 1, 2].map((r) => [0, 1, 2].map((k) => s(box(92 + k * 62, 74 + r * 74, 44, 50), k + r === 2 ? c.gold : "#BFD9E6", 4)).join("")).join("") + s(box(150, 306, 60, 78), c.blue) + f(disc(200, 346, 5), c.gold) + s("M118 288H242V308H118Z", c.red, 4) + l("M40 386H320", 7) },
  worker: { w: 300, h: 400, foot: 392, make: ({ s, l, f, shade, c, lit }) =>
    s("M52 392Q46 268 112 246H188Q254 268 248 392Z", c.blue) + shade("M178 250H190Q250 272 244 388H182Q206 320 178 250Z") + s("M100 268L116 246H184L200 268L194 392H106Z", "#FFFDF7") + l("M118 312H182V346H118ZM150 312V346", 4)
    + s("M126 204H174V246Q150 268 126 246Z", SKIN[0]) + s("M92 118Q90 214 150 220Q210 214 208 118Q206 72 150 72Q94 72 92 118Z", SKIN[0]) + shade("M172 80Q206 82 206 120Q206 206 156 218Q190 170 172 80Z")
    + s("M82 104Q84 44 150 40Q216 44 218 104Q216 112 206 110Q150 90 94 110Q84 112 82 104Z", c.red) + s("M94 110Q150 86 214 112Q234 124 226 132Q160 104 96 122Z", mixInk(c.red, c.ink), 4)
    + f(disc(126, 146, 6), c.ink) + f(disc(174, 146, 6), c.ink) + l("M128 180Q150 196 172 180", 5) + lit("M104 70Q120 54 146 52Q150 58 144 60Q124 64 112 78Q102 80 104 70Z", 0.45) },
  ingredients: { w: 400, h: 340, foot: 322, make: ({ s, l, shade, lit, c }) =>
    s("M196 128Q250 60 330 92Q388 120 372 200Q366 240 320 240H220Z", LEAF) + l("M226 206Q290 176 340 122M270 180Q264 150 276 122M300 160Q326 168 350 160", 5, "#3F6E2C")
    + s(disc(140, 156, 74, 68), TOMATO) + shade("M150 92Q212 100 210 160Q204 220 146 222Q190 170 150 92Z") + s("M140 92Q118 74 100 84Q112 92 116 102Q104 108 102 122Q122 116 138 106Q156 120 178 118Q174 104 160 100Q172 88 184 86Q160 74 140 92Z", LEAF, 5) + lit("M84 150Q86 122 108 114Q114 118 108 124Q98 134 96 152Q88 160 84 150Z", 0.6)
    + s("M40 214H360L336 312Q334 322 322 322H78Q66 322 64 312Z", WOOD) + shade("M230 218H356L332 312Q330 318 322 318H214Z") + l("M52 246H350M58 280H342", 5) + s("M30 200H370V222H30Z", mixInk(WOOD, c.ink), 5) },
  power: { w: 320, h: 400, foot: 384, make: ({ s, l, f, shade, lit, c }) =>
    s("M160 32Q262 36 268 138Q266 196 224 236Q206 256 206 286H114Q114 256 96 236Q54 196 52 138Q58 36 160 32Z", c.gold) + shade("M178 38Q260 44 264 138Q262 192 222 232Q204 254 202 282H164Q240 170 178 38Z") + lit("M82 134Q88 82 128 66Q138 66 132 76Q104 92 100 136Q90 152 82 134Z", 0.7)
    + l("M126 284L118 170L144 190L160 164L176 190L202 170L194 284", 6) + s(box(110, 288, 100, 26, 8), STEEL) + s(box(116, 316, 88, 24, 8), STEEL) + s("M128 342H192L180 372H140Z", "#2C3B57") + f("M150 0", c.ink) },
  packaging: { w: 380, h: 340, foot: 326, make: ({ s, l, shade, c, lit }) =>
    s("M36 118L190 158V322L36 276Z", "#D9A86C") + s("M190 158L344 118V276L190 322Z", "#C48F52") + shade("M190 162L340 122V274L190 318Z") + s("M36 118L188 78L344 118L190 158Z", "#E9C08A") + s("M36 118L190 158L160 190L8 146Z", "#F0CE9E") + s("M344 118L190 158L222 190L372 146Z", "#E3B57C") + s("M112 98L268 138V178L240 184V145L84 105Z", c.red, 4) + lit("M50 200L92 212V222L50 210Z", 0.5) + l("M222 268L262 256M222 288L290 268", 6) },
  other: { w: 360, h: 380, foot: 366, make: ({ s, l, f, shade, c }) =>
    s(box(56, 50, 248, 314, 14), WOOD) + s(box(78, 78, 204, 264, 4), "#FFFDF7") + shade(box(216, 82, 64, 258)) + s("M124 34H236Q246 34 246 46V84H114V46Q114 34 124 34Z", STEEL) + f(disc(180, 52, 8), c.ink)
    + [130, 176, 222, 268].map((y, i) => s(box(98, y, 26, 26, 5), i < 2 ? c.mint : "#FFFDF7", 4) + (i < 2 ? l(`M104 ${y + 13}L110 ${y + 20}L120 ${y + 6}`, 5) : "") + l(`M142 ${y + 14}H${[250, 226, 256, 210][i]}`, 6)).join("") },
  coin: { w: 220, h: 220, foot: 206, make: ({ s, l, shade, lit, c, words }) => s(disc(110, 110, 94), c.gold) + shade("M128 20Q202 30 202 110Q198 196 116 202Q186 130 128 20Z") + l(disc(110, 110, 72), 5) + words(110, 146, 104, "$") + lit("M38 104Q44 58 80 40Q90 42 82 50Q56 68 52 106Q44 120 38 104Z", 0.6) },
  bill: { w: 440, h: 220, foot: 208, make: ({ s, l, shade, c, words, f }) => s(box(20, 24, 400, 180, 8), "#A9D3B4") + shade("M250 28H416V200H300Q330 110 250 28Z") + l(box(38, 42, 364, 144, 4), 4) + s(disc(220, 114, 56), "#DDF0E0", 5) + words(220, 146, 88, "$") + f(disc(76, 80, 14) + disc(364, 80, 14) + disc(76, 148, 14) + disc(364, 148, 14), c.ink, 0.75) },
  sneaker: { w: 520, h: 320, foot: 300, make: ({ s, l, f, shade, c, lit }) => [
    ["sole", s("M36 236H484Q500 240 496 264Q490 292 462 294H72Q34 292 32 262Q30 240 36 236Z", "#FFFDF7") + l("M40 262H494", 5, c.red) + f("M80 276h26v10h-26zM130 276h26v10h-26zM180 276h26v10h-26zM230 276h26v10h-26z", c.ink, 0.35), [0, 34]],
    ["body", s("M44 236Q36 150 56 72Q62 54 82 58L150 74Q166 78 176 92Q214 142 272 160L384 176Q470 186 484 236Z", c.blue) + shade("M300 166L384 178Q466 188 480 232H262Q300 214 300 166Z") + s("M404 180Q470 190 484 236H386Q380 204 404 180Z", "#FFFDF7") + s("M44 236Q40 190 44 150L96 160Q104 200 100 236Z", "#FFFDF7") + lit("M66 74L120 86V94L66 84Z", 0.5), [0, 0]],
    ["stripe", s("M150 236L210 146L236 156L188 236ZM210 236L262 162L290 168L250 236Z", c.gold, 5), [24, -30]],
    ["laces", l("M178 112L222 92M198 134L246 114M224 154L272 134M256 168L300 148", 12, c.ink) + l("M178 112L222 92M198 134L246 114M224 154L272 134M256 168L300 148", 6, "#FFFDF7"), [0, -62]],
  ] },
  soda: { w: 240, h: 400, foot: 388, make: ({ s, l, shade, c, lit }) => s("M132 12L176 4L182 16L146 26L140 86H126Z", c.red, 5) + s("M34 84H206L186 372Q184 388 168 388H72Q56 388 54 372Z", c.red) + s("M42 178L198 178L191 278H49Z", "#FFFDF7") + shade("M140 88H202L182 372Q180 384 168 384H124Z") + s(box(22, 62, 196, 30, 10), "#FFFDF7") + l("M70 228Q96 200 120 228T170 228", 10, c.blue) + lit("M56 104H76L88 360H74Z", 0.35) },
  coffee: { w: 260, h: 400, foot: 388, make: ({ s, shade, c, lit, l }) => s("M44 92H216L192 372Q190 388 174 388H86Q70 388 68 372Z", "#FFFDF7") + s("M54 176H206L196 292H64Z", "#A9713F") + shade("M150 96H212L188 372Q186 384 174 384H134Z") + s("M36 62H224L230 92H30Z", c.ink) + s("M58 36H202L210 62H50Z", c.ink) + lit("M78 196H90L100 280H86Z", 0.35) + l("M118 232Q130 214 142 232Q130 250 118 232Z", 6, "#FFFDF7") },
  basket: { w: 460, h: 380, foot: 362, make: ({ s, l, shade, lit, c }) =>
    s("M118 176Q124 34 230 30Q336 34 342 176H318Q312 58 230 54Q148 58 142 176Z", mixInk(c.red, c.ink), 5) + s("M150 86H226V200H150Z", "#FFFDF7", 5) + s("M150 86L164 62H212L226 86Z", "#BFD9E6", 5) + s("M150 122H226V152H150Z", c.blue, 4)
    + s("M240 122Q240 92 276 92H312Q346 94 344 122Q342 136 332 138V200H250V138Q240 136 240 122Z", BUN, 5) + l("M266 108Q276 118 270 130M296 106Q306 116 300 128", 5, BUN2) + s("M92 176Q84 128 118 122Q148 118 152 150Q158 178 148 200H100Z", LEAF, 5)
    + s("M44 180H416L384 350Q382 360 370 360H90Q78 360 76 350Z", c.red) + shade("M276 184H412L380 350Q378 356 370 356H262Z") + s(box(30, 172, 400, 30, 10), mixInk(c.red, c.ink)) + l("M74 238H386M82 284H378M130 206L144 356M196 206L200 356M264 206L260 356M330 206L316 356", 6, mixInk(c.red, c.ink)) + lit("M56 178H190V185H56Z", 0.35) },
  bread: { w: 420, h: 300, foot: 284, make: ({ s, l, shade, lit }) =>
    s("M34 122Q24 40 122 40H308Q398 40 388 122Q384 150 366 156V270Q366 282 352 282H70Q56 282 56 270V156Q38 150 34 122Z", BUN) + s("M86 128Q80 72 134 72H190Q246 74 238 128Q234 146 222 150V282H102V150Q90 146 86 128Z", "#F7DDB0", 5) + shade("M300 44Q392 44 384 122Q380 148 362 154V270Q362 278 352 278H296Z") + l("M272 62Q290 82 280 104M322 62Q340 82 330 104", 7, BUN2) + lit("M112 98Q118 82 138 82H156Q160 88 152 92Q130 94 122 110Q112 112 112 98Z", 0.7) },
  milk: { w: 240, h: 400, foot: 386, make: ({ s, l, shade, c, lit, words }) => s("M44 148L120 60L196 148V384H44Z", "#FFFDF7") + s("M44 148L78 60H162L196 148Z", "#DCE6EE") + s(box(78, 30, 84, 34), c.blue, 5) + s("M44 214H196V304H44Z", c.blue, 5) + words(120, 274, 46, "MILK", "#FFFFFF") + shade("M140 150H192V380H140Z") + lit("M58 160H78V206H58Z", 0.9) + l("M78 60L44 148M162 60L196 148", 5) },
  eggs: { w: 420, h: 260, foot: 244, make: ({ s, l, shade, c }) => [0, 1, 2, 3].map((i) => s(`M${62 + i * 78} 128Q${60 + i * 78} 52 ${98 + i * 78} 48Q${136 + i * 78} 52 ${134 + i * 78} 128Z`, i % 2 ? "#F3D9BC" : "#FFF6E6", 5)).join("") + s("M30 118H390L370 236Q368 244 358 244H62Q52 244 50 236Z", "#9FB0BE") + shade("M250 122H386L366 236Q364 240 358 240H238Z") + l("M48 158H374M108 122Q112 150 136 150Q160 150 164 122M186 122Q190 150 214 150Q238 150 242 122M264 122Q268 150 292 150Q316 150 320 122", 5) + s(box(150, 180, 120, 38, 4), "#FFFDF7", 4) + l("M168 200H252", 5, c.red) },
  car: { w: 560, h: 280, foot: 262, make: ({ s, l, f, shade, c, lit }) =>
    s("M40 206Q30 146 84 132L148 122L206 62Q216 52 232 52H356Q374 52 384 64L432 122L494 136Q526 146 524 188V208Q524 216 514 216H50Q40 216 40 206Z", c.red) + shade("M330 134H496Q522 146 520 188V208Q520 212 514 212H300Q350 170 330 134Z")
    + s("M170 122L220 72Q224 68 232 68H280V122Z", "#BFD9E6", 5) + s("M296 68H352Q364 68 370 76L408 122H296Z", "#BFD9E6", 5) + lit("M196 116L236 76H254L214 116Z", 0.7) + l("M288 126V208M150 126H430M306 146H332M206 146H232", 5) + s("M496 152H522V176H502Q494 164 496 152Z", c.gold, 4) + s("M42 158H66V182H42Z", "#F7B7A0", 4) + s(box(30, 200, 504, 20, 8), "#5B6880", 4)
    + [138, 424].map((x) => s(disc(x, 214, 46), "#26324A") + s(disc(x, 214, 24), STEEL, 5) + f(disc(x, 214, 7), c.ink)).join("") },
  house: { w: 460, h: 420, foot: 406, make: ({ s, l, f, shade, c, lit }) =>
    s("M318 60H364V150H318Z", "#A9694A") + s("M70 194H390V402H70Z", "#FFF3DC") + shade("M270 198H386V398H270Z") + s("M230 44L430 196Q434 210 416 210H44Q26 210 30 196Z", c.red) + shade("M236 52L426 198Q428 206 416 206H320Z") + lit("M212 74L92 166H112L222 84Z", 0.35)
    + s(box(198, 270, 72, 132), c.blue) + f(disc(256, 338, 6), c.gold) + s(box(98, 246, 76, 74), "#BFD9E6") + s(box(294, 246, 70, 74), "#BFD9E6") + l("M136 246V320M98 283H174M329 246V320M294 283H364", 5) + lit("M106 254H126L112 278H106Z", 0.7) + s("M86 320H186V334H86ZM282 320H376V334H282Z", WOOD, 4) + s("M40 402H420V412H40Z", LEAF, 4) },
  factory: { w: 520, h: 400, foot: 386, make: ({ s, l, f, shade, c }) =>
    s("M92 60H140L152 230H80Z", "#C98E6B") + f("M88 92H144L146 118H86Z", c.red) + l("M92 60H140L152 230H80Z") + s("M182 100H226L236 230H172Z", "#C98E6B") + f("M178 130H229L231 154H176Z", c.red) + l("M182 100H226L236 230H172Z") + s("M106 40Q78 34 84 14Q100 -6 122 10Q150 -4 160 20Q158 40 132 42Z", "#DCE3EA", 4)
    + s("M34 220H260V384H34Z", mixInk("#C98E6B", c.ink, 0.12)) + s("M260 220L346 168V220L432 168V220L500 178V384H260Z", c.blue) + shade("M380 206L432 172V220L496 184V380H380Z") + [0, 1, 2].map((i) => s(box(286 + i * 70, 250, 46, 42), i === 1 ? c.gold : "#BFD9E6", 4)).join("") + [0, 1].map((i) => s(box(62 + i * 92, 250, 60, 46), "#BFD9E6", 4)).join("") + s(box(314, 318, 116, 66), STEEL) + l("M314 340H430M314 362H430", 4) + s(box(110, 318, 66, 66), WOOD) },
  bank: { w: 480, h: 400, foot: 386, make: ({ s, f, shade, c, words }) =>
    s("M240 26L448 128H32Z", "#FFF3DC") + shade("M250 36L436 124H300Z") + s(disc(240, 92, 24), c.gold, 5) + words(240, 104, 34, "$") + s(box(44, 128, 392, 34), mixInk("#FFF3DC", c.ink, 0.18)) + s(box(66, 162, 348, 176), mixInk("#FFF3DC", c.ink, 0.3)) + [0, 1, 2, 3].map((i) => s(`M${82 + i * 90} 168H${128 + i * 90}V332H${82 + i * 90}Z`, "#FFFDF7") + f(`M${112 + i * 90} 172H${124 + i * 90}V328H${112 + i * 90}Z`, c.ink, 0.14)).join("") + s(box(44, 336, 392, 24), "#FFF3DC") + s(box(24, 360, 432, 26), mixInk("#FFF3DC", c.ink, 0.18)) },
  office: { w: 480, h: 420, foot: 406, make: ({ s, l, shade, c }) =>
    l("M240 20V70", 6) + s("M240 22L292 36L240 52Z", c.red, 4) + s("M172 128Q176 66 240 64Q304 66 308 128Z", c.blue) + shade("M256 66Q304 72 304 124H262Z") + s(box(156, 128, 168, 22), "#FFF3DC") + s(box(168, 150, 144, 60), "#FFFDF7") + [0, 1, 2, 3].map((i) => l(`M${186 + i * 36} 156V204`, 6)).join("") + s("M36 210H444V396H36Z", "#FFF3DC") + shade("M320 214H440V392H320Z") + s("M150 210L240 168L330 210Z", "#FFFDF7") + s(box(170, 212, 140, 184), "#FFFDF7") + [0, 1, 2].map((i) => s(`M${180 + i * 48} 222H${204 + i * 48}V350H${180 + i * 48}Z`, "#FFF3DC", 4)).join("") + s(box(214, 300, 52, 96), c.blue) + [64, 112, 334, 384].map((x) => s(box(x, 244, 34, 48), "#BFD9E6", 4) + s(box(x, 320, 34, 48), "#BFD9E6", 4)).join("") },
  container: { w: 560, h: 280, foot: 264, make: ({ s, l, shade, c, lit }) => s(box(30, 44, 500, 214, 4), c.blue) + shade(box(330, 48, 196, 206)) + Array.from({ length: 10 }, (_, i) => l(`M${66 + i * 38} 64V238`, 6, mixInk(c.blue, c.ink))).join("") + s(box(438, 58, 78, 186), mixInk(c.blue, c.ink, 0.14), 5) + l("M464 64V238M490 64V238M456 150H474M482 150H498", 5) + s(box(24, 36, 512, 18, 3), mixInk(c.blue, c.ink), 4) + s(box(24, 246, 512, 18, 3), mixInk(c.blue, c.ink), 4) + lit("M42 58H56V240H42Z", 0.3) },
  truck: { w: 600, h: 300, foot: 282, make: ({ s, f, shade, c, lit }) => s(box(24, 40, 376, 196, 6), "#FFFDF7") + shade(box(250, 44, 146, 188)) + s(box(24, 96, 376, 40), c.red, 4) + s("M400 98H480Q494 98 502 110L540 164L566 174Q578 180 578 194V236H400Z", c.blue) + s("M424 118H476L512 166H424Z", "#BFD9E6", 5) + lit("M432 124H454L440 160H432Z", 0.7) + s(box(16, 232, 566, 20, 4), "#5B6880", 4) + s(box(556, 196, 24, 20, 4), c.gold, 4) + [104, 184, 494].map((x) => s(disc(x, 244, 38), "#26324A") + s(disc(x, 244, 18), STEEL, 5)).join("") + f("M0 0", c.ink) },
  ship: { w: 640, h: 340, foot: 320, make: ({ s, l, shade, c }) => [[0, 3], [1, 3], [2, 2], [3, 3], [4, 1]].flatMap(([i, n]) => Array.from({ length: n }, (_, k) => s(box(150 + i * 82, 168 - k * 44, 78, 40, 2), [c.red, c.gold, c.blue, c.mint, "#C9A27A"][(i * 2 + k) % 5], 4) + l(`M${170 + i * 82} ${174 - k * 44}v28M${190 + i * 82} ${174 - k * 44}v28M${210 + i * 82} ${174 - k * 44}v28`, 3))).join("") + s("M58 208V96H128V208Z", "#FFFDF7") + s(box(48, 78, 92, 24, 3), c.blue, 5) + [0, 1].map((i) => s(box(70, 114 + i * 40, 46, 22), "#BFD9E6", 4)).join("") + s("M24 208H612L566 304Q562 312 552 312H78Q66 312 62 304Z", mixInk(c.red, c.ink, 0.12)) + shade("M350 212H606L562 304Q560 308 552 308H330Z") + l("M36 236H598", 6, "#FFFDF7") },
  piggy: { w: 420, h: 340, foot: 322, make: ({ s, l, f, shade, c, lit }) => s("M112 268H160V318H112ZM258 268H306V318H258Z", mixInk("#EFA7A0", c.ink, 0.16)) + s("M54 176Q60 78 200 74Q296 72 330 124L372 128Q386 132 384 150V198Q382 214 366 214L340 218Q312 288 204 288Q66 286 54 176Z", "#EFA7A0") + shade("M230 78Q308 82 328 126L370 132Q380 134 380 150V198Q378 210 366 210L336 214Q310 282 210 284Q300 214 230 78Z") + s("M250 88L306 52L312 110Z", "#EFA7A0", 5) + s(box(150, 62, 84, 14, 7), c.ink, 0) + f(disc(300, 146, 8), c.ink) + s("M352 148H384V200H352Q340 174 352 148Z", mixInk("#EFA7A0", c.ink, 0.12), 5) + f(disc(364, 164, 4) + disc(364, 184, 4), c.ink) + l("M58 160Q28 156 34 130Q46 118 50 134", 7) + lit("M98 142Q112 106 158 100Q166 108 154 114Q124 122 112 150Q98 158 98 142Z", 0.6) },
  sneakerbox: { w: 460, h: 260, foot: 244, make: ({ s, l, shade, c, words }) => s(box(40, 92, 380, 152), c.red) + shade(box(260, 96, 156, 144)) + s(box(26, 54, 408, 48, 4), mixInk(c.red, c.ink)) + s(box(86, 138, 150, 66, 4), "#FFFDF7", 5) + words(161, 184, 40, "SIZE 9") + l("M270 150H380M270 176H350", 6, "#FFFDF7") },
  calendar: { w: 380, h: 380, foot: 366, make: ({ s, l, f, c, shade }) => s(box(40, 56, 300, 308, 10), "#FFFDF7") + shade(box(250, 140, 86, 220)) + s("M50 56H330Q340 56 340 66V134H40V66Q40 56 50 56Z", c.red) + [110, 190, 270].map((x) => s(box(x - 9, 30, 18, 50, 8), STEEL, 4)).join("") + [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((k) => (r === 1 && k === 2 ? s(box(66 + k * 66, 160 + r * 64, 46, 44), c.gold, 4) : l(box(66 + k * 66, 160 + r * 64, 46, 44), 4)))).join("") + f("M0 0", c.ink) },
  card: { w: 440, h: 300, foot: 284, make: ({ s, f, l, shade, c, lit }) => s(box(30, 30, 380, 246, 22), c.blue) + shade("M250 34H388Q406 34 406 52V254Q406 272 388 272H190Z") + f(box(33, 76, 374, 44), c.ink) + s(box(66, 150, 66, 50, 8), c.gold, 5) + l("M66 175H132M99 150V200", 4) + l("M66 236H190M214 236H290", 8, "#FFFDF7") + lit(box(320, 218, 58, 34, 8), 0.7) },
  phone: { w: 240, h: 400, foot: 386, make: ({ s, f, l, shade, c, lit }) => s(box(30, 20, 180, 360, 26), "#2C3B57") + f(box(46, 58, 148, 276, 6), "#FFFDF7") + shade(box(130, 60, 62, 272)) + f(box(62, 76, 116, 70, 6), c.mint) + l("M62 174H178M62 204H150M62 234H166", 7) + s(box(62, 262, 116, 46, 10), c.gold, 5) + l("M106 40H134", 6, STEEL) + lit(disc(120, 356, 10), 0.6) },
} satisfies Record<string, Draw>;

function mixInk(a: string, b: string, p = 0.32) {
  const v = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return "#" + v(a).map((x, i) => Math.round(x + (v(b)[i] - x) * p).toString(16).padStart(2, "0")).join("");
}

export type ArtId = keyof typeof drawings;
export const artIds = Object.keys(drawings) as ArtId[];
const all: Record<string, Draw> = drawings;
export const artNames: Record<ArtId, string> = {
  burger: "Burger", register: "Cash register", shop: "Shop", building: "Building", worker: "Worker", ingredients: "Ingredients", power: "Light and power", packaging: "Packaging", other: "Other costs", coin: "Coin", bill: "Banknote", sneaker: "Sneaker", soda: "Soda", coffee: "Coffee", basket: "Grocery basket", bread: "Bread", milk: "Milk", eggs: "Eggs", car: "Car", house: "House", factory: "Factory", bank: "Bank", office: "Government office", container: "Cargo container", truck: "Truck", ship: "Cargo ship", piggy: "Savings", sneakerbox: "Shoebox", calendar: "Calendar", card: "Bank card", phone: "Phone",
};

const kept = new Map<string, Art>();
export function artOf(id: string, c: Ink): Art {
  const key = id + JSON.stringify(c), had = kept.get(key);
  if (had) return had;
  const d = all[id] ?? all.coin, made = d.make(pen(c));
  const list: [string, string, [number, number]][] = typeof made === "string" ? [["whole", made, [0, 0]]] : made;
  // Room around it for the line, and for pieces that stick out.
  const wrap = (inner: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${d.w * 3}" height="${d.h * 3}" viewBox="0 0 ${d.w} ${d.h}"><defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="4.5" cy="4.5" r="2.1" fill="${c.ink}" opacity="0.34"/></pattern></defs>${inner}</svg>`);
  const art: Art = { w: d.w, h: d.h, foot: d.foot ?? d.h, pieces: list.map(([pid, svg, apart]) => ({ id: pid, svg: wrap(svg), apart })) };
  if (kept.size > 400) kept.clear();
  kept.set(key, art);
  return art;
}
