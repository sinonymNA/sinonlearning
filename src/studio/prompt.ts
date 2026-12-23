// Two briefs to paste into a chatbot. Neither lets it write the video: the
// first makes it teach and question the author, the second has it lay out words the
// author already wrote. arcade-server/tests/studio.test.mjs checks the example.
import { WORDS_PER_SECOND } from "./script.ts";
import { beats } from "./story.ts";

export const promptExample = {
  meta: { title: "Why Rome Ran Out of Money", aspectRatio: "16:9" },
  scenes: [
    { type: "title", durationInSeconds: 4, kicker: "Rome, 274", title: "The empire that *printed itself broke*", narrationText: "Long before Rome fell, its money was already dying." },
    { type: "map", durationInSeconds: 6, projection: "orthographic", focusCoords: [12.5, 41.9], zoom: 6, headline: "Rome", pins: [{ label: "Rome", coords: [12.5, 41.9] }], highlights: [{ country: "Italy" }], routes: [{ from: [31.2, 30], to: [12.5, 41.9], label: "Grain", traveller: "ship" }], narrationText: "The city lived on grain shipped from Egypt." },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "torn", caption: "Find: a silver denarius beside a later bronze one", narrationText: "To pay its soldiers, Rome put less silver in every coin." },
    { type: "dive", durationInSeconds: 9, screen: "tv", label: "CH 3", caption: "Find: newsreel of coins being minted", narrationText: "Picture the mint, working day and night." },
    { type: "dataCallout", durationInSeconds: 6, headline: "Silver in a coin", metric: "5%", sublabel: "Check this figure and name its source", narrationText: "In the end there was almost no silver left." },
    { type: "quote", durationInSeconds: 6, quote: "A real quotation, with *key words* starred", speaker: "Who said it", narrationText: "" },
    { type: "timeline", durationInSeconds: 7, headline: "The slide", events: [{ date: "64", label: "Nero cuts the silver" }, { date: "274", label: "Aurelian tries a reform" }], narrationText: "" },
    { type: "versus", durationInSeconds: 6, headline: "Same coin?", left: { label: "Before", value: "98%" }, right: { label: "After", value: "5%" }, narrationText: "" },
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

// A research partner: it teaches the story as a chapter to read, then asks,
// checks and argues. The script it leaves to the author, whose own retelling of
// the chapter is the first draft.
export function partnerPrompt(topic: string, minutes = 3): string {
  const { length, words, ideas, chapter } = planFor(minutes), many = ideas === 1 ? "one main idea" : `${["two", "three", "four", "five", "six"][ideas - 2]} main ideas`;
  return `I am making a pop history video about: ${topic.trim() || "[write your topic here]"}
It will be ${length} long, which is about ${words} words when I read them aloud. That is room for ${many} and no more.

I am the author. You teach me the history and check my facts, and I write every word of the script myself. Do not write a script, narration, hook or title for me, even if I ask you to later.

Work through these steps in order. Do one step, then stop and wait for my answer.

STEP 1. ASK. Ask me what I already know about this and what made me curious, in one short message.

STEP 2. TEACH ME. Write a chapter of about ${chapter} words that teaches me this history, the way a chapter in a great popular history book would.${chapter > 1500 ? " Send it in parts of about 1,200 words, and wait for me to say go on after each one." : ""}
- Write for a smart friend who knows nothing about it. Explain every name, place and special word the first time it appears.
- Open on one real person in one real place at a moment when something is about to go wrong or change. Then go back and tell me how it came to that.
- Tell it as a story in which each thing causes the next. Tell me what people at the time wanted, feared and believed, and what they could not have known.
- Give me the details people remember: what things cost, what they looked and smelled like, who got rich, who paid for it, the odd fact nobody would make up.
- Include the people who are usually left out of this story.
- Build to the moment that changes how I see it, and finish with why it still matters.
- Write in paragraphs, with a few chapter-style headings and no bullet points. Let sentences flow into each other. Do not follow a sentence with a short punchy one for effect ("They attack the walls. Twice they are pushed back."), and do not write "it was not X, it was Y".
- Everything must be true. Never invent a scene, a thought, a line of dialogue or a detail to make it livelier. When a good story is probably a legend, tell it to me and say so.
- Put a number like [1] after every figure, quotation and surprising claim, and list those sources at the end. If you can search the web, check them and link them. If you cannot, say that the chapter is from memory, and mark each source I must look up before I trust it.
After the chapter, give me the dates in order, the three things most worth remembering, what historians still argue about, and what is often repeated but wrong.

STEP 3. LET ME TELL IT BACK. Ask me to tell you the story in my own words without looking at the chapter. Correct what I got wrong and tell me what I missed that matters. Do not polish my wording, because my telling is the first draft of my script.

STEP 4. CHOOSE. Help me find the one question this video answers. Push back if it is vague or if a textbook answers it in one line. Then tell me what to leave out so that it fits ${length}.

STEP 5. FIND PROOF. Tell me which primary sources I could show on screen (documents, objects, photographs, maps, data), who holds them and what to search for. Say plainly when you are not sure one exists.

STEP 6. MY SCRIPT. Ask me these five questions, one at a time. My answers, word for word, are the script.
${beats.map((b, i) => `${i + 1}. ${b.name}: ${b.ask}`).join("\n")}
Then count my words against ${words}. Check each fact, date, number and quotation. List what is wrong, what needs a source and where I could look, and any sentence of mine that is too close to your chapter, so I can say it my own way. Do not rewrite my sentences.

Never invent a source, a quotation or a figure. Start with step 1.`;
}

// Lays out a finished script. The words stay the author's.
export const layoutPrompt = (script: string) => `Turn my finished script into a storyboard for a video app. The script is mine: use my words exactly as they are.

Reply with one JSON object only, in this format:
${JSON.stringify(promptExample, null, 1)}

Rules:
- narrationText must hold my script word for word, in order, divided among the scenes. Do not add, cut, correct or improve anything.
- Titles, headlines and labels must be short phrases taken from my script. Use only facts, figures and quotations that are in it.
- Anything on screen that is a sentence (a battle's intro, phase titles and outcomeNote, a subtitle) is one sentence that flows. Never write a sentence followed by a short punchy one: write "They attack the walls twice and are pushed back both times", not "They attack the walls. Twice they are pushed back."
- Use one scene for each thought, usually one or two sentences. Never use the same scene type three times in a row.
- durationInSeconds is the number of words divided by 2.6, plus a second.
- Coordinates are [longitude, latitude]. highlights use modern country names.
- transition can be left out, or be auto, cut, fade, page, walk, wipe, push, zoom, paper, iris, static, film, burn, ink, flash, clock, blinds, curtain or glitch.
- A dive shows a screen, zooms into it and plays a clip from inside. screen is tv, computer, cinema or painting. Use one at most twice, and make it 8 seconds or longer.
- A versus takes a layout: split, pair (two exhibits), scale (a balance that tips to the winner), bars (two numbers of the same thing, drawn in proportion), tape (a face-off with up to 5 rows, for example "rows":[{"label":"Soldiers","left":"2,100,000","right":"880,000"}]), myth (left is what people say, right is what is true), reveal (then and now, two pictures) or accounts (two witnesses: label is who, value is where they stood, note is their real words from my script, and "verdict" is what my script says is certain).
- A document scene ({"type":"document","caption":"Find: the treaty of 1763","spots":[]}) shows a letter, treaty or front page that my script quotes. Leave spots empty: I mark the lines myself.
- On a map, an army is a route with "style":"army".
- A map can show who held what, only where my script says so. "areas":[{"label":"Mongol Empire","year":1206,"lands":["Mongolia"],"steps":[{"year":1279,"add":["China"],"drop":[]}]}] with "camera":"follow". lands are today's countries, or provinces written "Virginia, United States of America". Years before 1 CE are negative. I check every border myself.
- On a map, a place the story stops at goes in "via":[[lon,lat]] of a route; add "smooth":true when they are only bends in a sea route. A front line is "fronts":[{"label":"Western Front","year":1914,"points":[[lon,lat],[lon,lat]],"steps":[{"year":1918,"points":[]}]}], only where my script says it ran.
- A battle scene ({"type":"battle","headline":"","opens":"where and when","intro":"who is fighting and why","dress":"shields","sides":[{"name":"","note":""},{"name":"","note":""}],"outcome":"who won","outcomeNote":"what it cost or changed","units":[{"id":"u1","side":0,"kind":"foot","name":"","x":0.5,"y":0.7,"angle":0}],"phases":[{"time":"","title":"","moves":[{"unit":"u1","x":0.5,"y":0.5,"status":"fights"}],"focus":[]}]}) shows a battlefield from above. x and y run from 0 to 1, angle 0 faces up the screen, kind is foot, horse, guns, tanks, ships, planes or command, status is stands, fights, breaks or gone. Use it only for a battle my script describes step by step, and only with the units and phases it names. I place everything myself afterwards. Write for somebody who has never heard of the battle: intro is one sentence, each phase title is one plain sentence of at most 70 letters about one thing that happens, with no military words, and focus lists only the units in that sentence. Name units in plain words (Roman horsemen, not equites). dress is shields, muskets or modern. A unit of ships may have "vessel": galley, warship, steamer, junk or carrier. note is a few words such as About 50,000 soldiers.
- A question scene ({"type":"question","question":"","choices":[],"answer":""}) stops the class version of the video. Use one only where my script tells viewers to stop and think, with my words.
- effects (optional, any scene) sets the mood, for example ["embers","smoke"]. Choose from film, vhs, dust, snow, rain, embers, smoke, confetti, money, spotlight and shake.
- Leave mediaUrl out. For framedClip and dive, write "Find: " and the picture or clip to look for in caption. The app keeps these notes out of the video.

My script:

${script.trim() || "[paste your script here]"}`;
