// The way every film is made, from a topic to people watching it, and how far
// along one film is. Nothing is ticked off that the film itself does not show:
// a voice step is done when every spoken scene has a voice, and publishing is
// done when it has really been sent.
import type { Host, Pose } from "./host.ts";
import { blankScene, parseStoryboard, withAspect, type Meta, type Plan, type Storyboard } from "./schema.ts";
import { boardFrom } from "./templates.ts";

export const stepIds = ["learn", "tell", "choose", "build", "voice", "publish"] as const;
export type StepId = (typeof stepIds)[number];
export const steps: Record<StepId, { name: string; ask: string; next: string; pose: Pose }> = {
  learn: { name: "Learn", ask: "Fill the gaps in what you know", next: "Read up on it", pose: "think" },
  tell: { name: "Tell", ask: "Tell it like you are in class", next: "Tell the story", pose: "explain" },
  choose: { name: "Choose", ask: "Make the choices, pick the pictures", next: "Choose the pictures", pose: "point" },
  build: { name: "Build", ask: "Bring the script in and it becomes a film", next: "Build the film", pose: "rest" },
  voice: { name: "Voice", ask: "Say it in your own voice", next: "Record your voice", pose: "explain" },
  publish: { name: "Publish", ask: "Send it to the world", next: "Publish it", pose: "thumb" },
};
const planned = ["learn", "tell", "choose", "build"] as const;

// A film that is still only a plan: its single title card was put there by the plan.
export const onlyPlanned = (sb: Storyboard) => !!sb.plan && sb.scenes.length <= 1;
export const spoken = (sb: Storyboard) => sb.scenes.filter((s) => s.narrationText.trim());

export type Walk = { at: StepId; done: Record<StepId, boolean>; voiced: number; toVoice: number };
export function walk(sb: Storyboard): Walk {
  const made = !onlyPlanned(sb), at = sb.plan && !made ? planned.indexOf(sb.plan.at) : 4;
  const says = spoken(sb), voiced = says.filter((s) => s.voiceUrl).length, sent = (sb.sent ?? []).length > 0;
  const done: Record<StepId, boolean> = { learn: at > 0, tell: at > 1, choose: at > 2, build: made, voice: made && says.length > 0 && voiced === says.length, publish: sent };
  return { at: stepIds.find((id) => !done[id]) ?? "publish", done, voiced, toVoice: says.length };
}
// What to do now, in a few words, for the shelf of films.
export function nextUp(sb: Storyboard): string {
  const w = walk(sb);
  if (onlyPlanned(sb) && sb.plan?.way === "quick") return "Bring the script in";
  if (w.done.publish) return w.done.voice ? "Published" : steps[w.at].next;
  if (w.at === "voice") return w.toVoice === 0 ? "Write what you will say" : w.voiced ? `${w.toVoice - w.voiced} ${w.toVoice - w.voiced === 1 ? "scene" : "scenes"} left to voice` : steps.voice.next;
  return steps[w.at].next;
}

// A topic becomes a film straight away, so that nothing typed on the way is lost.
export function planFilm(plan: Pick<Plan, "topic" | "minutes" | "subject"> & { acted?: boolean; lesson?: boolean }, more: { shape: Meta["aspectRatio"]; host?: Host }): Storyboard {
  const topic = plan.topic.trim(), sb = withAspect(boardFrom(topic || "Untitled film", [blankScene("title", { title: topic || "Untitled film", kicker: "" })]), more.shape);
  return { ...sb, meta: { ...sb.meta, ...(more.host ? { host: more.host } : {}) }, plan: { topic, minutes: plan.minutes, subject: plan.subject, at: "learn", way: "quick", acted: !!plan.acted, shape: plan.lesson ? "lesson" : "rule", know: "", telling: "" } };
}
// The finished file takes the plan's place, and keeps the author's own words from it.
export function filled(plan: Storyboard, film: Storyboard): Storyboard {
  const res = parseStoryboard({ ...film, meta: { ...film.meta, ...(film.meta.host ? {} : { host: plan.meta.host }) }, plan: { ...plan.plan, at: "build" }, post: film.post ?? plan.post });
  return res.ok ? res.storyboard : { ...film, plan: plan.plan };
}
export const copyOf = (sb: Storyboard): Storyboard => ({ ...structuredClone(sb), sent: [], meta: { ...sb.meta, title: `${sb.meta.title} (copy)` } });
