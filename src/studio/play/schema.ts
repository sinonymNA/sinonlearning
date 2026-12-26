// An acted scene: people in a place, and what they do in each shot. A chatbot
// writes it as a few plain lines (script.ts); how it is acted, lit and filmed
// is worked out in stage.ts and camera.ts and never written down.
import { z } from "zod";
import { lookIds } from "../table/schema.ts";
import { thingIds } from "../table/things.ts";

export const places = ["street", "market", "harbor", "ship", "palace", "home", "school", "office", "shop", "factory", "farm", "field", "forest", "desert", "mine", "prison", "court", "temple", "bank", "camp"] as const;
export type PlaceId = (typeof places)[number];
export const builds = ["european", "chinese", "japanese", "indian", "islamic", "african", "roman", "medieval", "american", "mesoamerican", "pacific", "modern", "city"] as const;
export type BuildId = (typeof builds)[number];
export const hours = ["day", "morning", "evening", "night"] as const;
export const skies = ["clear", "rain", "snow", "fog"] as const;
export const moods = ["calm", "happy", "sad", "angry", "scared", "shocked", "sly", "tired"] as const;
export type Mood = (typeof moods)[number];
export const deeds = ["stand", "talk", "shout", "whisper", "teach", "point", "show", "give", "take", "read", "write", "think", "shrug", "wave", "bow", "kneel", "sit", "sleep", "eat", "drink", "count", "hammer", "weave", "dig", "sweep", "carry", "push", "grab", "shake", "refuse", "nod", "fall", "walk", "enter", "leave", "run", "chase", "sneak", "hide", "look", "cry", "laugh", "cheer", "jump", "dance", "gasp", "tremble", "stomp", "salute", "march", "throw", "drop", "trade", "fight", "fly", "spin", "grow", "shrink", "flat", "open", "shut", "tape", "peel", "phone", "surrender"] as const;
export type Deed = (typeof deeds)[number];
export const frames = ["auto", "close", "two", "wide", "low", "high", "top", "over", "thing"] as const;
export type FrameId = (typeof frames)[number];
export const tools = ["pen", "hammer", "hoe", "broom", "sword", "lantern", "letter", "flag", "sign", "cloth", "stone", "teacup", "key", "note", "flower", "musket", "picture", "vase", "bottle", "jewel", "hat", "laptop", "basket", "plate", "rope", "brick", "trophy", "stick", "microphone", "camera", "wheel", "fish", "bag", "torch", "door", "tape", "telephone", "recorder", "flashlight"] as const;
export const heldIds = [...thingIds, ...tools] as [string, ...string[]];
export const hats = ["none", "cap", "top", "bowler", "straw", "cone", "turban", "crown", "helmet", "skull", "scarf", "tricorn", "hard", "chef", "official", "police", "steel", "beanie"] as const;
export const cuts = ["short", "long", "bun", "curly", "queue", "bald"] as const;
export type HatId = (typeof hats)[number];

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const personSchema = z.object({
  name: z.string().max(40),
  about: z.string().max(200).default(""), // the words the clothes were made from
  skin: z.number().int().min(0).max(7).default(2),
  hair: color.default("#2B201A"), cut: z.enum(cuts).default("short"),
  hat: z.enum(hats).default("none"), hatColor: color.default("#30353F"),
  top: color.default("#4E7FC4"), bottom: color.default("#3A4152"),
  robe: z.boolean().default(false), beard: z.boolean().default(false), glasses: z.boolean().default(false), apron: z.boolean().default(false),
  suit: z.boolean().default(false), badge: z.boolean().default(false), // a jacket with a shirt and tie; a badge on the chest
  joke: z.string().max(60).default(""), // what the name card says under the name
  size: z.number().min(0.6).max(1.2).default(1), // a child is 0.72
});
export type Player = z.infer<typeof personSchema>;
export const actSchema = z.object({
  who: z.string().max(40),
  does: z.enum(deeds).default("stand"),
  to: z.string().max(40).optional(), // whom it is done to
  thing: z.enum(heldIds).optional().catch(undefined), // what is in the hand
  near: z.enum(heldIds).optional().catch(undefined), // what it stands next to, points at or looks into
  mood: z.enum(moods).optional(),
  says: z.string().max(48).optional(), // a speech bubble
});
export type Act1 = z.infer<typeof actSchema>;
export const shotSchema = z.object({
  at: z.number().min(0).max(120).optional(), // left out: the shots share the words out between them
  frame: z.enum(frames).default("auto"),
  acts: z.array(actSchema).max(8).default([]),
  thing: z.enum(heldIds).optional().catch(undefined), // a close look at one thing
  big: z.string().max(28).default(""), // a number or a word set large
  rain: z.enum(heldIds).optional().catch(undefined), // these come down from the sky
  giant: z.enum(heldIds).optional().catch(undefined), // one of these, far too large, lands on the first one in the shot
  tag: z.object({ who: z.string().max(40), text: z.string().max(60) }).optional(), // the card that says who this is
  line: z.string().max(240).default(""), // the words it was read from, if somebody wrote it
  carry: z.boolean().default(false), // the same moment goes on, seen from somewhere else
});
export type PlayShot = z.infer<typeof shotSchema>;
export const playFields = {
  place: z.enum(places).default("street"),
  build: z.enum(builds).default("european"), // how the houses are made
  hour: z.enum(hours).default("day"),
  sky: z.enum(skies).default("clear"),
  seed: z.number().int().min(0).max(9999).default(1), // which street, which trees
  look: z.enum(["auto", ...lookIds]).default("auto"),
  where: z.string().max(160).default(""), // the place as it was written
  sign: z.string().max(60).default(""), // where and when, on the first shot
  chapter: z.string().max(60).default(""), // a new part of a lesson begins here
  word: z.object({ term: z.string().max(40), means: z.string().max(140) }).optional(), // a new word, on a card
  steps: z.array(z.string().max(40)).max(5).default([]), // what leads to what, one after another
  wild: z.boolean().default(false), // told loudly: gags.ts
  mild: z.boolean().default(false), // loudly, but only half as much
  goose: z.boolean().default(false), // the goose drops by
  cast: z.array(personSchema).max(12).default([]),
  crowd: z.number().int().min(0).max(14).default(0), // people in the background
  cuts: z.array(shotSchema).max(16).default([]), // "shots" is the name of the camera's close-ups on any scene
};
