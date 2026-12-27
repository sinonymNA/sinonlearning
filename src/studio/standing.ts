// Where the author can stand on a scene without covering what it says. The page
// says what is on the picture (as parts of its width and height); this picks
// the spot, the size and the way to face. Pure.
export type Taken = { l: number; t: number; r: number; b: number; words: boolean };
export type Spot = { x: number; y: number; w: number; flip: boolean };

const FOOT = 0.975, over = (a: Taken, l: number, t: number, r: number, b: number) => Math.max(0, Math.min(a.r, r) - Math.max(a.l, l)) * Math.max(0, Math.min(a.b, b) - Math.max(a.t, t));
// `body` is the figure's width over its height, `frame` the picture's width over its height.
export function standAt(taken: Taken[], w: number, body: number, frame: number): Spot {
  let best: Spot = { x: w / 2 + 0.02, y: 0.7, w, flip: false }, least = Infinity;
  for (const part of [1, 0.85, 0.7, 0.58]) {
    const wide = w * part, tall = (wide / body) * frame; if (tall > 0.94) continue;
    for (let x = wide / 2 + 0.01; x <= 1 - wide / 2 - 0.01 + 1e-9; x += 0.01) {
      // Arms are thin: what counts is the middle of the figure.
      const l = x - wide * 0.36, r = x + wide * 0.36, t = FOOT - tall, area = (r - l) * tall;
      const cost = taken.reduce((n, a) => n + (over(a, l, t, r, FOOT) / area) * (a.words ? 6 : 0.8), 0) + (1 - part) * 0.5 + Math.min(x, 1 - x) * 0.12;
      if (cost < least - 1e-6) { least = cost; best = { x, y: FOOT - tall / 2, w: wide, flip: x > 0.5 }; }
    }
  }
  return best;
}
