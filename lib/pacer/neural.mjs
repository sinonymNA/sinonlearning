// HD (neural) read-aloud for Pacer. Same interface as voice.mjs createNarrator (start/stop/prime/running) but the audio comes from a synthesizer
// that returns a playable URL per segment (Piper running in the browser). The segment after the current one is synthesized while the current plays.
// Highlight timing: the browser gives no word events for a clip, so words are placed across the clip by their length (plus a little for punctuation); each clip's end re-syncs.
// Pure ESM: the synthesizer, the audio element and timers are injected, so it is tested in node.
import { SENT, CLAUSE } from "./engine.mjs";
import { segmentEnd } from "./voice.mjs";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const HD_BASE_WPM = 165; // about how fast a Piper voice speaks at 1.0x
export const hdRate = (wpm) => clamp(Math.round((wpm / HD_BASE_WPM) * 20) / 20, 0.6, 2.2);
export const HD_MAX_WPM = Math.round(2.2 * HD_BASE_WPM);
/** A 0.1 second silent WAV, played inside a tap so iOS lets the same audio element play later without another tap. */
export const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

/** lookahead: how many segments past the current one are kept synthesized ahead of playback. prebuffer: how many segments must be ready before the first clip starts
 *  (so a slow model gets a head start and the first gap is never audible). prebufferMs: the longest that head start may take before playing anyway. */
export const HD_LOOKAHEAD = 4, HD_PREBUFFER = 3, HD_PREBUFFER_MS = 15000;
export function createNeuralNarrator({ synthesize, audio, doc, getRate, onWord, onSegmentEnd, onEnd, onError, onStatus, revoke, lookahead = HD_LOOKAHEAD, prebuffer = HD_PREBUFFER, prebufferMs = HD_PREBUFFER_MS, timers = /** @type {any} */ (null) }) {
  const T = timers || { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h) };
  const N = doc.words.length; let gen = 0, running = false, tick = null, lastWord = -1, queue = Promise.resolve(), cache = new Map();
  const say = (i) => { if (i > lastWord || i < 0) { lastWord = i; onWord(i); } };
  const clear = () => { if (tick) { T.clearInterval(tick); tick = null; } };
  const drop = (k) => { const p = cache.get(k); cache.delete(k); p && p.then((u) => revoke && revoke(u), () => {}); };
  const textOf = (i) => doc.words.slice(i, segmentEnd(doc, i)).join(" ");
  const fetchSeg = (i) => { // synthesis is one at a time (the model is single threaded)
    if (!cache.has(i)) { const p = queue.then(() => synthesize(textOf(i))); queue = p.then(() => {}, () => {}); cache.set(i, p); } return cache.get(i);
  };

  const starts = (i, n) => { const out = []; for (let k = i; out.length < n && k < N; k = segmentEnd(doc, k)) out.push(k); return out; };
  const feed = (i, n = lookahead + 1) => { for (const k of starts(i, n)) fetchSeg(k).catch(() => {}); };   // keep the next few segments being made, one at a time, in order

  async function play(i, g, first = false) {
    const j = segmentEnd(doc, i); let url;
    const slow = onStatus ? setTimeout(() => g === gen && onStatus("wait"), 400) : null;
    feed(i);
    try { url = await fetchSeg(i); } catch (e) { clearTimeout(slow); if (g === gen) { running = false; onStatus && onStatus("idle"); onError && onError("synth"); } return; }
    if (first && prebuffer > 1) {   // head start: wait until the next few segments are ready too (or the wait gets long) so playback does not stall right after it begins
      let cut = null; const ahead = starts(i, prebuffer).slice(1).map((k) => fetchSeg(k).catch(() => {}));
      await Promise.race([Promise.all(ahead), new Promise((res) => { cut = setTimeout(res, prebufferMs); })]); clearTimeout(cut);
    }
    clearTimeout(slow); if (g !== gen) { drop(i); return; } onStatus && onStatus("idle");
    const words = doc.words.slice(i, j), cum = []; let acc = 0;
    for (let k = 0; k < words.length; k++) { const f = doc.flags[i + k]; acc += words[k].length + 1 + (f & SENT ? 4 : f & CLAUSE ? 2 : 0); cum.push(acc); }
    const at = (frac) => { const target = frac * acc; let k = 0; while (k < cum.length - 1 && cum[k] <= target) k++; return k; };
    audio.onended = () => {
      if (g !== gen) return; clear(); drop(i); lastWord = -1; say(j - 1); if (j >= N) { running = false; onEnd && onEnd(); return; }
      if (onSegmentEnd && onSegmentEnd(j) === false) { running = false; return; } play(j, g, false);
    };
    audio.onerror = () => { if (g !== gen) return; clear(); running = false; onError && onError("audio"); };
    audio.src = url; audio.playbackRate = getRate(); try { audio.preservesPitch = true; } catch { /* older browsers */ }
    try { await audio.play(); } catch (e) { if (g === gen) { running = false; onError && onError("not-allowed"); } return; }
    if (g !== gen) return; say(i); feed(j, lookahead);
    clear(); tick = T.setInterval(() => { if (g !== gen) return clear(); const d = audio.duration; audio.playbackRate = getRate(); if (d && isFinite(d)) say(i + at(audio.currentTime / d)); }, 70);
  }
  const reset = () => { gen++; running = false; clear(); try { audio.pause(); } catch { /* */ } audio.onended = null; audio.onerror = null; for (const k of [...cache.keys()]) drop(k); onStatus && onStatus("idle"); };
  return {
    start(i) { reset(); lastWord = -1; running = true; play(clamp(i, 0, N - 1), gen, true); },
    stop() { reset(); },
    prime() { try { audio.src = SILENT_WAV; const r = audio.play(); r && r.catch && r.catch(() => {}); } catch { /* */ } },
    get running() { return running; },
  };
}
