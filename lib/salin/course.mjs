// Salin's course: the first ten days are written here, days 11 to 60 in legs/. Words only; no clock, no browser.
import { readLeg } from "./legs/read.mjs";
import two from "./legs/two.mjs";
import three from "./legs/three.mjs";
import four from "./legs/four.mjs";
import five from "./legs/five.mjs";
import six from "./legs/six.mjs";
const MORE = [two, three, four, five, six].map((t, i) => readLeg(t, i + 2));
// A word: [id, spelling, how it sounds, meaning, something to hold on to]. In "how it sounds" the loud syllable is in capitals and ' is a catch in the throat.
const W = (day, rows) => rows.map(([id, tl, say, en, hook = ""]) => ({ id, tl, say, en, hook, day }));

export const WORDS = [
  ...W(1, [
    ["kumusta", "kumusta", "ku-mus-TA", "how are you, hello", "From Spanish cómo está"],
    ["magandang", "magandang", "ma-gan-DANG", "good, beautiful", "It opens every greeting"],
    ["umaga", "umaga", "u-MA-ga", "morning"],
    ["gabi", "gabi", "ga-BI", "evening, night"],
    ["po", "po", "PO'", "a word of respect", "Add it for anyone older. It has no English twin"],
    ["salamat", "salamat", "sa-LA-mat", "thank you"],
    ["ako", "ako", "a-KO", "I, me"],
    ["si", "si", "SI", "comes before a name", "si Ana, si Ben"],
  ]),
  ...W(2, [
    ["siya", "siya", "SHA", "he, she", "One word for everybody"],
    ["kayo", "kayo", "ka-YO", "you (many people, or one you respect)"],
    ["ito", "ito", "i-TO", "this"],
    ["ano", "ano", "a-NO", "what"],
    ["ang", "ang", "ANG", "the", "It points at what the sentence is about"],
    ["pangalan", "pangalan", "pa-NGA-lan", "name", "The ng is one sound, as in singer"],
    ["ko", "ko", "KO", "my, by me"],
    ["mo", "mo", "MO", "your, by you"],
  ]),
  ...W(3, [
    ["pamilya", "pamilya", "pa-MIL-ya", "family", "From Spanish familia"],
    ["nanay", "nanay", "NA-nay", "mother"],
    ["tatay", "tatay", "TA-tay", "father"],
    ["kapatid", "kapatid", "ka-pa-TID", "brother or sister", "One word for both"],
    ["anak", "anak", "a-NAK", "son or daughter"],
    ["lola", "lola", "LO-la", "grandmother"],
    ["lolo", "lolo", "LO-lo", "grandfather"],
    ["asawa", "asawa", "a-SA-wa", "husband or wife", "One word for both"],
  ]),
  ...W(4, [
    ["oo", "oo", "O-o", "yes", "Two sounds with a catch between them"],
    ["opo", "opo", "O-po'", "yes, with respect", "oo and po together"],
    ["hindi", "hindi", "hin-DI'", "no, not"],
    ["may", "may", "MAY", "there is, has"],
    ["wala", "wala", "wa-LA'", "there is none, has none", "The opposite of may"],
    ["ba", "ba", "BA", "makes it a question", "It works like a question mark you can hear"],
    ["ka", "ka", "KA", "you (one person)"],
    ["pa", "pa", "PA", "still, yet"],
  ]),
  ...W(5, [
    ["kain", "kain", "KA-in", "eat"],
    ["tayo", "tayo", "TA-yo", "we, all of us together"],
    ["na", "na", "NA", "now, already"],
    ["gutom", "gutom", "gu-TOM", "hungry"],
    ["busog", "busog", "bu-SOG", "full, had enough to eat"],
    ["kanin", "kanin", "KA-nin", "cooked rice", "It grew out of kain, eat"],
    ["tubig", "tubig", "TU-big", "water"],
    ["masarap", "masarap", "ma-sa-RAP", "delicious"],
  ]),
  ...W(6, [
    ["ulam", "ulam", "U-lam", "the dish you eat with rice"],
    ["manok", "manok", "ma-NOK", "chicken"],
    ["isda", "isda", "is-DA'", "fish"],
    ["gusto", "gusto", "gus-TO", "like, want", "From Spanish gusto"],
    ["ng", "ng", "NANG", "of, some", "Written with two letters, said nang"],
    ["kape", "kape", "ka-PE", "coffee", "From Spanish café"],
    ["mainit", "mainit", "ma-I-nit", "hot"],
    ["pahingi", "pahingi", "pa-hi-NGI'", "may I have some"],
  ]),
  ...W(7, [
    ["saan", "saan", "sa-AN", "where"],
    ["dito", "dito", "DI-to", "here"],
    ["doon", "doon", "do-ON", "over there"],
    ["bahay", "bahay", "BA-hay", "house, home"],
    ["galing", "galing", "GA-ling", "coming from"],
    ["sa", "sa", "SA", "in, at, to"],
    ["taga", "taga", "ta-GA", "from (where you live or grew up)"],
    ["nasa", "nasa", "NA-sa", "is at, is in"],
  ]),
  ...W(8, [
    ["kumain", "kumain", "ku-MA-in", "ate", "kain with um inside it"],
    ["kumakain", "kumakain", "ku-ma-KA-in", "is eating", "The first beat repeats, so it is still going on"],
    ["kakain", "kakain", "ka-KA-in", "will eat", "It repeats without um, so it has not started"],
    ["uminom", "uminom", "u-mi-NOM", "drank"],
    ["pumunta", "pumunta", "pu-mun-TA", "went"],
    ["bukas", "bukas", "BU-kas", "tomorrow", "Lean on the end instead, bu-KAS, and it means open"],
    ["kahapon", "kahapon", "ka-HA-pon", "yesterday"],
    ["ngayon", "ngayon", "nga-YON", "now, today", "It starts with the end of sing"],
  ]),
  ...W(9, [
    ["maganda", "maganda", "ma-gan-DA", "beautiful"],
    ["mabait", "mabait", "ma-ba-IT", "kind"],
    ["masaya", "masaya", "ma-sa-YA", "happy"],
    ["pagod", "pagod", "pa-GOD", "tired"],
    ["marunong", "marunong", "ma-RU-nong", "knows how to"],
    ["kaunti", "kaunti", "ka-un-TI'", "a little"],
    ["lang", "lang", "LANG", "only, just"],
    ["magtagalog", "mag-Tagalog", "mag-ta-GA-log", "speak Tagalog"],
  ]),
  ...W(10, [
    ["sige", "sige", "SI-ge", "okay, go ahead", "From Spanish sigue"],
    ["paalam", "paalam", "pa-A-lam", "goodbye"],
    ["ingat", "ingat", "I-ngat", "take care"],
    ["uli", "uli", "u-LI'", "again"],
    ["aalis", "aalis", "a-a-LIS", "will leave", "The first beat repeats, so it has not happened yet"],
    ["mahal", "mahal", "ma-HAL", "love, dear", "It also means expensive"],
    ["maraming", "maraming", "ma-RA-ming", "many, a lot of"],
    ["walanganuman", "walang anuman", "wa-LANG a-nu-MAN", "you're welcome"],
  ]),
  ...MORE.flatMap((l) => l.words),
];
const BY = new Map(WORDS.map((w) => [w.id, w]));
export const wordOf = (id) => BY.get(id);

