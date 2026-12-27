// Which lens a film was shot with, read from the film itself. Pure: it is handed a way to fetch bytes and never sees the pictures.
//
// An iPhone writes the lens into the film, and it matters more than anything else about the camera: the wide one (marked 0.5) makes everything look twice as far off,
// and a throw read with the wrong lens comes out twenty degrees wrong. The same list can hold where and when the film was made. Those are stepped over, never read.
const KEY = "com.apple.quicktime.camera.focal_length.35mm_equivalent", INSIDE = new Set(["moov", "trak", "udta"]), MOST = 3e7;

/**
 * @param size  how many bytes the film has
 * @param get   (from, to) => Promise of an ArrayBuffer with those bytes
 * @returns     millimetres by the usual measure (26 is an ordinary phone lens, 13 the wide one), or null when the film does not say
 */
export async function lensIn(size, get) {
  try {
    for (let at = 0, n = 0; at + 16 <= size && n < 200; n++) { // the list of contents is at the start or the very end: step from box to box until it turns up
      const h = new DataView(await get(at, at + 16)), long = h.getUint32(0) === 1 ? Number(h.getBigUint64(8)) : h.getUint32(0) || size - at; if (long < 8) return null;
      if (name(h, 4) === "moov") return long > MOST ? null : search(new DataView(await get(at, Math.min(size, at + long))), 0, Math.min(size - at, long)); at += long;
    }
  } catch { /* a film in some other wrapping, or a broken one: it does not say */ }
  return null;
}
const name = (v, at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
function* boxes(v, at, end) { while (at + 8 <= end) { let n = v.getUint32(at), head = 8; if (n === 1) { n = Number(v.getBigUint64(at + 8)); head = 16; } if (n < head || at + n > end) return; yield { kind: name(v, at + 4), id: v.getUint32(at + 4), from: at + head, to: at + n }; at += n; } }
function search(v, from, to) {
  for (const b of boxes(v, from, to)) {
    const found = INSIDE.has(b.kind) ? search(v, b.from, b.to) : b.kind === "meta" ? list(v, b.from, b.to) : null; if (found) return found;
  } return null;
}
/** One list of facts: first the names of all of them, then the values by number. */
function list(v, from, to) {
  if (to - from < 16) return null; if (!["hdlr", "keys"].includes(name(v, from + 4))) from += 4; const all = [...boxes(v, from, to)], keys = all.find((b) => b.kind === "keys"), values = all.find((b) => b.kind === "ilst"); if (!keys || !values) return null;
  let mine = 0; for (let i = 1, at = keys.from + 8; at + 8 <= keys.to; i++) { const n = v.getUint32(at); if (n < 8) break; if (n === KEY.length + 8 && [...KEY].every((c, k) => v.getUint8(at + 8 + k) === c.charCodeAt(0))) mine = i; at += n; } if (!mine) return null;
  const at = [...boxes(v, values.from, values.to)].find((b) => b.id === mine), d = at && [...boxes(v, at.from, at.to)].find((b) => b.kind === "data"); if (!d) return null;
  const kind = v.getUint32(d.from), p = d.from + 8, n = d.to - p; let mm = 0;
  if (kind === 23 && n >= 4) mm = v.getFloat32(p); else if (kind === 24 && n >= 8) mm = v.getFloat64(p); else if (kind === 1) { let s = ""; for (let i = 0; i < Math.min(n, 12); i++) s += String.fromCharCode(v.getUint8(p + i)); mm = parseFloat(s); } else for (let i = 0; i < n && n <= 8; i++) mm = mm * 256 + v.getUint8(p + i);
  return mm >= 9 && mm <= 300 ? mm : null;
}
