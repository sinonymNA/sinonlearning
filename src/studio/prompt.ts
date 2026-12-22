// The brief to paste into any chatbot so it answers with a storyboard this
// page can open. Kept next to the schema; arcade-server/tests/studio.test.mjs
// checks that its example is valid.
export const promptExample = {
  meta: { title: "Why Rome Ran Out of Money", aspectRatio: "16:9", theme: "atlas" },
  scenes: [
    { type: "title", durationInSeconds: 4, kicker: "Rome, 274", title: "The empire that *printed itself broke*", narrationText: "Rome did not fall in a day. First, its money died." },
    { type: "map", durationInSeconds: 6, projection: "orthographic", focusCoords: [12.5, 41.9], zoom: 6, headline: "Rome", pins: [{ label: "Rome", coords: [12.5, 41.9] }], highlights: [{ country: "Italy" }], routes: [{ from: [31.2, 30], to: [12.5, 41.9], label: "Grain", traveller: "ship" }], narrationText: "The city lived on grain shipped from Egypt." },
    { type: "framedClip", durationInSeconds: 5, frameStyle: "torn", caption: "Suggested picture: a silver denarius beside a later bronze one", narrationText: "To pay its soldiers, Rome put less silver in every coin." },
    { type: "dataCallout", durationInSeconds: 6, headline: "Silver in a coin", metric: "5%", sublabel: "Check this figure and name its source", narrationText: "In the end there was almost no silver left." },
    { type: "quote", durationInSeconds: 6, quote: "A real quotation, with *key words* starred", speaker: "Who said it", narrationText: "" },
    { type: "timeline", durationInSeconds: 7, headline: "The slide", events: [{ date: "64", label: "Nero cuts the silver" }, { date: "274", label: "Aurelian tries a reform" }], narrationText: "" },
    { type: "versus", durationInSeconds: 6, headline: "Same coin?", left: { label: "Before", value: "98%" }, right: { label: "After", value: "5%" }, narrationText: "" },
  ],
};

export const promptFor = (topic: string) => `You are writing a pop history video for a storyboard app. Topic: ${topic.trim() || "[write your topic here]"}

Reply with one JSON object only, in this format:
${JSON.stringify(promptExample, null, 1)}

Rules:
- 8 to 14 scenes, 45 to 90 seconds in total. narrationText is what the narrator says; allow about 2.6 words per second.
- Open with a question or a surprise, never with background. Each scene should make the viewer need the next one.
- Never use the same scene type three times in a row.
- Coordinates are [longitude, latitude]. highlights use modern country names.
- transition can be auto, cut, fade, wipe, push, zoom, paper or iris. Themes: atlas, daylight, midnight, classic.
- Leave mediaUrl out. For framedClip, describe the picture to look for in caption.
- Use only facts and quotations you are sure of. Where a figure needs checking, say so in sublabel.`;
