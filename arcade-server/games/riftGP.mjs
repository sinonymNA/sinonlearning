import { BaseGame } from "./base.mjs";
import { getTrack } from "../rift/race.mjs";
import { pointAt } from "../rift/track.mjs";
import { GP } from "../rift/config.mjs";
import { fail } from "../util.mjs";

// CLASS GRAND PRIX: the whole class races Rift Runner's track at once.
// Each device runs the pure race engine for its own car and uploads samples ~5x a second. The server is the referee:
// it owns the start time, clamps impossible progress, derives laps and finish times from accepted progress, orders the
// field and awards points. Classmates are ghosts to each other (polling is too coarse for fair contact).
const num = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
const r1 = (v) => Math.round(v * 10) / 10;

export class RiftGP extends BaseGame {
  start() {
    const t = this.room.t();
    this.track = getTrack(GP.track);
    this.L = this.track.length;
    this.laps = GP.laps;
    this.phase = "grid";
    this.gridEnds = t + this.D(GP.gridMs);
    this.startAt = null;
    this.endAt = null;
    this.firstFin = null;
    this.cars = new Map(
      this.players.map((id, i) => {
        const lane = GP.lanes[i % GP.lanes.length],
          s = this.L - 14,
          p = pointAt(this.track, s, lane);
        return [id, { slot: i, color: GP.colors[i % GP.colors.length], lane, ready: false, p: s - this.L, rc: -99, ct: -99, x: p.x, z: p.z, yaw: p.yaw, v: 0, lap: 0, lapStart: 0, laps: [], best: null, fin: null, clamps: 0 }];
      }),
    );
    this.order = [...this.players];
    this.calls = [];
    this.callSeq = 0;
    this.lastCallAt = -1e9;
  }

  /** Server race clock in seconds (negative before GO). */
  rc(t = this.room.t()) {
    return this.startAt === null ? -99 : (t - this.startAt) / 1000 / (this.D(1000) / 1000);
  }

  go(t) {
    this.phase = "race";
    this.startAt = t + this.D(GP.countdownMs);
    this.room.log("gp_start", { players: this.players.length });
  }

  tick(t) {
    if (this.phase === "grid") {
      const live = this.players.filter((id) => this.here(id) && this.connected(id));
      if (t >= this.gridEnds || (live.length && live.every((id) => this.cars.get(id).ready))) this.go(t);
      return;
    }
    if (this.phase !== "race") return;
    const rc = this.rc(t);
    this.sort();
    const racing = this.players.filter((id) => this.here(id) && this.cars.get(id).fin === null && this.connected(id));
    if ((rc > 0 && !racing.length) || rc > GP.capS || (this.firstFin !== null && rc > this.firstFin + GP.graceS)) this.finish();
  }

  finish() {
    if (this.done) return;
    this.sort();
    this.phase = "done";
    const fastest = Math.min(...[...this.cars.values()].map((c) => c.best ?? Infinity));
    this.order.forEach((id, k) => {
      const c = this.cars.get(id);
      if (c.fin !== null) this.add(id, GP.place[k] ?? Math.max(20, 36 - (k - GP.place.length) * 2));
      else this.add(id, Math.round(Math.max(0, Math.min(1, c.p / (this.L * this.laps))) * 40));
      if (c.best !== null && c.best === fastest) this.add(id, GP.bestLap);
    });
    this.done = true;
    this.room.log("gp_done", { winner: this.order[0] ? this.nick(this.order[0]) : null });
  }

  skip() { this.finish(); }

  sort() {
    const before = this.order;
    this.order = [...this.players].sort((a, b) => {
      const A = this.cars.get(a), B = this.cars.get(b);
      if (A.fin !== null || B.fin !== null) return A.fin === null ? 1 : B.fin === null ? -1 : A.fin - B.fin;
      return B.p - A.p;
    });
    if (this.phase !== "race" || this.rc() < 2) return;
    // Call-outs for the podium places (at most one every 1.5 s so the projector can keep up).
    const t = this.room.t();
    if (t - this.lastCallAt < this.D(1500)) return;
    for (let k = 0; k < Math.min(3, this.order.length); k++) {
      const id = this.order[k], was = before.indexOf(id);
      if (was > k && this.cars.get(id).fin === null) {
        const passed = before[k];
        this.say(k === 0 ? `${this.nick(id)} takes the lead!` : `${this.nick(id)} passes ${this.nick(passed)} for P${k + 1}`, k === 0 ? "lead" : "pass");
        this.lastCallAt = t;
        break;
      }
    }
  }

  say(text, kind) {
    this.calls.push({ n: ++this.callSeq, text, kind });
    if (this.calls.length > 6) this.calls.shift();
  }

