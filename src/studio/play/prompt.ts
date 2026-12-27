// What goes out to a chatbot for a story with characters, and what goes out
// again with the picture of every shot. The chatbot writes plain lines; the
// acting, the camera and the places are Movy's own work, so a small and free
// chatbot is enough. The story itself is asked for much more strictly.
import type { Storyboard } from "../schema.ts";
import { PACE } from "./script.ts";
import type { Tone } from "./tone.ts";
import type { PlayShot } from "./schema.ts";

export const storyShapes = {
  auto: { name: "Whatever fits", about: "The chatbot picks the shape", ask: "" },
  rule: { name: "In this town", about: "One strange rule, and somebody who runs into it", ask: `Shape: one strange but true rule. The first line says it as if it were normal, and it begins with the words "In this town," (or city, or country, or on this island). Then somebody ordinary runs into it, it gets worse for them step by step, and the last lines give the reason for the rule. The reason is the lesson.` },
  you: { name: "You are", about: "A day in somebody’s life, told to you", ask: `Shape: the viewer is the main character ("You are a ... in ..., and today ..."). Begin at the worst moment of their day, not in the morning. Every step costs them something they can count. The end shows why the system worked like that.` },
  inside: { name: "What really happened", about: "A thing everybody knows, seen from inside", ask: `Shape: a thing everybody has heard of, seen by the people it happened to. Open in the middle of the moment, go back only one step to say why, then follow what happened next until it reaches the viewer's own life.` },
  follow: { name: "Follow the thing", about: "One coin, one shirt, one letter, from hand to hand", ask: `Shape: follow one thing from hand to hand. Each new owner wants something from it and changes what it is worth. It ends with somebody the viewer did not expect, and that shows how the whole system works.` },
  lesson: { name: "Class lesson", about: "A longer story that teaches one idea, with chapters and questions", ask: "" },
} as const;
export type StoryShape = keyof typeof storyShapes;

export type Told = { title: string; first: string; places: string[] };
export const wordsFor = (minutes: number) => Math.round((minutes * 60 * PACE * 0.92) / 5) * 5;

export const storyExample = `TITLE: The Island With Money Too Big to Move

CAST
Falu = old island chief, gray beard, orange wrap robe, "owns one (1) rock"
Tamag = young fisherman, green shirt, straw hat, "has to carry it"

PLACE: village on Yap island, 1880, morning
SAY: On this island, you could buy a house with a rock you never even touch.
- Falu points at a giant stone | wide
- Tamag is shocked | close
- a giant stone falls from the sky on Tamag
SAY: The money here is a stone disk, and the big ones weigh as much as a car, so good luck with a wallet.
- Tamag pushes a giant stone, looks tired | low
- the giant stone | BIG: 2,000 pounds
PLACE: ship at sea, 1880, storm
SAY: One day a crew was bringing a new one home, and it fell to the bottom of the sea.
- Tamag carries a giant stone, looks scared
- Tamag falls | high
- Falu is shocked | close
PLACE: village on Yap island, 1880, day
SAY: But everybody just agreed that it still counted, so the family stayed rich with a rock that fish were living on.
- Falu shrugs | close
- it rains fish
- Falu shakes hands with Tamag
SAY: Nobody has to see it or touch it, as long as the whole island remembers whose it is.
- the crowd cheers | wide
- Tamag laughs | close
SAY: And the number in your bank account works exactly the same way, except that your rock is a computer.
- Tamag shows Falu a phone
- Falu is shocked | close
- Tamag laughs

SOURCES:
- Stone money of Yap, in museum and radio stories about the sunken stone
CHECK THESE:
- the weight of the biggest stones, because books give different numbers
- Falu and Tamag are made up and stand for the people of Yap`;

