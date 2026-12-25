// What an acted scene sounds like: the few things you would hear.
import type { SoundName } from "../sound.ts";
import { beganAt, cutTimes, type Play } from "./stage.ts";
import type { Deed } from "./schema.ts";

const heard: Partial<Record<Deed, [SoundName, number, number]>> = { enter: ["steps", 0.05, 0.4], leave: ["steps", 0.25, 0.3], walk: ["steps", 0.05, 0.3], run: ["steps", 0, 0.4], chase: ["steps", 0, 0.45], march: ["steps", 0, 0.45], give: ["pop", 0.9, 0.3], trade: ["ding", 0.9, 0.35], take: ["pop", 0.45, 0.3], drop: ["thud", 0.5, 0.5], throw: ["whoosh", 0.5, 0.4], fall: ["thud", 0.5, 0.55], stomp: ["thud", 0.25, 0.45], hammer: ["thud", 0.4, 0.35], push: ["scratch", 0.2, 0.2], write: ["scratch", 0.2, 0.3], read: ["paper", 0.05, 0.35], gasp: ["rise", 0, 0.3], cheer: ["pop", 0.1, 0.3], count: ["tick", 0.3, 0.35], fight: ["whoosh", 0.15, 0.35], grab: ["whoosh", 0.05, 0.35], jump: ["pop", 0.1, 0.3] };
export function playSounds(s: Play): { sound: SoundName; at: number; volume: number }[] {
  const at = cutTimes(s), out: ReturnType<typeof playSounds> = [];
  s.cuts.forEach((c, i) => {
    if (c.big) out.push({ sound: "pop", at: at[i] + 0.15, volume: 0.5 });
    if (c.carry && beganAt(s, i).first !== i) return;
    const loud = c.acts.map((a) => heard[a.does]).filter((x) => x !== undefined)[0];
    if (loud) out.push({ sound: loud[0], at: at[i] + loud[1], volume: loud[2] });
  });
  return out;
}
