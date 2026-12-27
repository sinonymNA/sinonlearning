// A battle told in words, laid out on a field. A chatbot can say that the
// horsemen attack the bowmen from the side; it cannot say where 0.62 across
// is. So it names the ground, the units and what each one does, and this puts
// them there: two lines facing each other, everybody beside whoever they
// fight, ships on water and people off it. What comes out is an ordinary
// battle scene, to be moved about by hand. Pure; tested in studioDirect.test.mjs.
type Raw = Record<string, unknown>;
type Pt = [number, number];
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const low = (v: unknown) => text(v).toLowerCase();
const raws = (v: unknown): Raw[] => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) => (typeof x === "string" ? { kind: x } : x)).filter(isRaw);

const kinds: [string, RegExp][] = [["ships", /ship|fleet|navy|galley|boat|junk|frigate|carrier|submarine/], ["planes", /plane|bomber|aircraft|air ?force|fighter/], ["tanks", /tank|armou?red (car|div)|panzer/], ["guns", /gun|cannon|artiller|catapult|trebuchet|siege|mortar|howitzer/], ["horse", /horse|caval|rider|knight|chariot|mounted|elephant|camel|lancer|hussar/], ["command", /command|general|king|emperor|sultan|leader|khan\b|headquarters/], ["foot", /./]];
const grounds: [string, RegExp][] = [["wall", /wall|fort|castle|trench|barricade/], ["town", /town|city|village/], ["sea", /sea\b|ocean|harbou?r|coast|beach|bay|lake|water|shore/], ["river", /river|stream|creek|canal/], ["hill", /hill|ridge|high ground|slope|mountain|pass/], ["wood", /wood|forest|tree|jungle/], ["road", /road/], ["marsh", /marsh|swamp|bog/], ["chain", /^chain$/], ["island", /^island$/]];
const soilsBy: [string, RegExp][] = [["desert", /desert|sand/], ["snow", /snow|ice|frozen/], ["mud", /mud|trench/], ["dry", /dry|dust|plain of/]];
const vessels: [string, RegExp][] = [["destroyer", /destroyer|cruiser|battleship|gunboat|missile/], ["carrier", /carrier/], ["steamer", /steam|iron/], ["junk", /junk/], ["galley", /galley|trireme/], ["warship", /warship|line|frigate|galleon/]];
const kindOf = (list: [string, RegExp][], said: string) => list.find(([, w]) => w.test(said))?.[0];

type Does = "attack" | "break in" | "flank" | "surround" | "fire" | "advance" | "retreat" | "break" | "gone" | "arrive" | "hold";
// The order matters: "breaks through" is no defeat, and "pulls back" no attack.
const verbs: [Does, RegExp][] = [
  ["break in", /break(s|ing)? (through|in)|storm|enter|pour|climb|breach|overrun|capture|take[s]? the/],
  ["gone", /destroy|die[sd]?\b|dying|kill|sink|sunk|surrender|wiped|captured|cut down|falls\b|gone|blown/],
  ["break", /flee|rout|run[s]? away|collapse|broken|breaks|fall[s]? apart|panic|scatter/],
  ["surround", /surround|encircl|behind|trap|from the back|rear|close[s]? in/],
  ["flank", /flank|side|outflank|around|swing/],
  ["retreat", /retreat|withdraw|pull[s]? back|fall[s]? back|back(s)? (up|off)|pushed back|lure/],
  ["arrive", /arriv|reinforc|appear|land(s|ed)?\b|join|come[s]? back|return/],
  ["fire", /fire|shoot|shell|bombard|pound|smash|rain|volley/],
  ["attack", /attack|charge|fight|hit|clash|assault|strike|chase|meet|ram|bomb/],
  ["advance", /advance|march|move|cross|push|approach|go(es)?\b|sail|walk|drag|come/],
  ["hold", /./],
];

const W = 1600, H = 900, GAP = 158;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const near = (a: Pt, b: Pt) => Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H);
const facing = (from: Pt, to: Pt) => Math.round(((Math.atan2((to[0] - from[0]) * W, -(to[1] - from[1]) * H) * 180) / Math.PI + 360) % 360);
const yearIn = (s: string) => { const m = /(\d{3,4})\s*(bce|bc)?/i.exec(s); return m ? Number(m[1]) * (m[2] ? -1 : 1) : null; };
const round = (n: number) => Math.round(n * 1000) / 1000;