// Words for things Movy can really draw (tested), so the chatbot reaches for these first.
const HELD = "letter, map, book, coins, a bill, ticket, card, box, sack, bag, basket, bread, plate, teacup, bottle, vase, flower, cloth, hat, shirt, shoe, jewel, crown, trophy, picture, key, rope, hammer, shovel, broom, stick, brick, wheel, giant stone, sword, musket, torch, lantern, flag, sign, phone, laptop, camera, microphone, tape recorder, roll of tape, flashlight, clock, gift, fish, car, truck, horse, train, chest";
// How a shot is written, the same for a short story and for a lesson.
const howLines = (tone: Tone) => `HOW THE LINES WORK
- CAST: 2 to 4 people, one line each: name = age, job, then clothes and hair with colors. Everybody looks clearly different. For real people say how they really looked, such as "Black man" or "white man". End the line with a joke in quotes, at most 6 words, that is shown on their name card: "about to regret everything".
- PLACE: what kind of place, in which town and country, year, time of day. Kinds: street, market, harbor, ship, palace, home, school, office, shop, factory, farm, field, forest, desert, mine, prison, court, temple, bank, camp. Add rain, snow or fog if it was so. Change the place 2 to 4 times.
- SAY: what the narrator says. One sentence, two at most, 8 to 18 words.
- Under every SAY line come 3 lines that begin with "- ". Each one is one shot of a second or two: who does what, to whom, with what. Use names and simple verbs people can act out: teaches, whispers, gives, steals, hides, runs in, opens the door, grabs a phone, raises his hands, reads, counts, writes, points at, refuses, bows, kneels, hammers, carries, drops, throws, falls, shakes hands, grabs, chases, laughs, cries, is shocked, is scared, is angry.
- ${tone === "wild" ? "At least one shot under every second SAY line" : "Two or three shots in the whole video, at the moments that matter most, and never two in a row,"} ${tone === "wild" ? "is a cartoon" : "are a cartoon"} that shows the idea as something impossible: "a giant letter falls on James" (he goes flat), "coins rain from the sky", "James is launched into the sky", "Wen grows huge", "Wen shrinks", "James spins around", "James is squashed". Big means power or a high price, small means losing it, rain means far too much of something. Never in a line where somebody dies.
- Every shot line begins with who does something. Things that can be held or looked at: ${HELD}. People can also open, close or tape a door. Point at anything else.
- Show what the words mean, not only somebody talking. The first shot of the video already has something going on.
- After a shot you may add | and one of: close, wide, low, high, top. Or | BIG: a number or up to three words, at most three times in the video. Something said out loud goes in quotes and has at most 5 words: Wen points, "Out!"
- A goose in yellow boots walks through some shots by itself. Do not write it and do not explain it.
- When somebody travels far, use one line in place of shots: MAP: London to Guangzhou by ship. At most once or twice.`;
export function storyPrompt(topic: string, minutes: number, shape: StoryShape = "auto", know = "", told: Told[] = [], tone: Tone = "fun"): string {
  if (shape === "lesson") return lessonPrompt(topic, minutes, know, told, tone);
  const words = wordsFor(minutes), says = Math.max(5, Math.round(words / 13)), first = told.slice(0, 6);
  return `Write a short, strange, funny and completely true story for a 3D animated video about: ${topic.trim() || "[write your topic here]"}
My app acts it out with little 3D characters from the plain lines you write. It is about ${Math.round(minutes * 60)} seconds long: ${words - 10} to ${words + 10} spoken words, in ${says - 1} to ${says + 2} SAY lines.

We do this in two messages.
YOUR FIRST MESSAGE: find the five strangest true stories in this topic and give me a list, numbered 1 to 5, the best one first. Each is two short lines: the opening line of the video, then what the twist is and how sure you are that it is true. Then ask "Which number?" and stop. Do not write the script yet.
YOUR SECOND MESSAGE: when I answer with a number, write that one as the finished script and nothing else. If I answer in words, do what I say.
${know.trim() ? `\nThis is what I already know and want in it, in my own way of telling it. Put right what is wrong:\n${know.trim()}\n` : ""}
WHAT MAKES A GOOD STORY
- It is the strangest true thing about the topic: a rule, a price, a mistake or a punishment that sounds made up. The five differ from each other, and each opens with a line a 14-year-old would stop scrolling for.
- The first SAY line drops us into the middle of it, in at most 14 words. No greeting, no title, no "did you know", no date first.
${storyShapes[shape].ask ? `- ${storyShapes[shape].ask}\n` : `- Pick the shape that fits: one strange rule and somebody who runs into it, "You are ..." through one bad day, a famous moment seen from inside, or one thing followed from hand to hand.\n`}- One main character with a name wants one simple thing. Everything that happens is because of what happened before: "so" and "but", never "and then".
- About one third in, a "but" makes it worse. Put one number in it that people can picture.
- The last two lines give the reason behind it all. That reason is what I am teaching, so it has to be the surprise and not a moral at the end. If the last line makes people want to hear the first line again, even better.
${tone === "wild" ? `- It moves like the craziest video in their feed. Something new and ridiculous happens in every line, each worse than the last.\n` : `- It is funny because it is true and strange, not because it is loud. Two or three moments in the whole video are really ridiculous, and the lines between them let people follow the idea.\n`}- The narrator stays completely calm about all of it, as if it were normal. Compare old things with something from a student's own life ("that is like your phone costing a house").
- The craziness is in the pictures and the comparisons. The facts stay exactly right, and a comparison has to help them understand the idea.
- It has to be fine to show in class: no swearing, nothing sexual, no drugs or drinking as a joke, no gore, no slurs, no jokes about anybody's looks, religion, race or country, no real person alive today. Where somebody dies or is badly hurt, that line is told straight, without a joke, and so is the name card of anybody who dies.
- Speak like a funny teacher talking to one friend: short everyday words, contractions, no jargon. At most one slang word in the whole video. A new word is explained where it stands. Sentences flow into each other. Never write a sentence and then a short punchy one for effect, never "it was not X, it was Y", never "little did they know".
- Everything is true. Real people keep their real names, and an ordinary person you made up to stand for many is called by a job ("a merchant"), or gets a first name and goes on the CHECK list. Never invent a quotation, a law or a number.
- Never make light of slavery, massacres, genocide or famine. If the topic is one of these, say so and stop.
${first.length ? `\nMy last videos, so make this one different from them, ${shape === "rule" ? "with another rule and other places" : "with another kind of opening and other places"}:\n${first.map((t) => `- ${t.title}. It opened with "${t.first}" and was set in: ${t.places.join(", ")}.`).join("\n")}\n` : ""}
WRITE THE SCRIPT LIKE THIS (an example about something else)

${storyExample}

${howLines(tone)}
- Before the twist, one line for my class version only: PAUSE: a question they can guess at.
- At the end: SOURCES: with where each fact can be found, then CHECK THESE: with every date, number, name and made-up character I should look up.

Now send your first message: the five stories and "Which number?". After my answer, send only the finished script, from TITLE to CHECK THESE, without the rules above. No comments, no table, no code.`;
}

