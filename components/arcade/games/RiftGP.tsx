"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useRef } from "react";
import "@fontsource/saira-condensed/600.css";
import "@fontsource/saira-condensed/800.css";
import "@/app/arcade/rift/rift.css";
import { getTrack } from "@/arcade-server/rift/race.mjs";

// Class Grand Prix. Students: the full Rift Runner 3D race, fed by the room's server view. Board (projector/host):
// a live map with every car, the standings and the race call-outs. No 3D on the board.
export default function RiftGP(props: any) {
  return props.projector ? <Board view={props.view} stamp={props.stamp} /> : <Drive view={props.view} send={props.send} />;
}

function Drive({ view, send }: any) {
  const root = useRef<HTMLDivElement>(null);
  const game = useRef<any>(null);
  const sendRef = useRef(send);
  const viewRef = useRef(view);
  useEffect(() => {
    sendRef.current = send;
    viewRef.current = view;
  });
  useEffect(() => {
    let active = true;
    import("@/components/arcade/rift/engine/game")
      .then(({ start }) => {
        if (!active || !root.current) return;
        game.current = start(root.current, { gp: { send: (a: any) => sendRef.current(a) } });
        game.current.update?.(viewRef.current.game);
      })
      .catch(() => {
        if (active && root.current) root.current.innerHTML = '<div class="rr-load"><div class="rr-logo">RIFT<b>RUNNER</b></div><p>Could not start the 3D engine on this device. Turn on hardware acceleration (WebGL 2) and rejoin.</p></div>';
      });
    return () => {
      active = false;
      game.current?.();
      game.current = null;
    };
  }, []);
  useEffect(() => {
    game.current?.update?.(view.game);
  }, [view]);
  return (
    <div className="rift rift-gp" ref={root}>
      <div className="rr-load">
        <div className="rr-logo">
          RIFT<b>RUNNER</b>
        </div>
        <p>Loading the Grand Prix…</p>
      </div>
    </div>
  );
}

const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
const fmt = (t: number | null) => {
  if (t == null || !isFinite(t)) return "--:--.---";
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(3).padStart(6, "0")}`;
};

function Board({ view, stamp }: any) {
  const g = view.game;
  const canvas = useRef<HTMLCanvasElement>(null);
  const track = useMemo(() => getTrack(g.track), [g.track]);
  const cars = useRef<any[]>([]);
  useEffect(() => {
    cars.current = g.cars;
  });
  // The map is drawn every animation frame; dots glide between polls (dead-reckoned along their heading).
  useEffect(() => {
    let raf = 0;
    const S = track.samples;
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const o of S) {
      a = Math.min(a, o.x); b = Math.max(b, o.x); c = Math.min(c, o.z); d = Math.max(d, o.z);
    }
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const cv = canvas.current;
      if (!cv) return;
      const W = cv.clientWidth, H = cv.clientHeight, r = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
      const x = cv.getContext("2d")!;
      x.setTransform(r, 0, 0, r, 0, 0);
      x.clearRect(0, 0, W, H);
      const sc = Math.min(W, H) * 0.9 / Math.max(b - a, d - c);
      const P = (px: number, pz: number) => [W / 2 - (px - (a + b) / 2) * sc, H / 2 - (pz - (c + d) / 2) * sc];
      x.lineJoin = "round";
      for (const [w, col] of [[18, "rgba(0,0,0,.6)"], [9, "#e9e4dc"]] as const) {
        x.beginPath();
        S.forEach((o: any, i: number) => { if (i % 3) return; const [px, py] = P(o.x, o.z); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
        x.closePath(); x.lineWidth = w; x.strokeStyle = col; x.stroke();
      }
      const [sx, sy] = P(S[0].x, S[0].z);
      x.fillStyle = "#ff3b1f"; x.fillRect(sx - 10, sy - 4, 20, 8);
      const age = Math.min(0.8, (performance.now() - stamp) / 1000);
      const list = [...cars.current].sort((p: any, q: any) => q.place - p.place); // leader drawn last (on top)
      for (const car of list) {
        const go = g.phase === "race" && car.fin === null && (g.startIn ?? 0) < 0 ? age : 0;
        const [px, py] = P(car.x + Math.sin(car.yaw) * car.v * go, car.z + Math.cos(car.yaw) * car.v * go);
        const lead = car.place <= 3;
        x.beginPath(); x.arc(px, py, lead ? 11 : 8, 0, Math.PI * 2);
        x.fillStyle = hex(car.color); x.fill(); x.lineWidth = 3; x.strokeStyle = "#000"; x.stroke();
        if (lead) { x.font = "800 14px 'Saira Condensed', sans-serif"; x.fillStyle = "#000"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(car.place), px, py + 1); }
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [track, g.phase, g.startIn, stamp]);
  const order = [...g.cars].sort((p: any, q: any) => p.place - q.place);
  // startIn was measured when the poll arrived; the board re-renders on every poll, so it is close enough for a 1 s count
  const startIn = g.startIn;
  void stamp;
  const ready = g.cars.filter((c: any) => c.ready).length;
  return (
    <div className="gp-board">
      <div className="gp-map">
        <canvas ref={canvas} />
        {g.phase === "grid" && <div className="gp-big">{ready} / {g.cars.length} ready</div>}
        {g.phase === "race" && startIn !== null && startIn > 0 && <div className="gp-big">{Math.ceil(startIn / 1000)}</div>}
        <div className="gp-calls">{g.calls.slice(-3).map((c: any) => <div key={c.n} className={`gp-call ${c.kind}`}>{c.text}</div>)}</div>
      </div>
      <div className="gp-side">
        <h2>CLASS GRAND PRIX <small>{g.laps} laps · Red Mesa Canyon</small></h2>
        <ol>
          {order.slice(0, 16).map((c: any) => (
            <li key={c.id} className={c.fin !== null ? "fin" : ""}>
              <b>{c.place}</b><i style={{ background: hex(c.color) }} /><span>{c.name}</span>
              <em>{c.fin !== null ? fmt(c.fin) : g.phase === "race" && (g.startIn ?? 1) < 0 ? `L${Math.min(g.laps, c.lap + 1)}` : c.ready ? "ready" : "…"}</em>
              {c.clamps ? <u title="Uploads that went faster than any car can (clamped)">⚠ {c.clamps}</u> : null}
            </li>
          ))}
        </ol>
        {order.length > 16 && <p className="gp-more">+{order.length - 16} more</p>}
      </div>
    </div>
  );
}
