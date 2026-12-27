// Beat Isaac Newton: £500, six moments in 1720, and the choice to buy, sell or wait. Pure; money is whole pennies so nothing drifts.
// Prices are rounded from the sources named in COURSES.md. They differ from each other by a few weeks and a few pounds.
export const START = 500;
export const MOMENTS = [
  { when: "January", price: 128, news: "The South Sea Company offers to take over the country's debt. People are starting to talk about it." },
  { when: "Early April", price: 300, news: "Parliament says yes to the deal. The price has more than doubled since January." },
  { when: "Late May", price: 550, news: "Your friends are getting rich. New companies are popping up all over London." },
  { when: "Early June", price: 800, news: "Everybody you know owns some. The company lets people buy now and pay most of it later." },
  { when: "Summer", price: 1000, news: "One share now costs a thousand pounds. Some of the big owners are starting to sell." },
  { when: "End of September", price: 150, news: "The buyers ran out. The price has fallen about 85 percent from the top." },
];
export const fresh = () => ({ at: 0, cash: START * 100, shares: 0, log: [] });
export const worth = (g, at = g.at) => (g.cash + Math.round(g.shares * MOMENTS[at].price * 100)) / 100;
export const over = (g) => g.at >= MOMENTS.length - 1;
/** @param {"buy"|"sell"|"wait"} move everything goes in, or everything comes out */
export function play(g, move) {
  if (over(g)) return g; const p = MOMENTS[g.at].price; let { cash, shares } = g;
  if (move === "buy" && cash > 0) { shares += cash / 100 / p; cash = 0; } else if (move === "sell" && shares > 0) { cash += Math.round(shares * p * 100); shares = 0; } else if (move !== "wait") return g;
  return { at: g.at + 1, cash, shares, log: [...g.log, move] };
}
export const HELD = Math.round((START / MOMENTS[0].price) * MOMENTS.at(-1).price);
export const BEST = Math.round((START / MOMENTS[0].price) * Math.max(...MOMENTS.map((m) => m.price)));
/** What to say at the end. */
export function verdict(g) {
  const end = Math.round(worth(g)), bought = g.log.includes("buy"), out = g.shares === 0, twice = g.log.filter((m) => m === "buy").length > 1;
  if (!bought) return { end, title: "You stayed out", text: "You still have your £500. A lot of people would call that boring until the end of September." };
  if (end > START && out) return { end, title: "You beat Newton", text: `You got out in time and turned £500 into £${end.toLocaleString("en-US")}. Ask yourself honestly if you knew, or if you got lucky.` };
  if (end > START) return { end, title: "You came out ahead", text: `You held on through the crash and still have £${end.toLocaleString("en-US")}, because you bought before the crowd did.` };
  if (twice) return { end, title: "You did what Newton did", text: `You sold, then you went back in. Your £500 is now £${end.toLocaleString("en-US")}.` };
  return { end, title: "The bubble got you", text: `Your £500 is now £${end.toLocaleString("en-US")}. You bought when everybody else was buying, which is exactly how it gets most people.` };
}
