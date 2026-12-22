// Finding the talking in a recording. Pure: it works on plain samples.

// [start, end] in seconds of every stretch of speech. A short dip inside a
// word is not a pause, and a click is not speech.
export function speechSpans(samples: ArrayLike<number>, rate: number): [number, number][] {
  const step = Math.max(1, Math.round(rate * 0.02)), n = Math.floor(samples.length / step);
  if (n < 5) return [];
  const loud = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = i * step; k < (i + 1) * step; k++) sum += samples[k] * samples[k];
    loud[i] = Math.sqrt(sum / step);
  }
  // Between the room's own hum and an ordinary syllable.
  const sorted = [...loud].sort((a, b) => a - b), floor = sorted[Math.floor(n * 0.08)], voice = sorted[Math.floor(n * 0.88)];
  if (voice < 0.004 || voice < floor * 2.2) return [];
  const gate = Math.max(floor * 1.8, floor + (voice - floor) * 0.12);
  const spans: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (loud[i] < gate) continue;
    const last = spans[spans.length - 1], at = i * 0.02;
    if (last && at - last[1] < 0.2) last[1] = at + 0.02;
    else spans.push([at, at + 0.02]);
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return spans.filter(([a, b]) => b - a >= 0.09).slice(0, 600).map(([a, b]) => [round(a), round(b)]);
}
