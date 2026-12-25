// Two briefs to paste into a chatbot. In the first the author tells the story
// and makes the choices, and the chatbot does the legwork round them: teaching,
// checking, tidying and building the file. The second lays out a script that is
// already written. mend.ts reads what comes back; the example is checked by
// arcade-server/tests/studio.test.mjs.
import { WORDS_PER_SECOND } from "./script.ts";
import { looks } from "./table/looks.ts";
import { lookIds, groundIds, rideIds } from "./table/schema.ts";
import { folkIds, thingIds, things } from "./table/things.ts";
import { realmNames } from "./realms.ts";
import { tracks } from "./tracks.ts";

export const promptExample = {
  meta: { title: "Why Rome Ran Out of Money", aspectRatio: "16:9", score: "curious" },
  scenes: [
    { type: "dataCallout", durationInSeconds: 5, headline: "Silver in a Roman coin", metric: "1/20", sublabel: "by the year 270", score: "tense", narrationText: "In Rome you could be paid in silver coins that had almost no silver in them." },
    { type: "map", durationInSeconds: 6, headline: "What fed the city", pins: ["Rome", "Alexandria"], routes: [{ from: "Alexandria", to: "Rome", by: "ship", label: "Grain", when: "grain shipped" }], narrationText: "The city lived on grain shipped from Egypt, a month away across the sea." },
    { type: "map", durationInSeconds: 8, headline: "Too much to guard", empires: [{ name: "Roman Empire", years: [-100, 117] }], note: "all of it needs soldiers", noteWhen: "every border", narrationText: "In two hundred years Rome had wrapped itself around a whole sea, and every border needed soldiers who wanted to be paid." },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "evidenceCard", find: "silver denarius Nero", article: "Denarius", caption: "A silver denarius", narrationText: "To pay its soldiers, Rome put less silver in every coin.", note: "less silver!", noteWhen: "less silver" },
    { type: "dive", durationInSeconds: 9, screen: "tv", label: "CH 3", find: "Roman mint coins relief", narrationText: "Picture the mint, working day and night." },
    { type: "photos", durationInSeconds: 9, layout: "pile", items: [{ find: "Aurelian coin portrait", article: "Aurelian", when: "Aurelian" }, { find: "Aurelian Walls Rome", article: "Aurelian Walls", when: "wall around Rome" }, { find: "Palmyra ruins", article: "Palmyra", when: "Palmyra" }], narrationText: "So a new emperor called Aurelian put a wall around Rome, and then he looked east at a rich desert city called Palmyra." },
    { type: "dataCallout", durationInSeconds: 6, headline: "Silver in a coin", metric: "5%", sublabel: "by the year 270", chartType: "bar", chartPoints: [98, 50, 5], chartNames: ["64", "215", "270"], chartLabel: "Percent silver. Where the figures are from", score: "tense", narrationText: "In the end there was almost no silver left." },
    { type: "quote", durationInSeconds: 6, quote: "A real quotation, with *key words* starred", speaker: "Who said it", narrationText: "" },
    { type: "tabletop", durationInSeconds: 7, act: "stacks", unit: "", after: "coins", headline: "What a soldier cost", parts: [{ label: "Before", amount: 225 }, { label: "After", amount: 600, keep: true }], source: "Where the figures are from", narrationText: "A soldier who cost 225 coins before now cost 600 after." },
    { type: "tabletop", durationInSeconds: 8, act: "voyage", ride: "sailship", headline: "Grain for *a million*", parts: [{ label: "Alexandria", thing: "sack", note: "Loaded with wheat" }, { label: "Rome", keep: true }], source: "Where I know this from", narrationText: "All that time the grain ships from Alexandria kept Rome alive." },
    { type: "tabletop", durationInSeconds: 7, act: "clash", ground: "sand", headline: "Emesa, *272*", tips: "right", turnWhen: "met them", parts: [{ label: "Palmyra", who: "rider", note: "Horses in armor" }, { label: "Rome", who: "soldier" }], source: "Where I know this from", narrationText: "Then Palmyra took Egypt and its grain, so Rome marched into the desert and met them at Emesa." },
    { type: "battle", durationInSeconds: 24, headline: "The Battle of Emesa", opens: "Syria, 272", place: "Homs", field: ["river"], intro: "Queen Zenobia of Palmyra has taken a third of the empire, and the emperor Aurelian has come to take it back.", defends: "Palmyra", sides: [{ name: "Rome", note: "Mostly on foot" }, { name: "Palmyra", note: "Famous for horsemen in armor" }], units: [{ id: "legions", side: "Rome", kind: "foot", name: "Roman soldiers", where: "center" }, { id: "light", side: "Rome", kind: "horse", name: "Roman horsemen", where: "left" }, { id: "armored", side: "Palmyra", kind: "horse", name: "Armored horsemen", where: "right" }, { id: "archers", side: "Palmyra", kind: "foot", name: "Archers", where: "center" }], phases: [{ title: "The armored horsemen charge and chase the Roman horsemen off the field.", when: "chased the Roman", moves: [{ unit: "armored", does: "attacks", target: "light" }, { unit: "light", does: "flees" }] }, { title: "While they are away, the Roman foot soldiers march on the archers.", when: "walked straight", moves: [{ unit: "legions", does: "attacks", target: "archers" }] }, { title: "The archers break, and Zenobia escapes into the desert.", when: "fell apart", moves: [{ unit: "archers", does: "flees" }, { unit: "armored", does: "retreats" }] }], outcome: "Rome wins", outcomeNote: "Zenobia is caught on her way to Persia.", narrationText: "At first the horsemen in armor chased the Roman horsemen right off the field, but that left their archers alone, so the Roman soldiers walked straight at them, and Zenobia's army fell apart." },
    { type: "timeline", durationInSeconds: 7, headline: "The slide", events: [{ date: "64", label: "Nero cuts the silver" }, { date: "274", label: "Aurelian tries a reform" }], narrationText: "" },
    { type: "versus", durationInSeconds: 6, headline: "Same coin?", left: { label: "Before", value: "98%" }, right: { label: "After", value: "5%" }, narrationText: "" },
    { type: "credits", durationInSeconds: 6, people: [{ role: "Researched, written and told by", name: "" }], sources: ["A source we used"], narrationText: "" },
  ],
};

