// Two briefs to paste into a chatbot. Neither lets it write the video: the
// first makes it question the author, the second has it lay out words the
// author already wrote. arcade-server/tests/studio.test.mjs checks the example.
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

// A research partner: it asks, checks and argues, and leaves the writing alone.
export const partnerPrompt = (topic: string) => `I am making a short history video about: ${topic.trim() || "[write your topic here]"}

I am the author. I write every word of the script myself, so do not write any script, narration, hook or title for me, even if I ask you to later. Be my research partner instead.

Work like this, one step at a time, and wait for my answer each time:
1. Ask me what I already know about this and what surprised me about it.
2. Help me find the one question the video will answer. Push back if it is vague or if a textbook answers it in one line.
3. Tell me which primary sources exist (documents, objects, photographs, speeches, data), who holds them, and what to search for. Say plainly when you are not sure one exists.
4. Tell me what historians disagree about here, and what is often repeated but wrong.
5. When I share my own draft, check each fact, date, number and quotation in it. List what is wrong, what needs a source and where I could look. Do not rewrite my sentences.

Never invent a source, a quotation or a figure. Start with step 1.`;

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
- On a map, a place the story stops at goes in "via":[[lon,lat]] of a route. A front line is "fronts":[{"label":"Western Front","year":1914,"points":[[lon,lat],[lon,lat]],"steps":[{"year":1918,"points":[]}]}], only where my script says it ran.
- A battle scene ({"type":"battle","headline":"","opens":"where and when","intro":"who is fighting and why","dress":"shields","sides":[{"name":"","note":""},{"name":"","note":""}],"outcome":"who won","outcomeNote":"what it cost or changed","units":[{"id":"u1","side":0,"kind":"foot","name":"","x":0.5,"y":0.7,"angle":0}],"phases":[{"time":"","title":"","moves":[{"unit":"u1","x":0.5,"y":0.5,"status":"fights"}],"focus":[]}]}) shows a battlefield from above. x and y run from 0 to 1, angle 0 faces up the screen, kind is foot, horse, guns, tanks, ships, planes or command, status is stands, fights, breaks or gone. Use it only for a battle my script describes step by step, and only with the units and phases it names. I place everything myself afterwards. Write for somebody who has never heard of the battle: intro is one sentence, each phase title is one plain sentence of at most 70 letters about one thing that happens, with no military words, and focus lists only the units in that sentence. Name units in plain words (Roman horsemen, not equites). dress is shields, muskets or modern. note is a few words such as About 50,000 soldiers.
- A question scene ({"type":"question","question":"","choices":[],"answer":""}) stops the class version of the video. Use one only where my script tells viewers to stop and think, with my words.
- effects (optional, any scene) sets the mood, for example ["embers","smoke"]. Choose from film, vhs, dust, snow, rain, embers, smoke, confetti, money, spotlight and shake.
- Leave mediaUrl out. For framedClip and dive, write "Find: " and the picture or clip to look for in caption. The app keeps these notes out of the video.

My script:

${script.trim() || "[paste your script here]"}`;