// The same word in other clothes: spellings, forms the rules do not make, and the little ng that ties two words together.
const SAME = { kang: "ka", bang: "ba", "mag-tagalog": "magtagalog", rin: "din", raw: "daw", rito: "dito", roon: "doon", marami: "maraming", gising: "gumising", tulog: "matulog", mababait: "mabait", ulan: "umulan", saya: "masaya", ganda: "maganda", gaganda: "maganda", ingay: "maingay", init: "mainit", natakot: "takot", tumulong: "tulong", tinatanong: "magtanong", magbabayad: "bayaran", nabasa: "basahin", ibinabalik: "bumalik", inakyat: "umakyat", umalis: "aalis", bibilhin: "bumili", pinamili: "bumili", magsabi: "sabihin", nagsasabi: "sabihin", mahuhuli: "huli", kanila: "nila", ipon: "mag-ipon", kalimutan: "makalimutan", usapan: "mag-usap", dami: "dumami", "araw-araw": "araw", dalawampu: "dalawa" };
const NAMES = new Set(["sam", "ana", "ben", "rosa", "amerika", "maynila", "tagalog", "ingles"]);
/** Words that turn up in a line without having had a day of their own. They can be tapped for their meaning and are left out of every count. */
export const HELP = { ikaw: "you (on its own)", kailan: "when?", okay: "okay", ninyo: "your, by you (all of you)", inyo: "yours (all of you)", iyon: "that, over there", ayun: "there it is", kagabi: "last night", ilaw: "light", pinto: "door", maging: "become, be", naaalala: "remember", halika: "come here", bayan: "town", nito: "of this", niyan: "of that", maligaya: "joyful", magaling: "well done, good at", tikman: "taste it", presyo: "price", uy: "hey", ah: "ah", ha: "okay?" };
const FORMS = new Map(); for (const w of WORDS) { FORMS.set(w.tl.toLowerCase(), w.id); for (const f of w.forms ?? []) if (!FORMS.has(f)) FORMS.set(f, w.id); }
const plain = (t) => SAME[t] ?? (BY.has(t) ? t : FORMS.get(t)) ?? (t in HELP || NAMES.has(t) ? `=${t}` : null);
/** One written word: the id of the course word it is, "=word" for a name or a helper, or null. */
export const meet = (t) => { const w = t.toLowerCase(); return plain(w) ?? (w.endsWith("ng") ? plain(w.slice(0, -2)) ?? plain(w.slice(0, -1)) : null); };
/** The course words in a sentence, in order. A name or a helper is left out; a word the course does not teach comes back as "?word". */
export function wordsIn(text) {
  const flat = text.toLowerCase().replace(/walang anuman/g, "walanganuman").replace(/di ba\b/g, "diba").replace(/taga-/g, "taga ");
  return (flat.match(/[a-zñ]+(?:-[a-zñ]+)*/g) ?? []).map((t) => meet(t) ?? `?${t}`).filter((t) => t[0] !== "=");
}