// The same for a video about money: things on a table that move with the words.
export const moneyExample = {
  meta: { title: "Who Gets Your Fifteen Dollars", aspectRatio: "16:9", score: "curious", table: "toys" },
  scenes: [
    { type: "tabletop", durationInSeconds: 5, act: "show", thing: "burger", headline: "The restaurant keeps", number: "$1.50", invented: true, narrationText: "You pay fifteen dollars for this burger, and the restaurant keeps a dollar fifty, so who gets the rest of your money?" },
    { type: "tabletop", durationInSeconds: 11, act: "split", thing: "burger", headline: "Where $15 *goes*", parts: [{ label: "Ingredients", amount: 4.5 }, { label: "Labor", amount: 4.5 }, { label: "Rent", amount: 2.1, note: "Rent and power", when: "the rent" }, { label: "Everything else", amount: 2.4 }, { label: "Profit", amount: 1.5, keep: true }], invented: true, narrationText: "The ingredients take a slice, the labor takes one just as big, then the rent, then everything else, and what is left is profit." },
    { type: "tabletop", durationInSeconds: 8, act: "pass", thing: "sack", headline: "From field to fryer", parts: [{ label: "Farmer", amount: 1 }, { label: "Factory", amount: 2 }, { label: "Truck", amount: 2.5 }, { label: "Restaurant", amount: 6, keep: true }], invented: true, narrationText: "A farmer sells the potatoes to a factory, a truck drives them here, and the restaurant turns them into fries." },
    { type: "tabletop", durationInSeconds: 8, act: "price", thing: "eggs", headline: "Then eggs *jumped*", from: 2, to: 4, turnWhen: "price doubled", source: "Where the figures are from", score: "tense", narrationText: "Then came a bad winter for chickens, and the price doubled." },
    { type: "tabletop", durationInSeconds: 9, act: "crowd", thing: "burger", headline: "Same grill, bigger crowd", goods: 5, buyers: 5, buyersThen: 14, from: 15, to: 18, turnWhen: "whole office", parts: [{ label: "burgers" }, { label: "hungry people" }], invented: true, narrationText: "The grill makes five at a time, so what happens when the whole office walks in?" },
    { type: "tabletop", durationInSeconds: 7, act: "scale", headline: "Every yes is a *no*", parts: [{ label: "Lunch out", amount: 15, thing: "burger" }, { label: "Lunch from home", amount: 5, thing: "bread" }], turnWhen: "ten dollars more", invented: true, narrationText: "Lunch out costs ten dollars more than lunch from home." },
    { type: "tabletop", durationInSeconds: 7, act: "stacks", headline: "Pay for one hour", parts: [{ label: "2004", amount: 9, thing: "clock" }, { label: "2024", amount: 15, thing: "clock", keep: true }], source: "Where the figures are from", narrationText: "In 2004 this hour paid nine dollars, and in 2024 it paid fifteen.", layers: [{ kind: "text", font: "hand", text: "is it more?", x: 0.2, y: 0.4, w: 0.24, size: 0.07, rotation: -4, fill: "tape", enter: "stamp", when: "it paid fifteen" }] },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "fullBleed", find: "restaurant kitchen cook grill", caption: "", narrationText: "Somebody still has to stand at that grill." },
    { type: "credits", durationInSeconds: 6, people: [{ role: "Researched, written and told by", name: "" }], sources: ["A source we used"], narrationText: "" },
  ],
};