// A lesson is a longer story with one idea in it. It is asked for back to
// front: first what the class has to be able to explain, then the story.
export const lessonWords = (minutes: number) => Math.round((minutes * 60 * PACE * 0.72) / 10) * 10; // the rest is time to think
const lessonLines = `CHAPTER: The Day the Money Ran Out
PLACE: street outside a bank in New York, 1907, day
SAY: Rosa thinks her money is sitting in the bank with her name on it, but the bank has lent most of it out.
- Rosa gives a bag of coins to a banker
- the banker gives money to a man in a bowler hat
SAY: The bit it keeps ready is called its reserves, and on a normal day that's plenty.
WORD: reserves = the money a bank keeps ready
- the banker counts money | close
- Rosa takes money and is happy
SAY: But one rumor is enough, because everybody comes at once, the bank runs out, and then people get scared about the next bank too.
STEPS: a rumor > everybody wants cash > the bank runs out > the next bank panics
- the crowd runs | wide
- the banker is scared
- Rosa is shocked | close
PAUSE: Rosa's bank did nothing wrong. Why can it still run out of money? | A: Somebody stole it | B: Most of it is lent out | C: Money goes bad | ANSWER: B`;
function lessonPrompt(topic: string, minutes: number, know: string, told: Told[], tone: Tone): string {
  const words = lessonWords(minutes), parts = Math.max(2, Math.min(5, Math.round(minutes * 0.7))), says = Math.round(words / 15);
  return `Write a funny, true story that teaches my high school class one idea: ${topic.trim() || "[write your topic here]"}
My app acts it out with little 3D characters from the plain lines you write. It is a lesson of about ${minutes} minutes: ${words - 40} to ${words + 40} spoken words, in ${says - 3} to ${says + 3} SAY lines, in ${parts} chapters. My students know nothing about this yet.

We do this in two messages.
YOUR FIRST MESSAGE: write the three things a student should be able to explain afterwards, one short line each and without numbers. Then give me three stories that could teach them, numbered 1 to 3, the best one first. Each is two short lines: who it is about and what goes wrong, then how that shows the idea. Then ask "Which number?" and stop. Do not write the script yet.
YOUR SECOND MESSAGE: when I answer with a number, write that one as the finished script and nothing else. If I answer in words, do what I say.
${know.trim() ? `\nThis is what I already know and want in it, in my own way of telling it. Put right what is wrong:\n${know.trim()}\n` : ""}
HOW THE STORY TEACHES
- Somebody has the problem before the class hears the name for it. First we see it go wrong for a person with a name, then the narrator says what it is called, then we see it work. Never begin with a definition.
- One main character wants one simple thing, and the idea is what stands in the way or what helps. The same person comes back in every chapter, or somebody from their family does, so that the class has one example to hold on to.
- Every chapter answers one question and ends with the next one. Everything happens because of what happened before: "so" and "but", never "and then".
- One new idea in a SAY line. At most ${Math.max(4, Math.round(minutes * 1.2))} new words in the whole lesson. Each is explained in the same sentence in everyday words, and gets a WORD line.
- Where one thing leads to another, say the whole chain in one sentence and add a STEPS line. That is the part they will be tested on, so there is at least one.
- After each chapter comes a PAUSE question about why, not about a name or a date. Its wrong answers are what students really get wrong, and one of them may be silly.
- Say what usually confuses people about this, and put it right through something that happens.
- The last chapter shows where the idea touches a student's own life this year. The last three SAY lines tell the whole idea again in plain words, through the character, and come back to the first scene.

HOW THE STORY SOUNDS
- The first SAY line drops us into the strangest true moment, in at most 18 words. No greeting, no "today we will learn", no "did you know".
- It is funny because it is true and strange. ${tone === "wild" ? "Something ridiculous happens in every line." : "One or two moments in each chapter are really ridiculous, and the lines between them let people follow the idea."} A joke never stands where the explanation should be, and the funniest picture is the one that shows the idea.
- Speak like a funny teacher talking to one friend: short everyday words, contractions, no jargon. The narrator stays calm about all of it. Sentences flow into each other. Never write a sentence and then a short punchy one for effect, never "it was not X, it was Y", never "little did they know".
- It has to be fine to show in class: no swearing, nothing sexual, no drugs or drinking as a joke, no gore, no slurs, no jokes about anybody's looks, religion, race or country, no real person alive today, and no side taken on politics people argue about now. Where somebody dies or is badly hurt, that line is told straight.
- Everything is true. Real people keep their real names. A person you made up goes on the CHECK list. Never invent a quotation, a law or a number, and leave out numbers that change every month.
- Never make light of slavery, massacres, genocide or famine. If the topic is one of these, say so and stop.
${told.length ? `\nMy last videos, so use other people and places: ${told.slice(0, 6).map((t) => t.title).join("; ")}.\n` : ""}
WRITE THE SCRIPT LIKE THIS (only one chapter of an example)

TITLE: The Secret Duck Hunt That Runs Your Money

CAST
Rosa = bakery owner, black bun, red dress, white apron, "trusts her bank (mistake)"

${lessonLines}

${howLines(tone)}
- In a lesson a SAY line may have up to 25 words, and it has 2 or 3 shots.
- CHAPTER: the name of a part, at most 6 words. The first lines of the lesson come before the first CHAPTER.
- WORD: under the SAY line that explains it: the word = what it means, in at most 12 words.
- STEPS: under the SAY line that says it: 3 or 4 steps with > between them, at most 4 words each.
- PAUSE: the question | A: | B: | C: | ANSWER: the letter. The very last PAUSE has no answers and is something to argue about.
- At the end: SOURCES: with where each fact can be found, then CHECK THESE: with every date, number, name and made-up character I should look up.
- If the script does not fit in one message, stop after a whole chapter, and go on when I say "go on".

Now send your first message: the three things to explain, the three stories and "Which number?". After my answer, send only the finished script, from TITLE to CHECK THESE, without the rules above. No comments, no table, no code.`;
}