// A day: what it is for, the lines you will say, one thing worth knowing, and a story made only of words you have.
// A story line is [who, Tagalog, English].
/** @typedef {{id:string, tl:string, en:string}} Line */
/** @returns {{n:number, leg:number, title:string, goal:string, know:string, lines:Line[], story:(Line & {who:string})[], ask:{q:string, options:string[]}}} */
const D = (n, title, goal, know, lines, story, ask) => ({ n, leg: 1, title, goal, know, lines: lines.map(([tl, en], i) => ({ id: `d${n}-${i + 1}`, tl, en })), story: story.map(([who, tl, en], i) => ({ id: `s${n}-${i + 1}`, who, tl, en })), ask: { q: ask[0], options: ask.slice(1) } }); // the first option is the right one
export const DAYS = [
  D(1, "At the door", "Greet someone's grandmother the right way", "Po is how you show respect. Say it to anyone older than you and people notice at once.",
    [["Magandang gabi po.", "Good evening."], ["Kumusta po?", "How are you?"], ["Ako si Sam.", "I'm Sam."], ["Salamat po.", "Thank you."]],
    [["ana", "Magandang gabi!", "Good evening!"], ["ben", "Magandang gabi po. Kumusta po?", "Good evening. How are you?"], ["ben", "Ako si Sam.", "I'm Sam."], ["ana", "Kumusta, Sam!", "Hello, Sam!"], ["ben", "Salamat po.", "Thank you."]],
    ["What time of day is it?", "Evening", "Morning", "It doesn't say"]),
  D(2, "Names", "Ask a name and give yours", "Siya means both he and she. Tagalog never makes you choose.",
    [["Ano ang pangalan mo?", "What's your name?"], ["Sam ang pangalan ko.", "My name is Sam."], ["Ito si Ana.", "This is Ana."], ["Siya si Ben.", "That's Ben."]],
    [["ana", "Magandang umaga! Ako si Ana.", "Good morning! I'm Ana."], ["ana", "Ano ang pangalan mo?", "What's your name?"], ["jun", "Sam ang pangalan ko.", "My name is Sam."], ["ana", "Kumusta, Sam! Ito si Ben.", "Hello, Sam! This is Ben."], ["ben", "Kumusta kayo?", "How are you both?"]],
    ["Who asks for a name?", "Ana", "Ben", "Sam"]),
  D(3, "The whole family", "Work out who is who", "When you meet an elder you can say Mano po, take their hand and touch it to your forehead.",
    [["Ito ang nanay ko.", "This is my mother."], ["Siya ang kapatid ko.", "He's my brother. She's my sister."], ["Kumusta po, Lola.", "Hello, Grandmother."], ["Ito ang pamilya ko.", "This is my family."]],
    [["ana", "Ito ang pamilya ko.", "This is my family."], ["ana", "Ito ang nanay ko. Siya ang lola ko.", "This is my mother. She's my grandmother."], ["jun", "Magandang gabi po, Lola.", "Good evening, Grandmother."], ["ana", "Ito si Ben. Siya ang kapatid ko.", "This is Ben. He's my brother."], ["jun", "Kumusta, Ben!", "Hello, Ben!"]],
    ["Who is Ben to Ana?", "Her brother", "Her husband", "Her father"]),
  D(4, "Yes and no", "Answer the questions everyone asks", "Expect to be asked if you're married and whether you have children. It's friendly, and hindi pa or wala pa keeps it light.",
    [["May kapatid ka ba?", "Do you have a brother or sister?"], ["Opo, may kapatid po ako.", "Yes, I have a brother or sister."], ["Wala pa po.", "Not yet."], ["Hindi po ako si Ben.", "I'm not Ben."]],
    [["lola", "May kapatid ka ba, Sam?", "Do you have a brother or sister, Sam?"], ["jun", "Opo, may kapatid po ako.", "Yes, I do."], ["lola", "May asawa ka ba?", "Do you have a husband or wife?"], ["jun", "Wala pa po.", "Not yet."], ["lola", "May anak ka ba?", "Do you have children?"], ["jun", "Wala po.", "No, none."]],
    ["Is Sam married?", "Not yet", "Yes", "It doesn't say"]),
  D(5, "Come and eat", "Say you're hungry, then say you're full", "Kain na tayo is an invitation to whoever is nearby. You'll hear it before you hear almost anything else.",
    [["Kain na tayo!", "Let's eat!"], ["Gutom ka na ba?", "Are you hungry now?"], ["Busog na po ako.", "I'm full now."], ["Masarap ang kanin.", "The rice is delicious."]],
    [["lola", "Gutom ka na ba, Sam?", "Are you hungry now, Sam?"], ["jun", "Opo, gutom na po ako.", "Yes, I'm hungry."], ["lola", "Kain na tayo! Ito ang tubig mo.", "Let's eat! Here's your water."], ["jun", "Masarap po!", "It's delicious!"], ["lola", "Gutom ka pa ba?", "Are you still hungry?"], ["jun", "Hindi na po. Busog na ako.", "Not any more. I'm full."]],
    ["How is Sam at the end?", "Full", "Still hungry", "Tired"]),
  D(6, "At the table", "Ask for what you want", "Rice is the meal and ulam is what goes with it, so the question is always what the ulam is.",
    [["Gusto ko po ng kape.", "I'd like some coffee."], ["Pahingi po ng tubig.", "May I have some water?"], ["Mainit ang kape.", "The coffee is hot."], ["May manok ba?", "Is there any chicken?"]],
    [["ana", "May manok, may isda.", "There's chicken, there's fish."], ["ana", "Gusto mo ba ng isda?", "Would you like some fish?"], ["jun", "Hindi po. Gusto ko po ng manok.", "No, I'd like some chicken."], ["jun", "Masarap ang ulam!", "The food is delicious!"], ["ana", "Gusto mo ba ng kape? Mainit pa.", "Would you like coffee? It's still hot."], ["jun", "Pahingi po ng tubig.", "May I have some water?"]],
    ["What does Sam eat?", "Chicken", "Fish", "Only rice"]),
  D(7, "Where are you from?", "Say where you live and where you've been", "Taga is where you belong and galing is where you just were, so the two questions have different answers.",
    [["Taga saan ka?", "Where are you from?"], ["Taga-Amerika po ako.", "I'm from America."], ["Saan ka galing?", "Where have you just been?"], ["Nasa bahay po si Lola.", "Grandmother is at home."]],
    [["ben", "Saan ka galing, Ana?", "Where have you been, Ana?"], ["ana", "Galing ako sa bahay.", "I've just come from the house."], ["ben", "Nasa bahay ba si Lola?", "Is Grandmother at home?"], ["ana", "Oo, nasa bahay siya.", "Yes, she's at home."], ["ben", "Taga saan ka, Sam?", "Where are you from, Sam?"], ["jun", "Taga-Amerika ako.", "I'm from America."]],
    ["Where is Lola?", "At home", "In America", "On her way"]),
  D(8, "Yesterday, now, tomorrow", "Say what happened and what's next", "Kumain ka na ba, have you eaten yet, is how people say they care about you.",
    [["Kumain ka na ba?", "Have you eaten yet?"], ["Kumain na po ako.", "I've already eaten."], ["Pumunta ako dito kahapon.", "I came here yesterday."], ["Kakain tayo bukas.", "We'll eat tomorrow."]],
    [["ana", "Pumunta ako dito kahapon.", "I came here yesterday."], ["ana", "Kumain ako ng isda.", "I ate fish."], ["ana", "Ngayon, kumakain ako ng manok.", "Now I'm eating chicken."], ["ben", "Kakain ka ba dito bukas?", "Will you eat here tomorrow?"], ["ana", "Oo, kakain tayo bukas!", "Yes, we'll eat tomorrow!"]],
    ["What did Ana eat yesterday?", "Fish", "Chicken", "She didn't eat"]),
  D(9, "Kind words", "Say something nice and mean it", "Say kaunti lang po when someone praises your Tagalog. It's modest, and it's also good Tagalog.",
    [["Marunong ka bang mag-Tagalog?", "Do you know how to speak Tagalog?"], ["Kaunti lang po.", "Only a little."], ["Mabait ang lola mo.", "Your grandmother is kind."], ["Masaya po ako dito.", "I'm happy here."]],
    [["lola", "Marunong ka bang mag-Tagalog?", "Do you know how to speak Tagalog?"], ["jun", "Kaunti lang po.", "Only a little."], ["lola", "Pagod ka na ba?", "Are you tired now?"], ["jun", "Hindi pa po. Masaya po ako dito.", "Not yet. I'm happy here."], ["jun", "Maganda po ang bahay!", "The house is beautiful!"], ["lola", "Salamat, Sam.", "Thank you, Sam."]],
    ["How much Tagalog does Sam speak?", "A little", "None", "A lot"]),
  D(10, "Saying goodbye", "Leave so well that they ask you back", "Goodbyes take a while. Say aalis na po ako early and expect food for the road.",
    [["Aalis na po ako.", "I'm leaving now."], ["Maraming salamat po.", "Thank you very much."], ["Ingat ka.", "Take care."], ["Mahal ko ang pamilya ko.", "I love my family."]],
    [["jun", "Aalis na po ako, Lola.", "I'm leaving now, Grandmother."], ["lola", "Aalis ka na ba?", "Are you leaving already?"], ["jun", "Opo. Maraming salamat po.", "Yes. Thank you very much."], ["lola", "Walang anuman. Ingat ka, Sam.", "You're welcome. Take care, Sam."], ["lola", "Kain tayo uli bukas!", "Let's eat again tomorrow!"], ["jun", "Sige po! Paalam po!", "Okay! Goodbye!"]],
    ["What does Lola want to do tomorrow?", "Eat together again", "Go to America", "Rest at home"]),
  ...MORE.flatMap((l) => l.days),
];

