// The Dice Merge board, drawn imperatively (no React inside the board, like the original HTML game, so nothing re-renders while dice move).
// One element per die lives inside its cell. play() replays the engine's events as a timeline that can be cut short at any moment:
// skip() cancels every running animation and snaps the board to the final state, so a new move never waits for (or fights with) the last one.
// After every timeline the board is synced to the engine's board: what you see always matches the rules.
import { CELLS, GEM, SIZE } from "../../../arcade-server/dicemerge/engine.mjs";

export const COLORS = ["", "#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#7dd3fc"];
export const GEM_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="dmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bae6fd"/></linearGradient></defs><path d="M6 3h12l4 6-10 12L2 9z" fill="url(#dmg)"/><path d="M2 9h20M9 3 7 9l5 12 5-12-2-6M7 9l5-6 5 6" fill="none" stroke="#38bdf8" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
type Board = (number | null)[];
export type Hooks = { score: (total: number, gain: number) => void; banner: (text: string, kind: string) => void; sound: (name: string, arg?: number) => void; buzz: (ms: number) => void };
const SKIP = Symbol("skip");

export function makeDie(v: number): HTMLDivElement {
  const d = document.createElement("div"); d.className = "dm-die"; d.dataset.v = String(v); if (v >= GEM) d.innerHTML = GEM_SVG; return d;
}
/** A piece (one or two dice) as plain elements: used for the drag ghost. */
export function makePiece(p: { dice: number[]; rot: number }, ds: number, gap: number): HTMLDivElement {
  const el = document.createElement("div"), two = p.dice.length > 1, vert = two && p.rot % 2 === 1, dice = two && p.rot >= 2 ? [p.dice[1], p.dice[0]] : p.dice;
  el.className = "dm-piece"; el.style.flexDirection = vert ? "column" : "row"; el.style.gap = gap + "px"; el.style.setProperty("--ds", ds + "px");
  for (const v of dice) el.appendChild(makeDie(v)); return el;
}

export class DiceBoard {
  cells: HTMLDivElement[] = [];
  private dice: (HTMLDivElement | null)[] = Array(CELLS).fill(null);
  private vals: Board = Array(CELLS).fill(null);
  private token = 0;
  private anims = new Set<Animation>();
  private timers = new Map<ReturnType<typeof setTimeout>, (e: unknown) => void>();
  private final: Board | null = null;
  private marked: HTMLElement[] = [];
  calm = false;

  constructor(public el: HTMLDivElement, public fx: HTMLDivElement) {
    el.replaceChildren();
    for (let i = 0; i < CELLS; i++) { const c = document.createElement("div"); c.className = "dm-cell"; c.dataset.i = String(i); el.appendChild(c); this.cells.push(c); }
  }
  get shown(): Board { return this.vals.slice(); }

