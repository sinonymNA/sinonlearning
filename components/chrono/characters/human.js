// Skinned, animated people. Original procedural art (no downloaded characters).
// One continuous skinned body (torso + arms + legs) blends between bones at every joint, so knees and elbows bend
// smoothly; head, hands, feet, hair and accessories ride rigidly on their bones. Clothing is painted into vertex
// colours plus a few skinned/rigid garment meshes, following period dress for Tenochtitlan c. 1500:
//   men   - maxtlatl (loincloth), tilmatli (cloak knotted on one shoulder), cactli (sandals)
//   women - huipil (tunic), cueitl (wrap skirt), hair twisted into two "horns" (married women)
// The traveller from 1986 wears a field jacket, trousers and boots.
// Every person is ONE skinned mesh with one shared material: one draw call each (plus its shadow).
import * as T from "three";

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
let faceMat;
// Face sheet: drawn once on a canvas; white background so it multiplies onto each person's skin colour.
function face() {
  if (faceMat) return faceMat;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 128);
  // Sphere UVs put the front (-Z) at u = 0.75.
  const cx = 192,
    cy = 62;
  g.fillStyle = "#2a1c16";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + s * 11, cy - 2, 4.2, 2.6, 0, 0, Math.PI * 2);
    g.fill(); // eye
    g.fillRect(cx + s * 11 - 6, cy - 10 + (s > 0 ? 0 : 0.5), 12, 2.4); // brow
  }
  g.fillStyle = "#f4ece2";
  for (const s of [-1, 1]) g.fillRect(cx + s * 11 + (s > 0 ? -4 : 2), cy - 3, 2, 1.6); // catch-light
  g.fillStyle = "#8a4d3f";
  g.beginPath();
  g.ellipse(cx, cy + 18, 7, 2.1, 0, 0, Math.PI * 2);
  g.fill(); // mouth
  g.fillStyle = "rgba(90,50,35,.18)";
  g.beginPath();
  g.ellipse(cx, cy + 8, 3.5, 6, 0, 0, Math.PI * 2);
  g.fill(); // nose shade
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  // Double-sided for the cloak and skirt; everything else is closed, so back faces are hidden by depth.
  faceMat = new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.8, side: T.DoubleSide });
  return faceMat;
}
const personMat = face;

const C = (h) => new T.Color(h);
const SKIN = [0xa46a45, 0x8f5a3a, 0xb07650, 0x7e4f33, 0x9b6342].map(C),
  HAIR = C(0x1b1512),
  MAGUEY = [0xe6dcc6, 0xd9cdb0, 0xece4d2].map(C), // undyed fibre and cotton
  DYE = [0xa3412f, 0x2f5e74, 0x3d6b4c, 0xc58a2c, 0x5b3a6a].map(C), // cochineal red, indigo, green, ochre, purple
  SANDAL = C(0x6b4a30);

// ---- geometry helpers -------------------------------------------------------
function geo(pos, nor, col, idx, si, sw) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  if (si) {
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
  }
  g.setIndex(idx);
  return g;
}
// Push a triangle so its winding agrees with the stored vertex normals (tubes run up or down, so either can occur).
const _a = new T.Vector3(),
  _b = new T.Vector3(),
  _c = new T.Vector3(),
  _n = new T.Vector3();
