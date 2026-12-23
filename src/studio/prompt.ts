// Two briefs to paste into a chatbot. In the first the author tells the story
// and makes the choices, and the chatbot does the legwork round them: teaching,
// checking, tidying and building the file. The second lays out a script that is
// already written. mend.ts reads what comes back; the example is checked by
// arcade-server/tests/studio.test.mjs.
import { WORDS_PER_SECOND } from "./script.ts";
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
    { type: "timeline", durationInSeconds: 7, headline: "The slide", events: [{ date: "64", label: "Nero cuts the silver" }, { date: "274", label: "Aurelian tries a reform" }], narrationText: "" },
    { type: "versus", durationInSeconds: 6, headline: "Same coin?", left: { label: "Before", value: "98%" }, right: { label: "After", value: "5%" }, narrationText: "" },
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

// How a storyboard is written, for either brief. One scene to a line.
const format = `{"meta":${JSON.stringify(promptExample.meta)},
"scenes":[
${promptExample.scenes.map((s) => JSON.stringify(s)).join(",\n")}
]}

Rules for the file:
- Titles, headlines and labels must be short phrases taken from my script. Use only facts, figures and quotations that are in it.
- Anything on screen that is a sentence (a battle's intro, phase titles and outcomeNote, a subtitle) is one sentence that flows. Never write a sentence followed by a short punchy one: write "They attack the walls twice and are pushed back both times", not "They attack the walls. Twice they are pushed back."
- Open on a title scene with one line of at most 12 words. After that use one scene for each thought, usually one or two sentences. Never use the same scene type three times in a row.
- durationInSeconds is the number of words divided by 2.6, plus a second. The app corrects it when a voice is recorded.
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

// How many moments are worth a real picture.
export const picturesFor = (minutes: number) => Math.min(10, Math.max(2, Math.round((minutes * 60) / 35)));

// The whole way from what the author knows to a file to paste.
export function partnerPrompt(topic: string, minutes = 3): string {
  const { length, words, ideas, chapter } = planFor(minutes), many = ideas === 1 ? "one main idea" : `${["two", "three", "four", "five", "six"][ideas - 2]} main ideas`, pictures = picturesFor(minutes);
  return `Work with me on a pop history video about: ${topic.trim() || "[write your topic here]"}
It will be ${length} long, which is about ${words} words when they are read aloud. That is room for ${many} and no more.

HOW WE WORK
I tell the story and make the choices. You do the legwork: you teach me what I am missing, check facts, ask good questions, tidy up what I say and build the file for my video editor.
There are five steps. Do one, then stop and wait for me. Start each one with its number and name, so I know where we are. Apart from the reading and the file, keep your messages short.
I will mostly talk with speech to text, the way I talk in my classroom. Expect no punctuation, run-on sentences, and names that were heard wrong. Work out what I meant, and ask only when it changes a fact.

STEP 1. WHAT I KNOW
Ask me to tell you everything I know or think I know about this, in any order, and what made me curious about it. Ask nothing else.

STEP 2. FILL MY GAPS
Tell me in a few lines what I have right, what I have wrong and what I am missing. Then write one reading that closes those gaps. Do not teach me again what I already told you. Write up to ${chapter} words, and a lot fewer when my gaps are small.${chapter > 1500 ? " If it is longer than 1,200 words, send it in parts and wait for me to say go on." : ""}
- Write it as a chapter in a great popular history book: a story in which each thing causes the next, for a smart friend who knows nothing about it. Explain every name and special word the first time.
- Tell me what people at the time wanted, feared and believed. Give me the details people remember: what things cost, what they looked and smelled like, who got rich and who paid for it. Include the people who are usually left out.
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
Then the pictures. Pick about ${pictures} moments in my telling where a real picture would do the most, and send me one numbered list. For each one: the words it goes with, what to look for (a real object, painting, photograph, document or map from the time), and a search link I can tap, in exactly this form with the search words filled in: https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=opium+clipper+painting
Tell me to open the picture I like and send you the link of its page, with its number. Tell me I can skip any of them. Never give me a link to a picture yourself unless you have opened it, because links that are made up look just like real ones. I choose every picture.

STEP 5. MY SCRIPT AND THE FILE
First show me the script as plain paragraphs, one for each scene, with the picture or idea for it in a few words. It is my telling, in my words and with my jokes. Take out the ums, false starts and repeats, fix what would trip me up when I read it aloud, use the order we chose and bring it to about ${words} words. Do not add facts, jokes or sentences of your own. If two parts need a joining sentence, put it in [square brackets] so that I can see it is yours. Under the script, list every fact, date, number and quotation that I should still check, and where.
Ask me what to change. When I say it is good, send the file: one JSON object in one code block, with nothing after it. If it is too long for one message, send it in parts, each one a whole JSON object with its own "scenes". Then tell me to copy it and paste it into the studio under "I have a script".

THE FILE
It looks like this:
${format}
- narrationText holds the script we agreed on, word for word and in order, divided among the scenes, without the square brackets.
- mediaUrl is a link that I sent you, copied exactly, in the scene for its moment. Never use any other link. Where I sent none, use "" and write "Find: " and what to look for in caption. The app fetches the pictures and credits them, and it keeps the notes out of the video.
- Most pictures belong in a framedClip scene, whose frameStyle is evidenceCard, fullBleed, torn, polaroid or newspaper. The two sides of a versus and a quote can also take a mediaUrl.

Start with step 1.`;
}

// Lays out a finished script. The words stay the author's.
export const layoutPrompt = (script: string) => `Turn my finished script into a storyboard for a video app. The script is mine: use my words exactly as they are.

Reply with one JSON object only, in this format:
${format}
- narrationText must hold my script word for word, in order, divided among the scenes. Do not add, cut, correct or improve anything.
- mediaUrl is only ever a link that stands in my script. Everywhere else use "" and write "Find: " and the picture or clip to look for in caption. The app keeps these notes out of the video.

My script:

${script.trim() || "[paste your script here]"}`;
