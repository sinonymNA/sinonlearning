// What an acted scene sounds like: the few things you would hear, and in a film
// told loudly the ones you would not.
import type { SoundName } from "../sound.ts";
import { gooseIn, stopAt, frozen } from "./gags.ts";
import { beganAt, cutTimes, LAND, POP, solemn, type Play } from "./stage.ts";
import type { Deed } from "./schema.ts";

const heard: Partial<Record<Deed, [SoundName, number, number]>> = { enter: ["steps", 0.05, 0.4], leave: ["steps", 0.25, 0.3], walk: ["steps", 0.05, 0.3], run: ["steps", 0, 0.4], chase: ["steps", 0, 0.45], march: ["steps", 0, 0.45], give: ["pop", 0.9, 0.3], trade: ["ding", 0.9, 0.35], take: ["pop", 0.45, 0.3], drop: ["thud", 0.5, 0.5], throw: ["whoosh", 0.5, 0.4], fall: ["thud", 0.5, 0.55], stomp: ["thud", 0.25, 0.45], hammer: ["thud", 0.4, 0.35], push: ["scratch", 0.2, 0.2], write: ["scratch", 0.2, 0.3], read: ["paper", 0.05, 0.35], gasp: ["rise", 0, 0.3], cheer: ["pop", 0.1, 0.3], count: ["tick", 0.3, 0.35], fight: ["whoosh", 0.15, 0.35], grab: ["whoosh", 0.05, 0.35], jump: ["pop", 0.1, 0.3], fly: ["zip", 0.28, 0.5], grow: ["zip", 0.2, 0.45], shrink: ["boing", 0.2, 0.4], spin: ["whoosh", 0.05, 0.4], flat: ["bonk", 0.2, 0.5] };
const loud: typeof heard = { gasp: ["boom", POP, 0.5], jump: ["boing", 0.1, 0.4], laugh: ["boing", 0.1, 0.3], fall: ["bonk", 0.5, 0.5], think: ["pop", 0.2, 0.3], nod: ["pop", 0.1, 0.25] };
export function playSounds(s: Play): { sound: SoundName; at: number; volume: number }[] {
  const at = cutTimes(s), out: ReturnType<typeof playSounds> = [], funny = s.wild && !solemn(s), goose = gooseIn(s);
  s.cuts.forEach((c, i) => {
    if (s.wild && !s.mild && i) out.push({ sound: "whoosh", at: at[i] - 0.05, volume: 0.14 });
    if (c.big) out.push({ sound: s.wild && !s.mild ? "boom" : "pop", at: at[i] + 0.12, volume: 0.5 });
    if (funny && frozen(s, i)) out.push({ sound: "shutter", at: at[i] + stopAt, volume: s.mild ? 0.3 : 0.45 });
    if (goose?.shot === i) out.push({ sound: "honk", at: at[i] + 0.3, volume: 0.45 });
    if (c.carry && beganAt(s, i).first !== i) return;
    if (c.giant) return void out.push({ sound: "bonk", at: at[i] + LAND, volume: 0.6 }, { sound: "boom", at: at[i] + LAND, volume: 0.5 });
    if (c.rain) out.push({ sound: "ding", at: at[i] + 0.15, volume: 0.25 });
    const one = c.acts.map((a) => (funny && !s.mild ? loud[a.does] : undefined) ?? heard[a.does]).filter((x) => x !== undefined)[0];
    if (one) out.push({ sound: one[0], at: at[i] + one[1], volume: one[2] });
  });
  return out;
}
