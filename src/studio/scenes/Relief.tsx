// The mountains under the ink: Natural Earth's shaded relief, bent to the
// projection for each frame. Darker slopes are drawn as shade and lit ones as
// light, so that every land colour keeps its own hue.
import { useLayoutEffect, useRef } from "react";
import type { GeoProjection } from "d3-geo";
import { useRelief, type Camera } from "../geo";
import type { Frame } from "./labels";

const FLAT = 206, RAD = Math.PI / 180;
const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export function Relief({ proj, cam, globe, box, shade, strength }: { proj: GeoProjection; cam: Camera; globe: boolean; box: Frame; shade: string; strength: number }) {
  const map = useRelief(), canvas = useRef<HTMLCanvasElement>(null), k = globe ? 4 : 3, w = Math.ceil(box.w / k), h = Math.ceil(box.h / k);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !map) return;
    const out = ctx.createImageData(w, h), px = out.data, { data, w: W, h: H } = map, [r, g, b] = parts(shade), [tx, ty] = proj.translate(), R = proj.scale();
    const put = (i: number, lon: number, lat: number) => {
      const u = ((((lon + 180) / 360) % 1) + 1) % 1 * W - 0.5, v = Math.min(H - 1.001, Math.max(0, ((90 - lat) / 180) * H - 0.5)), x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const a = y0 * W, l = (x0 + W) % W, n = (x0 + 1) % W;
      const s = (data[a + l] * (1 - fx) + data[a + n] * fx) * (1 - fy) + (data[a + W + l] * (1 - fx) + data[a + W + n] * fx) * fy - FLAT;
      if (s > -2.5 && s < 2.5) return;
      const lit = s > 0, at = i * 4;
      px[at] = lit ? 255 : r; px[at + 1] = lit ? 255 : g; px[at + 2] = lit ? 250 : b;
      px[at + 3] = 255 * Math.min(lit ? 0.6 : 0.82, (lit ? s / 60 : -s / 105) * strength);
    };
    if (globe) {
      const s0 = Math.sin(cam.lat * RAD), c0 = Math.cos(cam.lat * RAD);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = (box.x + (i + 0.5) * k - tx) / R, y = (ty - box.y - (j + 0.5) * k) / R, z2 = 1 - x * x - y * y;
        if (z2 <= 0.004) continue;
        const z = Math.sqrt(z2);
        put(j * w + i, cam.lon + Math.atan2(x, z * c0 - y * s0) / RAD, Math.asin(Math.min(1, Math.max(-1, z * s0 + y * c0))) / RAD);
      }
    } else for (let j = 0; j < h; j++) {
      // On a flat map one row is one latitude, and longitude runs evenly along it.
      const y = box.y + (j + 0.5) * k, a = proj.invert!([tx - 40, y]), c = proj.invert!([tx + 40, y]), mid = proj.invert!([tx, y]);
      if (!a || !c || !mid || Math.abs(mid[1]) > 89 || Math.abs((proj(mid)?.[1] ?? 1e9) - y) > 1) continue;
      const step = (((c[0] - a[0] + 540) % 360) - 180) / 80;
      for (let i = 0; i < w; i++) { const by = (box.x + (i + 0.5) * k - tx) * step; if (Math.abs(by) < 180) put(j * w + i, cam.lon + by, mid[1]); }
    }
    ctx.putImageData(out, 0, 0);
  });
  return <canvas ref={canvas} width={w} height={h} style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h }} />;
}
