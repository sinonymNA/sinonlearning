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

/** Every synthesized clip comes with its own silence: the voice model pads the start and end, and Piper adds a sentence pause on top. Played back to back that is a long,
 *  even beat between every sentence. trimWav cuts the clip down to the speech plus a short natural lead-in and tail (8 ms fades so the cut never clicks).
 *  Takes WAV bytes (16-bit PCM or 32-bit float, any channel count) and returns WAV bytes; anything it does not understand, or a clip with nothing to trim, comes back unchanged. */
export const HD_LEAD_S = 0.07, HD_TAIL_S = 0.12;
export function trimWav(bytes, { lead = HD_LEAD_S, tail = HD_TAIL_S } = {}) {
  try {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const tag = (o) => String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
    if (u8.length < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return u8;
    let fmt = null, dataAt = -1, dataLen = 0;
    for (let o = 12; o + 8 <= u8.length;) {
      const id = tag(o), len = v.getUint32(o + 4, true);
      if (id === "fmt ") fmt = { code: v.getUint16(o + 8, true), ch: v.getUint16(o + 10, true), rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
      else if (id === "data") { dataAt = o + 8; dataLen = Math.min(len, u8.length - dataAt); break; }
      o += 8 + len + (len & 1);
    }
    if (!fmt || dataAt < 0 || !fmt.ch || !fmt.rate) return u8;
    const bytesPer = fmt.bits / 8, f32 = fmt.code === 3 && fmt.bits === 32, pcm16 = (fmt.code === 1 || fmt.code === 0xfffe) && fmt.bits === 16;
    if (!f32 && !pcm16) return u8;
    const frame = bytesPer * fmt.ch, n = Math.floor(dataLen / frame); if (n < fmt.rate * 0.2) return u8;
    const amp = (i) => { let m = 0; for (let c = 0; c < fmt.ch; c++) { const o = dataAt + i * frame + c * bytesPer, x = Math.abs(f32 ? v.getFloat32(o, true) : v.getInt16(o, true) / 32768); if (x > m) m = x; } return m; };
    // loudest 10 ms window sets the scale, so a quiet voice and a loud voice are trimmed alike
    const win = Math.max(1, Math.round(fmt.rate * 0.01)); let peak = 0; for (let i = 0; i < n; i += 8) peak = Math.max(peak, amp(i));
    if (peak < 0.005) return u8;
    const thr = Math.max(0.002, peak * 0.01); let a = 0, b = n - 1;   // threshold is low on purpose: soft starts like s, f, th must never be cut
    while (a < n && amp(a) < thr) a++; while (b > a && amp(b) < thr) b--;
    if (a >= b) return u8;
    const from = Math.max(0, a - Math.round(fmt.rate * lead)), to = Math.min(n, b + 1 + Math.round(fmt.rate * tail)), keep = to - from;
    if (n - keep < fmt.rate * 0.03) return u8;   // under 30 ms to save: leave it alone
    const out = new Uint8Array(44 + keep * frame), dv = new DataView(out.buffer);
    const put = (o, t) => { for (let i = 0; i < 4; i++) out[o + i] = t.charCodeAt(i); };
    put(0, "RIFF"); dv.setUint32(4, 36 + keep * frame, true); put(8, "WAVE"); put(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, fmt.code === 0xfffe ? 1 : fmt.code, true); dv.setUint16(22, fmt.ch, true);
    dv.setUint32(24, fmt.rate, true); dv.setUint32(28, fmt.rate * frame, true); dv.setUint16(32, frame, true); dv.setUint16(34, fmt.bits, true); put(36, "data"); dv.setUint32(40, keep * frame, true);
    out.set(u8.subarray(dataAt + from * frame, dataAt + to * frame), 44);
    const fade = Math.min(Math.round(fmt.rate * 0.008), keep >> 1);
    for (let k = 0; k < fade; k++) for (const [idx, g] of [[k, k / fade], [keep - 1 - k, k / fade]]) for (let c = 0; c < fmt.ch; c++) {
      const o = 44 + idx * frame + c * bytesPer; if (f32) dv.setFloat32(o, dv.getFloat32(o, true) * g, true); else dv.setInt16(o, Math.round(dv.getInt16(o, true) * g), true);
    }
    return out;
  } catch { return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); }
}

/** lookahead: how many segments past the current one are kept synthesized ahead of playback. prebuffer: how many segments must be ready before the first clip starts
 *  (so a slow model gets a head start and the first gap is never audible). prebufferMs: the longest that head start may take before playing anyway. */
export const HD_LOOKAHEAD = 4, HD_PREBUFFER = 3, HD_PREBUFFER_MS = 15000;
export function createNeuralNarrator({ synthesize, audio, audio2 = null, doc, getRate, onWord, onSegmentEnd, onEnd, onError, onStatus, revoke, lookahead = HD_LOOKAHEAD, prebuffer = HD_PREBUFFER, prebufferMs = HD_PREBUFFER_MS, timers = /** @type {any} */ (null) }) {
  const T = timers || { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h) };
  const N = doc.words.length; const els = audio2 ? [audio, audio2] : [audio]; let cur = 0;
  let gen = 0, running = false, tick = null, lastWord = -1, queue = Promise.resolve(), cache = new Map();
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
    if (!first && els.length > 1) cur = (cur + 1) % els.length;   // ping-pong: the next clip plays on the other element, already loaded, so there is no swap delay
    const au = els[cur];
    au.onended = () => {
      if (g !== gen) return; clear(); drop(i); lastWord = -1; say(j - 1); if (j >= N) { running = false; onEnd && onEnd(); return; }
      if (onSegmentEnd && onSegmentEnd(j) === false) { running = false; return; } play(j, g, false);
    };
    au.onerror = () => { if (g !== gen) return; clear(); running = false; onError && onError("audio"); };
    if (au.src !== url) au.src = url; au.playbackRate = getRate(); try { au.preservesPitch = true; } catch { /* older browsers */ }
    try { await au.play(); } catch (e) { if (g === gen) { running = false; onError && onError("not-allowed"); } return; }
    if (g !== gen) return; say(i); feed(j, lookahead);
    if (els.length > 1 && j < N) fetchSeg(j).then((u) => { const o = els[(cur + 1) % els.length]; if (g === gen && o !== au && o.src !== u) { o.onended = null; o.src = u; try { o.load && o.load(); } catch { /* */ } } }, () => {});
    clear(); tick = T.setInterval(() => { if (g !== gen) return clear(); const d = au.duration; au.playbackRate = getRate(); if (d && isFinite(d)) say(i + at(au.currentTime / d)); }, 70);
  }
  const reset = () => { gen++; running = false; clear(); for (const e of els) { try { e.pause(); } catch { /* */ } e.onended = null; e.onerror = null; } cur = 0; for (const k of [...cache.keys()]) drop(k); onStatus && onStatus("idle"); };
  return {
    start(i) { reset(); lastWord = -1; running = true; play(clamp(i, 0, N - 1), gen, true); },
    stop() { reset(); },
    prime() { for (const e of els) { try { e.src = SILENT_WAV; const r = e.play(); r && r.catch && r.catch(() => {}); } catch { /* */ } } },
    get running() { return running; },
  };
}
