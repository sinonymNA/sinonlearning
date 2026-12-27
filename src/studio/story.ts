// The story builder: five questions every good explainer answers, in the order
// a viewer needs them. The answers are the script, word for word.
export const beats = [
  { id: "hook", name: "Question", ask: "What will people need to know the answer to?", hint: "Start with the strangest true thing, in one sentence if you can.", example: "How did a man who did not own the Eiffel Tower manage to sell it in 1925?" },
  { id: "world", name: "World", ask: "Where are we, and what does everyone there believe?", hint: "Name the place and the year. The app turns places into maps.", example: "Paris had just come through a war, the tower was rusting, and the newspapers wondered if the city could afford to keep it." },
  { id: "proof", name: "Evidence", ask: "What did you find that proves it?", hint: "A number, a document, a photograph, a quotation. Say where it is from.", example: "The tower held 7,300 tons of iron, which looked like a fortune to a scrap dealer." },
  { id: "turn", name: "Turn", ask: "What changes everything?", hint: "The moment the viewer realises they had it wrong.", example: "The buyer worked out that he had been tricked, but he was too ashamed to tell the police, so the man sold it again." },
  { id: "point", name: "Point", ask: "Why does it matter to somebody today?", hint: "Say what you think. This is the part only you can write.", example: "The trick worked because people badly want to be let in on a secret, and they still do." },
] as const;
export type Answers = Partial<Record<(typeof beats)[number]["id"], string>>;

export const storyFrom = (a: Answers) => beats.map((b) => a[b.id]?.trim()).filter(Boolean).join("\n\n");
