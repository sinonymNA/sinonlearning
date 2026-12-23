// Five battles, ready to open and take apart, told for somebody who has never
// heard of them: who and why first, then one plain sentence at a time. Where a
// unit stood is a sketch from the usual accounts, never a survey: who stood
// beside whom, who moved when and who broke are the parts that are known.
import type { Battle, Ground, Move, Unit } from "./battle.ts";
import { blankScene, type Scene } from "./schema.ts";

type U = [side: number, kind: Unit["kind"], name: string, x: number, y: number, angle: number, w: number, more?: Partial<Unit>];
type M = [unit: string, x: number, y: number, more?: Partial<Move>];
type Ph = { time?: string; says: string; light?: Battle["light"]; moves: M[]; focus?: string[] };
type Told = Pick<Battle, "headline" | "opens" | "intro" | "place" | "coords" | "dress" | "sides" | "outcome" | "outcomeNote" | "source"> & { soil?: Battle["soil"]; seconds: number; units: Record<string, U>; phases: Ph[]; ground: Partial<Ground>[] };
function battle({ seconds, units, phases, ground, ...told }: Told): Scene {
  const ids = Object.fromEntries(Object.keys(units).map((k, i) => [k, `u${i + 1}`]));
  return blankScene("battle", {
    ...told, durationInSeconds: seconds,
    units: Object.entries(units).map(([k, [side, kind, name, x, y, angle, w, more]]) => ({ id: ids[k], side, kind, name, commander: "", x, y, angle, w, sure: true, enters: 0, ...more })),
    phases: phases.map((p) => ({ time: p.time ?? "", title: p.says, light: p.light, focus: (p.focus ?? []).map((f) => ids[f]), moves: p.moves.map(([u, x, y, more]) => ({ unit: ids[u], x, y, bend: 0, status: "stands", ...more })) })),
    ground: ground.map((g) => ({ kind: "hill", label: "", points: [], ...g })),
  });
}
const fights = { status: "fights" } as const, breaks = { status: "breaks" } as const, gone = { status: "gone" } as const;

