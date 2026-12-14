// Long Haul scenery on the Mesa Interstate: each stop's yard behind its lay-by (a depot warehouse, a truck stop, a
// ranch, a quarry, a diner), painted pads, approach signs, speed-limit signs and speed cameras, plus the beacon that
// marks the current delivery. Plain boxes and canvas signs (all names are made up). Rendering only.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pointAt, project } from "../../../../arcade-server/rift/track.mjs";
import { limitAt } from "../../../../arcade-server/rift/haul.mjs";

const FONT = "'Saira Condensed', 'Arial Narrow', Arial, sans-serif";
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const plain = (g) => {
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
};
const merge = (list) => mergeGeometries(list.map(plain));
const B = (w, h, d, x, y, z, ry = 0) => new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);

// A frame along the road at distance s: right = toward the pad side (negative d), fwd = driving direction.
function frame(track, s) {
  const p = pointAt(track, s, 0),
    o = track.samples[p.i];
  return { p, o, yaw: p.yaw, at: (d, along = 0) => [p.x + p.nx * d + p.tx * along, p.y, p.z + p.nz * d + p.tz * along] };
}

const signMat = (tex) => new T.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.08 });
function roadSign(lines, { bg = "#0b6b3a", fg = "#f4f4ee", w = 7, h = 2.6, arrow = "" } = {}) {
  const tex = canvasTex(768, Math.round(768 * (h / w)), (g, W, H) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = fg;
    g.lineWidth = 8;
    g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const n = lines.length;
    lines.forEach((l, i) => {
      g.font = `${i === 0 ? 700 : 600} ${Math.round((H / (n + 0.6)) * (i === 0 ? 0.78 : 0.62))}px ${FONT}`;
      g.fillText(l, W / 2, (H * (i + 0.8)) / (n + 0.6));
    });
    if (arrow) {
      g.font = `700 ${Math.round(H * 0.42)}px ${FONT}`;
      g.textAlign = "right";
      g.fillText(arrow, W - 34, H * 0.5);
    }
  });
  return new T.Mesh(new T.PlaneGeometry(w, h), signMat(tex));
}
function limitSign(kmh, camera = false) {
  const tex = canvasTex(256, camera ? 384 : 256, (g, W, H) => {
    g.fillStyle = "#f4f4ee";
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#c8261c";
    g.lineWidth = 26;
    g.beginPath();
    g.arc(128, 128, 104, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#15171a";
    g.font = `700 112px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(kmh), 128, 134);
    if (camera) {
      g.fillStyle = "#f4f4ee";
      g.fillRect(8, 262, 240, 110);
      g.fillStyle = "#15171a";
      g.font = `700 46px ${FONT}`;
      g.fillText("SPEED", 128, 292);
      g.fillText("CAMERA", 128, 340);
    }
  });
  const m = new T.Mesh(new T.PlaneGeometry(1.4, camera ? 2.1 : 1.4), new T.MeshStandardMaterial({ map: tex, roughness: 0.5, transparent: true, alphaTest: 0.5 }));
  return m;
}

// A sign standing on the right of the road at s, facing oncoming drivers. Returns its group.
function standSign(track, s, mesh, { off = 2.2, height = 2.6, posts = 2 } = {}) {
  const f = frame(track, s);
  const g = new T.Group();
  const [x, y, z] = f.at(-(f.o.w + f.o.r + off));
  g.position.set(x, y - 0.5, z);
  g.rotation.y = f.yaw + Math.PI; // the face looks back up the road
  const w = mesh.geometry.parameters.width,
    h = mesh.geometry.parameters.height;
  mesh.position.set(0, height + h / 2, 0);
  g.add(mesh);
  const postMat = (standSign.post ??= new T.MeshStandardMaterial({ color: 0x8c9196, roughness: 0.45, metalness: 0.8 }));
  const xs = posts === 1 ? [0] : [-w * 0.3, w * 0.3];
  const post = new T.Mesh(merge(xs.map((px) => B(0.12, height + h, 0.12, px, (height + h) / 2, 0.08))), postMat);
  g.add(post);
  return g;
}

/* ---------- Stop yards ---------- */
const MAT = {};
const mat = (k, c, o = {}) => (MAT[k] ??= new T.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.05, ...o }));
function yard(kind, name, tier, terrain) {
  const g = new T.Group();
  const add = (geo, m, cast = tier >= 1) => {
    const mesh = new T.Mesh(geo, m);
    mesh.castShadow = cast;
    mesh.receiveShadow = tier >= 1;
    g.add(mesh);
    return mesh;
  };
  // Local frame: +z = toward the road, x along it. Origin on the lot's ground.
  const big = (lines, w, h, bg = "#e2552b", fg = "#fff8ec") => roadSign(lines, { bg, fg, w, h });
  if (kind === "depot") {
    add(B(64, 11, 30, 0, 5.5, -8), mat("wall", 0xc9c1b4));
    add(B(65, 0.6, 31, 0, 11.2, -8), mat("trim", 0x6e6a64));
    // dock doors facing the road, with bumpers
    add(merge(Array.from({ length: 9 }, (_, k) => B(4, 4.4, 0.2, -26 + k * 6.5, 2.6, 7.05))), mat("door", 0x3c4044));
    add(merge(Array.from({ length: 9 }, (_, k) => B(4.6, 0.5, 0.6, -26 + k * 6.5, 1.0, 7.3))), mat("dark", 0x15171a));
    // parked trailers at the docks
    add(merge([-19.5, -6.5, 13].map((x) => B(2.55, 2.8, 13.5, x, 2.7, 15.5))), mat("trailer", 0xe9e7e1));
    const s = big(["MESA FREIGHT DEPOT"], 26, 3.2);
    s.position.set(0, 9, 7.2);
    g.add(s);
  } else if (kind === "stop") {
    add(B(26, 6, 15, -14, 3, -14), mat("shop", 0xd8c6a8));
    add(B(27, 0.6, 16, -14, 6.2, -14), mat("trim2", 0x8a3324));
    add(B(34, 0.8, 18, 14, 7, 0), mat("canopy", 0xf2f0ea));
    add(merge([-12, 0, 12].flatMap((x) => [-6, 6].map((z) => B(0.6, 7, 0.6, 14 + x, 3.5, z)))), mat("pillar", 0x9aa0a6, { metalness: 0.6 }));
    add(merge([-8, 0, 8].map((x) => B(1.2, 1.8, 2.6, 14 + x, 0.9, 0))), mat("pump", 0xc4281c));
    add(B(0.8, 22, 0.8, 32, 11, 10), mat("pillar", 0x9aa0a6));
    const s = big(name.toUpperCase().split(" TRUCK "), 9, 6, "#1d2226", "#f2a43a");
    s.position.set(32, 19, 10.5);
    g.add(s);
  } else if (kind === "ranch") {
    add(B(22, 7, 14, -10, 3.5, -10), mat("barn", 0x8e2b22));
    const roof = new T.CylinderGeometry(8.6, 8.6, 23, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 + Math.PI / 6);
    roof.scale(1, 0.42, 1);
    roof.rotateY(Math.PI / 2);
    roof.translate(-10, 9.4, -10);
    add(roof, mat("roof", 0x4a4e52, { metalness: 0.4 }));
    add(merge([12, 17].map((x) => new T.CylinderGeometry(2.6, 2.6, 14, 18).translate(x, 7, -14))), mat("silo", 0xbfc3c7, { metalness: 0.6, roughness: 0.4 }));
    add(merge(Array.from({ length: 10 }, (_, k) => new T.CylinderGeometry(0.75, 0.75, 1.5, 12).rotateZ(Math.PI / 2).translate(4 + (k % 5) * 1.6, 0.75 + Math.floor(k / 5) * 1.4, 6))), mat("hay", 0xd9b45a));
    add(merge(Array.from({ length: 14 }, (_, k) => B(0.15, 1.3, 0.15, -28 + k * 4, 0.65, 12))), mat("wood", 0x6b4a2e));
    add(B(52, 0.12, 0.08, -2, 1.1, 12), mat("wood", 0x6b4a2e));
    const s = big([name.toUpperCase()], 14, 2.2, "#6b4a2e", "#f4ead8");
    s.position.set(-10, 8.5, -2.9);
    g.add(s);
  } else if (kind === "quarry") {
    const piles = [
      [-16, -8, 11, 9],
      [4, -16, 14, 12],
      [20, -4, 8, 7],
    ];
    add(merge(piles.map(([x, z, r, h]) => new T.ConeGeometry(r, h, 18, 1).translate(x, h / 2 - 0.3, z))), terrain, tier >= 1);
    add(B(8, 9, 8, -2, 4.5, 6), mat("hopper", 0xd29a2a, { metalness: 0.4 }));
    add(B(3, 1, 24, -2, 9, -5, 0).rotateX(0), mat("dark2", 0x2a2c30));
    add(merge([[-6, 4], [2, 4], [-6, -14], [2, -14]].map(([x, z]) => B(0.5, 8, 0.5, x, 4, z))), mat("dark2", 0x2a2c30));
    const s = big([name.toUpperCase()], 14, 2.2, "#d29a2a", "#1d2226");
    s.position.set(-2, 11, 10.1);
    g.add(s);
  } else if (kind === "diner") {
    add(B(22, 5.5, 11, -6, 2.75, -6), mat("diner", 0xdfe3e6, { metalness: 0.5, roughness: 0.35 }));
    add(B(22.4, 0.7, 11.4, -6, 5.6, -6), mat("trim3", 0x1aa3b5));
    add(B(22, 1.2, 0.2, -6, 2.1, -0.45), mat("glassy", 0x0b1418, { roughness: 0.1 }));
    add(B(24, 0.25, 3.2, -6, 4.3, 1), mat("awning", 0xc4281c));
    add(B(0.6, 14, 0.6, 16, 7, 6), mat("pillar", 0x9aa0a6));
    const s = big(["CANYON VIEW", "DINER · OPEN"], 10, 5.5, "#1aa3b5", "#fff8ec");
    s.position.set(16, 12, 6.4);
    g.add(s);
  }
  return g;
}

/** Everything static for a haul route. */
export function buildHaulScenery(track, def, tier, { terrain, heightAt }) {
  const g = new T.Group();
  const L = track.length;
  const padMat = new T.MeshBasicMaterial({
    map: canvasTex(128, 1024, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.strokeStyle = "rgba(242,178,27,0.95)";
      c.lineWidth = 10;
      c.strokeRect(8, 8, W - 16, H - 16);
      c.lineWidth = 6;
      for (let y = 40; y < H - 30; y += 46) {
        c.beginPath();
        c.moveTo(20, y);
        c.lineTo(W - 20, y + 26);
        c.stroke();
      }
    }),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    color: new T.Color(1.15, 1.05, 0.9),
  });
  for (const st of def.stops ?? []) {
    const q = project(track, st.x, st.z),
      f = frame(track, q.s);
    const w = f.o.w;
    // the pad: a painted hatched box on the lay-by
    const pad = new T.Mesh(new T.PlaneGeometry(6.4, 52).rotateX(-Math.PI / 2), padMat);
    const [px, py, pz] = f.at(-(w + 4.6));
    pad.position.set(px, py + 0.02, pz);
    pad.rotation.y = f.yaw;
    pad.renderOrder = 1;
    g.add(pad);
    // the yard behind it
    {
      const lot = f.at(-(w + f.o.r + 30));
      const y = st.kind === "depot" ? -0.09 : heightAt(lot[0], lot[2]) + 0.05;
      const yd = yard(st.kind, st.name, tier, terrain);
      yd.position.set(lot[0], y, lot[2]);
      yd.rotation.y = f.yaw + Math.PI / 2; // local +z faces the road (the road is to the lot's left of travel)
      g.add(yd);
    }
    // approach signs: 400 m and 150 m before the pad
    for (const [ahead, sub] of [
      [400, "400 m · PULL IN RIGHT"],
      [150, "NEXT RIGHT · LOADING BAY"],
    ]) {
      const sg = standSign(track, (q.s - ahead + L) % L, roadSign([st.name.toUpperCase(), sub], { w: 7.5, h: 2.8, bg: "#0b4f8a" }), { height: 2.4 });
      g.add(sg);
    }
  }
  // Speed cameras: a warning sign 220 m before, then the camera on its pole.
  const camMat = new T.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.7 });
  const camBox = new T.MeshStandardMaterial({ color: 0xf2b21b, roughness: 0.5 });
  for (const c of def.cams ?? []) {
    const s = project(track, c.x, c.z).s;
    g.add(standSign(track, (s - 220 + L) % L, limitSign(c.limit, true), { posts: 1, height: 1.9, off: 1.4 }));
    const f = frame(track, s);
    const [x, y, z] = f.at(-(f.o.w + f.o.r + 1.4));
    const pole = new T.Group();
    pole.position.set(x, y - 0.5, z);
    pole.rotation.y = f.yaw + Math.PI;
    const a = new T.Mesh(B(0.18, 5.6, 0.18, 0, 2.8, 0), camMat);
    const b = new T.Mesh(B(0.7, 0.9, 1.1, 0, 5.4, 0), camBox);
    const lens = new T.Mesh(new T.CircleGeometry(0.2, 16), new T.MeshBasicMaterial({ color: 0x111111 }));
    lens.position.set(0, 5.4, 0.56);
    a.castShadow = b.castShadow = tier >= 1;
    pole.add(a, b, lens);
    g.add(pole);
  }
  // Speed limit signs where the limit changes (and once more on each long stretch).
  let last = limitAt(track.samples[0]),
    lastAt = -1e9;
  for (let s = 0; s < L; s += 10) {
    const o = track.samples[Math.round(s / track.step) % track.count],
      lim = limitAt(o);
    if (lim !== last || s - lastAt > 1800) {
      if (o.y < 0.6 && o.w < 8.5 && lim === last) continue; // not in a junction's mouth
      g.add(standSign(track, s + 25, limitSign(lim), { posts: 1, height: 1.9, off: 1.2 }));
      last = lim;
      lastAt = s;
    }
  }
  return g;
}

/** The beacon over the current delivery pad: a column of light and a bobbing chevron. */
export function makeBeacon(scene) {
  const g = new T.Group();
  const col = new T.Mesh(
    new T.CylinderGeometry(2.6, 3.2, 60, 24, 1, true).translate(0, 30, 0),
    new T.MeshBasicMaterial({
      color: new T.Color(1.6, 1.0, 0.15),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  const chev = new T.Mesh(
    new T.ConeGeometry(1.4, 2.2, 4).rotateX(Math.PI),
    new T.MeshBasicMaterial({ color: new T.Color(3, 2, 0.3), toneMapped: false }),
  );
  chev.position.y = 9;
  g.add(col, chev);
  g.visible = false;
  scene.add(g);
  let t = 0;
  return {
    group: g,
    /** Put it on the pad of a stop (s along the track), or hide it (null). */
    set(track, s) {
      if (s === null) return void (g.visible = false);
      const f = frame(track, s);
      const [x, y, z] = f.at(-(f.o.w + 4.6));
      g.position.set(x, y, z);
      g.visible = true;
    },
    update(dt, near) {
      t += dt;
      chev.position.y = 8 + Math.sin(t * 3) * 0.8;
      chev.rotation.y += dt * 1.5;
      // fades out as you arrive, so it never fills the screen while you park under it
      col.material.opacity = (0.1 + 0.08 * Math.min(1, near / 200)) * Math.max(0, Math.min(1, (near - 30) / 90));
      chev.visible = near > 12;
    },
  };
}
