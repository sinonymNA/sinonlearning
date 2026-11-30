import { BaseGame } from "./base.mjs";
import { fail } from "../util.mjs";
import { cleanText } from "../moderation.mjs";
import { PACKS, packById } from "../pencil/packs.mjs";

/**
 * Pass the Pencil: a teacher-led lesson for a whole class, concept by concept.
 *   I do   the teacher walks through the idea, a three-step approach and a worked example; every screen follows along step by step
 *   We do  one question: students answer (and may say why); live counts show on the board; the teacher reveals and unpacks each choice
 *   You do three questions, each student at their own pace, with one retry; the board shows only totals
 * The teacher drives the pace (no timers). The server decides everything: nothing about the answers reaches a student screen before it is allowed to,
 * and typed reasons are only ever shown on the board when the teacher picks one (anonymously).
 */
const WE_CORRECT = 100, WE_REASON = 20, YOU_FIRST = 100, YOU_SECOND = 50, YOU_PERFECT = 100;
const MAX_REASON = 140;
export const STAGES = ["ido", "we", "you", "wrap"];

export function buildSteps(c) {
  return [{ k: "idea" }, { k: "story" }, ...c.approach.map((_, n) => ({ k: "approach", n })), { k: "problem" }, ...c.worked.steps.map((_, n) => ({ k: "work", n })), { k: "answer" }];
}

export class Pencil extends BaseGame {
  start() {
    const set = this.room.settings.pencil ?? {};
    const pack = packById(set.pack) ?? PACKS[0];
    let list = pack.concepts;
    if (Array.isArray(set.concepts) && set.concepts.length) { const pick = list.filter((c) => set.concepts.includes(c.id)); if (pick.length) list = pick; }
    this.pack = pack; this.concepts = list.slice(0, 12); this.ci = -1; this.report = [];
    this.nextConcept();
  }

  nextConcept() {
    this.ci++;
    if (this.ci >= this.concepts.length) { this.phase = "done"; this.done = true; return; }
    this.c = this.concepts[this.ci]; this.steps = buildSteps(this.c);
    this.phase = "ido"; this.step = 0;
    this.we = { open: true, answers: new Map(), seq: 0, spot: null, focus: null, scored: false };
    this.you = new Map();                       // pid -> { qi, tries, eliminated, results: [{ok, tries, pts}], feedback }
    this.summary = null;
  }

  live(pid) { return this.here(pid) && this.players.includes(pid); }

  // ---------- the teacher's controls ----------
  hostCmd(a) {
    switch (a.op) {
      case "next": return this.advance();
      case "back": if (this.phase === "ido" && this.step > 0) this.step--; else fail("There is nothing to go back to."); return;
      case "spot": {
        if (this.phase !== "we") fail("Pick a student's reason while the class is answering.");
        if (a.rid == null) { this.we.spot = null; return; }
        const r = [...this.we.answers.values()].find((x) => x.rid === Number(a.rid)); if (!r || !r.text || r.hidden) fail("That reason is not available.");
        this.we.spot = r.rid; return;
      }
      case "focus": {
        if (this.phase !== "we" || this.we.open) fail("Reveal the answer first, then walk through each choice.");
        const n = Number(a.choice); if (a.choice == null) { this.we.focus = null; return; }
        if (!Number.isInteger(n) || n < 0 || n >= this.c.we.choices.length) fail("Pick one of the choices.");
        this.we.focus = n; return;
      }
      case "hide": { const r = [...this.we.answers.values()].find((x) => x.rid === Number(a.rid)); if (r) { r.hidden = true; if (this.we.spot === r.rid) this.we.spot = null; } return; }
      default: fail("Unknown lesson control.");
    }
  }

  advance() {
    if (this.phase === "ido") { if (this.step < this.steps.length - 1) this.step++; else this.phase = "we"; return; }
    if (this.phase === "we") { if (this.we.open) this.reveal(); else this.phase = "you"; return; }
    if (this.phase === "you") { this.finishConcept(); return; }
    if (this.phase === "wrap") { this.nextConcept(); return; }
  }
  skip() { if (this.done) return; this.advance(); }

  reveal() {
    this.we.open = false; this.we.spot = null; this.we.focus = this.c.we.answer;
    if (this.we.scored) return; this.we.scored = true;
    for (const [pid, a] of this.we.answers) {
      if (!this.live(pid)) continue;
      let pts = a.choice === this.c.we.answer ? WE_CORRECT : 0;
      if (a.text && !a.hidden) pts += WE_REASON;
      a.pts = pts; this.add(pid, pts);
    }
  }