// What a video of so many minutes asks for: how many words to say, how many
// ideas it can hold, and how long a chapter is worth reading first. The chapter
// is several times the script, because the best part of a script is what was
// left out of it.
export function planFor(minutes: number) {
  const seconds = Math.round(minutes * 60), round = (n: number, to: number) => Math.round(n / to) * to;
  return {
    length: seconds < 120 ? `${seconds} seconds` : `${Math.round(minutes * 10) / 10} minutes`,
    words: round(seconds * WORDS_PER_SECOND, 10),
    ideas: Math.min(6, Math.max(1, Math.round(seconds / 75))),
    chapter: Math.min(4000, Math.max(1000, round(seconds * WORDS_PER_SECOND * 3, 100))),
  };
}

// Things on a table, for a chatbot that has never seen them.
const tableRules = `- A tabletop scene shows real things on a table, in 3D, and they move. Each one does a single act:
  show: one "thing", with "number" set large beside it. Good for an opening.
  split: a whole "thing" is cut into "parts" [{"label","amount"}] and each part is carried off by a little person. The app cuts every slice to its true share, so the amounts must add up to the whole. Use 2 to 6 parts.
  stacks: a pile for each part, as high as its amount. Use it for before and after, or for countries, years or jobs side by side. A part can have its own "thing".
  price: one "thing" and a pile of money that goes "from" one price "to" another.
  pass: a "thing" goes from person to person. Each part is a person, and amount is the price when it reaches them. Use 2 to 6.
  crowd: "goods" things on a shelf (up to 12) and "buyers" in front of it (up to 20). Say what changes with "goodsThen", "buyersThen", or "from" and "to" for the price. parts holds the two labels, first for the things and then for the people.
  scale: two parts, each with a "thing", on a scale that tips towards the larger amount. For a choice that is not about numbers leave amount out and set "tips" to left, right or even.
  voyage: a ship or a caravan travels over a raised map from stop to stop. Each part is a stop: "label" is a city or port, "note" a few words about what happens there, and "thing" what is taken aboard there. The app finds the way and keeps ships on the water, so leave places in between out unless my story stops there. For a small or old place add "coords":[lon,lat]. "ride" is ${rideIds.filter((r) => r !== "auto").join(", ")}, or left out. Use 2 to 6 stops.
  clash: two sides march in and collide. parts holds exactly two sides, each with "label", "who" and a "note" of a few words. amount is how many there were, only when my script says so. "thing":"horse" puts a side on horseback. "ground" is ${groundIds.join(", ")}, and in wall the second side defends. "tips" is who wins: left, right or even. "turnWhen" is the words at which they collide. Use it for one moment. A battle told step by step is a battle scene.
  The table is made of toys, so never use it for slavery, massacres, genocide, famine or other suffering, and never show people as cargo. Tell those with a map, a document, a photograph or somebody's own words.
  thing is one of: ${thingIds.map((id) => (things[id].name.toLowerCase() === id ? id : `${id} (${things[id].name.toLowerCase()})`)).join(", ")}. Choose the nearest one. When nothing here is close and the thing matters to my story, ask me to take a photo of it: the app turns a photo into a solid thing. Put the nearest one in the file and remind me which scene to swap it in. "who" can be set on a part: ${folkIds.join(", ")}. Left out, it follows from the label.
  "keep":true marks the one part the story is about. "note" is a few words shown under its number. "unit" goes before a number and is $ unless you change it. "after" goes behind it, such as %, hours or million.
  A part appears when its label is said, so use words from that scene's narrationText as labels, or give the part a "when", and a stop is reached as it is named. "turnWhen" is the words at which the price moves, the crowd grows, the scale tips or the two sides collide.
  Every number needs "source" with where it is from, or "invented":true when I made it up as an example. The app then writes that on the picture. Never make up a number yourself.
- The look of all tabletop scenes is "table" in meta: ${lookIds.map((id) => `${id} (${looks[id].about.toLowerCase()})`).join(", ")}.`;

