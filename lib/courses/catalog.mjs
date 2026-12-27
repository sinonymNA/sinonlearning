// The open courses. A week is `ready` when all of its parts exist; the others are shown as coming and never linked.
// `youtube`: put the video's id here when it is up, and the page plays it from YouTube instead of from this site.
export const COURSE = {
  id: "money", title: "Money: A World History", weeks: [
    { n: 1, name: "Before money", about: "Debts written on clay in Mesopotamia" }, { n: 2, name: "Coins and kings", about: "Who gets to say what money is" }, { n: 3, name: "Paper", about: "Song China prints the first paper money" },
    { n: 4, name: "Bankers", about: "The Medici, and how to move money without moving gold" }, { n: 5, name: "Silver", about: "A mountain in Potosí changes the world" }, { n: 6, name: "Companies", about: "The Dutch sell pieces of a business" },
    { n: 7, name: "Bubbles", about: "Why smart people pay crazy prices", id: "bubbles", ready: true }, { n: 8, name: "Slavery and capital", about: "The people whose work was stolen, and where the money went" }, { n: 9, name: "Gold", about: "Why countries tied their money to a metal" },
    { n: 10, name: "Collapse", about: "Germany in 1923 and Wall Street in 1929" }, { n: 11, name: "The Fed and 2008", about: "Who steps in when the banks break" }, { n: 12, name: "What's next", about: "Bitcoin, phones and money you can't touch" },
  ],
};
export const VIDEOS = [
  { n: 1, title: "The flower that cost a house", long: "2 min", youtube: "", ask: { q: "It's January 1637. Your neighbor just doubled their money on a bulb. What do you do?", choices: ["Buy one and hold on to it", "Buy one and sell it fast", "Stay out of it"], then: ["You'd have been holding it in February, when the buyers stopped showing up.", "That works if you sell before February. The people who bought in the last week thought they'd be fast too.", "You'd have missed the climb and the crash. It probably would have been hard to watch your neighbor get rich for a month."] } },
  { n: 2, title: "Newton loses a fortune", long: "3 min", youtube: "", ask: { q: "Newton had already won. Why do you think he went back in?", choices: ["He was greedy", "He hated missing out", "He really believed in the company"], then: ["Maybe. You'd want a letter where he says how much he hoped to make.", "Lots of historians lean this way, because he bought back at about twice the price. We still don't have his own words on it.", "Maybe. You'd want to see whether he kept his shares after the crash, and he did hold on to some."] } },
  { n: 3, title: "Would you see it coming?", long: "2 min", youtube: "", ask: null },
].map((v) => ({ ...v, file: `/courses/bubbles/part-${v.n}.mp4`, words: `/courses/bubbles/part-${v.n}.vtt`, poster: `/courses/bubbles/part-${v.n}.webp` }));
export const STEPS = [{ id: "watch", name: "Watch", about: "A video lecture in three short parts" }, { id: "read", name: "Read", about: "The story, with four real documents" }, { id: "do", name: "Do", about: "Try to beat Isaac Newton, then write a warning" }, { id: "check", name: "Check", about: "Five questions that explain every answer" }];