function tri(out, a, b, c) {
  const P = out.pos,
    N = out.nor;
  _a.fromArray(P, a * 3);
  _b.fromArray(P, b * 3).sub(_a);
  _c.fromArray(P, c * 3).sub(_a);
  _b.cross(_c);
  _n.fromArray(N, a * 3).add(_c.fromArray(N, b * 3)).add(_a.fromArray(N, c * 3));
  if (_b.dot(_n) >= 0) out.idx.push(a, b, c);
  else out.idx.push(a, c, b);
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A skinned tube through joint points P[0..n]; segment k is driven by bones[k]. Rings near a joint blend 50/50 with
 * the neighbouring bone (and `pre` before the first joint), so the surface stays continuous when joints rotate.
 * radius(t) over the whole chain, sx/sz flatten the cross-section, paint(t, angle, y) gives the vertex colour.
 */
function chain(out, P, bones, pre, radius, sx, sz, paint, ringsPer = 6, segs = 12, capEnd = true) {
  const base = out.pos.length / 3,
    total = P.length - 1,
    d = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    up = new T.Vector3(0, 0, 1);
  let ring = 0;
  for (let k = 0; k < total; k++) {
    d.subVectors(P[k + 1], P[k]).normalize();
    u.crossVectors(d, Math.abs(d.z) > 0.9 ? new T.Vector3(1, 0, 0) : up).normalize();
    v.crossVectors(u, d).normalize();
    for (let r = k === 0 ? 0 : 1; r <= ringsPer; r++) {
      const s = r / ringsPer,
        t = (k + s) / total,
        c = new T.Vector3().lerpVectors(P[k], P[k + 1], s),
        rad = radius(t);
      // weights
      const prev = k > 0 ? bones[k - 1] : pre,
        next = k < total - 1 ? bones[k + 1] : null;
      const wPrev = prev != null ? 0.5 * (1 - smooth(0, 0.35, s)) : 0,
        wNext = next != null ? 0.5 * smooth(0.65, 1, s) : 0,
        wSelf = 1 - wPrev - wNext;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2,
          ca = Math.cos(a),
          sa = Math.sin(a);
        const p = c.clone().addScaledVector(u, ca * rad * sx).addScaledVector(v, sa * rad * sz);
        const n = u.clone().multiplyScalar(ca * sz).addScaledVector(v, sa * sx).normalize();
        out.pos.push(p.x, p.y, p.z);
        out.nor.push(n.x, n.y, n.z);
        const col = paint(t, a, p.y, p);
        out.col.push(col.r, col.g, col.b);
        out.si.push(bones[k], prev ?? 0, next ?? 0, 0);
        out.sw.push(wSelf, wPrev, wNext, 0);
      }
      ring++;
    }
  }
  for (let r = 0; r < ring - 1; r++)
    for (let i = 0; i < segs; i++) {
      const a = base + r * segs + i,
        b = base + r * segs + ((i + 1) % segs),
        c = a + segs,
        e = b + segs;
      tri(out, a, c, b);
      tri(out, b, c, e);
    }
  if (capEnd) {
    // close the far end with a fan (hidden under hands/feet/neck anyway)
    const last = base + (ring - 1) * segs,
      p = P[P.length - 1],
      col = paint(1, 0, p.y, p);
    out.pos.push(p.x, p.y, p.z);
    const dn = new T.Vector3().subVectors(P[P.length - 1], P[P.length - 2]).normalize();
    out.nor.push(dn.x, dn.y, dn.z);
    out.col.push(col.r, col.g, col.b);
    out.si.push(bones[total - 1], 0, 0, 0);
    out.sw.push(1, 0, 0, 0);
    const centre = out.pos.length / 3 - 1;
    for (let i = 0; i < segs; i++) tri(out, last + i, centre, last + ((i + 1) % segs));
  }
}

// A rigid ellipsoid in a bone's local space, coloured with `col` (and optional painter).
function blob(rx, ry, rz, col, w = 10, h = 8, paint) {
  const g = new T.SphereGeometry(1, w, h);
  g.scale(rx, ry, rz);
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    p = new T.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g.attributes.position, i);
    const k = paint ? paint(p) : col;
    c.set([k.r, k.g, k.b], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  return g;
}
// ---- the person ---------------------------------------------------------------
/**
 * @param seed   picks skin tone, dyes and small proportions
 * @param o.sex  "f" | "m"
 * @param o.traveler  the player from 1986
 * @returns { root, animate(t, speed), bones }
 */
