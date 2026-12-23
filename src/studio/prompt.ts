// Two briefs to paste into a chatbot. In the first the author tells the story
// and makes the choices, and the chatbot does the legwork round them: teaching,
// checking, tidying and building the file. The second lays out a script that is
// already written. mend.ts reads what comes back; the example is checked by
// arcade-server/tests/studio.test.mjs.
import { WORDS_PER_SECOND } from "./script.ts";
import { looks } from "./table/looks.ts";
import { lookIds, groundIds, rideIds } from "./table/schema.ts";
import { folkIds, thingIds, things } from "./table/things.ts";
import { tracks } from "./tracks.ts";

export const promptExample = {
  meta: { title: "Why Rome Ran Out of Money", aspectRatio: "16:9", score: "curious" },
  scenes: [
    { type: "title", durationInSeconds: 4, kicker: "Rome, 274", title: "The empire that *printed itself broke*", narrationText: "Long before Rome fell, its money was already dying." },
    { type: "map", durationInSeconds: 6, projection: "orthographic", focusCoords: [12.5, 41.9], zoom: 6, headline: "Rome", pins: [{ label: "Rome", coords: [12.5, 41.9] }], highlights: [{ country: "Italy" }], routes: [{ from: [31.2, 30], to: [12.5, 41.9], label: "Grain", traveller: "ship" }], narrationText: "The city lived on grain shipped from Egypt." },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "evidenceCard", mediaUrl: "THE LINK I GAVE YOU", mediaName: "Silver denarius", caption: "A silver denarius", narrationText: "To pay its soldiers, Rome put less silver in every coin.", layers: [{ kind: "text", font: "hand", text: "less silver!", x: 0.82, y: 0.2, w: 0.26, size: 0.07, rotation: -4, fill: "tape", enter: "stamp", when: "less silver" }] },
    { type: "dive", durationInSeconds: 9, screen: "tv", label: "CH 3", caption: "Find: newsreel of coins being minted", narrationText: "Picture the mint, working day and night." },
    { type: "dataCallout", durationInSeconds: 6, headline: "Silver in a coin", metric: "5%", sublabel: "by the year 270", chartType: "bar", chartPoints: [98, 50, 5], chartNames: ["64", "215", "270"], chartLabel: "Percent silver. Where the figures are from", score: "tense", narrationText: "In the end there was almost no silver left." },
    { type: "quote", durationInSeconds: 6, quote: "A real quotation, with *key words* starred", speaker: "Who said it", narrationText: "" },
    { type: "tabletop", durationInSeconds: 7, act: "stacks", unit: "", after: "coins", headline: "What a soldier cost", parts: [{ label: "Before", amount: 225 }, { label: "After", amount: 600, keep: true }], source: "Where the figures are from", narrationText: "A soldier who cost 225 coins before now cost 600 after." },
    { type: "tabletop", durationInSeconds: 8, act: "voyage", ride: "sailship", headline: "Grain for *a million*", parts: [{ label: "Alexandria", thing: "sack", note: "Loaded with wheat" }, { label: "Rome", keep: true }], source: "Where I know this from", narrationText: "All that time the grain ships from Alexandria kept Rome alive." },
    { type: "tabletop", durationInSeconds: 7, act: "clash", ground: "sand", headline: "Emesa, *272*", tips: "right", turnWhen: "met them", parts: [{ label: "Palmyra", who: "rider", note: "Horses in armor" }, { label: "Rome", who: "soldier" }], source: "Where I know this from", narrationText: "Then Palmyra took Egypt and its grain, so Rome marched into the desert and met them at Emesa." },
    { type: "timeline", durationInSeconds: 7, headline: "The slide", events: [{ date: "64", label: "Nero cuts the silver" }, { date: "274", label: "Aurelian tries a reform" }], narrationText: "" },
    { type: "versus", durationInSeconds: 6, headline: "Same coin?", left: { label: "Before", value: "98%" }, right: { label: "After", value: "5%" }, narrationText: "" },
    { type: "credits", durationInSeconds: 6, people: [{ role: "Researched, written and told by", name: "" }], sources: ["A source we used"], narrationText: "" },
  ],
};