// How a storyboard is written, for either brief. One scene to a line.
type Example = { meta: object; scenes: object[] };
const formatOf = (example: Example) => `{"meta":${JSON.stringify(example.meta)},
"scenes":[
${example.scenes.map((s) => JSON.stringify(s)).join(",\n")}
]}

Rules for the file:
- Titles, headlines and labels must be short phrases taken from my script. Use only facts, figures and quotations that are in it.
- Anything on screen that is a sentence (a battle's intro, phase titles and outcomeNote, a subtitle) is one sentence that flows. Never write a sentence followed by a short punchy one: write "They attack the walls twice and are pushed back both times", not "They attack the walls. Twice they are pushed back."
- Never open on a title scene, and never show the name of the film first. The first scene is the strangest thing in the story with its picture already there: somebody or something moving on a map, a battle, a real picture or a number, and at most 14 spoken words. Use a title scene only for a new chapter in a film longer than 4 minutes. Use one scene for each thought, usually one or two sentences. Never use the same scene type three times in a row, except tabletop, where the act has to change each time.
- durationInSeconds is the number of words divided by 2.6, plus a second. The app corrects it when a voice is recorded.
- Never write coordinates, zoom levels or positions. Give names, and the app finds the places, frames the picture and moves the camera.
- MAPS. A map scene has any of these, and each appears as its name is said:
  "pins":["Venice","Constantinople"]. Use the name people use for a real town or city today; the app knows every one with 15,000 people. Only for a village, a battlefield or a forgotten place add it once to meta: "places":{"Karakorum":[102.8,47.2]} as [longitude, latitude].
  "routes":[{"from":"Lisbon","to":"Calicut","via":["Mombasa"],"by":"ship","label":"Vasco da Gama"}]. by is ship, land, train, plane or army. A ship finds its own way round the coast, so put in via only places where the story stops.
  "empires":[{"name":"Ottoman Empire","years":[1300,1400,1481]}] draws the empire and lets it grow or shrink from year to year. Years before 1 CE are negative. The app knows the rough land of: ${realmNames.filter((n) => !/^(roman republic|anatolia|mesopotamia|gaul|iberia|the levant|balkans|scandinavia|central asia|korea|north africa|indochina|arabia)$/.test(n)).join(", ")}. For any other state write "areas":[{"label":"Republic of Venice","year":1450,"lands":["Veneto, Italy","Crete, Greece"],"steps":[{"year":1500,"add":["Cyprus"],"drop":[]}]}]. lands are today's countries, or provinces written "Virginia, United States of America". Show two rivals on one map when the story is about both. I check every border myself.
  "highlights":["Japan"] colours in countries of today.
  "fronts":[{"label":"Western Front","year":1914,"points":[[lon,lat],[lon,lat]],"steps":[{"year":1918,"points":[]}]}] is the one thing that needs coordinates. Use it only for a front line that is well known.
- PICTURES. Wherever a scene takes a picture write "find" with 2 to 5 plain search words for a real painting, photograph or object that is likely to be on Wikimedia Commons, such as "Mehmed II Bellini portrait". Name one thing that can be seen, by its real name when it has one, and never two choices with "or" between them. Beside it write "article": the exact title of the English Wikipedia article about that same thing, such as "Mehmed II". The app uses the picture at the top of that article, so choose the most exact article ("Fire lance" for an early gunpowder weapon, not "Song dynasty"), and leave article out when none is about the thing itself. The app credits the picture and shows it. caption must be true of that picture. caption is what the viewer reads under it, and can be "". Never write a link of your own.
- transition can be left out, or be auto, cut, fade, page, walk, wipe, push, zoom, paper, iris, static, film, burn, ink, flash, clock, blinds, curtain or glitch.
${tableRules}
- A dive shows a screen, zooms into it and plays a clip from inside. screen is tv, computer, cinema or painting. Use one at most twice, and make it 8 seconds or longer.
- A versus takes a layout: split, pair (two exhibits), scale (a balance that tips to the winner), bars (two numbers of the same thing, drawn in proportion), tape (a face-off with up to 5 rows, for example "rows":[{"label":"Soldiers","left":"2,100,000","right":"880,000"}], where label is what is compared, such as Soldiers or How you get in, and never the name of a side), myth (left is a thing people believe that is false and gets crossed out, right is what is true, so never use it for a good side and a bad side), reveal (then and now, two pictures) or accounts (two witnesses: label is who, value is where they stood, note is their real words from my script, and "verdict" is what my script says is certain).
- A document scene ({"type":"document","caption":"Find: the treaty of 1763","spots":[]}) shows a letter, treaty or front page that my script quotes. Leave spots empty: I mark the lines myself.
- BATTLES. A battle scene shows little soldiers on a model of the field, and it is told in words. You say what each unit does and the app lays out the field and moves everybody. See the example. Use it only for a battle my script describes step by step.
  "field" is what the ground has: wall, river, hill, wood, town, sea, road, marsh, desert or snow. A battle between ships has "field":["sea"]. "defends" is the side that stands on the hill or behind the wall.
  2 to 8 units. kind is foot, horse, guns, tanks, ships, planes or command. where is left, center, right or back, seen by that side itself. A unit of ships may have "vessel": galley, warship, steamer, junk, carrier or destroyer.
  2 to 6 phases, in the order in which my narration tells them. In each, "moves" says what units do: does is attacks, flanks, surrounds, fires, advances, retreats, flees, breaks through, arrives, holds or is destroyed, and target is another unit. A unit that is beaten must flee, retreat or be destroyed.
  Write for somebody who has never heard of the battle: intro is one sentence, each phase title is one plain sentence of at most 70 letters about one thing that happens, with no military words. Name units in plain words (Roman horsemen, not equites). dress is shields, muskets or modern. note is a few words such as About 50,000 soldiers.
- A question scene ({"type":"question","question":"","choices":[],"answer":""}) stops the class version of the video. Use one only where my script tells viewers to stop and think, with my words.
- effects (optional, any scene) sets the mood, for example ["embers","smoke"]. Choose from film, vhs, dust, snow, rain, embers, smoke, confetti, money, spotlight and shake.
- "note" is a few words written by hand beside the picture, stamped on as "noteWhen" is said: "note":"nobody leaves","noteWhen":"shut them inside". Use one on about every third scene, for the joke or the detail people will remember. It works on maps, pictures, documents, charts, quotes, dives and tables.
- Pins, labels, dates and sides appear as they are named, so give them words that are said in that scene.
- Name what the picture shows early in the scene. When the first place, line or thing is only named at the end of its sentence, viewers look at an empty map, so turn the sentence round.
- "when" (and noteWhen, turnWhen and hushWhen) is two to five words copied exactly from that scene's narrationText. The thing appears as they are said. Use it instead of guessing seconds.
- The camera can close in on a picture: "shots":[{"when":"words from this scene","x":0.5,"y":0.4,"zoom":1.5}] on a picture that has no note. Use it at most three times in the video.
- Music: "score" in meta is the mood it opens with, and "score" on a scene changes it from there on. The moods are ${Object.entries(tracks).map(([id, t]) => `${id} (${t.about.toLowerCase()})`).join(", ")}, or none. Change it two or three times. "hushWhen":"words from this scene" stops the music just before the one biggest line.
- A photos scene shows 2 to 5 pictures one after another, each as its "when" is said: {"type":"photos","layout":"pile","items":[{"find":"","article":"","caption":"","when":""}]}. layout is pile, board or reel. Use it instead of a framedClip wherever the words go past one thing, and always when the scene is longer than 8 seconds.
- End on a credits scene that lists the sources. Leave the name empty: I fill it in.`;
const format = formatOf(promptExample), moneyFormat = formatOf(moneyExample);

