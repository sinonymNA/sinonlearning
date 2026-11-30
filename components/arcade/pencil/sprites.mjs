// Pixel art for Pass the Pencil: one character per pixel (see COLORS in pixel.tsx). Kept as plain data so it can be checked by a test.
const FACE = {
  happy: ["..kykyyyykYk..", "..kyykkkkyYk.."],
  wow: ["..kyyykkyyYk..", "..kyyykkyyYk.."],
  sad: ["..kyykkkkyYk..", "..kykyyyykYk.."],
  think: ["..kyyyyyyyYk..", "..kyykkkyyYk.."],
};
export const pennyRows = (mood = "happy") => [
  "..kkkkkkkkkk..", "..kppppppppk..", "..kpppppppPk..", "..kkkkkkkkkk..", "..kssssssssk..", "..kSSSSSSSSk..", "..kkkkkkkkkk..",
  "..kyhhyyyyYk..", "..kyekyyekYk..", "..kyekyyekYk..", "..kyyyyyyyYk..", "..kyyyyyyyYk..", ...FACE[mood], "..kyyyyyyyYk..", "..kyyyyyyyYk..",
  "..kkkkkkkkkk..", "...kwwwwwwk...", "...kwwwwwwk...", "....kwwwwk....", "....kWWWWk....", ".....kWWk.....", ".....kggk.....", "......kk......",
];
export const STAR = [".....k.....", "....kyk....", "....kyk....", "kkkkkykkkkk", "kyyyyyyyyyk", ".kyyyyyyyk.", "..kyyhyyk..", "..kyyyyyk..", ".kyyykyyyk.", ".kyykkkyyk.", "kkkk...kkkk"];
export const SPARK = ["...k...", "..kyk..", "...k...", "kykyyyk", "...k...", "..kyk..", "...k..."];
export const CHECK = ["........kk", ".......kllk", "kk....kllk.", "kllk.kllk..", ".kllkllk...", "..kllllk...", "...kllk....", "....kk....."].map((r) => r.padEnd(11, "."));
export const CROSS = ["tt...tt", ".tt.tt.", "..ttt..", "...t...", "..ttt..", ".tt.tt.", "tt...tt"];
export const CROWN = ["k.....k.....k", "kk...kyk...kk", "kyk..kyk..kyk", "kyykkkyykkyyk", "kyyyyyyyyyyyk", "kyyhyyryyhyyk", "kyyyyyyyyyyyk", "kkkkkkkkkkkkk"];
export const HEART = [".kk...kk.", "krrk.krrk", "krrhkrrrk", "krrrrrrrk", ".krrrrrk.", "..krrrk..", "...krk...", "....k...."];
export const BUBBLE_TAIL = ["kkkkkkk", ".kcccck", "..kcck.", "...kk.."];
export function hPencil() {
  // a sideways pencil, pointing right: eraser, ferrule, body, wood cone, graphite tip
  const row = (er, fe, body, wood, tip, end) => (".k" + er + "k" + fe + "k" + body + "k" + wood + tip + end).padEnd(30, ".");
  const top = "." + "k".repeat(25) + "....";
  return [
    top,
    row("ppp", "sss", "h".repeat(13), "ww", "", "k"),
    row("pPp", "sSs", "y".repeat(13), "wwww", "", "k"),
    row("pmp", "sSs", "y".repeat(13), "www", "gg", "k"),
    row("pPp", "sSs", "y".repeat(13), "wwww", "", "k"),
    row("ppp", "sss", "Y".repeat(13), "ww", "", "k"),
    top,
  ];
}

// choice shapes (triangle, circle, square, diamond), drawn in dark ink with a light inner edge
export const SHAPES = [
  ["...kk...", "..kkkk..", "..kkkk..", ".kkkkkk.", ".kkkkkk.", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk"],
  ["..kkkk..", ".kkkkkk.", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", ".kkkkkk.", "..kkkk.."],
  ["kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk", "kkkkkkkk"],
  ["...kk...", "..kkkk..", ".kkkkkk.", "kkkkkkkk", "kkkkkkkk", ".kkkkkk.", "..kkkk..", "...kk..."],
];