  finishConcept() {
    const n = this.c.you.length, here = this.players.filter((p) => this.live(p));
    const perQ = this.c.you.map((_, i) => ({ answered: 0, first: 0, any: 0 }));
    let mastered = 0, got = 0, finished = 0;
    const struggling = [];
    for (const pid of here) {
      const st = this.you.get(pid), res = st?.results ?? [];
      res.forEach((r, i) => { perQ[i].answered++; if (r.tries === 1 && r.ok) perQ[i].first++; if (r.ok) perQ[i].any++; });
      const ok = res.filter((r) => r.ok).length;
      if (res.length === n) finished++;
      if (ok >= 2) got++; if (ok === n && res.every((r) => r.tries === 1)) { mastered++; this.add(pid, YOU_PERFECT); }
      if (ok < 2) struggling.push(pid);
    }
    const weCount = [...this.we.answers.values()].filter((a) => this.live(a.pid)).length, weRight = [...this.we.answers.values()].filter((a) => this.live(a.pid) && a.choice === this.c.we.answer).length;
    this.summary = { here: here.length, finished, got, mastered, perQ, weCount, weRight, struggling };
    this.report.push({ id: this.c.id, title: this.c.title, here: here.length, got, mastered, weCount, weRight, perQ: perQ.map((q) => ({ first: q.first, any: q.any, answered: q.answered })) });
    this.phase = "wrap";
  }

  // ---------- student actions ----------
  act(pid, a) {
    if (a.type === "we_answer") {
      if (this.phase !== "we" || !this.we.open) fail("The class question is not open right now.");
      const choice = Number(a.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= this.c.we.choices.length) fail("Pick one of the choices.");
      let text = "";
      if (a.reason != null && String(a.reason).trim()) text = cleanText(String(a.reason).slice(0, 400), { min: 2, max: MAX_REASON, label: "Your reason" });
      const prev = this.we.answers.get(pid);
      this.we.answers.set(pid, { pid, rid: prev?.rid ?? ++this.we.seq, choice, text, hidden: false, at: this.room.t() });
      if (this.we.spot != null && prev && prev.rid === this.we.spot) this.we.spot = null;
      return { ok: true };
    }
    if (a.type === "you_answer") {
      if (this.phase !== "you") fail("Wait for your teacher to open the practice questions.");
      const st = this.stateOf(pid);
      if (st.qi >= this.c.you.length) fail("You finished all three questions!");
      if (st.feedback) fail("Press Next to continue.");
      if (Number(a.q) !== st.qi) fail("That question is not current. Refresh and try again.", "stale");
      const q = this.c.you[st.qi], choice = Number(a.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) fail("Pick one of the choices.");
      if (st.eliminated.includes(choice)) fail("You already tried that one.");
      st.tries++;
      if (choice === q.answer) {
        const pts = st.tries === 1 ? YOU_FIRST : YOU_SECOND; this.add(pid, pts);
        st.results.push({ ok: true, tries: st.tries, pts }); st.feedback = { correct: true, tries: st.tries, pts, answer: q.answer, why: q.why[q.answer] };
      } else if (st.tries >= 2) {
        st.results.push({ ok: false, tries: st.tries, pts: 0 }); st.feedback = { correct: false, tries: st.tries, pts: 0, answer: q.answer, why: q.why[choice], right: q.why[q.answer] };
      } else {
        st.eliminated.push(choice); return { ok: true, retry: true, why: q.why[choice] };
      }
      return { ok: true, correct: st.feedback.correct };
    }
    if (a.type === "you_next") {
      if (this.phase !== "you") fail("Not right now.");
      const st = this.stateOf(pid);
      if (!st.feedback) fail("Answer the question first.");
      st.qi++; st.tries = 0; st.eliminated = []; st.feedback = null; st.lastWhy = null; return { ok: true };
    }
    fail("Unknown action.");
  }

  stateOf(pid) {
    let st = this.you.get(pid);
    if (!st) { st = { qi: 0, tries: 0, eliminated: [], results: [], feedback: null, lastWhy: null }; this.you.set(pid, st); }
    return st;
  }

  // ---------- views ----------
  stepView(s) {
    const c = this.c;
    switch (s.k) {
      case "idea": return { k: "idea", text: c.idea };
      case "story": return { k: "story", title: c.story.title, text: c.story.text };
      case "approach": return { k: "approach", n: s.n, text: c.approach[s.n] };
      case "problem": return { k: "problem", text: c.worked.problem, fig: c.figInWorked ? c.fig : null };
      case "work": return { k: "work", n: s.n, text: c.worked.steps[s.n] };
      default: return { k: "answer", text: c.worked.answer, remember: c.remember };
    }
  }

  counts() {
    const n = this.c.we.choices.length, counts = Array(n).fill(0); let total = 0;
    for (const a of this.we.answers.values()) if (this.live(a.pid)) { counts[a.choice]++; total++; }
    return { counts, total };
  }