// The same for a video about money: things on a table that move with the words.
export const moneyExample = {
  meta: { title: "Who Gets Your Fifteen Dollars", aspectRatio: "16:9", score: "curious", table: "toys" },
  scenes: [
    { type: "tabletop", durationInSeconds: 5, act: "show", thing: "burger", headline: "The restaurant keeps", number: "$1.50", invented: true, narrationText: "You pay fifteen dollars for this burger, and the restaurant keeps a dollar fifty." },
    { type: "title", durationInSeconds: 4, kicker: "One burger", title: "Who gets *your money?*", narrationText: "So who gets the rest of your money?" },
    { type: "tabletop", durationInSeconds: 11, act: "split", thing: "burger", headline: "Where $15 *goes*", parts: [{ label: "Ingredients", amount: 4.5 }, { label: "Labor", amount: 4.5 }, { label: "Rent", amount: 2.1, note: "Rent and power", when: "the rent" }, { label: "Everything else", amount: 2.4 }, { label: "Profit", amount: 1.5, keep: true }], invented: true, narrationText: "The ingredients take a slice, the labor takes one just as big, then the rent, then everything else, and what is left is profit." },
    { type: "tabletop", durationInSeconds: 8, act: "pass", thing: "sack", headline: "From field to fryer", parts: [{ label: "Farmer", amount: 1 }, { label: "Factory", amount: 2 }, { label: "Truck", amount: 2.5 }, { label: "Restaurant", amount: 6, keep: true }], invented: true, narrationText: "A farmer sells the potatoes to a factory, a truck drives them here, and the restaurant turns them into fries." },
    { type: "tabletop", durationInSeconds: 8, act: "price", thing: "eggs", headline: "Then eggs *jumped*", from: 2, to: 4, turnWhen: "price doubled", source: "Where the figures are from", score: "tense", narrationText: "Then came a bad winter for chickens, and the price doubled." },
    { type: "tabletop", durationInSeconds: 9, act: "crowd", thing: "burger", headline: "Same grill, bigger crowd", goods: 5, buyers: 5, buyersThen: 14, from: 15, to: 18, turnWhen: "whole office", parts: [{ label: "burgers" }, { label: "hungry people" }], invented: true, narrationText: "The grill makes five at a time, so what happens when the whole office walks in?" },
    { type: "tabletop", durationInSeconds: 7, act: "scale", headline: "Every yes is a *no*", parts: [{ label: "Lunch out", amount: 15, thing: "burger" }, { label: "Lunch from home", amount: 5, thing: "bread" }], turnWhen: "ten dollars more", invented: true, narrationText: "Lunch out costs ten dollars more than lunch from home." },
    { type: "tabletop", durationInSeconds: 7, act: "stacks", headline: "Pay for one hour", parts: [{ label: "2004", amount: 9, thing: "clock" }, { label: "2024", amount: 15, thing: "clock", keep: true }], source: "Where the figures are from", narrationText: "In 2004 this hour paid nine dollars, and in 2024 it paid fifteen.", layers: [{ kind: "text", font: "hand", text: "is it more?", x: 0.2, y: 0.4, w: 0.24, size: 0.07, rotation: -4, fill: "tape", enter: "stamp", when: "it paid fifteen" }] },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "fullBleed", mediaUrl: "THE LINK I GAVE YOU", mediaName: "Kitchen at night", caption: "Find: my own clip of the kitchen", narrationText: "Somebody still has to stand at that grill." },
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
- Open on a title scene with one line of at most 12 words. After that use one scene for each thought, usually one or two sentences. Never use the same scene type three times in a row, except tabletop, where the act has to change each time.
- durationInSeconds is the number of words divided by 2.6, plus a second. The app corrects it when a voice is recorded.
- Coordinates are [longitude, latitude]. highlights use modern country names.
- transition can be left out, or be auto, cut, fade, page, walk, wipe, push, zoom, paper, iris, static, film, burn, ink, flash, clock, blinds, curtain or glitch.
${tableRules}
- A dive shows a screen, zooms into it and plays a clip from inside. screen is tv, computer, cinema or painting. Use one at most twice, and make it 8 seconds or longer.
- A versus takes a layout: split, pair (two exhibits), scale (a balance that tips to the winner), bars (two numbers of the same thing, drawn in proportion), tape (a face-off with up to 5 rows, for example "rows":[{"label":"Soldiers","left":"2,100,000","right":"880,000"}]), myth (left is what people say, right is what is true), reveal (then and now, two pictures) or accounts (two witnesses: label is who, value is where they stood, note is their real words from my script, and "verdict" is what my script says is certain).
- A document scene ({"type":"document","caption":"Find: the treaty of 1763","spots":[]}) shows a letter, treaty or front page that my script quotes. Leave spots empty: I mark the lines myself.
- On a map, an army is a route with "style":"army".
- A map can show who held what, only where my script says so. "areas":[{"label":"Mongol Empire","year":1206,"lands":["Mongolia"],"steps":[{"year":1279,"add":["China"],"drop":[]}]}] with "camera":"follow". lands are today's countries, or provinces written "Virginia, United States of America". Years before 1 CE are negative. I check every border myself.
- On a map, a place the story stops at goes in "via":[[lon,lat]] of a route; add "smooth":true when they are only bends in a sea route. A front line is "fronts":[{"label":"Western Front","year":1914,"points":[[lon,lat],[lon,lat]],"steps":[{"year":1918,"points":[]}]}], only where my script says it ran.
- A battle scene ({"type":"battle","headline":"","opens":"where and when","intro":"who is fighting and why","dress":"shields","sides":[{"name":"","note":""},{"name":"","note":""}],"outcome":"who won","outcomeNote":"what it cost or changed","units":[{"id":"u1","side":0,"kind":"foot","name":"","x":0.5,"y":0.7,"angle":0}],"phases":[{"time":"","title":"","moves":[{"unit":"u1","x":0.5,"y":0.5,"status":"fights"}],"focus":[]}]}) shows a battlefield from above. x and y run from 0 to 1, angle 0 faces up the screen, kind is foot, horse, guns, tanks, ships, planes or command, status is stands, fights, breaks or gone. Use it only for a battle my script describes step by step, and only with the units and phases it names. I place everything myself afterwards. Write for somebody who has never heard of the battle: intro is one sentence, each phase title is one plain sentence of at most 70 letters about one thing that happens, with no military words, and focus lists only the units in that sentence. Name units in plain words (Roman horsemen, not equites). dress is shields, muskets or modern. A unit of ships may have "vessel": galley, warship, steamer, junk or carrier. note is a few words such as About 50,000 soldiers.
- A question scene ({"type":"question","question":"","choices":[],"answer":""}) stops the class version of the video. Use one only where my script tells viewers to stop and think, with my words.
- effects (optional, any scene) sets the mood, for example ["embers","smoke"]. Choose from film, vhs, dust, snow, rain, embers, smoke, confetti, money, spotlight and shake.
- Notes and marks go on top of any scene, in "layers". Use them on about every second scene and never more than three on one. x and y are the centre, from 0 to 1 across and down; w is the width. The bottom tenth belongs to the captions. Next to a picture, keep notes near an upper corner (x 0.17 or 0.83, y 0.2). On a dataCallout put them at x 0.24, y 0.8, off the chart.
  A note: {"kind":"text","font":"hand","text":"a few words","x":0.83,"y":0.2,"w":0.26,"size":0.07,"fill":"tape","enter":"stamp","when":"words from this scene"}. fill is none, label, highlight, tape or outline. enter is stamp, type, pop, fade, up, left, right or bounce.
  A mark: {"kind":"mark","shape":"arrow","x":0.5,"y":0.4,"w":0.12,"when":"words from this scene"}. shape is circle, underline, arrow, cross or box. Use one only where you know what is under it.
  A cut-out or second picture: {"kind":"image","mediaUrl":"","mediaName":"what it is","x":0.8,"y":0.45,"w":0.25,"style":"print","when":"words from this scene"}. style is print, polaroid, torn, frame or circle.
- Pins, labels, dates and sides appear as they are named, so give them words that are said in that scene.
- "when" is two to five words copied exactly from that scene's narrationText. The thing appears as they are said. Use it instead of guessing seconds. A note can leave again with "until", written the same way.
- The camera can close in on a picture: "shots":[{"when":"words from this scene","x":0.5,"y":0.4,"zoom":1.5}] on a scene that has no notes or marks. Use it at most three times in the video.
- Music: "score" in meta is the mood it opens with, and "score" on a scene changes it from there on. The moods are ${Object.entries(tracks).map(([id, t]) => `${id} (${t.about.toLowerCase()})`).join(", ")}, or none. Change it two or three times. "hushWhen":"words from this scene" stops the music just before the one biggest line.
- A photos scene shows several pictures of one thing: {"type":"photos","layout":"pile","items":[{"mediaUrl":"","caption":""}]}. layout is pile, board or reel.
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
Ask me what to change. When I say it is good, send the file: one JSON object in one code block, with nothing after it. If it is too long for one message, send it in parts, each one a whole JSON object with its own "scenes". Then tell me to copy it and paste it into my studio under Build.

THE FILE
It looks like this:
${money ? moneyFormat : format}
- narrationText holds the script we agreed on, word for word and in order, divided among the scenes, without the square brackets.
- mediaUrl is a link that I sent you, copied exactly, in the scene for its moment. Never use any other link. Where I sent none, use "" and write "Find: " and what to look for in caption. The app fetches the pictures and credits them, and it keeps the notes out of the video.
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
- mediaUrl is only ever a link that stands in my script. Everywhere else use "" and write "Find: " and the picture or clip to look for in caption. The app keeps these notes out of the video.

My script:

${script.trim() || "[paste your script here]"}`;
