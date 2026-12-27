// Demo episode: the Dojima Rice Exchange, Osaka, 1730. The chart is labelled
// illustrative on purpose; replace it with sourced figures.
import { parseStoryboard, type Storyboard } from "./schema.ts";

const osaka = [135.5, 34.69], edo = [139.69, 35.69];
const sticker = (name: string, aspect: number, more: object) => ({ kind: "image", mediaUrl: `/studio/stickers/${name}.svg`, mediaType: "image", mediaName: name, aspect, ...more });

const res = parseStoryboard({
  meta: { title: "Rice, Promises and the First Futures Market", score: "curious", musicVolume: 0.3 },
  scenes: [
    {
      id: "open", type: "title", durationInSeconds: 4.5, kicker: "Osaka, 1730", title: "They traded rice that *didn't exist*", subtitle: "Inside an early futures market",
      narrationText: "Who pays for rice nobody has grown yet?",
      layers: [
        sticker("rice-bale", 1.625, { x: 0.78, y: 0.62, w: 0.3, rotation: -8, start: 0.6, enter: "stamp", motion: "float" }),
        sticker("gold-koban", 0.64, { x: 0.93, y: 0.34, w: 0.09, rotation: 14, start: 1, enter: "pop", motion: "wiggle" }),
        sticker("gold-koban", 0.64, { x: 0.66, y: 0.36, w: 0.07, rotation: -20, start: 1.2, enter: "pop", motion: "float" }),
      ],
    },
    {
      id: "osaka-map", type: "map", durationInSeconds: 7, projection: "orthographic", focusCoords: [136.4, 35.3], zoom: 13, headline: "Osaka", subtitle: "The nation's kitchen",
      narrationText: "In Tokugawa Japan, samurai were paid in rice, and Osaka is the city where that rice became money.",
      highlights: [{ country: "Japan" }],
      pins: [{ label: "Osaka", coords: osaka }, { label: "Edo", coords: edo, style: "flag" }],
      routes: [{ from: osaka, to: edo, label: "Goods and credit", traveller: "ship", bend: 0.35, style: "dashed" }],
    },
    {
      id: "tickets", type: "framedClip", durationInSeconds: 6.5, frameStyle: "torn", mediaUrl: "/studio/rice-ticket.svg", mediaType: "image", fit: "cover",
      sourceLabel: "Illustration: Sinon Learning", caption: "Rice tickets and the bales behind them", highlightQuote: "A paper promise, traded like the rice itself.",
      narrationText: "Instead of hauling bales around, merchants traded rice tickets, which were promises for rice in a warehouse.",
      layers: [
        { kind: "mark", shape: "circle", x: 0.503, y: 0.405, w: 0.19, aspect: 0.72, start: 2.4, enter: "draw", thickness: 12 },
        { kind: "text", font: "hand", text: "worth real rice!", x: 0.235, y: 0.18, w: 0.28, size: 0.075, rotation: -5, start: 3, enter: "type" },
        { kind: "mark", shape: "curve", x: 0.375, y: 0.25, w: 0.075, aspect: 1.35, start: 3.4, enter: "draw", thickness: 9 },
      ],
    },
    {
      id: "swap", type: "versus", durationInSeconds: 7, headline: "One ticket, two jobs",
      narrationText: "You could swap a ticket for rice, or sell it to someone who never wanted rice at all.",
      left: { label: "Hand it in", note: "Collect rice from the warehouse", mediaUrl: "/studio/stickers/kura-warehouse.svg", mediaType: "image" },
      right: { label: "Sell it on", note: "Profit if the price has risen", mediaUrl: "/studio/stickers/gold-koban.svg", mediaType: "image" },
      layers: [{ kind: "text", font: "hand", text: "no rice needed!", x: 0.87, y: 0.3, w: 0.2, size: 0.065, rotation: 7, fill: "tape", start: 3.6, enter: "bounce", motion: "swing" }],
    },
    {
      id: "news", type: "dive", durationInSeconds: 9, screen: "tv", label: "CH 3", mediaUrl: "/studio/rice-news.mp4", mediaType: "video", look: "bw",
      caption: "If Osaka had had the evening news", sourceLabel: "Animation: Sinon Learning",
      narrationText: "If Osaka had had television in 1730, one story would have led the evening news.",
    },
    {
      id: "futures", type: "dataCallout", durationInSeconds: 7, headline: "The market goes official", metric: "1730", sublabel: "The shogunate recognises trading at Dojima",
      narrationText: "In 1730 the shogunate officially recognised trading at Dojima, including contracts for rice not yet delivered.",
      chartPoints: [42, 47, 44, 55, 51, 63, 58, 71, 66, 78], chartLabel: "Illustrative price swings, not historical data",
      layers: [{ kind: "text", font: "hand", text: "prices move every day", x: 0.74, y: 0.815, w: 0.46, size: 0.065, rotation: -3, start: 3.2, enter: "type" }],
    },
    {
      id: "years", type: "timeline", durationInSeconds: 8, headline: "From warehouse to exchange",
      narrationText: "The market moved to Dojima in 1697 and won approval in 1730, over a century before Chicago built its own.",
      events: [
        { date: "1697", label: "The rice market moves to Dojima", mediaUrl: "/studio/stickers/kura-warehouse.svg" },
        { date: "1730", label: "The shogunate approves it", mediaUrl: "/studio/stickers/rice-ticket.svg" },
        { date: "1848", label: "Chicago founds its Board of Trade", mediaUrl: "/studio/stickers/rice-bale.svg" },
      ],
    },
    {
      id: "end", type: "title", durationInSeconds: 4.5, hushAt: 1.9, effects: ["money"], align: "center", backdrop: "contours", title: "A promise is worth *what people believe*",
      narrationText: "What the merchants were really trading was trust.",
      layers: [{ kind: "mark", shape: "underline", x: 0.5, y: 0.7, w: 0.42, aspect: 9, start: 1.6, enter: "draw", thickness: 12 }],
    },
    {
      id: "credits", type: "credits", durationInSeconds: 4.5, people: [{ role: "Researched, written and drawn by", name: "Sinon Learning" }],
      sources: ["Animation, tickets, coins and warehouse: Sinon Learning", "Maps: Natural Earth, public domain", "Price chart: illustrative, not historical data"],
    },
  ],
});
if (!res.ok) throw new Error("The demo episode is not valid: " + res.errors.join("; "));
export const demoStoryboard: Storyboard = res.storyboard;