  view(pid, opts, mode) {
    const c = this.c, here = this.players.filter((p) => this.live(p)), teacher = mode === "teacher" || mode === "dev";
    const out = {
      kind: "pencil", phase: this.phase, ci: this.ci, n: this.concepts.length, total: here.length,
      concept: this.phase === "done" ? null : { id: c.id, title: c.title, unit: c.unit },
      players: this.phase === "done" ? [] : here.map((p) => ({ id: p, nickname: this.nick(p), avatar: this.room.players.get(p)?.avatar })),
    };
    if (this.phase === "done") { out.report = this.report; return out; }
    if (this.phase === "ido") {
      const shown = this.steps.slice(0, this.step + 1).map((s) => this.stepView(s));
      out.ido = { step: this.step, of: this.steps.length, shown, fig: c.fig && !c.figInWorked ? c.fig : null, last: this.step === this.steps.length - 1 };
      if (teacher && this.step < this.steps.length - 1) out.ido.next = this.stepView(this.steps[this.step + 1]);   // speaker notes: only the teacher console sees what is coming
    }
    if (this.phase === "we") {
      const w = this.we, q = c.we, { counts, total } = this.counts();
      out.we = { q: q.q, fig: q.fig, choices: q.choices, open: w.open, counts, answered: total, focus: w.focus, spot: null };
      if (!w.open) { out.we.answer = q.answer; out.we.why = q.why; }
      const spot = w.spot != null ? [...w.answers.values()].find((x) => x.rid === w.spot) : null;
      if (spot) out.we.spot = { rid: spot.rid, text: spot.text, choice: spot.choice };          // anonymous: no name, ever
      if (teacher) out.we.reasons = [...w.answers.values()].filter((a) => this.live(a.pid) && a.text).map((a) => ({ rid: a.rid, nickname: this.nick(a.pid), choice: a.choice, text: a.text, hidden: a.hidden, spot: a.rid === w.spot })).sort((a, b) => a.rid - b.rid);
      if (pid) { const a = w.answers.get(pid); out.we.mine = a ? { choice: a.choice, text: a.text, correct: w.open ? null : a.choice === q.answer, pts: w.open ? null : a.pts ?? 0 } : null; }
    }
    if (this.phase === "you") {
      const n = c.you.length, per = Array(n).fill(0); let finished = 0, perfect = 0;
      for (const p of here) { const st = this.you.get(p); const r = st?.results ?? []; r.forEach((_, i) => { per[i]++; }); if (r.length === n) { finished++; if (r.every((x) => x.ok && x.tries === 1)) perfect++; } }
      out.you = { n, finished, perfect, reached: per, working: here.length - finished };
      if (teacher) out.you.table = here.map((p) => { const st = this.you.get(p); const r = st?.results ?? []; return { id: p, nickname: this.nick(p), done: r.length, ok: r.filter((x) => x.ok).length, first: r.filter((x) => x.ok && x.tries === 1).length, results: r.map((x) => (x.ok ? (x.tries === 1 ? "1" : "2") : "x")) }; });
      if (pid) {
        const st = this.stateOf(pid), q = c.you[st.qi];
        out.you.mine = { qi: st.qi, n, results: st.results.map((r) => ({ ok: r.ok, tries: r.tries, pts: r.pts })), eliminated: st.eliminated, done: st.qi >= n, q: q ? { q: q.q, fig: q.fig, choices: q.choices } : null, feedback: st.feedback ? { ...st.feedback } : null };
        if (st.feedback) out.you.mine.feedback.choices = c.you[st.qi].choices;
      }
    }
    if (this.phase === "wrap" && this.summary) {
      const s = this.summary;
      out.wrap = { here: s.here, finished: s.finished, got: s.got, mastered: s.mastered, perQ: s.perQ, weCount: s.weCount, weRight: s.weRight, last: this.ci === this.concepts.length - 1 };
      if (teacher) out.wrap.struggling = s.struggling.map((p) => this.nick(p));
      if (pid) { const st = this.stateOf(pid); out.wrap.mine = { results: st.results.map((r) => ({ ok: r.ok, tries: r.tries })), perfect: st.results.length === c.you.length && st.results.every((r) => r.ok && r.tries === 1) }; }
    }
    if (pid) out.me = { points: this.points.get(pid) ?? 0 };
    return out;
  }

  /** Bots read the key the way a human would "know" it. */
  botHint() { return { we: this.c?.we.answer, you: this.c?.you.map((q) => q.answer) }; }

  awards() {
    const out = []; if (!this.done) return out;
    const top = [...this.points.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] > 0) out.push({ id: "pencil", icon: "✏️", title: "Pencil Master", pid: top[0], detail: `earned ${top[1]} points across ${this.concepts.length} concept${this.concepts.length === 1 ? "" : "s"}` });
    return out;
  }
  highlights() {
    const lines = [...this.report].sort((a, b) => (a.got / Math.max(1, a.here)) - (b.got / Math.max(1, b.here)));
    return lines.map((r, i) => `${i === 0 && r.here && r.got / r.here < 0.8 ? "Reteach: " : ""}${r.title}: ${r.got} of ${r.here} got it`);
  }
}
