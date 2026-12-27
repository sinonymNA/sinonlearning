// A tabletop scene: real things on a table that are cut up, stacked, handed on,
// weighed and fought over. What it says is numbers and names; how it moves is
// worked out in acts.ts, and how it looks is a coat of paint (looks.ts).
import { z } from "zod";
import { poses } from "../host.ts";
import { MOST, ownSchema } from "./own.ts";
import { folkIds, thingIds } from "./things.ts";

export const acts = ["show", "split", "stacks", "price", "pass", "crowd", "scale", "voyage", "clash"] as const;
export type Act = (typeof acts)[number];
export const lookIds = ["toys", "clay", "studio", "banknote", "collage", "comic"] as const;
export type LookId = (typeof lookIds)[number];

const count = (max: number) => z.number().int().min(0).max(max);
export const rideIds = ["auto", "sailship", "junk", "steamship", "ship", "camel", "wagon", "horse", "train"] as const;
export type TableRide = (typeof rideIds)[number];
export const groundIds = ["field", "sand", "snow", "sea", "wall"] as const;
export type TableGround = (typeof groundIds)[number];

const aThing = z.union([z.enum(thingIds), ownSchema.shape.id]);
export const tablePartSchema = z.object({
  label: z.string().default(""),
  amount: z.number().min(0).max(1e13).default(0),
  who: z.enum(folkIds).optional(), // who stands there; left out, it follows from the label
  thing: aThing.optional(), // what lies there; for a side in a fight its kind of ship, or a horse to ride
  note: z.string().default(""), // a few words under the number
  keep: z.boolean().default(false), // the share, stack or stop the story is about
  coords: z.tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)]).optional(), // where a stop is; left out, it is looked up by its name
  at: z.number().min(0).optional(),
});
export const tabletopFields = {
  act: z.enum(acts).default("show"),
  look: z.enum(["auto", ...lookIds]).default("auto"), // auto: the look of the whole video
  thing: aThing.default("coin"),
  own: z.array(ownSchema).max(MOST).default([]), // the author's own things that stand in this scene
  headline: z.string().default(""),
  number: z.string().default(""), // set large, when a thing is shown
  unit: z.string().default("$"),
  after: z.string().default(""), // what follows a number: %, hours, million
  parts: z.array(tablePartSchema).max(8).default([]),
  from: z.number().min(0).max(1e13).optional(), // a price, before and after
  to: z.number().min(0).max(1e13).optional(),
  goods: count(12).default(4), goodsThen: count(12).optional(),
  buyers: count(20).default(8), buyersThen: count(20).optional(),
  tips: z.enum(["auto", "left", "right", "even"]).default("auto"),
  ride: z.enum(rideIds).default("auto"), // what makes the journey; auto: a ship at sea and a camel on land
  ground: z.enum(groundIds).default("field"), // where two sides meet
  turnAt: z.number().min(0).optional(), // when the price moves, the crowd grows or the scale tips
  you: z.enum(["auto", "left", "right", "off"]).default("auto"), // which side the author stands on, if they are in the film
  pose: z.enum(["auto", ...poses]).default("auto"), // auto: it reacts to what happens on the table
  invented: z.boolean().default(false), // the numbers are an example and the picture says so
  source: z.string().default(""),
};
