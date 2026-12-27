// The part of the frame a full-size piece takes up in each world: the page
// inside its torn edge, or the picture inside its gilt frame, clear of the
// floor and captions. Pure.
export type Rect = { x: number; y: number; w: number; h: number };
export function mountOf(world: string | undefined, W: number, H: number): Rect {
  const tall = H > W;
  if (world === "museum") return tall ? { x: 84, y: 150, w: W - 168, h: H - 150 - 440 } : { x: 150, y: 108, w: W - 300, h: H - 108 - 226 };
  if (world === "journal") {
    const m = Math.min(W, H) * 0.066;
    return { x: m, y: m, w: W - m * 2, h: H - m * 2 };
  }
  // A sheet on the table or the board, or a panel on the page.
  if (world === "warroom" || world === "casefile") return tall ? { x: 70, y: 110, w: W - 140, h: H - 110 - 330 } : { x: W * 0.07, y: H * 0.065, w: W * 0.86, h: H * 0.82 };
  if (world === "newsreel" || world === "comic") {
    const m = Math.min(W, H) * (world === "comic" ? 0.045 : 0.078);
    return { x: m, y: m, w: W - m * 2, h: H - m * 2 };
  }
  return { x: 0, y: 0, w: W, h: H };
}