/** The Same Clip: one conversation at the speed people talk, heard on the first day and again on the last. */
export const CLIP = [
  ["lola", "Magandang gabi! Ano ang pangalan mo?", "Good evening! What's your name?"],
  ["jun", "Magandang gabi po. Ako si Sam.", "Good evening. I'm Sam."],
  ["lola", "Kumusta ka, Sam? Kumain ka na ba?", "How are you, Sam? Have you eaten yet?"],
  ["jun", "Hindi pa po.", "Not yet."],
  ["ana", "Lola, gutom na siya!", "Grandmother, he's hungry!"],
  ["lola", "Sige, kain na tayo! May manok, may isda.", "Okay, let's eat! There's chicken, there's fish."],
  ["jun", "Masarap po ang ulam!", "The food is delicious!"],
  ["lola", "Mainit pa ang kanin. Gusto mo ba ng kape?", "The rice is still hot. Would you like some coffee?"],
  ["jun", "Pahingi lang po ng tubig.", "Just some water, please."],
  ["ana", "Taga saan ka, Sam?", "Where are you from, Sam?"],
  ["jun", "Taga-Amerika ako.", "I'm from America."],
  ["lola", "Nasa Amerika ba ang pamilya mo?", "Is your family in America?"],
  ["jun", "Opo. Nasa bahay po ang nanay ko.", "Yes. My mother is at home."],
  ["ana", "Marunong ka bang mag-Tagalog?", "Do you know how to speak Tagalog?"],
  ["jun", "Kaunti lang.", "Only a little."],
  ["lola", "Mabait ka, Sam. Kumain ka pa!", "You're kind, Sam. Eat some more!"],
  ["jun", "Busog na po ako. Maraming salamat po, Lola.", "I'm full now. Thank you very much, Grandmother."],
  ["lola", "Aalis ka na ba? Kain tayo uli bukas!", "Are you leaving already? Let's eat again tomorrow!"],
  ["jun", "Sige po! Masaya po ako ngayon.", "Okay! I'm happy today."],
  ["lola", "Ingat ka!", "Take care!"],
].map(([who, tl, en], i) => ({ id: `c-${i + 1}`, who, tl, en }));