export const battles: { id: string; name: string; about: string; scene: () => Scene }[] = [
  { id: "cannae", name: "Cannae, 216 BCE", about: "A smaller army surrounds a bigger one", scene: () => battle({
    headline: "The Battle of Cannae", opens: "Italy, 216 BCE", place: "Cannae", coords: [16.13, 41.3], seconds: 31, dress: "shields", soil: "dry",
    intro: "Hannibal of Carthage has invaded Italy, so Rome sends its biggest army ever to stop him.",
    sides: [{ name: "Hannibal’s army", note: "About 50,000 soldiers" }, { name: "The Romans", note: "More than 80,000 soldiers" }],
    outcome: "Hannibal wins", outcomeNote: "Tens of thousands of Romans die in a single day.", source: "Polybius, Histories, book 3; Livy, book 22",
    units: {
      mid: [0, "foot", "Hannibal’s middle", 0.5, 0.66, 0, 0.19, { commander: "Hannibal" }], af1: [0, "foot", "His best soldiers", 0.33, 0.76, 0, 0.1], af2: [0, "foot", "His best soldiers", 0.67, 0.76, 0, 0.1],
      heavy: [0, "horse", "Hannibal’s horsemen", 0.19, 0.68, 0, 0.11], numid: [0, "horse", "", 0.83, 0.68, 0, 0.1],
      foot: [1, "foot", "Roman foot soldiers", 0.5, 0.4, 180, 0.24], rh: [1, "horse", "Roman horsemen", 0.19, 0.42, 180, 0.09], ah: [1, "horse", "", 0.83, 0.42, 180, 0.09],
    },
    phases: [
      { says: "Hannibal’s horsemen chase the Roman horsemen away.", moves: [["heavy", 0.2, 0.53, fights], ["rh", 0.13, 0.33, { ...breaks, angle: 340 }], ["numid", 0.83, 0.56, fights], ["ah", 0.83, 0.42, fights]], focus: ["heavy", "rh"] },
      { says: "The Romans push forward, and Hannibal’s middle slowly backs up.", moves: [["foot", 0.5, 0.56, fights], ["mid", 0.5, 0.79, fights], ["heavy", 0.66, 0.2, { bend: 0.5, angle: 90 }]], focus: ["foot", "mid"] },
      { says: "But it is a trap, and his best soldiers close in from both sides.", moves: [["af1", 0.3, 0.6, { ...fights, angle: 90 }], ["af2", 0.7, 0.6, { ...fights, angle: 270 }], ["ah", 0.93, 0.28, { ...breaks, angle: 30 }], ["numid", 0.86, 0.42, { angle: 20 }]], focus: ["af1", "af2", "foot", "mid"] },
      { says: "His horsemen come back and block the only way out.", moves: [["heavy", 0.5, 0.37, { ...fights, angle: 180 }]], focus: ["heavy", "foot", "af1", "af2", "mid"] },
    ],
    ground: [{ kind: "river", label: "River", points: [[0.02, 0.99], [0.06, 0.75], [0.03, 0.5], [0.07, 0.28], [0.04, 0.01]] }],
  }) },
  { id: "hastings", name: "Hastings, 1066", about: "The day England got a new king", scene: () => battle({
    headline: "The Battle of Hastings", opens: "England, 14 October 1066", place: "Hastings", coords: [0.49, 50.91], seconds: 31, dress: "shields",
    intro: "William of Normandy says he is the true king of England, and he has crossed the sea to take the crown from Harold.",
    sides: [{ name: "William’s army", note: "On foot and on horses" }, { name: "Harold’s English army", note: "On foot, on top of a hill" }],
    outcome: "William wins", outcomeNote: "On Christmas Day he is crowned king of England.", source: "Historic England, battlefield report: Hastings 1066",
    units: {
      left: [0, "foot", "William’s soldiers", 0.31, 0.79, 0, 0.13], norm: [0, "foot", "", 0.5, 0.79, 0, 0.13], right: [0, "foot", "", 0.69, 0.79, 0, 0.13], will: [0, "horse", "William’s horsemen", 0.86, 0.8, 0, 0.12],
      e1: [1, "foot", "English soldiers", 0.35, 0.44, 180, 0.14], e2: [1, "foot", "English soldiers", 0.5, 0.44, 180, 0.14], e3: [1, "foot", "", 0.65, 0.44, 180, 0.14], har: [1, "command", "King Harold", 0.5, 0.33, 180, 0.07],
    },
    phases: [
      { time: "Morning", light: "dawn", says: "William’s men charge uphill, but the wall of shields holds.", moves: [["left", 0.35, 0.6, fights], ["norm", 0.5, 0.6, fights], ["right", 0.65, 0.6, fights], ["e2", 0.5, 0.44, fights]] },
      { light: "day", says: "Some of them run away, and the English chase them down the hill.", moves: [["left", 0.2, 0.86, breaks], ["e1", 0.29, 0.66, { angle: 215 }]], focus: ["left", "e1"] },
      { says: "Out in the open, the English are cut down by William’s horsemen.", moves: [["will", 0.4, 0.76, { ...fights, angle: 290, bend: 0.12 }], ["e1", 0.28, 0.68, gone]], focus: ["will", "e1"] },
      { time: "Late in the day", light: "dusk", says: "Harold is killed, and his army falls apart.", moves: [["will", 0.36, 0.5, { ...fights, angle: 60 }], ["norm", 0.5, 0.55, fights], ["right", 0.65, 0.55, fights], ["har", 0.5, 0.36, gone], ["e2", 0.68, 0.36, breaks], ["e3", 0.84, 0.4, breaks]], focus: ["har", "e2", "e3", "will", "norm", "right"] },
    ],
    ground: [{ kind: "hill", label: "Hill", points: [[0.2, 0.36], [0.38, 0.27], [0.62, 0.27], [0.8, 0.36], [0.78, 0.5], [0.6, 0.56], [0.4, 0.56], [0.22, 0.5]] }, { kind: "wood", label: "", points: [[0.68, 0.1], [0.92, 0.12], [0.94, 0.26], [0.72, 0.22]] }],
  }) },
  { id: "constantinople", name: "Constantinople, 1453", about: "Giant cannons, and ships dragged over a hill", scene: () => battle({
    headline: "The Fall of Constantinople", opens: "April 1453", place: "Constantinople", coords: [28.95, 41.02], seconds: 36, dress: "shields", soil: "dry",
    intro: "The Ottoman sultan wants this city, which has been the capital of an empire for more than a thousand years.",
    sides: [{ name: "The Ottomans", note: "60,000 to 80,000 soldiers" }, { name: "The defenders", note: "Fewer than 10,000" }],
    outcome: "The Ottomans take the city", outcomeNote: "They make it their own capital, and today it is called Istanbul.", source: "S. Runciman, The Fall of Constantinople 1453",
    units: {
      guns: [0, "guns", "Giant cannons", 0.27, 0.55, 90, 0.15], irr: [0, "foot", "First wave", 0.18, 0.4, 90, 0.09], anat: [0, "foot", "Second wave", 0.17, 0.76, 90, 0.09], jan: [0, "foot", "The sultan’s best soldiers", 0.08, 0.57, 90, 0.1], fleet: [0, "ships", "Ottoman ships", 0.93, 0.32, 260, 0.1],
      men: [1, "foot", "Defenders", 0.45, 0.54, 270, 0.11], cons: [1, "command", "The emperor", 0.59, 0.64, 270, 0.06], ships: [1, "ships", "", 0.71, 0.4, 90, 0.07],
    },
    phases: [
      { time: "April", says: "For weeks, giant cannons smash at the city walls.", moves: [["guns", 0.27, 0.55, fights]], focus: ["guns", "men"] },
      { time: "22 April", says: "A chain blocks the harbour, so they drag their ships over the hill.", moves: [["fleet", 0.57, 0.28, { bend: -0.34, angle: 260 }]], focus: ["fleet", "ships"] },
      { time: "29 May, at night", light: "night", says: "They attack the walls twice and are pushed back both times.", moves: [["irr", 0.335, 0.43, fights], ["anat", 0.335, 0.68, fights], ["men", 0.43, 0.54, fights]], focus: ["irr", "anat", "men"] },
      { says: "Then the sultan sends his best soldiers, and the defenders break.", moves: [["irr", 0.18, 0.36, {}], ["anat", 0.17, 0.8, {}], ["jan", 0.335, 0.56, fights], ["men", 0.54, 0.5, breaks]], focus: ["jan", "men"] },
      { light: "dawn", says: "They pour into the city, and the last emperor dies fighting.", moves: [["jan", 0.47, 0.6, fights], ["cons", 0.56, 0.63, gone], ["anat", 0.335, 0.7, {}], ["irr", 0.335, 0.42, {}]], focus: ["jan", "cons"] },
    ],
    ground: [
      { kind: "sea", label: "", points: [[0.38, 0], [0.42, 0.26], [0.6, 0.4], [0.78, 0.49], [0.86, 0.58], [0.76, 0.73], [0.58, 0.83], [0.42, 0.89], [0.2, 0.95], [0, 0.96], [0, 1], [1, 1], [1, 0], [0.97, 0], [0.88, 0.2], [0.8, 0.36], [0.62, 0.24], [0.5, 0.1], [0.46, 0]] },
      { kind: "wall", label: "City walls", points: [[0.41, 0.27], [0.37, 0.4], [0.365, 0.66], [0.41, 0.88]] }, { kind: "town", label: "", points: [[0.6, 0.5], [0.74, 0.54], [0.76, 0.64], [0.66, 0.72], [0.56, 0.75]] },
      { kind: "hill", label: "", points: [[0.64, 0.1], [0.76, 0.08], [0.84, 0.14], [0.82, 0.24], [0.72, 0.23], [0.64, 0.18]] }, { kind: "chain", label: "Chain", points: [[0.79, 0.36], [0.785, 0.49]] },
    ],
  }) },
  { id: "gettysburg", name: "Gettysburg, 1863", about: "A mile of open ground, under fire", scene: () => battle({
    headline: "Gettysburg: the last attack", opens: "Pennsylvania, 3 July 1863", place: "Gettysburg", coords: [-77.23, 39.82], seconds: 30, dress: "muskets",
    intro: "After two days of fighting in the American Civil War, the South’s General Lee gambles on one huge attack.",
    sides: [{ name: "The North", note: "Behind a stone wall", color: "#2F5D8C" }, { name: "The South", note: "About 12,000 attackers", color: "#A23B2A" }],
    outcome: "The North wins", outcomeNote: "About half of the attackers are killed, wounded or captured.", source: "National Park Service, Gettysburg handbook",
    units: {
      top: [0, "foot", "The North’s soldiers", 0.76, 0.45, 270, 0.12], low: [0, "foot", "", 0.76, 0.69, 270, 0.11], verm: [0, "foot", "More of the North", 0.74, 0.91, 270, 0.06], ug: [0, "guns", "The North’s cannons", 0.87, 0.57, 270, 0.12], ohio: [0, "foot", "More of the North", 0.68, 0.27, 200, 0.05],
      pett: [1, "foot", "The South’s soldiers", 0.17, 0.45, 90, 0.13], pick: [1, "foot", "", 0.17, 0.75, 90, 0.13], cg: [1, "guns", "The South’s cannons", 0.29, 0.6, 90, 0.12],
    },
    phases: [
      { time: "About 1 pm", says: "First, cannons try to break the North’s line.", moves: [["cg", 0.29, 0.6, fights], ["ug", 0.87, 0.57, fights]] },
      { time: "About 3 pm", says: "Then thousands of men walk across almost a mile of open field.", moves: [["pett", 0.5, 0.47, {}], ["pick", 0.5, 0.71, { bend: 0.08 }], ["cg", 0.29, 0.6, {}]], focus: ["pett", "pick"] },
      { says: "They are shot at from the front, and from both sides.", moves: [["pick", 0.63, 0.71, fights], ["pett", 0.63, 0.47, fights], ["top", 0.76, 0.45, fights], ["low", 0.76, 0.69, fights], ["verm", 0.63, 0.88, { ...fights, angle: 0, bend: 0.3 }], ["ohio", 0.63, 0.29, { ...fights, angle: 180 }]], focus: ["verm", "ohio", "pick", "pett", "top", "low"] },
      { says: "A few of them reach the wall before the attack falls apart.", moves: [["pick", 0.4, 0.74, breaks], ["pett", 0.4, 0.44, breaks]], focus: ["pick", "pett", "top", "low"] },
    ],
    ground: [{ kind: "road", label: "Road", points: [[0.6, 0.01], [0.53, 0.45], [0.43, 0.99]] }, { kind: "wood", label: "", points: [[0.02, 0.36], [0.09, 0.34], [0.09, 0.62], [0.09, 0.9], [0.02, 0.92]] }, { kind: "wall", label: "Stone wall", points: [[0.7, 0.34], [0.7, 0.56], [0.695, 0.58], [0.695, 0.8]] }],
  }) },
  { id: "midway", name: "Midway, 1942", about: "Four aircraft carriers, sunk in one day", scene: () => battle({
    headline: "The Battle of Midway", opens: "Pacific Ocean, 4 June 1942", place: "Midway", coords: [-177.37, 28.2], seconds: 31, dress: "modern",
    intro: "Six months after Pearl Harbor, Japan sends four aircraft carriers to capture a tiny American island.",
    sides: [{ name: "United States", note: "3 aircraft carriers", color: "#2F5D8C" }, { name: "Japan", note: "4 aircraft carriers", color: "#A23B2A" }],
    outcome: "The United States wins", outcomeNote: "Japan loses four carriers and the United States loses one.", source: "Naval History and Heritage Command, Battle of Midway. Not to scale",
    units: {
      york: [0, "ships", "Yorktown", 0.79, 0.42, 270, 0.12], ent: [0, "ships", "", 0.87, 0.6, 270, 0.12], horn: [0, "ships", "", 0.78, 0.76, 270, 0.12],
      torp: [0, "planes", "American planes", 0.7, 0.62, 270, 0.1, { enters: 1 }], d1: [0, "planes", "American bombers", 0.75, 0.62, 270, 0.1, { enters: 2 }], d3: [0, "planes", "American bombers", 0.72, 0.6, 290, 0.1, { enters: 4 }],
      hir: [1, "ships", "The fourth carrier", 0.36, 0.4, 90, 0.12], sor: [1, "ships", "Japanese carriers", 0.33, 0.6, 90, 0.12], kag: [1, "ships", "", 0.15, 0.56, 90, 0.12], aka: [1, "ships", "", 0.22, 0.76, 90, 0.12], vals: [1, "planes", "", 0.45, 0.4, 90, 0.1, { enters: 3 }],
    },
    phases: [
      { time: "Morning", says: "The first American planes are nearly all shot down.", moves: [["torp", 0.46, 0.6, gone]], focus: ["torp", "sor", "aka"] },
      { time: "About 10:20 am", says: "Then dive bombers arrive and set three carriers on fire in minutes.", moves: [["d1", 0.24, 0.62, { ...fights, bend: 0.2 }], ["aka", 0.22, 0.76, breaks], ["kag", 0.15, 0.56, breaks], ["sor", 0.33, 0.6, breaks]], focus: ["d1", "aka", "kag", "sor"] },
      { time: "About noon", says: "The fourth carrier hits back, and the Yorktown burns.", moves: [["d1", 0.95, 0.64, { bend: 0.2, angle: 90 }], ["vals", 0.69, 0.42, { ...fights, bend: -0.12, angle: 95 }], ["york", 0.79, 0.42, breaks], ["hir", 0.36, 0.4, {}]], focus: ["hir", "vals", "york"] },
      { time: "Late afternoon", light: "dusk", says: "By evening, the fourth carrier is burning too.", moves: [["d3", 0.46, 0.44, { ...fights, bend: 0.12, angle: 280 }], ["hir", 0.36, 0.4, breaks], ["vals", 0.6, 0.3, gone]], focus: ["d3", "hir"] },
    ],
    ground: [{ kind: "sea", label: "", points: [[0, 0], [1, 0], [1, 1], [0, 1]] }, { kind: "island", label: "Midway", points: [[0.53, 0.86], [0.57, 0.84], [0.6, 0.88], [0.55, 0.91]] }],
  }) },
];
