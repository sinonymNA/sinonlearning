// The device's own voice, a sentence at a time (some voices stop dead in a long one). Free, light, works offline, and leaves the phone's memory for listening.
import { pickVoices } from "../pacer/voice.mjs";
const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
export const voices = () => (pickVoices((synth()?.getVoices() ?? []) as never, navigator.language?.startsWith("en") ? navigator.language : "en-US") as { voice: SpeechSynthesisVoice; score: number }[]).filter((v) => v.score > -20).slice(0, 12).map((v) => v.voice);
export const sentences = (t: string) => (t.replace(/\s+/g, " ").match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)/g) ?? []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s)).flatMap((s) => (s.length < 220 ? [s] : (s.match(/.{1,200}(?:[,;:—]\s|\s|$)/g) ?? [s])));
let turn = 0;
/** Must be called inside the tap that starts a walk, or an iPhone stays silent. */
export function prime() { const s = synth(); if (!s) return; try { s.cancel(); const u = new SpeechSynthesisUtterance(" "); u.volume = 0; s.speak(u); } catch { /* no voice here */ } }
export function hush() { turn++; try { synth()?.cancel(); } catch { /* */ } }
/** Says it and answers true when it was said, false when it was cut off. Never waits for ever: a voice that says nothing is passed over. */
export async function speak(text: string, { voice = "", rate = 1 } = {}): Promise<boolean> {
  hush(); const mine = turn, s = synth(); if (!s) return true; await new Promise((ok) => setTimeout(ok, 40)); const chosen = voices().find((v) => v.name === voice) ?? voices()[0];
  for (const part of sentences(text)) {
    if (mine !== turn) return false;
    await new Promise<void>((ok) => { const u = new SpeechSynthesisUtterance(part); if (chosen) { u.voice = chosen; u.lang = chosen.lang; } u.rate = rate; const poll = setInterval(() => { if (mine !== turn) end(); }, 80), most = setTimeout(end, 2500 + (part.length / (9 * rate)) * 1000); function end() { clearInterval(poll); clearTimeout(most); ok(); } u.onend = u.onerror = end; try { s.speak(u); } catch { end(); } });
  }
  return mine === turn;
}
