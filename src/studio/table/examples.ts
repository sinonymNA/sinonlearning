// Ready-made tabletop scenes to start from. The numbers are examples, and each
// picture says so until its owner puts in real ones.
import type { z } from "zod";
import type { tablePartSchema, tabletopFields } from "./schema.ts";

type Given = Partial<{ [K in keyof typeof tabletopFields]: z.input<(typeof tabletopFields)[K]> }> & { durationInSeconds: number };
type P = z.input<typeof tablePartSchema>;
const part = (label: string, amount: number, more: P = {}): P => ({ label, amount, ...more });
export const tableExamples: { id: string; name: string; about: string; scene: Given }[] = [
  { id: "burger", name: "Who gets a slice", about: "A price cut into its true shares", scene: { act: "split", thing: "burger", headline: "Where do your $15 *go?*", durationInSeconds: 9, parts: [part("Ingredients", 4.5), part("Labor", 4.5), part("Rent", 2.1), part("Other costs", 2.4), part("Profit", 1.5, { keep: true })] } },
  { id: "paycheck", name: "The paycheck", about: "What is taken before it reaches you", scene: { act: "split", thing: "paycheck", headline: "What is left of $1,000", durationInSeconds: 9, parts: [part("Federal tax", 120, { who: "official" }), part("Social Security", 62, { who: "banker" }), part("Health plan", 78, { who: "seller" }), part("You", 740, { keep: true, who: "worker" })] } },
  { id: "gas", name: "Then and now", about: "One price in three years", scene: { act: "stacks", headline: "A gallon of gas", durationInSeconds: 8, parts: [part("1990", 1.2, { thing: "gas" }), part("2005", 2.3, { thing: "gas" }), part("2022", 4, { thing: "gas", keep: true })] } },
  { id: "eggs", name: "A price jumps", about: "The pile grows in front of you", scene: { act: "price", thing: "eggs", headline: "Eggs *doubled*", from: 2, to: 4, durationInSeconds: 7 } },
  { id: "shirt", name: "Down the line", about: "What each pair of hands adds", scene: { act: "pass", thing: "shirt", headline: "How $1 of cotton becomes a $25 shirt", durationInSeconds: 11, parts: [part("Farmer", 1), part("Factory", 6), part("Shipping", 8), part("Store", 25, { keep: true })] } },
  { id: "tickets", name: "Everybody wants one", about: "The crowd doubles and the shelf does not", scene: { act: "crowd", thing: "ticket", headline: "Four tickets, *sixteen* fans", goods: 4, buyers: 8, buyersThen: 16, from: 50, to: 200, durationInSeconds: 9, parts: [part("for sale", 0), part("want one", 0)] } },
  { id: "choice", name: "The trade-off", about: "Two choices on a scale", scene: { act: "scale", headline: "One year, two choices", durationInSeconds: 8, parts: [part("College", 0, { thing: "book" }), part("A year of pay", 30000, { thing: "gold", keep: true })] } },
  { id: "number", name: "One thing, one number", about: "Something to open a video with", scene: { act: "show", thing: "burger", headline: "The restaurant keeps", number: "$1.50", durationInSeconds: 5 } },
  { id: "silver", name: "Silk for silver", about: "Trade along an old road", scene: { act: "pass", thing: "sack", headline: "A sack of pepper goes west", unit: "", after: "coins", durationInSeconds: 11, parts: [part("Grower", 1, { who: "farmer" }), part("Sailor", 5, { who: "driver" }), part("Sultan", 12, { who: "king" }), part("Venice", 30, { who: "seller", keep: true })] } },
];