/** The gate at the end of a leg: they speak, and you answer with the reply that makes sense. The first reply is the right one. The first leg's gate is made of the clip itself. */
const G1 = [[0, ["Maganda po ang isda.", "Bukas po ang kape."]], [2, ["Nasa bahay po ang ulam.", "Taga saan po ang kanin?"]], [5, ["Pagod po ang manok!", "Aalis na po ang tubig!"]], [7, ["Galing po ako sa isda.", "Mabait po ang kanin."]], [9, ["Gutom ang bahay ko.", "Kahapon ako si Ana."]], [11, ["Wala pa po. Mainit po ang nanay ko.", "Opo. Kakain po ang bahay."]], [13, ["Marunong ang isda.", "Nasa lola ko."]], [17, ["Hindi po ako manok.", "Uminom po ang pamilya."]]];
export const GATES = [G1.map(([at, no]) => ({ id: CLIP[at].id, who: CLIP[at].who, tl: CLIP[at].tl, en: CLIP[at].en, reply: { id: CLIP[at + 1].id, tl: CLIP[at + 1].tl, en: CLIP[at + 1].en }, replies: [CLIP[at + 1].tl, ...no] })), ...MORE.map((l) => l.gate)];

/** Pairs that differ only in where you lean, or in a catch at the end. [first, meaning, second, meaning, what to listen for] */
export const PAIRS = [
  ["bukas", "BU-kas", "tomorrow", "bu-KAS", "open"],
  ["baka", "BA-ka", "cow", "ba-KA", "maybe"],
  ["hapon", "HA-pon", "afternoon", "ha-PON", "Japanese person"],
  ["pito", "PI-to", "whistle", "pi-TO", "seven"],
  ["aso", "A-so", "dog", "a-SO", "smoke"],
].map(([id, sayA, enA, sayB, enB]) => ({ id, a: { say: sayA, en: enA }, b: { say: sayB, en: enB } }));
export const VOICES = { ana: "Ana", ben: "Ben", lola: "Lola Rosa", jun: "Jun" };
/** Which voices say a word: they take turns, so that no word belongs to one person. From day 11 there is one recording of each. */
export const voicesOf = (id) => { const all = Object.keys(VOICES), i = WORDS.indexOf(wordOf(id)); if (i >= 80) return [all[i % 4], all[i % 4]]; return [all[i % 4], all[(i + 1 + (Math.floor(i / 4) % 3)) % 4]]; };
/** Who says a day's line: always two different people. */
export const lineVoices = (day, i) => { const all = Object.keys(VOICES); if (day > 10) return [all[(day + i) % 4], all[(day + i) % 4]]; return [all[(day + i) % 4], all[(day + i + 2) % 4]]; };