export function human(seed = 1, o = {}) {
  const f = o.sex === "f",
    traveler = !!o.traveler,
    rnd = (k) => ((Math.sin(seed * 91.7 + k * 13.1) * 43758.5453) % 1 + 1) % 1;
  const H = (f ? 1.56 : 1.64) * (0.97 + rnd(1) * 0.06),
    k = H / 1.64; // proportions are authored for 1.64 m
  const skin = SKIN[seed % SKIN.length].clone().multiplyScalar(0.95 + rnd(2) * 0.1),
    cloth = MAGUEY[seed % MAGUEY.length],
    dye = DYE[(seed * 3 + 1) % DYE.length],
    dye2 = DYE[(seed * 7 + 2) % DYE.length];
  const shirt = C(0x8ea3ad),
    jacket = C(0x4d6470),
    trousers = C(0x3b3f45),
    boot = C(0x3a2a20),
    scarf = C(0xc47140);

  // Skeleton (bind pose: standing, arms slightly out, facing -Z).
  const J = (x, y, z) => new T.Vector3(x, y * k, z);
  const pos = {
    hips: J(0, 0.94, 0),
    spine: J(0, 1.1, 0),
    chest: J(0, 1.27, 0),
    neck: J(0, 1.41, 0),
    head: J(0, 1.48, 0),
  };
  const shoulderW = f ? 0.17 : 0.19,
    hipW = f ? 0.1 : 0.095;
  const bones = [],
    B = {};
  const bone = (name, parent, p) => {
    const b = new T.Bone();
    b.name = name;
    const pp = parent ? B[parent].userData.world : new T.Vector3();
    b.position.copy(p).sub(pp);
    b.userData.world = p.clone();
    if (parent) B[parent].add(b);
    B[name] = b;
    b.userData.i = bones.length;
    bones.push(b);
    return b;
  };
  bone("hips", null, pos.hips);
  bone("spine", "hips", pos.spine);
  bone("chest", "spine", pos.chest);
  bone("neck", "chest", pos.neck);
  bone("head", "neck", pos.head);
  for (const [s, side] of [
    [-1, "L"],
    [1, "R"],
  ]) {
    bone("shoulder" + side, "chest", J(s * shoulderW, 1.35, 0));
    bone("elbow" + side, "shoulder" + side, J(s * (shoulderW + 0.05), 1.07, 0.01));
    bone("wrist" + side, "elbow" + side, J(s * (shoulderW + 0.08), 0.83, -0.02));
    bone("thigh" + side, "hips", J(s * hipW, 0.9, 0));
    bone("knee" + side, "thigh" + side, J(s * (hipW + 0.005), 0.49, -0.01));
    bone("ankle" + side, "knee" + side, J(s * (hipW + 0.01), 0.08, 0.02));
  }
  const I = (n) => B[n].userData.i,
    W = (n) => B[n].userData.world;

  // ---- skinned body ----
  const out = { pos: [], nor: [], col: [], idx: [], si: [], sw: [] };
  const front = (a) => Math.sin(a) < 0; // v axis ~ -Z for vertical chains
  // torso: pelvis -> hips -> spine -> chest -> neck
  const torsoP = [J(0, 0.74, 0), J(0, 0.8, 0), pos.hips, pos.spine, pos.chest, pos.neck, J(0, 1.48, 0)];
  const torsoR = (t) => {
    // pelvis, waist, ribcage, shoulders, neck
    const keys = f ? [0.07, 0.165, 0.17, 0.138, 0.158, 0.165, 0.055] : [0.07, 0.155, 0.16, 0.148, 0.172, 0.185, 0.058];
    const x = t * (keys.length - 1),
      i = Math.min(keys.length - 2, Math.floor(x)),
      s = x - i;
    return T.MathUtils.lerp(keys[i], keys[i + 1], s * s * (3 - 2 * s)) * k;
  };
  const torsoPaint = (t, a, y) => {
    if (traveler) return y > 1.37 * k ? (y > 1.43 * k ? skin : scarf) : y < 0.86 * k ? trousers : y > 0.9 * k && y < 0.93 * k ? C(0x2a2522) : jacket;
    if (y > 1.42 * k) return skin;
    if (f) {
      // huipil: plain body, embroidered neck square and hem band
      if (y > 1.33 * k && front(a)) return dye;
      if (y < 0.86 * k) return dye2;
      return cloth;
    }
    // maxtlatl at the hips (cloak drawn separately)
    if (y < 0.99 * k && y > 0.79 * k) return y > 0.95 * k ? dye : cloth;
    return skin;
  };
  chain(out, torsoP, [I("hips"), I("hips"), I("hips"), I("spine"), I("chest"), I("neck")], null, torsoR, 1, 0.66, torsoPaint, 4, 14);
  for (const side of ["L", "R"]) {
    const s = side === "L" ? -1 : 1;
    // arm: inside the shoulder -> elbow -> wrist
    const armP = [J(s * (shoulderW - 0.06), 1.34, 0), W("shoulder" + side), W("elbow" + side), W("wrist" + side)];
    chain(
      out,
      armP,
      [I("chest"), I("shoulder" + side), I("elbow" + side)],
      I("chest"),
      (t) => (t < 0.33 ? 0.06 + 0.012 * Math.sin((t / 0.33) * Math.PI) : 0.052 - (t - 0.33) * 0.035) * k * (f ? 0.92 : 1),
      1,
      1,
      (t, a, y) => (traveler ? (t > 0.94 ? skin : jacket) : f && t < 0.45 ? cloth : skin),
      5,
      10,
    );
    // leg: hip -> knee -> ankle
    const legP = [J(s * hipW * 0.8, 1.0, 0), W("thigh" + side), W("knee" + side), W("ankle" + side)];
    chain(
      out,
      legP,
      [I("hips"), I("thigh" + side), I("knee" + side)],
      I("hips"),
      (t) => (t < 0.15 ? 0.095 : t < 0.55 ? 0.088 - (t - 0.15) * 0.07 : t < 0.7 ? 0.06 + 0.008 * Math.sin(((t - 0.55) / 0.15) * Math.PI) : 0.06 - (t - 0.7) * 0.07) * k * (f ? 1.04 : 1),
      1,
      1,
      (t, a, y) => (traveler ? (y < 0.2 * k ? boot : trousers) : !f && y > 0.83 * k ? cloth : y < 0.13 * k ? SANDAL : skin),
      6,
      10,
    );
  }
  // One skinned mesh per person: body tube + garments + rigid parts (weighted fully to one bone) share one material.
  const parts = [];
  const withUv = (g) => {
    if (!g.attributes.uv) g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(0.01), 2));
    return g;
  };
  parts.push(withUv(geo(out.pos, out.nor, out.col, out.idx, out.si, out.sw)));
  // Women: cueitl wrap skirt, skinned to hips and thighs so it swings with the legs.
  if (f && !traveler) {
    const so = { pos: [], nor: [], col: [], idx: [], si: [], sw: [] },
      segs = 16,
      rings = 7,
      top = 1.0 * k,
      bottom = 0.3 * k;
    for (let r = 0; r <= rings; r++) {
      const t = r / rings,
        y = T.MathUtils.lerp(top, bottom, t),
        rad = (0.205 + 0.075 * t) * k;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2,
          x = Math.cos(a) * rad,
          z = Math.sin(a) * rad * 0.9;
        so.pos.push(x, y, z);
        const n = new T.Vector3(Math.cos(a), 0.15, Math.sin(a)).normalize();
        so.nor.push(n.x, n.y, n.z);
        const band = t > 0.82 ? dye : t > 0.74 ? cloth.clone().multiplyScalar(0.8) : Math.abs(Math.cos(a)) < 0.1 && Math.sin(a) < 0 ? dye2 : cloth;
        so.col.push(band.r, band.g, band.b);
        // left half follows the left thigh, right half the right thigh, more so towards the hem
        const legW = smooth(0.1, 1, t) * Math.min(1, Math.abs(Math.cos(a)) * 1.6),
          leg = Math.cos(a) < 0 ? I("thighL") : I("thighR");
        so.si.push(I("hips"), leg, 0, 0);
        so.sw.push(1 - legW * 0.95, legW * 0.95, 0, 0);
      }
    }
    for (let r = 0; r < rings; r++)
      for (let i = 0; i < segs; i++) {
        const a = r * segs + i,
          b = r * segs + ((i + 1) % segs);
        tri(so, a, b, a + segs);
        tri(so, b, b + segs, a + segs);
      }
    parts.push(withUv(geo(so.pos, so.nor, so.col, so.idx, so.si, so.sw)));
  }
  // A rigid piece: geometry in the bone's frame (offset/rotation), skinned 100% to that bone.
  const _mat = new T.Matrix4(),
    _eul = new T.Euler();
  function rigid(g, boneName, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, keepUv = false) {
    g = g.index ? g : g;
    _mat.makeRotationFromEuler(_eul.set(rx, ry, rz)).setPosition(W(boneName).x + x, W(boneName).y + y, W(boneName).z + z);
    g.applyMatrix4(_mat);
    if (!keepUv) g.deleteAttribute("uv");
    withUv(g);
    const n = g.attributes.position.count,
      si = new Uint16Array(n * 4),
      sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = I(boneName);
      sw[i * 4] = 1;
    }
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
    parts.push(g);
  }
  const headR = 0.112 * k;
  // Head keeps its sphere UVs: the face sheet's features sit at u = 0.75 (the -Z side).
  rigid(blob(headR * 0.9, headR * 1.08, headR, skin, 20, 14), "head", 0, 0.06 * k, -0.005, 0, 0, 0, true);
  rigid(blob(0.016, 0.026, 0.022, skin), "head", 0, 0.045 * k, -headR - 0.002); // nose
  for (const s of [-1, 1]) rigid(blob(0.014, 0.028, 0.011, skin), "head", s * headR * 0.88, 0.055 * k, 0.005);
  // Hair: a cap a little larger than the skull, cut to a fringe at the front and grown long at the back.
  const capG = blob(headR * 0.97, headR * 1.12, headR * 1.06, HAIR, 18, 12),
    cp = capG.attributes.position,
    fringe = headR * (traveler ? 0.55 : 0.42),
    back = f && !traveler ? -headR * 2.2 : traveler ? -headR * 0.45 : -headR * 1.25;
  for (let i = 0; i < cp.count; i++) {
    const z = cp.getZ(i),
      y = cp.getY(i);
    if (z < -headR * 0.3 && y < fringe) cp.setY(i, fringe + (y - fringe) * 0.04);
    else if (y < -headR * 0.3 && z > -headR * 0.1) cp.setY(i, back + (y + headR) * 0.15);
  }
  capG.computeVertexNormals();
  rigid(capG, "head", 0, 0.068 * k, 0.008);
  if (f && !traveler)
    for (const s of [-1, 1]) rigid(blob(0.022, 0.05, 0.022, HAIR), "head", s * 0.045, 0.19 * k, -0.06, -0.4, 0, -s * 0.35);
  for (const side of ["L", "R"]) {
    const s = side === "L" ? -1 : 1;
    rigid(blob(0.032, 0.075, 0.045, skin), "wrist" + side, s * 0.005, -0.06 * k, 0);
    rigid(
      blob(0.048, 0.04, 0.12, traveler ? boot : skin, 10, 6, (p) => (traveler ? boot : p.y < -0.01 || p.z > 0.05 ? SANDAL : skin)),
      "ankle" + side,
      0,
      -0.045 * k,
      -0.05,
    );
  }
  if (!f && !traveler) {
    // tilmatli: hangs down the back from the shoulders, knotted on the right shoulder
    const g = new T.PlaneGeometry(0.46 * k, 0.8 * k, 6, 8),
      p = g.attributes.position,
      cc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        t = (0.4 * k - y) / (0.8 * k);
      p.setZ(i, 0.1 + 0.07 * t + 0.035 * Math.cos((x / 0.23) * Math.PI * 0.5) * (1 - t * 0.5));
      p.setX(i, x * (1.0 + 0.25 * t));
      const band = t > 0.9 || Math.abs(x) > 0.2 * k ? dye : cloth;
      cc.set([band.r, band.g, band.b], i * 3);
    }
    g.setAttribute("color", new T.BufferAttribute(cc, 3));
    g.computeVertexNormals();
    rigid(g, "chest", 0, 0.08 * k - 0.4 * k, 0);
    rigid(blob(0.035, 0.03, 0.03, dye), "chest", 0.12, 0.09 * k, -0.06); // knot
    // maxtlatl: the front end of the loincloth hangs as a narrow flap
    rigid(blob(0.045, 0.11, 0.008, cloth, 8, 6, (q) => (q.y < -0.08 ? dye : cloth)), "hips", 0, -0.1 * k, -0.115);
  }
  const merged = mergeGeometries(parts);
  const root = new T.Group();
  const body = new T.SkinnedMesh(merged, personMat());
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false; // bones move the surface outside the bind-pose bounds
  root.add(B.hips, body);
  root.updateMatrixWorld(true);
  body.bind(new T.Skeleton(bones));

  // ---- animation ----
  const rest = {};
  for (const b of bones) rest[b.name] = { p: b.position.clone(), r: b.rotation.clone() };
  const phase0 = rnd(5) * 10;
  function animate(t, speed) {
    const sp = typeof speed === "number" ? speed : speed ? 3.4 : 0,
      moving = sp > 0.2,
      run = sp > 5,
      A = moving ? (run ? 0.75 : 0.48) * Math.min(1, sp / 2.5 + 0.35) : 0,
      ph = t;
    for (const b of bones) {
      b.position.copy(rest[b.name].p);
      b.rotation.copy(rest[b.name].r);
    }
    const idle = t * 0.6 + phase0;
    if (moving) {
      const s = Math.sin(ph),
        c = Math.cos(ph);
      B.thighL.rotation.x = s * A;
      B.thighR.rotation.x = -s * A;
      B.kneeL.rotation.x = -(0.12 + (run ? 1.4 : 0.9) * Math.max(0, c)) * A * 1.4;
      B.kneeR.rotation.x = -(0.12 + (run ? 1.4 : 0.9) * Math.max(0, -c)) * A * 1.4;
      B.ankleL.rotation.x = -(B.thighL.rotation.x + B.kneeL.rotation.x) * 0.7;
      B.ankleR.rotation.x = -(B.thighR.rotation.x + B.kneeR.rotation.x) * 0.7;
      B.shoulderL.rotation.x = -s * A * 0.8;
      B.shoulderR.rotation.x = s * A * 0.8;
      B.elbowL.rotation.x = (run ? 1.2 : 0.3) + 0.25 * Math.max(0, s);
      B.elbowR.rotation.x = (run ? 1.2 : 0.3) + 0.25 * Math.max(0, -s);
      B.hips.position.y += -0.03 * k * Math.cos(2 * ph) * (run ? 1.6 : 1) - (run ? 0.03 : 0.01);
      B.hips.rotation.y = s * 0.12;
      B.chest.rotation.y = -s * 0.16;
      B.spine.rotation.x = run ? 0.18 : 0.05;
      B.head.rotation.x = run ? -0.12 : -0.03;
    } else {
      // breathing, a slow weight shift, looking around
      B.chest.rotation.x = Math.sin(idle * 2.1) * 0.02;
      B.hips.position.x += Math.sin(idle * 0.5) * 0.012;
      B.hips.rotation.z = Math.sin(idle * 0.5) * 0.025;
      B.thighL.rotation.z = -B.hips.rotation.z;
      B.thighR.rotation.z = -B.hips.rotation.z;
      B.head.rotation.y = Math.sin(idle * 0.37) * 0.35;
      B.head.rotation.x = Math.sin(idle * 0.23) * 0.06;
      B.elbowL.rotation.x = B.elbowR.rotation.x = 0.12 + Math.sin(idle * 2.1) * 0.02;
    }
    // keep arms clear of the hips
    B.shoulderL.rotation.z = -0.1;
    B.shoulderR.rotation.z = 0.1;
  }
  animate(0, 0);
  return { root, animate, bones: B };
}