  act(pid, a, t) {
    const c = this.cars.get(pid);
    if (!c) fail("You're not in this race.");
    if (a.type === "ready") {
      c.ready = true;
      return { ok: true };
    }
    if (a.type !== "pos") fail("Unknown action.");
    if (this.phase !== "race") return { ok: true }; // still on the grid, or already over
    if (c.fin !== null) return { ok: true, fin: c.fin };
    const rc = this.rc(t);
    // The client's race clock: never ahead of ours, never far behind, never backwards.
    const ct = Math.max(c.ct, num(a.t, rc - GP.clockSlack, rc + 0.05, rc));
    let p = num(a.p, -this.L, this.L * (this.laps + 1), c.p);
    // Before GO nobody may leave the line; after it, no faster than any car can go.
    const span = Math.max(0, rc - Math.max(0, c.rc));
    const maxP = rc <= 0 ? c.p + 2 : c.p + GP.vmax * GP.slack * span + GP.jump;
    if (p > maxP) {
      p = maxP;
      c.clamps++;
    }
    const prevP = c.p, prevT = c.ct;
    c.p = p;
    c.rc = rc;
    c.ct = ct;
    c.x = num(a.x, -1e4, 1e4, c.x);
    c.z = num(a.z, -1e4, 1e4, c.z);
    c.yaw = num(a.yaw, -1e3, 1e3, c.yaw);
    c.v = num(a.v, 0, GP.vmax, 0);
    // Laps come from accepted progress; the crossing time is interpolated between the two samples.
    while (c.fin === null && c.p >= (c.lap + 1) * this.L) {
      const target = (c.lap + 1) * this.L;
      const f = c.p > prevP ? (target - prevP) / (c.p - prevP) : 1;
      const tc = Math.max(0, prevT + (ct - prevT) * Math.min(1, Math.max(0, f)));
      const time = tc - c.lapStart;
      c.laps.push(Math.round(time * 1000) / 1000);
      c.lapStart = tc;
      c.lap++;
      if (c.best === null || time < c.best) c.best = time;
      if (c.lap >= this.laps) {
        c.fin = tc;
        if (this.firstFin === null) {
          this.firstFin = rc;
          this.say(`${this.nick(pid)} wins the Grand Prix!`, "win");
        }
        this.room.log("gp_finish", { player: this.nick(pid), time: Math.round(tc * 100) / 100 });
      }
    }
    this.sort();
    return { ok: true, p: c.p, fin: c.fin };
  }

  /** Lab bots drive a simple line at a steady pace, only through room.act. */
  botAction(pid, skill = 0.7) {
    const c = this.cars.get(pid);
    if (!c) return null;
    if (this.phase === "grid") return c.ready ? null : { type: "ready" };
    if (this.phase !== "race" || c.fin !== null) return null;
    const rc = this.rc();
    if (rc <= 0) return { type: "pos", t: rc, p: c.p, x: c.x, z: c.z, yaw: c.yaw, v: 0 };
    const v = Math.min(60, 26 + rc * 6) * (0.78 + skill * 0.2);
    const p = c.p + v * Math.max(0.05, rc - Math.max(0, c.rc));
    const q = pointAt(this.track, p, c.lane);
    return { type: "pos", t: rc, p, x: q.x, z: q.z, yaw: q.yaw, v };
  }

  view(pid, opts, mode) {
    const t = this.room.t();
    const rc = this.rc(t);
    const place = new Map(this.order.map((id, k) => [id, k + 1]));
    const staff = mode === "dev" || mode === "teacher";
    const out = {
      kind: "rift_gp",
      phase: this.phase,
      track: GP.track,
      laps: this.laps,
      startIn: this.startAt === null ? null : Math.round(this.startAt - t),
      gridLeft: this.phase === "grid" ? Math.max(0, Math.round(this.gridEnds - t)) : 0,
      rc: Math.round(rc * 1000) / 1000,
      sendHz: GP.sendHz,
      ghostDelay: GP.ghostDelay,
      calls: this.calls.map((x) => ({ ...x })),
      // id, name, colour, progress, client clock, x, z, yaw, speed, lap, finish time, place, ready
      cars: this.players.filter((id) => this.here(id)).map((id) => {
        const c = this.cars.get(id);
        const row = { id, name: this.nick(id), color: c.color, p: r1(c.p), t: Math.round(c.ct * 1000) / 1000, x: r1(c.x), z: r1(c.z), yaw: Math.round(c.yaw * 1000) / 1000, v: r1(c.v), lap: c.lap, fin: c.fin === null ? null : Math.round(c.fin * 1000) / 1000, place: place.get(id), ready: c.ready, best: c.best === null ? null : Math.round(c.best * 1000) / 1000, on: this.connected(id) };
        if (staff) row.clamps = c.clamps;
        return row;
      }),
    };
    if (pid && this.cars.has(pid)) {
      const c = this.cars.get(pid);
      out.you = { id: pid, color: c.color, lane: c.lane, place: place.get(pid), of: this.players.length, fin: c.fin, lap: c.lap, laps: c.laps };
    }
    return out;
  }

  awards() {
    const out = [];
    const best = [...this.cars.entries()].filter(([, c]) => c.best !== null).sort((a, b) => a[1].best - b[1].best)[0];
    if (best) out.push({ id: "lap", icon: "⏱️", title: "Fastest Lap", pid: best[0], detail: `${best[1].best.toFixed(2)} s` });
    if (this.order[0] && this.cars.get(this.order[0]).fin !== null) out.push({ id: "win", icon: "🏁", title: "Grand Prix Winner", pid: this.order[0], detail: `${this.cars.get(this.order[0]).fin.toFixed(2)} s` });
    return out;
  }

  highlights() {
    return this.order.slice(0, 3).filter((id) => this.cars.get(id).fin !== null).map((id, k) => `P${k + 1}: ${this.nick(id)} (${this.cars.get(id).fin.toFixed(2)} s)`);
  }
}
