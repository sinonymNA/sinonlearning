// Example episode: the Opium Wars in about four minutes. Built from the
// teacher's own telling of it, with the dates and figures looked up. It is
// there to be pulled apart and said in somebody's own words.
import { voiced } from "./opiumVoice.ts";
import { parseStoryboard, type Storyboard } from "./schema.ts";

const london = [-0.12, 51.5], canton = [113.26, 23.13], calcutta = [88.36, 22.57], nanjing = [118.8, 32.06];
const round = [[-14, 38], [-20, 8], [6, -32], [20, -37], [62, -26], [100, -9], [105.4, -6.3], [108, 4], [113.6, 17]];
const pic = (name: string) => `/studio/china/${name}.webp`;
const cut = (name: string, aspect: number, more: object) => ({ kind: "image", mediaUrl: pic(name), mediaType: "image", mediaName: name.replace("-", " "), aspect, ...more });
const says = (text: string, more: object) => ({ kind: "text", font: "hand", text, size: 0.065, enter: "type", ...more });

const res = parseStoryboard({
  meta: { title: "The Opium Wars, over a cup of tea", theme: "journal", fonts: "letterpress", score: "curious", musicVolume: 0.26, narrator: { voice: "heart", pace: 1 }, sayAs: [{ word: "Lin Zexu", say: "Lin Dzuh-shoo" }, { word: "Yangzi", say: "Yahng-dzuh" }, { word: "Qianlong", say: "Chyen-long" }] },
  scenes: [
    {
      id: "hook", type: "title", durationInSeconds: 4.6, kicker: "China, 1839", title: "Who goes to war over *a drug?*", subtitle: "It started with a cup of tea", backdrop: "contours",
      narrationText: "How does a love of tea turn into a war over drugs?",
      layers: [
        cut("hong-bowl", 2.015, { x: 0.76, y: 0.62, w: 0.38, rotation: 3, start: 0.3, enter: "up", motion: "float", halo: "red" }),
        cut("silver-dollar", 1.003, { x: 0.92, y: 0.3, w: 0.13, rotation: 12, start: 1.3, enter: "spin", motion: "float" }),
      ],
    },
    {
      id: "canton", type: "map", durationInSeconds: 14.8, projection: "naturalEarth1", focusCoords: [46, 9], zoom: 1.5, water: true,
      narrationText: "By the late 1700s, the British were buying tons of tea, silk and porcelain from China. The emperor let them do it through just one port, called Canton, and every chest of tea sailed home around the bottom of Africa.",
      pins: [{ label: "London", coords: london, style: "flag", at: 2 }, { label: "Canton", coords: canton, style: "burst", at: 9.1 }],
      highlights: [{ country: "China", label: "China", at: 5 }],
      routes: [{ from: canton, to: london, via: [...round].reverse(), label: "Tea, silk, porcelain", traveller: "ship", smooth: true, takes: 4, at: 10.3 }],
      layers: [{ kind: "text", text: "The late 1700s", x: 0.16, y: 0.13, w: 0.26, size: 0.05, fill: "tape", start: 0.7, enter: "left" }, says("the only way in", { x: 0.8, y: 0.55, w: 0.3, size: 0.06, start: 9.1, end: 10.8, exit: "fade" })],
    },
    {
      id: "bowl", type: "framedClip", durationInSeconds: 8.8, frameStyle: "evidenceCard", mediaUrl: pic("hong-bowl-photo"), mediaType: "image", mediaName: "Bowl showing Canton", aspect: 1.763, fit: "contain", move: "in",
      sourceLabel: "Punch bowl, made in China, 1785–1800. The Metropolitan Museum of Art, Open Access", caption: "The foreign trading houses at Canton",
      narrationText: "This bowl was painted in China to show that port, with the foreign trading houses in a row and the British flag flying in the middle.",
      layers: [{ kind: "mark", shape: "circle", x: 0.49, y: 0.255, w: 0.075, aspect: 1.2, start: 6.1, enter: "draw", thickness: 11 }],
    },
    {
      id: "scale", type: "versus", layout: "scale", durationInSeconds: 7.6, headline: "A lopsided trade", winner: "left", turnAt: 5,
      narrationText: "The trouble was that China didn’t need to buy nearly as much from Britain, so the two sides of the trade never balanced.",
      left: { label: "What Britain bought", note: "23 million pounds of tea a year", mediaUrl: pic("porcelain"), mediaType: "image" },
      right: { label: "What China bought back", note: "Not nearly enough to match it", at: 1.2 },
    },
    {
      id: "emperor", type: "quote", durationInSeconds: 9, quote: "I set no value on objects strange or ingenious, and have no use for *your country’s manufactures.*", speaker: "The Qianlong Emperor", role: "To King George III, 1793",
      narrationText: "In 1793, the Qianlong Emperor even wrote to King George III to say that he had no use for anything Britain made.",
      layers: [cut("porcelain", 1.427, { x: 0.84, y: 0.44, w: 0.22, rotation: 3, start: 3.4, enter: "up", motion: "float", halo: "gold" }), says("already made in China", { x: 0.84, y: 0.7, w: 0.24, size: 0.05, rotation: -3, start: 6.2 })],
    },
    {
      id: "silver", type: "framedClip", durationInSeconds: 10.8, frameStyle: "torn", mediaUrl: "", caption: "", 
      sourceLabel: "Spanish dollar, Mexico, 1821. National Museum of American History, Smithsonian, CC0",
      narrationText: "British traders had to make up the difference in silver, in coins like this Spanish dollar. So much of it sailed off to China that it became known as the silver drain.",
      layers: [cut("silver-dollar", 1.003, { x: 0.29, y: 0.44, w: 0.36, start: 0.1, enter: "spin", halo: "gold" }), says("The silver drain", { x: 0.7, y: 0.42, w: 0.42, size: 0.13, fill: "tape", rotation: -4, start: 8.5, enter: "stamp" }), says("a Spanish dollar, 1821", { x: 0.7, y: 0.66, w: 0.36, start: 3.9, end: 5.2, exit: "fade" }), ...[5.3, 5.7, 6.1, 6.5, 6.9].map((start, i) => cut("silver-dollar", 1.003, { x: 0.5 + (i % 2) * 0.04, y: 0.26 + (i % 3) * 0.18, w: 0.12, rotation: i * 40, start, enter: "pop", end: start + 1.9, exit: "fade", moveTo: { x: 1.1, y: 0.2 + (i % 3) * 0.2, scale: 1, rotation: 160 + i * 45 } }))],
    },
    {
      id: "india", type: "map", durationInSeconds: 18.6, projection: "mercator", focusCoords: [97, 13], zoom: 4.9, score: "sneaky", water: true, relief: true,
      narrationText: "So Britain looked for something that people in China would pay silver for, and it found opium, a highly addictive drug grown in the parts of India it ruled. China had banned it, so the British East India Company sold it at auction in Calcutta and left it to private traders to smuggle it in.",
      areas: [{ label: "Opium country", lands: ["Bihar, India", "West Bengal, India", "Jharkhand, India", "Uttar Pradesh, India"], style: "uncertain", at: 6.7 }],
      pins: [{ label: "Calcutta", coords: calcutta, style: "city", at: 13.4 }, { label: "Canton", coords: canton, style: "burst", at: 2.3 }],
      routes: [{ from: calcutta, to: canton, via: [[90, 15], [96.5, 6], [103.6, 1.1], [108, 8], [112, 17]], label: "Opium", traveller: "ship", smooth: true, color: "#5B3A6B", takes: 3, at: 14.8 }],
      layers: [says("The answer: opium", { x: 0.27, y: 0.77, w: 0.5, size: 0.1, rotation: -3, start: 4.8, end: 14.2, exit: "fade" }), says("banned!", { x: 0.64, y: 0.17, w: 0.2, size: 0.085, rotation: -8, fill: "tape", start: 9.9, enter: "stamp" })],
    },
    {
      id: "chests", type: "dataCallout", durationInSeconds: 11.8, headline: "Opium shipped to China", metric: "40,000", sublabel: "chests a year on the eve of the war", chartType: "bar", metricAt: 5.6,
      narrationText: "Around 1773 that meant about a thousand chests a year. By 1839 it was forty thousand, with roughly 140 pounds of opium in every one.",
      chartPoints: [1000, 4000, 10000, 18000, 40000], chartNames: ["1773", "1790", "Early 1820s", "1828", "1839"], chartLabel: "Chests a year. MIT Visualizing Cultures, The First Opium War",
      layers: [says("about 140 pounds each", { x: 0.24, y: 0.785, w: 0.36, rotation: -2, start: 8.2 })],
    },
    {
      id: "den", type: "framedClip", durationInSeconds: 14.8, frameStyle: "fullBleed", mediaUrl: pic("den"), mediaType: "image", mediaName: "Opium den", aspect: 1.6, fit: "cover", move: "in", score: "wistful",
      sourceLabel: "Illustration: Sinon Learning", caption: "An opium den", shots: [{ at: 3, x: 0.5, y: 0.72, zoom: 1.1, glide: 3 }, { at: 7, x: 0.5, y: 0.5, zoom: 1, glide: 1.4 }],
      layers: [["Farmers", 0.2, 7.3], ["Soldiers", 0.4, 7.9], ["Officials", 0.6, 8.7], ["Their families", 0.81, 11.6]].map(([text, x, start]) => ({ kind: "text", text, x, y: 0.2, w: 0.19, size: 0.06, fill: "label", start, enter: "down", motion: "float" })),
      narrationText: "Opium is very hard to stop taking, and shops called opium dens opened up where people could buy it and smoke it. Farmers, soldiers and government officials all became addicted, and their families paid for it along with them.",
    },
    {
      id: "backwards", type: "versus", layout: "split", durationInSeconds: 7.8, headline: "The drain runs backwards", score: "tense",
      narrationText: "The smugglers wanted to be paid in silver, so the drain turned around, and now the money was pouring out of China.",
      left: { label: "Before opium", value: "Silver in", note: "Britain pays China for tea", mediaUrl: pic("hong-bowl"), mediaType: "image" },
      right: { label: "After opium", value: "Silver out", note: "China pays smugglers for the drug", at: 2.8, mediaUrl: pic("silver-dollar"), mediaType: "image" },
    },
    {
      id: "think", type: "question", durationInSeconds: 20, kicker: "Stop and think", question: "You are the emperor. Your people are addicted and your silver is leaving. What do you do?",
      choices: ["Make it legal and tax it", "Punish the people who smoke it", "Go after the dealers and the foreign traders", "Ask Britain to stop selling it"], answer: "His own officials argued over nearly all of these. He chose to go after the dealers and the traders.",
    },
    {
      id: "lin", type: "framedClip", durationInSeconds: 13, frameStyle: "evidenceCard", mediaUrl: pic("canton"), mediaType: "image", mediaName: "Canton waterfront", aspect: 2.105, fit: "contain", move: "right",
      sourceLabel: "Canton Waterfront (The Hongs at Canton), 1847–56. The Metropolitan Museum of Art, Open Access", caption: "The same port, painted a few years later",
      narrationText: "In 1839, an official named Lin Zexu arrived in Canton with orders from the emperor to end it. He shut the foreign traders inside their trading houses until they gave up their opium.",
      layers: [says("Lin Zexu’s orders: end it", { x: 0.2, y: 0.2, w: 0.3, fill: "tape", rotation: -4, start: 4 }), { kind: "mark", shape: "box", x: 0.55, y: 0.45, w: 0.5, aspect: 6, start: 8.6, enter: "draw", thickness: 11 }, says("nobody leaves", { x: 0.55, y: 0.33, w: 0.24, start: 9.6 })],
    },
    {
      id: "humen", type: "dataCallout", durationInSeconds: 9.8, headline: "Lin Zexu destroys it all", metric: "20,283", sublabel: "chests of opium, June 1839", metricAt: 0.7, bulletTimes: [3.4, 4.5, 5.9],
      narrationText: "He collected more than twenty thousand chests, and it took 500 workers 23 days to mix it with salt and lime and wash it out to sea.",
      bulletPoints: ["500 workers", "23 days", "Salt, lime and seawater"],
    },
    {
      id: "letter", type: "quote", durationInSeconds: 10.6, quote: "I am told that in your own country opium smoking is *forbidden* under severe penalties.", speaker: "Lin Zexu", role: "To Queen Victoria, 1839",
      narrationText: "He even wrote to Queen Victoria, because he believed that opium was banned in her country too. He was wrong about that, and the letter probably never reached her.",
      layers: [cut("victoria", 0.717, { x: 0.86, y: 0.46, w: 0.2, style: "frame", rotation: 2, start: 1, enter: "swing", mediaName: "Queen Victoria" }), says("Queen Victoria, 1855", { x: 0.86, y: 0.8, w: 0.22, size: 0.045, start: 1.8, enter: "fade" }), says("it was legal there", { x: 0.5, y: 0.76, w: 0.3, rotation: -4, fill: "tape", start: 5.9, enter: "stamp" })],
    },
    {
      id: "vote", type: "versus", layout: "bars", durationInSeconds: 14.2, headline: "Parliament argues, April 1840", winner: "right", turnAt: 11,
      narrationText: "The traders wanted China to pay them back, and Britain got ready for war. In Parliament, William Gladstone said he had never heard of a war more unjust in how it began, and the government survived the vote by only nine.",
      left: { label: "Against the government", value: "262", note: "votes", at: 4.4 }, right: { label: "For the government", value: "271", note: "votes", at: 4.9 },
      layers: [says("“a war more unjust in its origin…”", { x: 0.5, y: 0.4, w: 0.3, size: 0.07, rotation: -3, start: 7.4, end: 10.6, exit: "fade" })],
    },
    {
      id: "nemesis", type: "battle", outcomeAt: 19, durationInSeconds: 22.5, score: "rush", headline: "Anson’s Bay", opens: "South of Canton, 7 January 1841", place: "Anson’s Bay", coords: [113.66, 22.76], dress: "muskets", soil: "grass", light: "day",
      narrationText: "China fought back, but its navy was made of wooden ships with small cannons. In January 1841, fifteen of them were waiting near Canton when an iron steamship called the Nemesis came straight into the bay. One of its rockets blew a ship to pieces, and most of the others were destroyed the same day.",
      intro: "Britain sends its navy to make China pay, and China’s navy tries to stop it on the way to Canton.",
      sides: [{ name: "The British", note: "One iron steamship", color: "#2F5D8C" }, { name: "The Chinese", note: "About 15 wooden war junks", color: "#A23B2A" }],
      outcome: "Britain wins the bay", outcomeNote: "The war goes on for another year and a half.", source: "Royal Museums Greenwich, prints of the Nemesis, 1841. Positions are a sketch",
      units: [
        { id: "nem", side: 0, kind: "ships", vessel: "steamer", name: "The Nemesis", x: 0.13, y: 0.83, angle: 60, w: 0.18 },
        { id: "j1", side: 1, kind: "ships", vessel: "junk", name: "War junks", x: 0.6, y: 0.4, angle: 250, w: 0.11 },
        { id: "j2", side: 1, kind: "ships", vessel: "junk", name: "", x: 0.71, y: 0.52, angle: 262, w: 0.11 },
        { id: "j3", side: 1, kind: "ships", vessel: "junk", name: "", x: 0.63, y: 0.66, angle: 275, w: 0.11 },
        { id: "j4", side: 1, kind: "ships", vessel: "junk", name: "", x: 0.8, y: 0.36, angle: 250, w: 0.1 },
        { id: "j5", side: 1, kind: "ships", vessel: "junk", name: "", x: 0.83, y: 0.64, angle: 270, w: 0.1 },
      ],
      phases: [
        { title: "China’s wooden warships, called junks, wait in shallow water.", at: 5.6, moves: [], focus: ["j1", "j2", "j3", "j4", "j5"] },
        { title: "The Nemesis is iron and runs on steam, so it comes right in.", at: 9.1, moves: [{ unit: "nem", x: 0.34, y: 0.62, angle: 65, bend: 0.1 }], focus: ["nem"] },
        { title: "A rocket hits one of the junks and blows it to pieces.", at: 13, moves: [{ unit: "nem", x: 0.4, y: 0.57, angle: 65, status: "fights" }, { unit: "j2", x: 0.71, y: 0.52, status: "gone" }], focus: ["nem", "j2"] },
        { title: "By the end of the day, most of the others are burning too.", at: 15.8, moves: [{ unit: "nem", x: 0.48, y: 0.55, angle: 70, status: "fights" }, { unit: "j1", x: 0.6, y: 0.4, status: "breaks" }, { unit: "j3", x: 0.63, y: 0.68, status: "breaks" }, { unit: "j5", x: 0.84, y: 0.65, status: "breaks" }, { unit: "j4", x: 0.93, y: 0.24, angle: 40 }] },
      ],
      ground: [
        { kind: "sea", points: [[0, 0.42], [0.2, 0.33], [0.42, 0.2], [0.66, 0.12], [0.88, 0.1], [1, 0.14], [1, 0.8], [0.84, 0.86], [0.62, 0.88], [0.46, 0.96], [0.4, 1], [0, 1]] },
        { kind: "hill", points: [[0.06, 0.06], [0.24, 0.03], [0.34, 0.1], [0.24, 0.22], [0.08, 0.26]] },
        { kind: "wood", points: [[0.44, 0.02], [0.62, 0.01], [0.64, 0.07], [0.46, 0.11]] },
        { kind: "wood", points: [[0.66, 0.94], [0.92, 0.92], [0.98, 0.99], [0.7, 0.99]] },
      ],
    },
    {
      id: "yangzi", type: "map", durationInSeconds: 12.8, projection: "mercator", focusCoords: [117.4, 35], zoom: 8.4, headline: "Up the Yangzi River", subtitle: "Summer 1842", score: "tense", water: true, relief: true,
      narrationText: "The next summer, British ships sailed up the Yangzi River, cut off the canal that carried grain north to the capital, and stopped outside the walls of Nanjing, where China finally gave up the fight.",
      pins: [{ label: "Beijing", coords: [116.4, 39.9], style: "flag", at: 5.9 }, { label: "Nanjing", coords: nanjing, style: "burst", at: 8.4 }],
      routes: [{ from: [122.6, 30.2], to: nanjing, via: [[122.3, 31.3], [121.1, 31.85], [120.1, 31.98], [119.45, 32.22]], label: "British ships", style: "army", bend: 0.03, takes: 5.5, at: 1.2 }, { from: [119.45, 32.2], to: [116.4, 39.9], via: [[119, 33.6], [116.6, 35.4], [115.7, 36.9], [117.2, 39.1]], label: "Grand Canal", style: "dashed", smooth: true, color: "#2F5D8C", arrow: false, bend: 0.04, takes: 1.6, at: 3.9, traveller: "wheat" }],
    },
    {
      id: "treaty", type: "dataCallout", durationInSeconds: 13, headline: "The Treaty of Nanjing, 1842", metric: "21 million", sublabel: "silver dollars for China to pay", metricAt: 5.6, bulletTimes: [1.4, 3.5, 8.6],
      narrationText: "The treaty gave Britain the island of Hong Kong and opened five ports to its traders. The bill came to 21 million silver dollars, and six million of that was for the opium Lin had destroyed.",
      bulletPoints: ["Hong Kong goes to Britain", "Five ports open to British trade", "6 million of it pays for the opium"],
    },
    {
      id: "heard", type: "document", durationInSeconds: 14.6, score: "sneaky", mediaUrl: pic("letter"), mediaType: "image", mediaName: "Letter from Canton", aspect: 0.808, caption: "A letter from Augustine Heard & Company, 1853", sourceLabel: "Canton opium trade cover, 1853. National Postal Museum, Smithsonian, CC0",
      narrationText: "The treaty never said what would happen to the opium trade, so the smuggling went on. American companies made money from it too, and this letter about buying tea, sent from Canton to New York in 1853, comes from one of them.",
      spots: [{ x: 0.565, y: 0.036, w: 0.31, h: 0.034, words: "Canton. April 20. 1853", plain: "Eleven years after the treaty", at: 1.6 }, { x: 0.035, y: 0.281, w: 0.4, h: 0.036, words: "Black Teas for your account", plain: "An American buyer wants Chinese tea", at: 8.2 }],
      layers: [says("American companies sold it too", { x: 0.36, y: 0.17, w: 0.62, size: 0.07, rotation: -2, fill: "tape", start: 4.9, end: 7.8, enter: "stamp", exit: "fade" })],
    },
    {
      id: "again", type: "timeline", durationInSeconds: 9, headline: "And then it happened again", score: "tense",
      narrationText: "In 1856 Britain fought China again, this time with France, and China was made to legalize opium.",
      events: [{ date: "1842", label: "The first war ends", at: 0.1 }, { date: "1856", label: "A second war begins", at: 0.8 }, { date: "1858", label: "Opium is made legal", at: 5.6 }, { date: "1860", label: "Beijing is captured", at: 7 }],
    },
    {
      id: "end", type: "title", durationInSeconds: 10.8, hushAt: 6.2, align: "center", backdrop: "contours", score: "wistful", title: "Who really paid *for the tea?*",
      narrationText: "In China, this is remembered as the start of a century of humiliation, and it all began with the question of who was going to pay for a cup of tea.",
      layers: [cut("hong-bowl", 2.015, { x: 0.5, y: 0.775, w: 0.19, start: 8, enter: "up", motion: "float" }), says("1839 to 1949", { x: 0.5, y: 0.13, w: 0.34, start: 3.2 })],
    },
    {
      id: "credits", type: "credits", durationInSeconds: 6.4, people: [{ role: "Researched and told by", name: "Sinon Learning" }],
      sources: [
        "Trade and opium figures: P. C. Perdue, The First Opium War, MIT Visualizing Cultures",
        "Lin Zexu’s letter: A. Waley, The Opium War Through Chinese Eyes, 1958",
        "Treaty of Nanjing, 1842, articles II to VII",
        "Commons debate, April 1840: Hansard",
        "Punch bowls and Canton waterfront: The Metropolitan Museum of Art, Open Access",
        "Silver dollar, Canton letter: Smithsonian, CC0",
        "Queen Victoria, Léon-Noël after Winterhalter, 1855: National Portrait Gallery, Smithsonian, CC0",
        "Opium den: illustration, Sinon Learning",
        "Maps: Natural Earth, public domain",
        "Narration: a computer voice, Kokoro, Apache 2.0",
      ],
    },
  ].map(voiced),
});
if (!res.ok) throw new Error("The Opium Wars episode is not valid: " + res.errors.join("; "));
export const opiumStoryboard: Storyboard = res.storyboard;