// The film as the plain lines it was made from, so that a chatbot can mend it.
export const lineOf = (c: PlayShot) => {
  if (c.line.trim()) return c.line.trim();
  const said = c.acts.filter((a) => a.does !== "stand" || a.mood || !c.acts.some((b) => b.to === a.who)).map((a) => { const x = a.thing ? ` ${/^(coin|bill)$/.test(a.thing) ? "money" : `a ${a.thing}`}` : "", [verb, plus] = says[a.does] ?? [`${a.does}s`, ""]; return `${a.who} ${verb}${/^(give|show|trade|throw|carry|read|write|hold|take|drop)$/.test(a.does) ? x : ""}${a.to ? `${plus} ${a.to}` : ""}${a.mood && a.mood !== "calm" ? ` and is ${a.mood === "sly" ? "smug" : a.mood}` : ""}${a.says ? `, "${a.says}"` : ""}`; }).join(", ");
  return [said || (c.thing ? `the ${c.thing}` : "wide view"), c.frame !== "auto" && c.frame !== "thing" ? c.frame : "", c.big ? `BIG: ${c.big}` : "", c.rain ? `RAIN: ${c.rain}` : ""].filter(Boolean).join(" | ");
};
const says: Partial<Record<PlayShot["acts"][number]["does"], [string, string]>> = { teach: ["teaches", ""], stand: ["stands", " with"], talk: ["talks", " to"], shout: ["shouts", " at"], whisper: ["whispers", " to"], point: ["points", " at"], show: ["shows", " to"], give: ["gives", " to"], take: ["takes", " from"], shake: ["shakes hands", " with"], refuse: ["refuses", ""], nod: ["nods", " at"], gasp: ["is shocked", ""], cry: ["cries", ""], enter: ["walks in", " to"], leave: ["leaves", ""], chase: ["chases", ""], walk: ["walks", " to"], run: ["runs", " to"], look: ["looks", " at"], bow: ["bows", " to"], push: ["pushes", ""], grab: ["grabs", ""], trade: ["trades", " with"], carry: ["carries", ""], hammer: ["hammers", ""], sleep: ["sleeps", ""], stomp: ["stomps", ""], tremble: ["trembles", ""], wave: ["waves", " at"], fight: ["fights", ""] };
export function screenplayOf(sb: Storyboard): string {
  const out = [`TITLE: ${sb.meta.title}`, "", "CAST"], cast = new Map(sb.scenes.flatMap((s) => (s.type === "play" ? s.cast : [])).map((p) => [p.name, p.about]));
  const jokes = new Map(sb.scenes.flatMap((s) => (s.type === "play" ? s.cast : [])).map((p) => [p.name, p.joke]));
  for (const [name, about] of cast) out.push(`${name} = ${about || name.toLowerCase()}${jokes.get(name) ? `, "${jokes.get(name)}"` : ""}`);
  let place = "", n = 0;
  for (const s of sb.scenes) {
    if (s.type === "play" && s.chapter) out.push("", `CHAPTER: ${s.chapter.replace(/^\d+\. /, "")}`);
    if (s.type === "play") { const at = s.where || `${s.place}, ${s.hour}`; if (at !== place) out.push("", `PLACE: ${at}`); place = at; }
    if (s.type === "question") { out.push(`PAUSE: ${[s.question, ...s.choices.map((c, i) => `${"ABCD"[i]}: ${c}`), ...(s.answer ? [`ANSWER: ${s.answer}`] : [])].join(" | ")}`); continue; }
    if (s.type === "credits") { if (s.sources.length) out.push("", "SOURCES:", ...s.sources.filter((x) => !/^Maps:/.test(x)).map((x) => `- ${x}`)); continue; }
    if (s.narrationText.trim()) out.push(`SAY: ${s.narrationText.trim()}`);
    if (s.type === "play" && s.word) out.push(`WORD: ${s.word.term} = ${s.word.means}`);
    if (s.type === "play" && s.steps.length) out.push(`STEPS: ${s.steps.join(" > ")}`);
    if (s.type === "map") { const r = s.routes[0]; out.push(`MAP: ${r && s.pins.length > 1 ? `${s.pins[0].label} to ${s.pins.at(-1)!.label} by ${r.traveller === "none" ? "land" : r.traveller}` : s.pins.map((p) => p.label).join(", ") || s.headline}`); }
    if (s.type === "play") for (const c of s.cuts) { n++; if (!c.carry) out.push(`- ${lineOf(c)}`); }
  }
  return out.join("\n");
}
export const reviewPrompt = (sb: Storyboard) => `I made a short animated video from the script below. The picture I am adding shows every shot in order, numbered, with the words that are spoken over it.

Look at it like somebody who is about to scroll past, and like the teacher who has to stand behind it. Check:
- Would the first shot and the first line stop you? If not, write a stronger one that is just as true.
- Does each shot show what the words say? Swap any shot where people only stand and talk for something they do.
- Are two shots next to each other nearly the same? Change one.
- Is there a "but" before the middle, and does the ending explain why? Cut every word that does not help.
- Is anything not true, or a person drawn as something they were not?

Then send me the whole script again with your changes, in exactly the same form, from TITLE to SOURCES, and nothing else. Here it is:

${screenplayOf(sb)}`;

