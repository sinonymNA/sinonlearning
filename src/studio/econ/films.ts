// The example films. Each one is an ordinary project, made of the same scenes,
// objects and numbers as anything built by hand, so each is also a template.
// The figures are invented unless a source is named, and the picture says so.
import { parseStoryboard, type Storyboard } from "../schema.ts";

type Loose = Record<string, unknown>;
const at = (x: number, y: number, w: number, h: number, tall?: [number, number, number, number]) => ({ x, y, w, h, ...(tall ? { tall: { x: tall[0], y: tall[1], w: tall[2], h: tall[3] } } : {}) });
const film = (title: string, econ: Loose, scenes: Loose[], meta: Loose = {}): Storyboard => {
  const res = parseStoryboard({ meta: { title, theme: "everyday", fonts: "modern", captions: "bar", grain: true, score: "none", soundEffects: true, ...meta }, econ, scenes: scenes.map((s, i) => ({ id: `s${i + 1}`, type: "econ", ...s })) });
  if (!res.ok) throw new Error(`${title}: ${res.errors.join("; ")}`);
  return res.storyboard;
};
const money = (id: string, name: string, value: number, more: Loose = {}) => ({ id, name, value, start: value, unit: "money", ...more });

export function burgerFilm(): Storyboard {
  const costs = ["ingredients", "labor", "rent", "utilities", "packaging", "other"];
  const lines = [
    { id: "ingredients", name: "Ingredients", value: "ingredients", prop: "ingredients" }, { id: "labor", name: "Labor", value: "labor", prop: "worker" }, { id: "rent", name: "Rent", value: "rent", prop: "building" },
    { id: "utilities", name: "Utilities", value: "utilities", prop: "power" }, { id: "packaging", name: "Packaging", value: "packaging", prop: "packaging" }, { id: "other", name: "Other operating costs", value: "other", prop: "other" },
  ];
  const sale = (view: string, more: Loose) => ({ id: "sale", kind: "breakdown", name: "Where the money goes", view, title: "Order 0142", item: "Burger", totalName: "Total", total: "price", lines, restName: "Left over", lossName: "Short by", restProp: "shop", ...more });
  const burger = (more: Loose) => ({ id: "burger", kind: "prop", name: "Product", art: "burger", ...more });
  return film("Where a $15 burger goes", {
    variables: [
      money("price", "Price of one burger", 15, { min: 0, note: "Before sales tax and tips." }),
      money("ingredients", "Ingredients", 4.5, { min: 0 }), money("labor", "Labor", 4, { min: 0 }), money("rent", "Rent", 1.5, { min: 0 }), money("utilities", "Utilities", 0.75, { min: 0 }), money("packaging", "Packaging", 0.5, { min: 0 }), money("other", "Other operating costs", 2.25, { min: 0 }),
      { id: "costs", name: "All costs", unit: "money", formula: costs.join(" + "), note: "What this sale is charged with in the accounts. Rent is not handed over burger by burger." },
      { id: "profit", name: "Left over from this sale", unit: "money", formula: "price - costs" },
      { id: "margin", name: "Operating margin", unit: "percent", formula: "profit / price" },
    ],
    scenarios: [{ id: "dearer", name: "Ingredients cost more", set: { ingredients: 5.75 } }],
  }, [
    { headline: "The burger and its price", durationInSeconds: 4, ground: "counter", shots: [{ at: 0, x: 0.5, y: 0.5, zoom: 1.07, glide: 4 }], objects: [
      burger({ ...at(0.41, 0.52, 0.38, 0.58, [0.46, 0.53, 0.76, 0.35]), enter: "none", apart: 0.55, keys: [{ at: 0.1, over: 0.9, ease: "settle", apart: 0 }] }),
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.755, 0.38, 0.31, 0.34, [0.68, 0.27, 0.5, 0.19]), rotation: 5, at: 0.9, over: 0.9 },
    ] },
    { headline: "The receipt", durationInSeconds: 5, ground: "counter", objects: [
      burger({ ...at(0.17, 0.61, 0.24, 0.36, [0.24, 0.635, 0.38, 0.17]) }),
      sale("receipt", { ...at(0.455, 0.31, 0.18, 0.34, [0.6, 0.375, 0.34, 0.2]), at: 0.4, over: 1.3, keys: [{ at: 2.5, over: 1, x: 0.79, y: 0.42, w: 0.31, h: 0.54, tall: { x: 0.6, y: 0.3, w: 0.62, h: 0.34 } }] }),
      { id: "register", kind: "prop", name: "Cash register", art: "register", ...at(0.5, 0.6, 0.31, 0.44, [0.68, 0.6, 0.56, 0.25]), at: 0.1, keys: [{ at: 2.5, over: 1, x: 0.45, tall: { x: 0.68, y: 0.6, w: 0.56, h: 0.25 } }] },
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.49, 0.4, 0.12, 0.13, [0.68, 0.43, 0.26, 0.09]), rotation: 0, at: 0.9, over: 1, until: 1.9 },
    ] },
    { headline: "What the total covers", durationInSeconds: 7, objects: [
      burger({ ...at(0.12, 0.52, 0.17, 0.28, [0.2, 0.155, 0.28, 0.12]) }),
      sale("split", { ...at(0.61, 0.52, 0.7, 0.86, [0.52, 0.525, 0.86, 0.6]), over: 1.2, lines: lines.map((l, i) => ({ ...l, at: 1.3 + i * 0.75 })) }),
    ] },
    { headline: "What is left", durationInSeconds: 5, shots: [{ at: 0.2, x: 0.6, y: 0.62, zoom: 1.055, glide: 3.4 }], objects: [
      sale("split", { ...at(0.36, 0.55, 0.56, 0.8, [0.52, 0.385, 0.84, 0.5]), over: 1.2, focus: ["rest"], restProp: undefined }),
      { id: "shop", kind: "prop", name: "Restaurant", art: "shop", ...at(0.81, 0.7, 0.28, 0.44, [0.25, 0.735, 0.36, 0.17]), enter: "pop", at: 0.8 },
      { id: "left", kind: "figure", name: "Amount left", value: "profit", label: "left over from this sale", lossLabel: "lost on this sale", tone: "auto", size: 130, ...at(0.81, 0.24, 0.32, 0.24, [0.7, 0.715, 0.54, 0.1]), at: 1.5 },
      { id: "margin", kind: "note", name: "Margin", text: "{margin} operating margin", size: 48, ...at(0.81, 0.4, 0.36, 0.08, [0.7, 0.79, 0.56, 0.05]), at: 2.4 },
    ] },
    { headline: "One cost goes up", durationInSeconds: 7, scenario: "dearer", objects: [
      sale("split", { ...at(0.36, 0.53, 0.58, 0.86, [0.52, 0.38, 0.84, 0.5]), at: 1.5, over: 2, ghost: "base", restProp: "shop" }),
      { id: "change", kind: "note", name: "The change", look: "slip", text: "Ingredients {ingredients@dearer - ingredients@base|sign}", size: 46, ...at(0.81, 0.55, 0.26, 0.12, [0.5, 0.815, 0.7, 0.055]), at: 0.7 },
      { id: "same", kind: "note", name: "What stays", text: "Price and the other costs stay the same", size: 42, ...at(0.81, 0.7, 0.26, 0.14, [0.5, 0.87, 0.84, 0.05]), at: 1.1 },
      { id: "left", kind: "figure", name: "Amount left", value: "profit", label: "left over from this sale", lossLabel: "lost on this sale", tone: "auto", size: 130, ...at(0.81, 0.24, 0.32, 0.24, [0.5, 0.725, 0.84, 0.1]), at: 1.5, over: 2 },
    ] },
    { headline: "Same price, two results", durationInSeconds: 7, ground: "counter", scenario: "dearer", objects: [
      burger({ ...at(0.2, 0.59, 0.29, 0.42, [0.3, 0.67, 0.5, 0.2]), at: 0.4 }),
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.39, 0.32, 0.19, 0.22, [0.74, 0.6, 0.4, 0.14]), rotation: 5, at: 0.8, over: 0.8 },
      { id: "both", kind: "bars", name: "Before and after", title: "Left over from one sale", diff: true, diffName: "for the restaurant", items: [{ id: "before", name: "Before", value: "profit@base", tone: "good", at: 1.4 }, { id: "after", name: "Ingredients {ingredients@dearer - ingredients@base|sign}", value: "profit@dearer", tone: "good", at: 2.2 }], ...at(0.73, 0.39, 0.47, 0.64, [0.5, 0.29, 0.84, 0.4]) },
    ] },
  ]);
}

export const blankEcon = (): Storyboard => film("Untitled economics film", {}, [{ headline: "First scene", durationInSeconds: 6, ground: "counter" }]);

export type Film = { id: string; name: string; about: string; seconds: number; make: () => Storyboard };
export const films: Film[] = [
  { id: "burger", name: "Where a $15 burger goes", about: "One sale, its costs, and what a dearer ingredient does", seconds: 35, make: burgerFilm },
];