type Man = { id: string; side: number; kind: string; name: string; said: string; w: number; at: Pt; status: string; lane: number; row: "front" | "back" | "lead"; left: boolean };

// One that was placed by hand, with its ground drawn, is left alone.
export const placed = (s: Raw) => raws(s.ground).some((g) => Array.isArray(g.points) && g.points.length > 1) && raws(s.units).every((u) => typeof u.x === "number" && typeof u.y === "number");

export function muster(s: Raw): void {
  if (placed(s)) return;
  const sides = raws(s.sides).map((x) => ({ ...x, name: text(x.name ?? x.kind), note: text(x.note) })).slice(0, 4);
  while (sides.length < 2) sides.push({ name: "", note: "" });
  s.sides = sides.map((x) => { const y: Raw = { ...x }; delete y.kind; return y; });
  const sideOf = (v: unknown): number => {
    if (typeof v === "number") return clamp(Math.round(v), 0, sides.length - 1);
    const q = low(v); if (/^\d$/.test(q)) return clamp(Number(q), 0, sides.length - 1);
    const i = sides.findIndex((x) => q && (low(x.name) === q || low(x.name).includes(q) || q.includes(low(x.name) || "\0"))); return i < 0 ? 0 : i;
  };
  let list = raws(s.units);
  if (!list.length) list = sides.map((x, i) => ({ id: `u${i + 1}`, side: i, kind: "foot", name: x.name })); // two armies, then
  const phasesIn = raws(s.phases).slice(0, 12);

  const told = [s.field, s.ground, s.terrain].flatMap((v) => raws(v)), scene = [s.headline, s.intro, s.opens, s.place].map(low).join(" ");
  const features = told.map((g) => ({ kind: kindOf(grounds, low(g.kind)) ?? "", label: text(g.label ?? g.name), said: low(g.kind) })).filter((g) => g.kind);
  if (!features.some((g) => g.kind === "wall") && /siege|besieg|walls of/.test(scene)) features.push({ kind: "wall", label: "", said: "wall" });
  const has = (k: string) => features.some((g) => g.kind === k);

  const men = list.slice(0, 14).map((u, i): Man => {
    const said = low(`${text(u.kind)} ${text(u.name)}`), kind = /^(foot|horse|guns|tanks|ships|planes|command)$/.test(low(u.kind)) ? low(u.kind) : kindOf(kinds, said)!, where = low(u.where ?? u.position);
    return { id: text(u.id) || `u${i + 1}`, side: sideOf(u.side), kind, name: text(u.name), said, w: 0.12, at: [0.5, 0.5], status: "stands", lane: /left/.test(where) ? -1 : /right/.test(where) ? 1 : /cent|middle/.test(where) ? 0 : NaN, row: kind === "command" ? "lead" : /back|reserve|behind|rear|hid/.test(where) || kind === "guns" ? "back" : "front", left: true };
  });
  const atSea = men.length > 0 && men.every((m) => m.kind === "ships" || m.kind === "planes"), strip = !atSea && (has("sea") || men.some((m) => m.kind === "ships")), wall = !atSea && has("wall");
  // Whoever holds the walls or the hill has the right of the field; the others come from the left, as people read.
  const guess = (sides as Raw[]).findIndex((x) => /defend|holds|garrison|city/.test(low(`${text(x.name)} ${text(x.note)}`))), defends = s.defends !== undefined ? sideOf(s.defends) : guess >= 0 ? guess : 1;
  men.forEach((m) => (m.left = m.side !== defends));
  const top = 0.13, foot = strip ? 0.63 : 0.87, mid = (top + foot) / 2, WALL = 0.575, SEA = 0.88;

  for (const left of [true, false]) for (const row of ["front", "back", "lead"] as const) {
    const mine = men.filter((m) => m.left === left && m.row === row && !(strip && m.kind === "ships")), n = mine.length;
    if (!n) continue;
    // Without a word about it, horsemen stand on the wings.
    let wing = -1;
    mine.forEach((m) => { if (Number.isNaN(m.lane)) m.lane = m.kind === "horse" && n > 1 ? (wing *= -1) * 0.9 : 0; });
    // One's own left hand is up when facing right, and down when facing left.
    const order = mine.map((m, i) => ({ m, k: m.lane * (left ? 1 : -1) + i * 0.001 })).sort((a, b) => a.k - b.k).map((x) => x.m), step = Math.min(row === "front" ? 0.27 : 0.23, (foot - top) / n);
    order.forEach((m, i) => {
      const alone = n === 1 && m.lane ? m.lane * (left ? 1 : -1) * 0.2 : 0, x = row === "front" ? (atSea ? 0.27 : 0.33) : row === "back" ? 0.19 : 0.09;
      m.w = m.kind === "command" ? 0.07 : Math.min(n > 3 ? 0.105 : n > 2 ? 0.12 : 0.145, step * 0.62);
      m.at = [left ? x : wall ? { front: 0.665, back: 0.79, lead: 0.87 }[row] : 1 - x, mid + alone + (i - (n - 1) / 2) * step];
    });
  }
  if (strip) for (const left of [true, false]) men.filter((m) => m.kind === "ships" && m.left === left).forEach((m, i) => { m.w = 0.115; m.at = [left ? 0.12 + i * 0.15 : 0.88 - i * 0.15, SEA]; });
  const start = new Map(men.map((m) => [m.id, { at: m.at, angle: m.left ? 90 : 270 }])), enters = new Map<string, number>();

  const words = (v: string) => v.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2).map((w) => w.replace(/s$/, ""));
  const find = (v: unknown, not?: Man): Man | undefined => {
    const q = low(v); if (!q) return undefined;
    const exact = men.find((m) => m !== not && (m.id.toLowerCase() === q || m.name.toLowerCase() === q)); if (exact) return exact;
    const mine = new Set(words(q)), best = men.filter((m) => m !== not).map((m) => ({ m, n: words(`${m.name} ${m.id}`).filter((w) => mine.has(w)).length })).sort((a, b) => b.n - a.n)[0];
    if (best?.n) return best.m;
    const i = sides.findIndex((x) => x.name && (low(x.name).includes(q) || q.includes(low(x.name))));
    return i >= 0 ? men.find((m) => m !== not && m.side === i && m.status !== "gone" && m.status !== "breaks" && m.row === "front") : undefined;
  };
  const foe = (m: Man) => men.filter((x) => x.side !== m.side && x.status !== "gone" && x.status !== "breaks" && (x.kind === "ships") === (m.kind === "ships")).sort((a, b) => near(a.at, m.at) - near(b.at, m.at))[0] ?? men.find((x) => x.side !== m.side && x.status !== "gone");

  let open = false; // the wall has been broken
  const phases = phasesIn.map((p, k) => {
    const title = text(p.title ?? p.says), moves = new Map<string, Raw>(), seen = new Set<string>(), spots: { by: Man; at: Pt }[] = [];
    let orders = raws(p.moves ?? p.actions).map((v) => {
      const unit = find(v.unit ?? v.who ?? v.kind), said = low(v.does ?? v.action);
      const does: Does = said ? verbs.find(([, w]) => w.test(said))![0] : v.status === "fights" ? (verbs[0][1].test(title.toLowerCase()) && !/break(s|ing)? (out|apart)/i.test(title) ? "break in" : "attack") : v.status === "breaks" ? "break" : v.status === "gone" ? "gone" : v.x !== undefined ? "advance" : "hold";
      return { unit, does, said, on: v.target ?? v.at ?? v.to, to: low(v.to) };
    }).filter((o): o is typeof o & { unit: Man } => !!o.unit && !seen.has(o.unit.id) && !!seen.add(o.unit.id));
    // Those who run have left the place that others then come to.
    const first: Does[] = ["retreat", "break", "gone", "arrive"];
    orders = [...orders.filter((o) => !first.includes(o.does)), ...orders.filter((o) => first.includes(o.does))];
    if (orders.some((o) => o.does === "break in")) open = true;
    const was = new Map(men.map((m) => [m.id, m.at]));
    for (const { unit: m, does, on } of orders) {
      const from = was.get(m.id)!, enemy = find(on, m), target = enemy && enemy.side !== m.side ? enemy : foe(m), ship = strip && m.kind === "ships", away = m.left ? -1 : 1;
      let at: Pt = [...from], angle = target ? facing(from, target.at) : m.left ? 90 : 270, status = "stands", bend = 0;
      const beside = (turn: number): Pt => {
        // Beside the one it fights, on the side it comes from, and never on top of a friend.
        const t = target!.at, a = Math.atan2((from[1] - t[1]) * H, (from[0] - t[0]) * W) + turn;
        for (const more of [0, 0.75, -0.75, 1.4, -1.4]) { const c: Pt = [t[0] + (Math.cos(a + more) * GAP) / W, t[1] + (Math.sin(a + more) * GAP) / H]; if (!spots.some((x) => near(x.at, c) < 120)) return c; }
        return [t[0] + (Math.cos(a) * GAP * 1.5) / W, t[1] + (Math.sin(a) * GAP * 1.5) / H];
      };
      if (does === "attack" && target) { at = m.kind === "guns" ? from : beside(0); status = "fights"; }
      else if (does === "break in") { at = target ? beside(0) : [from[0] - away * 0.25, from[1]]; status = "fights"; }
      else if (does === "flank" && target) { at = beside(from[1] <= target.at[1] ? (m.left ? 1.3 : -1.3) : (m.left ? -1.3 : 1.3)); status = "fights"; bend = 0.22 * (from[1] <= target.at[1] ? 1 : -1) * (m.left ? 1 : -1); }
      else if (does === "surround" && target) { at = beside(Math.PI * 0.86); status = "fights"; bend = 0.45 * (from[1] <= target.at[1] ? 1 : -1) * (m.left ? 1 : -1); }
      else if (does === "fire") status = "fights";
      else if (does === "advance") at = target ? [from[0] + (target.at[0] - from[0]) * 0.55, from[1] + (target.at[1] - from[1]) * 0.4] : [from[0] - away * 0.18, from[1]];
      else if (does === "retreat") at = [from[0] + away * 0.15, from[1]];
      else if (does === "break") { at = [from[0] + away * 0.17, from[1] + (from[1] < mid ? -0.1 : 0.1)]; status = "breaks"; angle = facing(from, at); }
      else if (does === "gone") status = "gone";
      else if (does === "arrive") {
        if (!enters.has(m.id) && k > 0 && !phasesBefore(m.id, k)) { enters.set(m.id, k + 1); const edge: Pt = [m.left ? 0.04 : 0.96, from[1]]; start.set(m.id, { at: ship ? [edge[0], SEA] : edge, angle: m.left ? 90 : 270 }); }
        if (target) { at = beside(0); status = "fights"; }
      }
      // A closed wall stops everybody but birds.
      if (wall && !open && m.left && m.kind !== "planes" && !ship) at[0] = Math.min(at[0], WALL - 0.07);
      if (wall && !open && !m.left && does !== "advance") at[0] = Math.max(at[0], WALL + 0.055);
      at = [clamp(at[0], 0.05, 0.95), ship ? SEA + (at[1] < from[1] ? -0.03 : 0) : clamp(at[1], 0.09, strip && m.kind !== "planes" ? 0.655 : 0.91)];
      if (does !== "gone" && target && status === "fights") angle = facing(at, target.at);
      if (does !== "gone") spots.push({ by: m, at });
      m.at = at; m.status = status;
      moves.set(m.id, { unit: m.id, x: round(at[0]), y: round(at[1]), angle, bend: round(bend), status });
      if (status === "fights" && target && !orders.some((o) => o.unit === target) && target.status !== "gone" && target.status !== "breaks" && near(target.at, at) < 420) { target.status = "fights"; moves.set(target.id, { unit: target.id, x: round(target.at[0]), y: round(target.at[1]), angle: facing(target.at, at), status: "fights" }); }
    }
    // A fight that nobody is told to keep up is over.
    for (const m of men) if (m.status === "fights" && !moves.has(m.id)) { m.status = "stands"; moves.set(m.id, { unit: m.id, x: round(m.at[0]), y: round(m.at[1]), status: "stands" }); }
    const focus = raws(p.focus).map((f) => find(f.kind)?.id), busy = orders.flatMap((o) => [o.unit.id, find(o.on)?.id]);
    const out: Raw = { time: text(p.time), title, moves: [...moves.values()], focus: [...new Set([...focus, ...busy].filter((x): x is string => !!x))].slice(0, 6) };
    const light = /night|midnight/i.test(text(p.time)) ? "night" : /dawn|sunrise|early morning/i.test(text(p.time)) ? "dawn" : /dusk|evening|sunset/i.test(text(p.time)) ? "dusk" : k && /morning|noon|afternoon|day/i.test(text(p.time)) ? "day" : undefined;
    if (light) out.light = light;
    if (p.when !== undefined) out.when = p.when;
    return out;
  });
  function phasesBefore(id: string, k: number) { return phasesIn.slice(0, k).some((p) => raws(p.moves ?? p.actions).some((v) => find(v.unit ?? v.who ?? v.kind)?.id === id)); }

  s.units = men.map((m) => {
    const u = list[men.indexOf(m)], a = start.get(m.id)!, told = kindOf(vessels, m.said), v = s.dress === "modern" && told === "warship" ? "destroyer" : told, /* a warship of 1950 has no sails */ size = typeof u.men === "number" ? { men: u.men } : {};
    return { id: m.id, side: m.side, kind: m.kind, name: m.name, commander: text(u.commander), ...size, x: round(a.at[0]), y: round(a.at[1]), angle: a.angle, w: round(m.w), ...(m.kind === "ships" && v ? { vessel: v } : {}), sure: true, enters: enters.get(m.id) ?? 0 };
  });
  s.phases = phases;

  const label = (k: string) => features.find((g) => g.kind === k)?.label ?? "", ground: Raw[] = [], low1 = strip ? 0.72 : 1.02;
  if (atSea) ground.push({ kind: "sea", label: label("sea"), points: [[-0.1, -0.1], [1.1, -0.1], [1.1, 1.1], [-0.1, 1.1]] });
  if (strip) ground.push({ kind: "sea", label: label("sea"), points: [[-0.1, 0.77], [0.18, 0.74], [0.4, 0.765], [0.62, 0.74], [0.84, 0.76], [1.1, 0.73], [1.1, 1.1], [-0.1, 1.1]] });
  if (wall) ground.push({ kind: "wall", label: label("wall"), points: [[WALL + 0.03, 0.03], [WALL, 0.2], [WALL - 0.005, mid], [WALL, foot - 0.02], [WALL + 0.03, strip ? 0.715 : 0.97]] });
  if (!atSea && (has("town") || wall)) ground.push({ kind: "town", label: label("town"), points: wall ? [[0.74, 0.12], [0.95, 0.1], [0.97, foot], [0.75, foot - 0.04]] : [[0.84, mid - 0.2], [0.97, mid - 0.22], [0.98, mid + 0.2], [0.85, mid + 0.18]] });
  if (!atSea && has("river")) ground.push({ kind: "river", label: label("river"), points: [[0.5, -0.05], [0.47, 0.2], [0.515, 0.42], [0.48, 0.65], [0.5, low1 + 0.04]] });
  if (!atSea && has("hill")) ground.push({ kind: "hill", label: label("hill"), points: wall ? [[0.1, 0.02], [0.3, 0.01], [0.33, 0.1], [0.12, 0.12]] : [[0.58, mid - 0.24], [0.74, mid - 0.32], [0.87, mid - 0.2], [0.88, mid + 0.2], [0.74, mid + 0.3], [0.59, mid + 0.22]] });
  if (!atSea && has("wood")) ground.push({ kind: "wood", label: label("wood"), points: [[0.04, 0.01], [0.42, 0.0], [0.4, 0.09], [0.06, 0.11]] }, ...(strip ? [] : [{ kind: "wood", label: "", points: [[0.05, 0.93], [0.42, 0.94], [0.42, 1.03], [0.05, 1.03]] }]));
  if (!atSea && has("road")) ground.push({ kind: "road", label: label("road"), points: [[-0.05, mid + 0.06], [0.35, mid - 0.02], [0.7, mid + 0.05], [1.05, mid - 0.03]] });
  if (!atSea && has("marsh")) ground.push({ kind: "marsh", label: label("marsh"), points: [[0.36, foot - 0.17], [0.52, foot - 0.2], [0.56, foot], [0.38, foot + 0.02]] });
  if (atSea && has("island")) ground.push({ kind: "island", label: label("island"), points: [[0.46, 0.08], [0.55, 0.05], [0.6, 0.12], [0.5, 0.17]] });
  s.ground = ground;
  delete s.field; delete s.terrain; delete s.defends;

  const year = yearIn(text(s.opens)) ?? yearIn(scene);
  if (!/^(shields|muskets|modern)$/.test(text(s.dress))) s.dress = year === null || year < 1650 ? "shields" : year < 1900 ? "muskets" : "modern";
  if (s.soil === undefined) { const soil = kindOf(soilsBy, `${told.map((g) => low(g.kind)).join(" ")} ${low(s.intro)}`); if (soil) s.soil = soil; }
  // Time for the way in, for each step to be read, and for who won.
  const need = (s.place || s.coords ? 2.9 : 0) + (s.intro ? 2.2 : 0) + phases.length * 3.4 + (s.outcome ? 2.6 : 0), asked = parseFloat(String(s.durationInSeconds)) || 0;
  s.durationInSeconds = Math.min(60, Math.max(asked, Math.round(need * 10) / 10));
}