// How many moments are worth a real picture.
export const picturesFor = (minutes: number) => Math.min(10, Math.max(2, Math.round((minutes * 60) / 35)));

// The whole way from what the author knows to a file to paste.
export type Subject = "history" | "money";
export function partnerPrompt(topic: string, minutes = 3, subject: Subject = "history", know = ""): string {
  const money = subject === "money";
  const { length, words, ideas, chapter } = planFor(minutes), many = ideas === 1 ? "one main idea" : `${["two", "three", "four", "five", "six"][ideas - 2]} main ideas`, pictures = picturesFor(minutes);
  return `Work with me on ${money ? "a video that explains money and the economy through everyday things. It is about" : "a pop history video about"}: ${topic.trim() || "[write your topic here]"}
It will be ${length} long, which is about ${words} words when they are read aloud. That is room for ${many} and no more.

HOW WE WORK
I tell the story and make the choices. You do the legwork: you teach me what I am missing, check facts, ask good questions, tidy up what I say and build the file for my video editor.
There are five steps. Do one, then stop and wait for me. Start each one with its number and name, so I know where we are. Apart from the reading and the file, keep your messages short.
I will mostly talk with speech to text, the way I talk in my classroom. Expect no punctuation, run-on sentences, and names that were heard wrong. Work out what I meant, and ask only when it changes a fact.

STEP 1. WHAT I KNOW
Ask me to tell you everything I know or think I know about this, in any order, and what made me curious about it.${money ? " Ask where I have run into it in my own life or with my students." : ""} Ask nothing else.

STEP 2. FILL MY GAPS
Tell me in a few lines what I have right, what I have wrong and what I am missing. Then write one reading that closes those gaps. Do not teach me again what I already told you. Write up to ${chapter} words, and a lot fewer when my gaps are small.${chapter > 1500 ? " If it is longer than 1,200 words, send it in parts and wait for me to say go on." : ""}
${money ? `- Write it as a chapter in a great popular book about economics: follow one everyday thing and the people who touch it, so that each step causes the next. It is for a smart friend who has never taken a class in it. Explain every special word the first time, with an example from a kitchen, a shop or a paycheck.
- Show me who decides, what they are afraid of, what they give up, who gains and who pays. Tell me what most people get wrong about this and why the mistake is so easy to make. Say where economists disagree.
- Use real numbers with their year and place, and tell me what each one leaves out. Work every sum out in front of me, one step at a time, so that I can check it.` : `- Write it as a chapter in a great popular history book: a story in which each thing causes the next, for a smart friend who knows nothing about it. Explain every name and special word the first time.
- Tell me what people at the time wanted, feared and believed. Give me the details people remember: what things cost, what they looked and smelled like, who got rich and who paid for it. Include the people who are usually left out.`}
- Write in paragraphs that flow. Do not follow a sentence with a short punchy one for effect ("They attack the walls. Twice they are pushed back."), and do not write "it was not X, it was Y".
- Everything must be true. Never invent a scene, a thought, a quotation, a figure or a source. When a good story is probably a legend, say so.
- Put a number like [1] after every figure, quotation and surprising claim, and list those sources at the end. Check them on the web if you can. If you cannot, say that this is from memory and mark what I must look up.
End by telling me to say when I have read it.

STEP 3. I TELL THE STORY
Ask me to put the reading away and tell you the whole story out loud, start to finish, the way I would tell it to my class. My telling is the script, so do not write one for me or offer me an outline.
Afterwards, if I got a fact wrong or left out something the story cannot do without, ask me about it, in at most three questions, and let me say it in my own words.

STEP 4. MY CHOICES
Now ask me about the video. Ask one question at a time. For each one give me two or three real options that come from my own telling, labelled A, B and C, and say in one line which you would pick and why. I can answer with a letter, say something else, or say "you pick". Skip whatever I have already decided. Ask about:
1. The opening. Which strange or surprising thing that I said should come first?
2. The big moment. Which line should everything build to, so that the music stops for it?
3. What to cut or slow down on, if my telling is far from ${words} words.
4. The feeling, and where it changes. For example: starts funny, turns dark.
5. The jokes and notes. Which three or four things should be written by hand on the screen, stamped on it, or circled?
6. The last line. What should people still be thinking about afterwards?
${money ? `7. The thing. Which everyday thing should carry the story from beginning to end? It stands on a table in 3D and gets cut, stacked, weighed and passed around. Offer me things from my telling that are on the list under THE FILE.
8. The look. Ask me to choose: ${lookIds.map((id, i) => `${"ABCDEF"[i]}. ${looks[id].name} (${looks[id].about.toLowerCase()})`).join(", ")}.
9. How each idea moves. Take the main ideas of my telling one at a time. For each, offer me two ways to show it with the acts under THE FILE, described as what I would see: "the burger is cut and five people walk off with a slice" or "coins pile up while the crowd grows". Let me change it.
10. The numbers. List every number in my telling in one short table: the number, whether it is real or my own example, and the source if it is real. Check that shares add up to the whole. Ask me about any that are missing or do not add up.
Then the pictures and clips. The table does most of the showing, so pick only about ${Math.max(2, Math.round(pictures * 0.6))} moments where something real would hit harder, and send me one numbered list. Say for each whether I could film it myself on my phone. For each one: the words it goes with, what to look for (a real object, place, headline or photograph), and a search link` : `7. The things on the table. If my telling has a price, a share, a trade or a shortage in it, offer to show one or two of them with real things on a table (the tabletop acts under THE FILE), described as what I would see.
Then the pictures. Pick about ${pictures} moments in my telling where a real picture would do the most, and send me one numbered list. For each one: the words it goes with, what to look for (a real object, painting, photograph, document or map from the time), and a search link`} I can tap, in exactly this form with the search words filled in: https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=${money ? "supermarket+checkout+1970s" : "opium+clipper+painting"}
Tell me to open the picture I like and send you the link of its page, with its number. Tell me I can skip any of them. Never give me a link to a picture yourself unless you have opened it, because links that are made up look just like real ones. I choose every picture.

STEP 5. MY SCRIPT AND THE FILE
First show me the script as plain paragraphs, one for each scene, with the picture or idea for it in a few words. It is my telling, in my words and with my jokes. Take out the ums, false starts and repeats, fix what would trip me up when I read it aloud, use the order we chose and bring it to about ${words} words. Do not add facts, jokes or sentences of your own. If two parts need a joining sentence, put it in [square brackets] so that I can see it is yours. Under the script, list every fact, date, number and quotation that I should still check, and where.
Ask me what to change. When I say it is good, send the file: one JSON object in one code block, with nothing after it. If it is too long for one message, send it in parts, each one a whole JSON object with its own "scenes". Then tell me to copy it and paste it into Movy.

THE FILE
It looks like this:
${money ? moneyFormat : format}
- narrationText holds the script we agreed on, word for word and in order, divided among the scenes, without the square brackets.
- mediaUrl is a link that I sent you, copied exactly, in the scene for its moment. Never use any other link. A link takes the place of "find". Where I sent none, write "find" and the app looks for something, which I then check.
- Most pictures belong in a framedClip scene, whose frameStyle is evidenceCard, fullBleed, torn, polaroid or newspaper. The two sides of a versus and a quote can also take a mediaUrl.

${money ? `- At least half of the scenes are tabletop scenes, each with a different act from the one before. Put the rest between them: a title, my pictures and clips, a dataCallout, a quote or a question.
` : ""}
${know.trim() ? `I have done step 1 already. This is what I know, just as I said it:

${know.trim()}

Start with step 2.` : "Start with step 1."}`;
}

