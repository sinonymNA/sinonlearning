import type { ReactNode } from "react";

// Where lines are drawn over a thing `W` by `H`. The exporter cuts a drawing off
// at the edge of its own element, whatever `overflow` says, so this one is
// larger than the thing all round. `box` is the size it is drawn in, if other
// than its size on the picture. Checked by scripts/econ-same.mjs.
export function Sheet({ W, H, box, pad = 60, children }: { W: number; H: number; box?: [number, number]; pad?: number; children: ReactNode }) {
  const [w, h] = box ?? [W, H], px = (pad * w) / Math.max(1, W), py = (pad * h) / Math.max(1, H);
  return <svg width={W + pad * 2} height={H + pad * 2} viewBox={`${-px} ${-py} ${w + px * 2} ${h + py * 2}`} style={{ position: "absolute", left: -pad, top: -pad }}>{children}</svg>;
}
