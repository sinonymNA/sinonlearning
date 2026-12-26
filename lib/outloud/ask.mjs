// The questions. The app only ever asks: it never offers a sentence, a plot or an answer. Pure: chance is passed in.
// Written to "you", because an answer said as the person in the scene is already close to the page.
// Each is [question, a smaller one for when nothing comes].
export const BEATS = {
  start: [
    ["Where are you, and what did you just walk in from?", "What is under your feet?"],
    ["What is the first thing you notice here, before anybody speaks?", "Name one thing you can see that nobody else would mention."],
    ["What time is it, and what should you be doing instead?", "Is it light or dark outside?"],
    ["What are you holding, and why have you still got it?", "Where are your hands?"],
    ["Who gets there first, and how do you know they’re coming?", "Do you hear them or see them?"],
    ["What did you promise yourself on the way here?", "Did you believe it?"],
    ["What’s different about this place since the last time you were in it?", "What has been moved?"],
  ],
  see: [
    ["What does it smell like, and what does that take you back to?", "Is it a good smell or a bad one?"],
    ["Pick the oldest thing in the room. Where did it come from?", "Who touched it last?"],
    ["What can you hear when nobody’s talking?", "Is it inside or outside?"],
    ["Look at the person closest to you. What are their hands doing?", "Are they still or moving?"],
    ["What are they wearing, and what does it tell you about their day?", "Look at their shoes."],
    ["What’s the weather doing, and how does it get in here with you?", "Are you warm enough?"],
    ["What in this place is broken, and why has nobody fixed it?", "Who should have?"],
  ],
  want: [
    ["What do you want out of the next ten minutes?", "What would make you leave happy?"],
    ["What are you hoping nobody asks you?", "What would you say if they did?"],
    ["What are you pretending not to care about?", "Who can tell?"],
    ["What would you do right now if you were braver?", "What’s stopping you?"],
    ["Who do you need something from, and do they know it?", "What is it?"],
    ["What do you already know that the others don’t?", "How long have you known?"],
  ],
  talk: [
    ["Somebody finally says something. Who, and what are their exact words?", "Say it the way they’d say it."],
    ["What do you say back? Give me the words, out loud.", "Is it what you meant to say?"],
    ["What do they say that they think is kind, but isn’t?", "What does your face do?"],
    ["They ask you a question you don’t want. What is it, and how do you get out of it?", "Do you lie or change the subject?"],
    ["What do you nearly say, and what comes out instead?", "Start with what comes out."],
    ["Who interrupts, and what do they want?", "What do they say first?"],
    ["Say the argument out loud, both sides, as fast as they’d have it.", "Start with the first thing that was unfair."],
    ["What joke gets made, and does anybody laugh?", "Who made it, and why now?"],
  ],
  trouble: [
    ["What goes wrong?", "Make it something small."],
    ["What do you find out that you didn’t want to know?", "Who tells you, or how do you see it?"],
    ["Who isn’t telling the truth, and what gives them away?", "Watch their eyes or their hands."],
    ["What just got harder than it was a minute ago?", "What can’t you do any more?"],
    ["What did somebody bring up that was supposed to stay buried?", "How long has it been?"],
    ["Who’s angry, and how can you tell before they say so?", "What do they do with the nearest object?"],
  ],
  feel: [
    ["Where do you feel it in your body?", "Your stomach, your jaw, your hands?"],
    ["What does this remind you of? Tell me that memory as if it’s happening.", "How old are you in it?"],
    ["Who do you wish was standing here, and what would they say about this?", "What’s the way they’d say it?"],
    ["What do you tell yourself so you can keep going?", "Is it true?"],
    ["What are you not letting anybody see?", "What do you do to cover it?"],
  ],
  turn: [
    ["What do you decide, and what’s the first thing you do about it?", "Stand up, sit down, walk out?"],
    ["What do you do that surprises even you?", "Who sees it?"],
    ["Somebody changes their mind. Who, and what did it?", "What do they do that shows it?"],
    ["What do you do that you can’t take back?", "How fast does it happen?"],
    ["What do you see now that was there the whole time?", "Why did you miss it?"],
  ],
  end: [
    ["What’s the last thing you see before this scene ends?", "Make it one thing you could photograph."],
    ["Who has the last word, and what is it?", "Or does nobody say anything?"],
    ["You’re leaving. What do you take with you, and what do you leave behind?", "Do you look back?"],
    ["What do you know now that you didn’t when you walked in?", "Say it as plainly as you can."],
    ["What’s going to keep you awake tonight?", "What are you going to do about it in the morning?"],
  ],
  more: [
    ["Stay there a second. What did you skip?", "What happened between those two things?"],
    ["Go back to the best moment and slow it down. What happens in those three seconds?", "Start with a hand or a face."],
    ["What would the other person say really happened?", "What part would they leave out?"],
    ["Tell me about the part you’d rather not tell.", "Just the first sentence of it."],
    ["What’s happening in the corner while all of this goes on?", "Who else is there?"],
  ],
};
// The next two are about the book, and their answers go to the notes.
export const TALK = [
  ["{who}, what did you eat this morning, and who was there?", "If nobody, whose chair was empty?"], ["What do people in town get wrong about you?", "Who started it?"], ["What’s in your pockets right now?", "Which one would you be sorry to lose?"],
  ["Who do you owe an apology, and why haven’t you made it?", "What would you say first?"], ["What’s the best day you ever had?", "What was the weather?"], ["What do you do when you can’t sleep?", "What time is it, usually?"],
  ["Tell me about the last time you cried, or nearly did.", "Who saw?"], ["What’s a rule you’d never break?", "Have you come close?"], ["Who do you call first with good news?", "And if they don’t pick up?"],
  ["What do you want that you’d be embarrassed to say out loud?", "Say it anyway."], ["Whose voice do you hear when you mess up?", "What does it say?"], ["What are you good at that nobody’s noticed?", "Who taught you?"],
  ["What would you save if your house was on fire?", "Not a person. A thing."], ["What’s the worst thing you’ve ever done?", "Does anybody know?"], ["What are you waiting for?", "What happens if it never comes?"], ["If this story ends well for you, what are you doing on the last page?", "Who’s with you?"],
];
export const FIND = [
  ["What does {who} want most right now, and what’s the worst thing that could get in the way?", "A person, a place or a secret?"], ["What’s the question a reader is asking after your last page?", "When do they get the answer?"], ["What do you already know about the ending, even if it’s only a picture?", "Who’s in it?"],
  ["Who in this book is keeping a secret from {who}?", "What would it cost them to tell?"], ["Which two people haven’t met yet, and what happens when they do?", "Who talks first?"], ["What’s something you put on the page that you haven’t used yet?", "An object, a name, a place."],
  ["What would happen if {who} got exactly what they want tomorrow?", "What would go wrong?"], ["What scene have you been looking forward to writing?", "What has to happen first?"], ["What scene are you avoiding?", "What’s the first line of it?"], ["Whose side are you on, and what’s the best argument against them?", "Say it as the other side."],
  ["What does this place want to hide?", "Who already knows?"], ["What’s the lie {who} believes about themselves?", "Who will prove it wrong?"], ["What can’t be fixed in this story?", "Who keeps trying?"], ["What’s the smallest thing that could happen next that changes everything?", "Who notices it?"],
];
export const KINDS = { scene: { name: "Write the next scene", ends: "a rough scene" }, talk: { name: "Talk to somebody in the book", ends: "notes" }, find: { name: "Work out what happens next", ends: "notes" } };
export const LENGTHS = [[1, "One question"], [10, "10 minutes"], [20, "20 minutes"]];

