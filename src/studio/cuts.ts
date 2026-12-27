// Editing a recording by its words. Cut a phrase and the sound, the pictures
// and the captions close up over it. Pure: samples in, samples out.
import { momentsOf, narrationTimes, retime } from "./moments.ts";
import { afterCut } from "./readers.ts";
import { newId, type Scene } from "./schema.ts";

export type Range = [number, number]; // seconds
const tidy = (v: number) => Math.round(v * 100) / 100;

// Where a moment ends up once these ranges are gone.
export const after = (t: number, gone: Range[]) => gone.reduce((n, [a, b]) => n - Math.max(0, Math.min(t, b) - a), t);
const joined = (ranges: Range[]) => [...ranges].filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]).reduce<Range[]>((list, r) => {
  const last = list[list.length - 1];
  if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
  else list.push([...r]);
  return list;
}, []);

// The quietest instant near a time: the place to put the scissors.
export function quietest(samples: Float32Array, rate: number, t: number, reach = 0.09): number {
  const step = Math.round(rate * 0.005), from = Math.max(0, Math.round((t - reach) * rate)), to = Math.min(samples.length, Math.round((t + reach) * rate));
  let best = Infinity, at = t;
  for (let i = from; i + step <= to; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += samples[k] * samples[k];
    // A little in favour of where it was meant to be.
    const score = Math.sqrt(sum / step) + Math.abs(i / rate - t) * 0.02;
    if (score < best) [best, at] = [score, (i + step / 2) / rate];
  }
  return at;
}

// The recording without those ranges, each join softened over a few thousandths.
export function splice(samples: Float32Array, rate: number, ranges: Range[]): Float32Array {
  const gone = joined(ranges).map(([a, b]) => [Math.max(0, Math.round(a * rate)), Math.min(samples.length, Math.round(b * rate))]);
  const parts: Float32Array[] = [];
  let at = 0;
  for (const [a, b] of [...gone, [samples.length, samples.length]]) {
    if (a > at) parts.push(samples.slice(at, a));
    at = b;
  }
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)), soft = Math.round(rate * 0.006);
  let to = 0;
  parts.forEach((p, i) => {
    for (let k = 0; k < Math.min(soft, p.length); k++) {
      if (i > 0) p[k] *= k / soft;
      if (i < parts.length - 1) p[p.length - 1 - k] *= k / soft;
    }
    out.set(p, to);
    to += p.length;
  });
  return out;
}
export function wav(samples: Float32Array, rate: number): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); out.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  text(36, "data"); out.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return out.buffer as ArrayBuffer;
}

// What cutting words `a` to `b` (counted from 0) takes out of the recording:
// the words and the pause after them.
export function rangeOf(scene: Scene, a: number, b: number): Range {
  const words = narrationTimes(scene), end = scene.voiceSeconds ?? scene.durationInSeconds;
  return [words[a].from, words[b + 1]?.from ?? end];
}
// Silences longer than `most`, down to `keep`.
export function longPauses(scene: Scene, most = 0.7, keep = 0.35): Range[] {
  const list = scene.voiceUrl ? (scene.speech ?? []) : [], end = scene.voiceSeconds ?? 0, gone: Range[] = [];
  if (!list.length) return [];
  if (list[0][0] > 0.3) gone.push([0, list[0][0] - 0.15]);
  for (let i = 1; i < list.length; i++) if (list[i][0] - list[i - 1][1] > most) gone.push([list[i - 1][1] + keep * 0.6, list[i][0] - keep * 0.4]);
  if (end - list[list.length - 1][1] > most) gone.push([list[list.length - 1][1] + 0.3, end]);
  return gone.map(([a, b]) => [tidy(a), tidy(b)]);
}

const ME = "Me on camera"; // a filmed take is cut along with its voice
// The scene once those ranges are gone, and with them the words `a` to `b`.
export function closeUp(scene: Scene, ranges: Range[], words?: [number, number], voice?: { voiceUrl: string; voiceSeconds: number }): Scene {
  const gone = joined(ranges), lost = gone.reduce((n, [a, b]) => n + b - a, 0), end = tidy(Math.max(1, scene.durationInSeconds - lost));
  const move = (t: number) => tidy(Math.min(after(t, gone), Math.max(0, end - 0.3)));
  const times: Record<string, number> = {};
  for (const m of momentsOf(scene)) if (m.own && !m.key.startsWith("layer:") && m.key !== "diveAt") times[m.key] = move(m.at);
  const s = retime(scene, times);
  const said = scene.narrationText.split(/\s+/).filter(Boolean);
  const layers = s.layers.flatMap((l) => {
    const placed = (from: number, to: number | undefined) => ({ start: tidy(after(from, gone)), end: to === undefined || after(to, gone) >= end ? undefined : tidy(after(to, gone)) });
    if (!(l.kind === "image" && l.mediaType === "video" && l.mediaName === ME)) return [{ ...l, ...placed(l.start, l.end), start: move(l.start) }];
    // A jump cut: one piece of film for each part that is kept.
    const kept: Range[] = [];
    let at = l.start;
    const last = l.end ?? scene.durationInSeconds;
    for (const [a, b] of gone) {
      if (a > at + 0.05) kept.push([at, Math.min(a, last)]);
      at = Math.max(at, b);
    }
    if (last > at + 0.05) kept.push([at, last]);
    return kept.map(([a, b], i) => ({ ...l, id: i ? newId("image") : l.id, ...placed(a, b), startFromSeconds: tidy(l.startFromSeconds + a - l.start), enter: i ? ("none" as const) : l.enter }));
  });
  const speech = s.speech?.flatMap(([a, b]): Range[] => {
    // The parts of a stretch of talking that are left; they join up by themselves.
    const c = after(a, gone), d = after(b, gone);
    return d - c > 0.04 ? [[tidy(c), tidy(d)]] : [];
  }).reduce<Range[]>((list, r) => {
    const l = list[list.length - 1];
    if (l && r[0] - l[1] < 0.05) l[1] = r[1];
    else list.push(r);
    return list;
  }, []);
  const narrationText = words ? [...said.slice(0, words[0]), ...said.slice(words[1] + 1)].join(" ") : s.narrationText;
  return { ...s, layers, speech, durationInSeconds: end, ...voice, narrationText, voiceBy: afterCut(s.voiceBy, narrationText) } as Scene;
}