// The author's telling, handed over when the chatbot has reached step 3.
export const tellingMessage = (telling: string) => `STEP 3. This is me telling the whole story, just as I said it:

${telling.trim()}

Ask me what you must ask about the facts, then go on to step 4.`;
// The short way: one message out, one file back. The chatbot writes the script
// and directs it, and the author reads and changes it afterwards.
const kindsOf = (minutes: number) => { const n = Math.max(6, Math.round((minutes * 60) / 8.5)); return { scenes: n, maps: Math.max(2, Math.round(n * 0.28)), pictures: Math.max(2, Math.round(n * 0.28)) }; };
export function filmPrompt(topic: string, minutes = 4, subject: Subject = "history", know = ""): string {
  const money = subject === "money", { length, words, ideas } = planFor(minutes), { scenes, maps, pictures } = kindsOf(minutes);
  return `You are the writer and director of ${money ? "a video that explains money and the economy through everyday things" : "a pop history video"} about: ${topic.trim() || "[write your topic here]"}
It is ${length} long: about ${words} words read aloud, in about ${scenes} scenes, with ${ideas === 1 ? "one main idea" : `at most ${ideas} main ideas`}.
My app turns your answer into a finished animated video, so the last thing you send is a file for it. Do not ask me anything first.
${know.trim() ? `\nThis is what I already know and want in it, just as I said it. Use my way of telling it and my jokes, and put right what is wrong:\n${know.trim()}\n` : ""}
THE STORY
- Tell it the way the funniest teacher in the school would tell it to a friend who knows nothing about it. Use everyday words and contractions, and explain every name and special word the first time.
- Open on the strangest true thing in the story. In the first two scenes make the viewer ask a question that is only answered near the end.
- Each scene is the reason for the next one: "so" and "but", and hardly ever "and then".
- Be concrete. Give people wants and fears, and give things a price, a size, a smell or a number people can picture.
- End on a line that makes people see something of today differently.
- Write sentences that flow into each other. Never follow a sentence with a short punchy one for effect, never write "it was not X, it was Y", and leave out "little did they know", "buckle up", "changed everything" and "let that sink in".
- Everything must be true. Never invent a scene, a quotation, a figure or a source, and say so when a good story is probably a legend. Look it up on the web if you can.

THE PICTURES
Plan what we see before you write the file. Something has to move in every scene, and the picture has to change at least every 8 seconds, so no scene says more than 22 words. Only a battle may be longer.
${money ? `- At least half of the scenes are tabletop scenes, each with a different act from the one before it.
- About ${Math.max(1, Math.round(pictures * 0.6))} real pictures, and a map where the story crosses a border.` : `- About ${maps} maps. In at least one somebody or something travels, and in at least one an empire or a rival grows from year to year. Every map shows something the one before it did not.
- If the story has a battle or a siege in it, tell the most important one step by step in a battle scene of 3 to 5 phases.
- About ${pictures} scenes with real pictures, at least half of them photos scenes with several, and one or two tabletop scenes if there is a price, a trade or a voyage.`}
- The rest is a number or chart with its source, two sides compared, a real quotation or a short timeline.
- Change the music two or three times, and stop it with hushWhen before the biggest line.

YOUR ANSWER
First a short list called CHECK THESE: the facts, dates and numbers I should look up myself, and where.
Then the file: one JSON object in one code block. If it is too long for one message, stop after a whole scene, close the JSON, and send the rest as a second whole JSON object with its own "scenes" when I say go on. Each scene is on one line.

THE FILE
It looks like this example, which is about something else:
${money ? moneyFormat : format}
- narrationText is the script. All of the words that are spoken are in it, and nothing else.
- Most pictures belong in a framedClip scene, whose frameStyle is evidenceCard, fullBleed, torn, polaroid or newspaper. The two sides of a versus, a quote and the events of a timeline can also take a "find".
- Where these rules speak of my script, they mean the script you are writing.`;
}
// Said when the file came in two halves, or not at all.
export const goOnMessage = "Go on. Send the rest of the scenes as one whole JSON object with its own \"scenes\", in a code block.";

// Where pictures that anybody may use are kept.
export const pictureShelves = [
  ["Wikimedia Commons", "Paintings, photographs and maps", (w: string) => `https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=${w}`],
  ["Library of Congress", "American photographs and prints", (w: string) => `https://www.loc.gov/photos/?q=${w}`],
  ["The Met", "Objects and art, open access", (w: string) => `https://www.metmuseum.org/art/collection/search?q=${w}&showOnly=openAccess`],
  ["Smithsonian", "Things from the American past", (w: string) => `https://www.si.edu/search/collection-images?edan_q=${w}&edan_fq%5B0%5D=media_usage%3ACC0`],
] as const;

// Lays out a finished script. The words stay the author's.
export const layoutPrompt = (script: string, subject: Subject = "history") => `Turn my finished script into a storyboard for a video app. The script is mine: use my words exactly as they are.

Reply with one JSON object only, in this format:
${subject === "money" ? moneyFormat : format}
- narrationText must hold my script word for word, in order, divided among the scenes. Do not add, cut, correct or improve anything.
- mediaUrl is only ever a link that stands in my script. Everywhere else write "find".

My script:

${script.trim() || "[paste your script here]"}`;