const fill = (q, who) => ({ q: q[0].replaceAll("{who}", who || "your main character"), nudge: q[1] });
export const shuffled = (list, rand) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ORDER = ["start", "see", "want", "talk", "trouble", "feel", "talk", "turn"];
/** The questions for one walk, in order, with spares for somebody who talks fast and one to finish on. `own` are the book's questions and always come first; `asked` were asked lately and wait their turn. */
export function planWalk({ kind = "scene", minutes = 10, who = "", own = [], asked = [], rand }) {
  const old = new Set(asked), fresh = (list) => { const a = shuffled(list, rand); return [...a.filter((q) => !old.has(fill(q, who).q)), ...a.filter((q) => old.has(fill(q, who).q))].map((q) => fill(q, who)); };
  const need = minutes <= 1 ? 1 : Math.round(minutes / 1.7), mine = own.filter((q) => q?.q).map((q) => ({ q: q.q, nudge: q.nudge || "Take your time. Start with one thing you can see.", own: true }));
  if (kind !== "scene") { const all = [...mine, ...fresh(kind === "talk" ? TALK : FIND)]; return { list: all.slice(0, need), more: all.slice(need), end: null }; }
  if (need === 1) return { list: [mine[0] ?? fresh([...BEATS.start, ...BEATS.talk, ...BEATS.trouble])[0]], more: [], end: null };
  const decks = Object.fromEntries(Object.entries(BEATS).map(([k, v]) => [k, fresh(v)])), end = decks.end[0], list = mine.slice(0, need - 1), room = need - 1 - list.length;
  // A scene is walked from its door to its turn; a short one skips beats but keeps the order.
  const beats = room >= ORDER.length ? [...ORDER, ...Array.from({ length: room - ORDER.length }, (_, i) => ["trouble", "talk", "feel"][i % 3])].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)) : (list.length ? ["talk", "trouble", "feel", "turn", "see", "want", "start", "talk"] : ["start", "talk", "trouble", "want", "turn", "see", "feel", "talk"]).slice(0, room).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  for (const b of beats) { const q = decks[b].shift(); if (q) list.push(q); }
  return { list, more: [...mine.slice(need - 1), ...decks.more], end };
}
/** What to ask now, or null when the walk is over. The clock decides when to finish, never the number of questions. */
export function nextAsk(plan, done, seconds, minutes) {
  if (minutes <= 1) return done ? null : plan.list[0];
  const over = seconds > minutes * 60 - 75; if (plan.end) { if (plan.ended) return null; if (over && done) { plan.ended = true; return plan.end; } } else if (over && done) return null;
  const all = [...plan.list, ...plan.more]; if (done < all.length) return all[done]; if (plan.end && !plan.ended) { plan.ended = true; return plan.end; } return null;
}