  // ---- low level
  private put(i: number, v: number | null) {
    this.dice[i]?.remove(); this.dice[i] = null; this.vals[i] = v;
    if (v == null) return null; const d = makeDie(v); this.cells[i].appendChild(d); this.dice[i] = d; return d;
  }
  private anim(el: Element, frames: Keyframe[], opt: KeyframeAnimationOptions) {
    const a = el.animate(frames, opt); this.anims.add(a); a.finished.then(() => this.anims.delete(a), () => this.anims.delete(a)); return a;
  }
  private wait(ms: number, tok: number) {
    return new Promise<void>((res, rej) => {
      const id = setTimeout(() => { this.timers.delete(id); if (tok === this.token) res(); else rej(SKIP); }, ms * (this.calm ? 0.5 : 1));
      this.timers.set(id, rej);
    });
  }
  /** Make the elements match a board exactly and clear every animation, class and inline style a timeline may have left behind. */
  sync(board: Board) {
    for (const a of this.anims) a.cancel(); this.anims.clear();
    for (let i = 0; i < CELLS; i++) {
      const c = this.cells[i]; c.style.zIndex = "";
      for (const child of [...c.children]) if (child !== this.dice[i]) child.remove();
      if (this.vals[i] !== board[i] || (board[i] != null && !this.dice[i])) this.put(i, board[i]);
      else if (this.dice[i]) { const d = this.dice[i] as HTMLDivElement; d.className = "dm-die"; d.removeAttribute("style"); }
    }
    this.el.classList.remove("shake"); this.marked = [];
  }
  /** Stop the running timeline right now and show its final board. */
  skip() {
    this.token++; for (const [id, rej] of this.timers) { clearTimeout(id); rej(SKIP); } this.timers.clear();
    if (this.final) this.sync(this.final); this.final = null;
  }
  /** Show a board with no animation (loading a game), optionally with the cells popping in. */
  reset(board: Board, intro = false) {
    this.skip(); this.sync(board);
    if (intro && !this.calm) this.cells.forEach((c, i) => this.anim(c, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 380, delay: (Math.floor(i / SIZE) + (i % SIZE)) * 38, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" }));
  }
  danger(on: boolean) { this.el.classList.toggle("danger", on); }

  // ---- drag preview
  /** Light up the squares a piece would land on (with a faint die of the right face), and wiggle the dice that would merge. */
  mark(land: [number, number][], merging: number[]) {
    this.unmark();
    for (const [i, v] of land) { const c = this.cells[i]; c.classList.add("hov"); c.dataset.pv = String(v); this.marked.push(c); }
    for (const i of merging) { const d = this.dice[i]; if (d) { d.classList.add("will"); this.marked.push(d); } }
  }
  unmark() { for (const e of this.marked) { e.classList.remove("hov", "will"); delete (e as HTMLElement).dataset.pv; } this.marked = []; }

  // ---- effects (fx layer is fixed over the page)
  center(i: number) { const r = this.cells[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }
  private fxEl(cls: string, x: number, y: number) { const e = document.createElement("div"); e.className = cls; e.style.left = x + "px"; e.style.top = y + "px"; this.fx.appendChild(e); return e; }
  private once(e: HTMLElement, frames: Keyframe[], opt: KeyframeAnimationOptions) { e.animate(frames, opt).finished.then(() => e.remove(), () => e.remove()); }
  burst(x: number, y: number, color: string, n: number, spread = 1) {
    if (this.calm) return;
    for (let k = 0; k < n; k++) { const p = this.fxEl("dm-pt", x, y), a = (k / n) * Math.PI * 2 + Math.random() * 0.6, d = (34 + Math.random() * 40) * spread, s = 0.6 + Math.random() * 0.8;
      p.style.background = color; this.once(p, [{ transform: `translate(-50%,-50%) scale(${s})`, opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(0)`, opacity: 0 }], { duration: 520 + Math.random() * 220, easing: "cubic-bezier(.15,.7,.3,1)" }); }
  }
  ring(x: number, y: number, size: number, color: string, dur = 460) {
    const r = this.fxEl("dm-ring", x, y); r.style.width = r.style.height = size + "px"; r.style.borderColor = color;
    this.once(r, [{ transform: "translate(-50%,-50%) scale(.25)", opacity: 0.95 }, { transform: "translate(-50%,-50%) scale(1.5)", opacity: 0 }], { duration: dur, easing: "cubic-bezier(.2,.8,.3,1)" });
  }
  float(text: string, x: number, y: number, cls = "") {
    const f = this.fxEl("dm-float " + cls, x, y); f.textContent = text;
    this.once(f, [{ transform: "translate(-50%,-50%) scale(.4)", opacity: 0 }, { transform: "translate(-50%,calc(-50% - 26px)) scale(1.15)", opacity: 1, offset: 0.3 }, { transform: "translate(-50%,calc(-50% - 70px)) scale(1)", opacity: 0 }], { duration: 950, easing: "ease-out" });
  }
  private shards(i: number, color: string) {
    const c = this.center(i), q = c.w / 2;
    for (let k = 0; k < 4; k++) { const s = this.fxEl("dm-shard", c.x + (k % 2 ? q / 2 : -q / 2), c.y + (k > 1 ? q / 2 : -q / 2)); s.style.width = s.style.height = q + "px"; s.style.background = color;
      const dx = (k % 2 ? 1 : -1) * (30 + Math.random() * 40), dy = (k > 1 ? 1 : -1) * (20 + Math.random() * 30) - 20, rot = (Math.random() - 0.5) * 300;
      this.once(s, [{ transform: "translate(-50%,-50%)", opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 60}px)) rotate(${rot}deg) scale(.4)`, opacity: 0 }], { duration: 560, easing: "cubic-bezier(.3,.6,.6,1)" }); }
  }
  private shake(px = 5) {
    if (this.calm) return;
    this.anim(this.el, [0, -px, px, -px * 0.7, px * 0.5, -px * 0.25, 0].map((x, k) => ({ transform: `translate(${x}px, ${k % 2 ? px * 0.3 : 0}px)` })), { duration: 340, easing: "ease-out" });
  }

  // ---- the timeline
  /** Replay a move. Resolves "done" when it finished, or "skipped" when a newer move or skip() cut it short (the board is final either way). */
  async play(prev: Board, events: any[], final: Board, startScore: number, hooks: Hooks): Promise<"done" | "skipped"> { // eslint-disable-line @typescript-eslint/no-explicit-any
    this.skip(); this.sync(prev); const tok = ++this.token; this.final = final.slice(); let sc = startScore;
    try {
      for (const e of events) {
        if (e.t === "place") {
          for (const [i, v] of e.cells) { const d = this.put(i, v); if (d) this.anim(d, [{ transform: "translateY(-18%) scale(1.14)", opacity: 0.6 }, { transform: "translateY(0) scale(.9,1.1)", opacity: 1, offset: 0.45 }, { transform: "scale(1.07,.9)", offset: 0.7 }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.3,.7,.4,1)" }); }
          hooks.sound("land", e.cells.length); hooks.buzz(8); await this.wait(130, tok);
        } else if (e.t === "merge") {
          const to = this.center(e.to), toR = this.cells[e.to].getBoundingClientRect();
          for (const k of e.from) { const d = this.dice[k]; if (!d) continue; const r = this.cells[k].getBoundingClientRect(); this.cells[k].style.zIndex = "3";
            this.anim(d, [{ transform: "none" }, { transform: `translate(${(toR.left - r.left) * 0.15}px, ${(toR.top - r.top) * 0.15 - 6}px) scale(1.06)`, offset: 0.3 }, { transform: `translate(${toR.left - r.left}px, ${toR.top - r.top}px) scale(.5)`, opacity: 0.4 }], { duration: 210, easing: "cubic-bezier(.55,0,.75,.3)", fill: "forwards" }); }
          const td = this.dice[e.to]; if (td) this.anim(td, [{ transform: "none" }, { transform: "scale(1.08)" }], { duration: 200, fill: "forwards" });
          await this.wait(200, tok);
          for (const k of e.from) { this.put(k, null); this.cells[k].style.zIndex = ""; }
          const nd = this.put(e.to, e.v); this.cells[e.to].style.zIndex = "2";
          if (nd) this.anim(nd, [{ transform: "scale(.4) rotate(-90deg)", filter: "brightness(1.8)" }, { transform: "scale(1.28) rotate(8deg)", filter: "brightness(1.35)", offset: 0.55 }, { transform: "none", filter: "none" }], { duration: 380, easing: "cubic-bezier(.3,1.5,.5,1)" });
          sc += e.pts; hooks.score(sc, e.pts); this.ring(to.x, to.y, to.w * 1.7, COLORS[e.v]); this.burst(to.x, to.y, COLORS[e.v - 1] || "#fff", 10);
          this.float(`+${e.pts}`, to.x, to.y - to.w * 0.25, e.wave > 1 ? "hot" : ""); if (e.wave > 1) hooks.banner(`COMBO x${e.wave}`, "combo" + Math.min(e.wave, 5));
          hooks.sound("merge", e.wave); hooks.buzz(12); await this.wait(230, tok); this.cells[e.to].style.zIndex = "";
        } else if (e.t === "gem") {
          const c = this.center(e.to); sc += e.pts; hooks.score(sc, e.pts); this.ring(c.x, c.y, c.w * 2.4, "#e0f2fe", 600); this.burst(c.x, c.y, "#ffffff", 16, 1.3); this.burst(c.x, c.y, "#7dd3fc", 8, 0.8);
          hooks.banner("GEM!", "gem"); hooks.sound("gem"); hooks.buzz(20); await this.wait(320, tok);
        } else if (e.t === "boom") {
          for (const g of e.gems) { const d = this.dice[g]; if (d) this.anim(d, [{ transform: "none", filter: "none" }, { transform: "scale(1.2)", filter: "brightness(2.2)" }, { transform: "scale(.95)", filter: "brightness(1.2)" }, { transform: "scale(1.25)", filter: "brightness(2.5)" }], { duration: 380, fill: "forwards" }); }
          await this.wait(360, tok);
          const br = this.el.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
          const flash = this.fxEl("dm-flash", br.left, br.top); flash.style.width = br.width + "px"; flash.style.height = br.height + "px"; this.once(flash, [{ opacity: 0.85 }, { opacity: 0 }], { duration: 320, easing: "ease-out" });
          this.ring(cx, cy, br.width * 0.9, "#ffffff", 650); this.ring(cx, cy, br.width * 0.6, "#7dd3fc", 520);
          for (const k of [...e.gems, ...e.cleared]) { const v = this.vals[k]; if (v != null) this.shards(k, COLORS[v]); this.put(k, null); }
          for (const g of e.gems) { const c = this.center(g); this.burst(c.x, c.y, "#ffffff", 10, 1.6); }
          sc += e.pts; hooks.score(sc, e.pts); hooks.banner(`BOOM! +${e.pts}`, "boom"); hooks.sound("boom"); hooks.buzz(60); this.shake(9); await this.wait(420, tok);
        } else if (e.t === "smash") {
          const c = this.center(e.to), h = this.fxEl("dm-hammerfx", c.x, c.y - c.w * 0.2); h.style.width = h.style.height = c.w * 0.9 + "px"; h.innerHTML = HAMMER_SVG;
          this.once(h, [{ transform: "translate(-30%,-90%) rotate(-70deg)", opacity: 0 }, { transform: "translate(-30%,-90%) rotate(-70deg)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%,-60%) rotate(12deg)", opacity: 1, offset: 0.55 }, { transform: "translate(-50%,-60%) rotate(0deg)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.5,0,.6,1)" });
          await this.wait(220, tok); this.shards(e.to, COLORS[e.v]); this.burst(c.x, c.y, "#fca5a5", 10); this.put(e.to, null); this.shake(6); hooks.sound("smash"); hooks.buzz(35); await this.wait(200, tok);
        }
      }
    } catch (err) { if (err === SKIP) return "skipped"; throw err; }
    this.final = null; this.sync(final); return "done";
  }

  /** Game over: every die tumbles off the board. */
  async fall() {
    if (this.calm) return; const all: Promise<unknown>[] = [];
    for (const d of this.dice) { if (!d) continue; const r = d.getBoundingClientRect();
      all.push(this.anim(d, [{ transform: "none", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 120}px, ${innerHeight - r.top + 160}px) rotate(${(Math.random() - 0.5) * 720}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 400, delay: Math.random() * 320, easing: "cubic-bezier(.55,.06,.68,.19)", fill: "forwards" }).finished.catch(() => null)); }
    await Promise.all(all);
  }
}
export const HAMMER_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.5 2.5l7 7-2.8 2.8-1.6-1.6-2 2-2.8-2.8 2-2-1.6-1.6z"/><path d="M11.6 9.6l2.8 2.8-9 9a2 2 0 01-2.8-2.8z"/></svg>`;
