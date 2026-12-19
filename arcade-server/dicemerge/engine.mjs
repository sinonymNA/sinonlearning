// DICE MERGE: drop dice on a 5x5 board; three or more touching dice of the same face merge into one die a pip higher, chains keep going, two sixes' worth of
// merges make a gem, and three touching gems blow up everything around them. Pure ESM, plain JSON state, seeded RNG (the RNG position lives in the state),
// no wall clock and no global random. The client only animates the events that place() returns; every rule lives here.
export const SIZE = 5, CELLS = SIZE * SIZE, GEM = 7;
export const RULES = {
  holdCost: 200,     // points spent to put a piece in the hold (or swap it back)
  hammerStart: 15,   // merges needed to charge the first hammer
  hammerGrow: 1.35,  // each smash makes the next charge this much longer
  gemBonus: 200,     // making a gem
  boomBonus: 1000,   // three touching gems explode
  candidates: 10,    // pieces the smart spawner considers
  dealFloor: 3,      // fresh dice go up to max(this, your highest die on the board)
};

/** mulberry32 on an integer kept in the state, so a saved game continues the same dice sequence. */
function draw(st) { st.rng = (st.rng + 0x6d2b79f5) >>> 0; let t = st.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const int = (st, n) => Math.floor(draw(st) * n);
const rc = (i) => [Math.floor(i / SIZE), i % SIZE];
const at = (r, c) => r * SIZE + c;
const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
const NB = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const clone = (st) => JSON.parse(JSON.stringify(st));

/** Seed from a day key like "2026-12-19" (same daily board for the whole class). */
export function daySeed(day) { let h = 2166136261; for (const ch of String(day)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0 || 1; }

/** The cells a piece covers when its first cell is (r,c). rot 0: [a b], 1: a over b, 2: [b a], 3: b over a. Returns [[index, value], ...] or null if off the board. */
export function cellsOf(piece, r, c, rot = piece.rot || 0) {
  if (piece.dice.length === 1) return inside(r, c) ? [[at(r, c), piece.dice[0]]] : null;
  const vert = rot % 2 === 1, r2 = vert ? r + 1 : r, c2 = vert ? c : c + 1;
  if (!inside(r, c) || !inside(r2, c2)) return null;
  const [a, b] = rot >= 2 ? [piece.dice[1], piece.dice[0]] : piece.dice;
  return [[at(r, c), a], [at(r2, c2), b]];
}
export function canPlace(board, piece, r, c, rot) { const cs = cellsOf(piece, r, c, rot); return !!cs && cs.every(([i]) => board[i] == null); }
export function fitsAnywhere(board, piece) {
  for (const rot of piece.dice.length === 1 ? [0] : [0, 1]) for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (canPlace(board, piece, r, c, rot)) return true;
  return false;
}
/** Every touching die with the same value as board[i] (flood fill, 4 directions). */
export function cluster(board, i) {
  const v = board[i], seen = new Set([i]), out = [], todo = [i];
  while (todo.length) { const k = todo.pop(); out.push(k); const [r, c] = rc(k); for (const [dr, dc] of NB) { const n = at(r + dr, c + dc); if (inside(r + dr, c + dc) && !seen.has(n) && board[n] === v) { seen.add(n); todo.push(n); } } }
  return out;
}

// ---- smart spawner (the original's idea, seeded): the fuller the board, the more it deals faces that sit next to an open cell, and never a piece that cannot fit if a better one exists
/** The highest face the dealer may hand out: your best die on the board, never below RULES.dealFloor (the original dealt 1-6 evenly and boards jammed in ~30 turns). */
export function topFace(board) { let top = RULES.dealFloor; for (const v of board) if (v != null && v < GEM && v > top) top = v; return top; }
function randomPiece(st, wanted) {
  const two = draw(st) > 0.4, roll = () => (wanted && draw(st) < 0.7 ? wanted[int(st, wanted.length)] : 1 + int(st, topFace(st.board)));
  const dice = [roll()]; if (two) dice.push(roll()); return { dice, rot: 0 };
}
export function spawn(st) {
  const b = st.board, wantedSet = new Set(); let filled = 0;
  for (let i = 0; i < CELLS; i++) { if (b[i] == null) continue; filled++; if (b[i] >= GEM) continue; const [r, c] = rc(i); if (NB.some(([dr, dc]) => inside(r + dr, c + dc) && b[at(r + dr, c + dc)] == null)) wantedSet.add(b[i]); }
  const fill = filled / CELLS, bias = fill > 0.75 ? 0.9 : fill > 0.55 ? 0.5 : 0.1, wanted = [...wantedSet].sort((x, y) => x - y);
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < RULES.candidates; k++) {
    const smart = draw(st) < bias, p = randomPiece(st, smart && wanted.length ? wanted : null);
    const score = !fitsAnywhere(b, p) ? -100 : 1 + (p.dice.some((d) => wantedSet.has(d)) ? 5 : 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (bestScore < 0) for (let v = 1; v <= 6; v++) { const one = { dice: [v], rot: 0 }; if (fitsAnywhere(b, one)) return one; }
  return best;
}

export function newGame(seed = 1, opt = {}) {
  const st = { v: 1, seed: seed >>> 0 || 1, rng: seed >>> 0 || 1, daily: opt.daily || null, board: Array(CELLS).fill(null), cur: null, next: null, hold: null, canHold: true,
    score: 0, streak: 0, bestStreak: 0, hammer: { charge: 0, max: RULES.hammerStart }, turns: 0, merges: 0, gems: 0, booms: 0, over: false };
  st.next = spawn(st); st.cur = st.next; st.next = spawn(st); st.over = !canGoOn(st); return st;
}
export const hammerReady = (st) => st.hammer.charge >= st.hammer.max;
export const canHold = (st) => !st.over && st.canHold && st.score >= RULES.holdCost;
/** The game ends only when nothing can save it: the piece fits nowhere, no single smash would make room, and a hold would not bring in a piece that fits. */
export function canGoOn(st) {
  if (fitsAnywhere(st.board, st.cur)) return true;
  if (hammerReady(st)) for (let i = 0; i < CELLS; i++) { if (st.board[i] == null) continue; const b = st.board.slice(); b[i] = null; if (fitsAnywhere(b, st.cur)) return true; }
  if (st.canHold && st.score >= RULES.holdCost && fitsAnywhere(st.board, st.hold || st.next)) return true;
  return false;
}
/** Why a move is refused (null = allowed). */
export function whyNot(st, r, c, rot) {
  if (st.over) return "The game is over.";
  if (!canPlace(st.board, st.cur, r, c, rot)) return cellsOf(st.cur, r, c, rot) ? "Those squares are taken." : "That is off the board.";
  return null;
}

/** Resolve merges after dice land. Every placed die is checked (both halves of a double), the biggest cluster merges first, the merged die keeps chaining.
 *  Returns events: {t:"merge", from:[cells], to, v (new value), pts, wave} / {t:"gem", to, pts} / {t:"boom", gems:[cells], cleared:[cells], pts}. */
function resolve(st, placed) {
  const b = st.board, ev = []; let wave = 1, todo = [...placed];
  for (;;) {
    let best = null;
    for (const i of todo) { const v = b[i]; if (v == null || v >= GEM) continue; const cl = cluster(b, i); if (cl.length >= 3 && (!best || cl.length * v > best.cl.length * best.v)) best = { i, v, cl }; }
    if (!best) break;
    const pts = best.cl.length * best.v * 10 * wave, nv = best.v + 1;
    for (const k of best.cl) b[k] = null; b[best.i] = nv; st.score += pts; st.merges++;
    if (st.hammer.charge < st.hammer.max) st.hammer.charge++;
    ev.push({ t: "merge", from: best.cl.filter((k) => k !== best.i), to: best.i, v: nv, pts, wave });
    if (nv === GEM) { st.score += RULES.gemBonus; st.gems++; ev.push({ t: "gem", to: best.i, pts: RULES.gemBonus }); }
    todo = [best.i, ...todo.filter((k) => k !== best.i && b[k] != null)]; wave++;
  }
  for (let i = 0; i < CELLS; i++) {
    if (b[i] !== GEM) continue; const gems = cluster(b, i); if (gems.length < 3) continue;
    const hit = new Set(); for (const g of gems) { const [r, c] = rc(g); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inside(r + dr, c + dc) && b[at(r + dr, c + dc)] != null) hit.add(at(r + dr, c + dc)); }
    const cleared = [...hit].filter((k) => !gems.includes(k)).sort((x, y) => x - y); for (const k of hit) b[k] = null;
    st.score += RULES.boomBonus; st.booms++; ev.push({ t: "boom", gems: gems.sort((x, y) => x - y), cleared, pts: RULES.boomBonus }); break;
  }
  return ev;
}

/** Drop the current piece with its first die at (r,c). Returns {st, events} (st is a new object) or {st, err} when refused. */
export function place(st0, r, c, rot = st0.cur?.rot || 0) {
  const err = whyNot(st0, r, c, rot); if (err) return { st: st0, err };
  const st = clone(st0), cells = cellsOf(st.cur, r, c, rot);
  for (const [i, v] of cells) st.board[i] = v;
  const events = [{ t: "place", cells }, ...resolve(st, cells.map(([i]) => i))];
  const merged = events.some((e) => e.t === "merge");
  st.streak = merged ? st.streak + 1 : 0; st.bestStreak = Math.max(st.bestStreak, st.streak); st.turns++;
  st.cur = st.next; st.next = spawn(st); st.canHold = true; st.over = !canGoOn(st);
  if (st.over) events.push({ t: "over" });
  return { st, events };
}
/** Turn the current piece a quarter turn (a single die does not turn). */
export function rotate(st0) { if (st0.over || st0.cur.dice.length < 2) return st0; const st = clone(st0); st.cur.rot = (st.cur.rot + 1) % 4; return st; }
/** Spend RULES.holdCost points to put the current piece away (or swap it with the held one). Once per piece. */
export function hold(st0) {
  if (!canHold(st0)) return { st: st0, err: st0.score < RULES.holdCost ? `Hold costs ${RULES.holdCost} points.` : "You already used the hold for this piece." };
  const st = clone(st0); st.score -= RULES.holdCost; const put = { ...st.cur, rot: 0 };
  if (st.hold) { st.cur = { ...st.hold, rot: 0 }; } else { st.cur = st.next; st.next = spawn(st); }
  st.hold = put; st.canHold = false; st.over = !canGoOn(st); return { st, events: st.over ? [{ t: "over" }] : [] };
}
/** Use a charged hammer to clear one die. Each smash makes the next charge longer. */
export function smash(st0, r, c) {
  const i = at(r, c);
  if (st0.over || !hammerReady(st0)) return { st: st0, err: "The hammer is not charged yet." };
  if (!inside(r, c) || st0.board[i] == null) return { st: st0, err: "Tap a die to smash it." };
  const st = clone(st0); const v = st.board[i]; st.board[i] = null; st.hammer = { charge: 0, max: Math.floor(st.hammer.max * RULES.hammerGrow) };
  st.over = !canGoOn(st); return { st, events: [{ t: "smash", to: i, v }, ...(st.over ? [{ t: "over" }] : [])] };
}
/** A loaded save is usable (shape check only; a bad save starts a new game). */
export function validState(st) {
  return !!st && st.v === 1 && Array.isArray(st.board) && st.board.length === CELLS && st.board.every((v) => v == null || (Number.isInteger(v) && v >= 1 && v <= GEM))
    && [st.cur, st.next].every((p) => p && Array.isArray(p.dice) && p.dice.length >= 1 && p.dice.length <= 2) && Number.isFinite(st.score) && Number.isInteger(st.rng);
}
/** All legal drops for the current piece: [r, c, rot]. Used by tests, the bot and the e2e. */
export function moves(st) {
  const out = []; if (st.over) return out;
  for (const rot of st.cur.dice.length === 1 ? [0] : [0, 1, 2, 3]) for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (canPlace(st.board, st.cur, r, c, rot)) out.push([r, c, rot]);
  return out;
}
/** A greedy player (one move of look-ahead on points and space). Deterministic; used by tests and the e2e to play whole games. */
export function greedyMove(st) {
  let best = null, bestScore = -Infinity;
  for (const m of moves(st)) { const { st: n } = place(st, ...m); const free = n.board.filter((v) => v == null).length; const s = (n.score - st.score) + free * 15 - (n.over ? 1e6 : 0); if (s > bestScore) { bestScore = s; best = m; } }
  return best;
}
/** One full bot turn: drop greedily; when nothing fits, hold or smash the way out. Returns {st, events, act}. */
export function botStep(st) {
  const m = greedyMove(st); if (m) return { ...place(st, ...m), act: "place" };
  if (canHold(st)) { const h = hold(st); if (!h.err && fitsAnywhere(h.st.board, h.st.cur)) return { ...h, act: "hold" }; }
  if (hammerReady(st)) for (let i = 0; i < CELLS; i++) { if (st.board[i] == null) continue; const s = smash(st, Math.floor(i / SIZE), i % SIZE); if (fitsAnywhere(s.st.board, s.st.cur)) return { ...s, act: "smash" }; }
  return { st: { ...st, over: true }, events: [{ t: "over" }], act: "stuck" };
}
/** What dropping here would do, for the drag preview: the dice already on the board that would merge or blow up, the points, and whether a gem or a boom follows.
 *  null when the drop is not allowed. The RNG in `st` is never advanced (the preview works on a copy). */
export function preview(st, r, c, rot = st.cur?.rot || 0) {
  if (whyNot(st, r, c, rot)) return null;
  const res = place(st, r, c, rot), placed = new Set(cellsOf(st.cur, r, c, rot).map(([i]) => i)), hit = new Set();
  let pts = 0, gem = false, boom = false, waves = 0;
  for (const e of res.events) {
    if (e.t === "merge") { waves = Math.max(waves, e.wave); pts += e.pts; for (const k of [...e.from, e.to]) if (!placed.has(k) && st.board[k] != null) hit.add(k); }
    else if (e.t === "gem") { gem = true; pts += e.pts; }
    else if (e.t === "boom") { boom = true; pts += e.pts; for (const k of [...e.gems, ...e.cleared]) if (!placed.has(k) && st.board[k] != null) hit.add(k); }
  }
  return { cells: [...hit].sort((x, y) => x - y), pts, gem, boom, waves };
}