// What was made lately, so that the next story is asked to be another one.
const KEY = "movy:told";
export const recent = (): Told[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown; return Array.isArray(x) ? (x as Told[]).filter((t) => t && typeof t.title === "string" && typeof t.first === "string" && Array.isArray(t.places)) : []; } catch { return []; } };
export const toldBy = (sb: Storyboard): Told | null => { const plays = sb.scenes.filter((s) => s.type === "play"); return plays.length ? { title: sb.meta.title, first: (sb.scenes.find((s) => s.narrationText.trim())?.narrationText ?? "").slice(0, 120), places: [...new Set(plays.map((s) => (s.where || s.place).split(",").slice(0, 2).join(",")))].slice(0, 5) } : null; };
export function remember(sb: Storyboard) { const t = toldBy(sb); if (!t) return; try { localStorage.setItem(KEY, JSON.stringify([t, ...recent().filter((x) => x.title !== t.title)].slice(0, 12))); } catch { /* no room: the next prompt just knows less */ } }

// The list of stories instead of the script: the number has not been answered yet.
export const isStoryList = (text: string) => !/^\W*SAY\W*:/im.test(text) && (/which (number|one)/i.test(text) || (text.match(/^\W*[1-5][.):]/gm) ?? []).length >= 3);

// Puts words on the clipboard. Says whether it worked, and lets the next screen know what is there.
export const clip = { has: "", done: Promise.resolve(false) };
export const copyPrompt = (text: string) => (clip.done = (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("no clipboard"))).then(() => { clip.has = text; return true; }, () => false));
