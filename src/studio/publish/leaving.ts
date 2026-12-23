// Where people stopped watching, laid over the scenes they were watching. The
// graph belongs to the film as it was sent; scenes that were cut since are
// left out, and moved ones keep their part of it. Pure.
import { sceneStarts, type Sent, type Storyboard } from "../schema.ts";
import type { Stayed } from "./youtube.ts";

export type Loss = { scene: string; from: number; to: number; lost: number; rate: number }; // shares of everybody who started
const shareAt = (stayed: Stayed, at: number) => {
  const i = stayed.findIndex((s) => s.at >= at);
  if (i < 0) return stayed[stayed.length - 1]?.share ?? 0;
  if (i === 0) return stayed[0].share;
  const a = stayed[i - 1], b = stayed[i];
  return a.share + ((b.share - a.share) * (at - a.at)) / Math.max(1e-6, b.at - a.at);
};
export function lossesOf(sent: Pick<Sent, "cuts">, stayed: Stayed): Loss[] {
  const whole = sent.cuts.reduce((n, [, d]) => n + d, 0);
  if (!whole || stayed.length < 5) return [];
  let at = 0;
  return sent.cuts.map(([scene, d]) => {
    const from = shareAt(stayed, at / whole), to = shareAt(stayed, (at + d) / whole);
    at += d;
    return { scene, from, to, lost: from - to, rate: ((from - to) / d) * 10 };
  });
}
// The scenes that lose people fastest. The first seconds always lose the most,
// so the opening is judged by itself, and a loss nobody would notice is not one.
export function worst(losses: Loss[], most = 3): Loss[] {
  const body = losses.slice(1).filter((l) => l.lost >= 0.03), usual = body.reduce((n, l) => n + l.rate, 0) / Math.max(1, body.length);
  return body.filter((l) => l.rate > usual * 1.15 || body.length === 1).sort((a, b) => b.rate - a.rate).slice(0, most);
}
// The graph in the film as it is now: seconds from the start, and the share still there.
export function overFilm(sb: Storyboard, sent: Pick<Sent, "cuts">, stayed: Stayed): { scene: string; points: [number, number][] }[] {
  const whole = sent.cuts.reduce((n, [, d]) => n + d, 0), starts = sceneStarts(sb), out: { scene: string; points: [number, number][] }[] = [];
  let was = 0;
  if (!whole || stayed.length < 5) return out;
  for (const [id, d] of sent.cuts) {
    const i = sb.scenes.findIndex((s) => s.id === id);
    if (i >= 0) {
      const now = starts[i] / sb.meta.fps, long = sb.scenes[i].durationInSeconds, n = Math.max(2, Math.min(24, Math.round(d)));
      out.push({ scene: id, points: Array.from({ length: n + 1 }, (_, k) => [now + (long * k) / n, shareAt(stayed, (was + (d * k) / n) / whole)]) });
    }
    was += d;
  }
  return out;
}
