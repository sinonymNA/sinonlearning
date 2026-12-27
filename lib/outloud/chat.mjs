// The two things a chatbot may do for a writer: ask better questions, and put in the commas. It is never asked for a sentence or an idea, and what it sends back is checked. Pure.
import { lastLines } from "./book.mjs";
import { count } from "./tidy.mjs";
const NEVER = "Never write a sentence for my book. Never suggest what should happen, what a character feels or what the answer is.";
/** The whole prompt: my latest chapters, and an order to ask and nothing else. */
export function askPrompt(b, wish = "") {
  let room = 9000; const parts = [];
  for (const c of [...b.chapters].reverse()) { const n = count(c.text); if (parts.length && n > room) { parts.unshift(`${c.title} (only the end)\n\n${lastLines(c.text, 250)}`); room -= 250; if (room < 500) break; continue; } parts.unshift(`${c.title}\n\n${c.text}`); room -= n; if (room < 500) break; }
  return `I am writing a novel called "${b.title}". I write it by talking: an app asks me a question out loud while I walk, I answer as the character, and my answer becomes the page. Read what I have, then write the questions for my next walks.

${NEVER} You only ask.

What makes a good question here:
- It is about this book: name the people, places and objects that are already in it.
- It can be answered out loud in a minute or two by somebody who is walking.
- It says "you" to the character who tells the scene.
- It asks for something you could see or hear: a thing, a face, the exact words somebody says. Do not ask for themes.
- It does not hide an answer in it, and it does not decide anything I have not decided.
- Together, the questions of a scene go in order, from arriving to leaving.
- Each has a NUDGE: a smaller, easier question for when I go quiet.
${wish.trim() ? `\nWhat I want to work on next: ${wish.trim()}\n` : ""}
Give me three sets: two scenes that could come next, and one TALK, where I sit down with one of the characters. Then list anything that does not add up in what I wrote, such as dates, ages, names or who knows what. Answer in exactly this form and nothing else:

SCENE: a short plain name for it
WHO: the character who tells it
Q: the question
NUDGE: the smaller question
Q: ...
NUDGE: ...

TALK: a short plain name
WHO: the character
Q: ...
NUDGE: ...

NOTICED: one thing that does not add up, in one plain sentence
NOTICED: ...

Eight questions in each set.

MY BOOK SO FAR

${parts.join("\n\n\n")}
`;
}
/** Asks for punctuation and nothing else. compare() then shows every word that was put in or left out. */
export const tidyPrompt = (text, people = []) => `This is a rough scene from my novel. I said it out loud, so the punctuation is a mess. Please put in the punctuation, the quotation marks and the paragraph breaks, and start a new paragraph when somebody else speaks.

Keep every one of my words, in my order. Do not add a word, take one out, fix my grammar or make it better. An app will compare your answer with mine word by word.${people.length ? `\n\nNames in the book: ${people.map((p) => p.name).join(", ")}.` : ""}

Answer with the scene and nothing else.

${text}
`;
const bare = (l) => l.replace(/^[\s>*#•\-–]+/, "").replace(/\*\*|__/g, "").trim();
/** Reads the answer however it was dressed up: bold, numbered, in a code block or with chat around it. */
export function readAsks(answer) {
  const cards = [], noticed = []; let card = null, last = null;
  for (const line of String(answer ?? "").split(/\r?\n/)) {
    const l = bare(line).replace(/^\d+[.)]\s*/, ""); if (!l || /^`{3}/.test(l)) { last = null; continue; }
    const m = /^(SCENE|TALK|WHO|WHERE|Q(?:UESTION)?|NUDGE|NOTICED)\s*\d*\s*[:.–-]\s*(.*)$/i.exec(l), key = m?.[1].toUpperCase(), v = m?.[2].trim();
    if (!m) { if (last && !/^(here|sure|i |let me|hope)/i.test(l)) last.add(l); continue; }
    if (key === "SCENE" || key === "TALK") { card = { title: v || (key === "TALK" ? "A talk" : "A scene"), kind: key === "TALK" ? "talk" : "scene", who: "", questions: [] }; cards.push(card); last = null; }
    else if (key === "NOTICED") { if (v && !/^(nothing|none)\b/i.test(v)) { noticed.push(v); const i = noticed.length - 1; last = { add: (t) => { noticed[i] += ` ${t}`; } }; } }
    else { if (!card) { card = { title: "Questions", kind: "scene", who: "", questions: [] }; cards.push(card); } if (key === "WHO") card.who = v.replace(/[.,(].*$/, "").trim(); else if (key === "NUDGE") { const q = card.questions.at(-1); if (q) q.nudge = v; } else if (key.startsWith("Q") && v) { const q = { q: v, nudge: "" }; card.questions.push(q); last = { add: (t) => { q.q += ` ${t}`; } }; } }
  }
  return { cards: cards.filter((c) => c.questions.length), noticed };
}
/** A tidied scene without the chat around it. */
export const readScene = (answer) => { const t = String(answer ?? "").replace(/\r/g, "").trim(), code = /```\w*\n([\s\S]*?)```/.exec(t); return (code ? code[1] : t.replace(/^(?:(?:sure|of course|certainly)\b[^\n]{0,120}|here(?:'s| is| you)[^\n]{0,100}:)\s*\n+/i, "")).replace(/^(?:---+|\*\*\*)\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim(); };
