// Downtown: the city the "metro" track runs through. Built from the track's street grid (def.city): grid streets with
// lane paint and crosswalks, blocks of towers with glass curtain walls, traffic signals at every junction the route
// crosses, the elevated highway's deck and pillars, overhead signs, trees, bollards, street furniture and a far skyline.
// Everything static is instanced or merged so the whole city is a few dozen draw calls (Low tier included).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pointAt, nearestIndex } from "../../../../arcade-server/rift/track.mjs";
import { junctions, lightAt } from "../../../../arcade-server/rift/traffic.mjs";
import { TRAFFIC } from "../../../../arcade-server/rift/config.mjs";
import { rng, tex, ribbon, instance } from "./world.js";

const BOX = TRAFFIC.crossW + TRAFFIC.crossWalk; // half a junction box along the route (cross street + its pavements)
const SW = TRAFFIC.crossW; // grid street half width (4 lanes)
const WALK = TRAFFIC.crossWalk; // pavement width
const STRIP = 1.8; // furniture strip between the route's wall line and the building fronts
export const CITY_U = { dusk: { value: 0.3 } }; // lit windows (0 = none)

/* ---------- Grid streets ---------- */
// One flat rectangle (two triangles) along `dir` from p0, laterals lat0..lat1, with the paint attribute road = (lat, along, halfW).
function rect(out, x0, z0, dx, dz, len, lat0, lat1, y, along0, halfW) {
  const nx = dz,
    nz = -dx; // left of the direction
  const base = out.pos.length / 3;
  for (const [a, l] of [
    [0, lat0],
    [0, lat1],
    [len, lat0],
    [len, lat1],
  ]) {
    out.pos.push(x0 + dx * a + nx * l, y, z0 + dz * a + nz * l);
    out.uv.push((x0 + dx * a + nx * l) / 6, (z0 + dz * a + nz * l) / 6);
    out.road.push(l, along0 + a, halfW);
  }
  out.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}
function toGeo(out) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(out.uv, 2));
  g.setAttribute("road", new T.Float32BufferAttribute(out.road, 3));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  // force normals up (flat streets)
  const n = g.getAttribute("normal");
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

// Two-way street paint: double yellow centre line, dashed lanes, solid edges, crosswalks at every grid junction.
function gridPaint(m, spacing) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSp = { value: spacing };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 road;\nvarying vec3 vRoad;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRoad = road;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoad; uniform float uSp;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float lat = vRoad.x, al = abs(lat), s = vRoad.y, hw = vRoad.z;
        float m = abs(mod(s + uSp * 0.5, uSp) - uSp * 0.5); // distance to the nearest grid junction
        float aa = fwidth(lat) + 0.01;
        float box = 1.0 - step(${SW.toFixed(1)}, m);
        float walk = step(${SW.toFixed(1)}, m) * (1.0 - step(${(SW + WALK).toFixed(1)}, m));
        float edge = smoothstep(hw - 0.45 - aa, hw - 0.45, al) * (1.0 - smoothstep(hw - 0.3, hw - 0.3 + aa, al));
        float yel = smoothstep(0.08 - aa, 0.08, al) * (1.0 - smoothstep(0.22, 0.22 + aa, al));
        float dash = (1.0 - smoothstep(0.09, 0.09 + aa, abs(al - ${TRAFFIC.laneW.toFixed(2)}))) * step(fract(s / 12.0), 0.25);
        float zebra = walk * step(0.5, fract(lat / 1.2)) * (1.0 - step(hw - 0.2, al));
        float paint = (edge + dash) * (1.0 - box) * (1.0 - walk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.8), max(paint, zebra) * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.62, 0.12), yel * (1.0 - box) * (1.0 - walk) * 0.9);`,
      );
  };
  m.customProgramCacheKey = () => "riftgrid";
}

function streets(track, city, junc, tier, asphaltMap) {
  const sp = city.spacing;
  const xs = city.xs,
    zs = city.zs;
  const xa = Math.min(...xs) - SW,
    xb = Math.max(...xs) + SW,
    za = Math.min(...zs) - SW,
    zb = Math.max(...zs) + SW;
  // Is a point under the route (at street level)? road: inside the asphalt; walk: inside the pavements too.
  const near = (x, z) => {
    const o = track.samples[nearestIndex(track, x, z)];
    return o.y < 1.5 ? { d: Math.hypot(x - o.x, z - o.z), o } : null;
  };
  const roads = { pos: [], uv: [], road: [], idx: [] },
    walks = { pos: [], uv: [], road: [], idx: [] };
  // Walk each grid line in 2 m steps and keep the runs the route does not cover.
  const runs = (x0, z0, dx, dz, len, thr) => {
    const out = [];
    let start = null;
    for (let a = 0; a <= len; a += 2) {
      const n = near(x0 + dx * a, z0 + dz * a);
      const covered = n && n.d < thr(n.o);
      if (!covered && start === null) start = a;
      if ((covered || a + 2 > len) && start !== null) {
        const end = covered ? a - 1 : len;
        if (end - start > 4) out.push([start, end]);
        start = null;
      }
    }
    return out;
  };
  const lines = [...xs.map((X) => ({ x0: X, z0: za, dx: 0, dz: 1, len: zb - za, cross: zs, o: za, vertical: true })), ...zs.map((Z) => ({ x0: xa, z0: Z, dx: 1, dz: 0, len: xb - xa, cross: xs, o: xa, vertical: false }))];
  for (const L of lines) {
    // vertical streets leave the junction squares to the horizontal ones (no overlapping asphalt)
    const origin = L.vertical ? Math.min(...zs) : Math.min(...xs);
    for (const [a0, a1] of runs(L.x0, L.z0, L.dx, L.dz, L.len, (o) => o.w + 0.2)) {
      let a = a0;
      const cuts = L.vertical ? L.cross.map((c) => c - L.o).filter((c) => c > a0 - SW && c < a1 + SW) : [];
      const pieces = [];
      for (const c of cuts) {
        if (c - SW > a) pieces.push([a, c - SW]);
        a = Math.max(a, c + SW);
      }
      if (a1 > a) pieces.push([a, a1]);
      for (const [p0, p1] of pieces) rect(roads, L.x0 + L.dx * p0, L.z0 + L.dz * p0, L.dx, L.dz, p1 - p0, -SW, SW, L.vertical ? -0.005 : 0, L.o + p0 - origin, SW);
    }
    // pavements: both sides, broken at every crossing street
    for (const [a0, a1] of runs(L.x0, L.z0, L.dx, L.dz, L.len, (o) => o.w + o.r + 0.2)) {
      let a = a0;
      const pieces = [];
      for (const c of L.cross.map((c) => c - L.o)) {
        if (c + SW < a0 || c - SW > a1) continue;
        if (c - SW > a) pieces.push([a, c - SW]);
        a = Math.max(a, c + SW);
      }
      if (a1 > a) pieces.push([a, a1]);
      for (const [p0, p1] of pieces)
        for (const side of [-1, 1]) rect(walks, L.x0 + L.dx * p0, L.z0 + L.dz * p0, L.dx, L.dz, p1 - p0, side * SW, side * (SW + WALK), L.vertical ? 0.13 : 0.12, 0, SW);
    }
  }
  const roadMat = new T.MeshStandardMaterial({ map: asphaltMap, color: 0xc9c5be, roughness: 0.92, side: T.DoubleSide });
  gridPaint(roadMat, sp);
  const roadMesh = new T.Mesh(toGeo(roads), roadMat);
  roadMesh.receiveShadow = tier >= 1;
  const walkMat = new T.MeshStandardMaterial({ map: tex("concrete", "d", tier, 1, true), color: 0xb8b2a8, roughness: 0.9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  const walkMesh = new T.Mesh(toGeo(walks), walkMat);
  walkMesh.receiveShadow = tier >= 1;
  return [roadMesh, walkMesh];
}

/* ---------- Buildings ---------- */
// Facades in the shader: glass curtain walls (mirror-like panes, thin mullions) or punched windows in stone/brick;
// shopfronts on the ground floor; a few panes lit for late afternoon; dark gravel roofs.
function buildingMaterial() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDusk = CITY_U.dusk;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 bstyle;\nvarying vec3 vBW; varying vec3 vBN; varying vec3 vBS; ")
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 bw = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vBW = bw.xyz;
        vBN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
        vBS = vec3(bstyle, position.y * length(instanceMatrix[1].xyz));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBW; varying vec3 vBN; varying vec3 vBS; uniform float uDusk;\nfloat bh(vec2 p){return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5);}")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 bn = normalize(vBN);
        float wall = 1.0 - step(0.5, abs(bn.y));
        vec2 tg = normalize(vec2(-bn.z, bn.x) + 1e-4);
        float hz = dot(vBW.xz, tg);
        float glassy = step(vBS.x, 0.5);
        float colW = mix(2.9, 1.55, glassy), flH = 3.6;
        vec2 cellB = vec2(floor(hz / colW), floor(vBW.y / flH));
        float fw = fract(hz / colW), fy = fract(vBW.y / flH);
        float pane = glassy > 0.5 ? step(0.05, fw) * step(fw, 0.95) * step(0.1, fy) * step(fy, 0.9)
                                  : step(0.24, fw) * step(fw, 0.76) * step(0.26, fy) * step(fy, 0.8);
        float shop = (1.0 - step(4.4, vBS.z)) * step(0.5, vBS.z);
        pane = max(pane * step(4.4, vBS.z), shop * step(0.08, fract(hz / 6.0)) * step(fract(hz / 6.0), 0.92) * step(0.7, vBS.z) * step(vBS.z, 3.8));
        float band = glassy > 0.5 ? 0.0 : step(0.86, fract(vBW.y / (flH * 4.0)));
        pane *= wall * (1.0 - band);
        float roof = 1.0 - wall;
        float seedB = bh(cellB + vBS.y * 37.0);
        float lit = pane * step(0.86, seedB) * (1.0 - shop * 0.0);`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 glassC = mix(vec3(0.05, 0.07, 0.085), vec3(0.09, 0.1, 0.11), seedB * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.9 + 0.1 * seedB * (1.0 - glassy)), glassC, pane);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.21, 0.2), roof);`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05 + 0.08 * seedB, pane);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, pane);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit * uDusk * mix(vec3(1.0, 0.7, 0.42), vec3(0.75, 0.88, 1.0), step(0.95, seedB)) * 0.9;");
  };
  m.customProgramCacheKey = () => "riftbuildings";
  return m;
}
const FACADES = [
  [0x6f8796, 0], // blue glass
  [0x3d4a52, 0], // dark glass
  [0x86a29c, 0], // green glass
  [0xb9ad98, 1], // limestone
  [0x8f5440, 1], // brick
  [0xd7d2c8, 1], // white stone
  [0x8b8f94, 1], // grey concrete
  [0xa88b6c, 1], // sandstone
];

/** The paved area a desert town (def.desert) sits on: its grid blocks plus the warehouse yards south of it. */
export function townBox(city) {
  const sp = city.spacing;
  return { x0: Math.min(...city.xs) - sp - 120, x1: Math.max(...city.xs) + sp + 120, z0: Math.min(...city.zs) - 540, z1: Math.max(...city.zs) + sp + 30 };
}

function buildings(track, city, tier, rnd) {
  const sp = city.spacing,
    xs = city.xs,
    zs = city.zs;
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const inset = SW + WALK + STRIP;
  const list = [];
  const clear = (x, z, w, d, yaw) => {
    // every corner and edge midpoint must be clear of the route (with its pavements and strip) at any height
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]]) {
      const px = x + (a * w * c) / 2 + (b * d * s) / 2,
        pz = z - (a * w * s) / 2 + (b * d * c) / 2;
      const o = track.samples[nearestIndex(track, px, pz)];
      if (Math.hypot(px - o.x, pz - o.z) < o.w + o.r + STRIP + 0.4) return false;
    }
    return true;
  };
  const box = (x, z, w, d, y, h, style, color, seed) => list.push({ x, z, w, d, y, h, style, color, seed });
  const xsE = [xs[0] - sp, ...xs, xs[xs.length - 1] + sp],
    zsE = [zs[0] - sp, ...zs, zs[zs.length - 1] + sp];
  for (let i = 0; i < xsE.length - 1; i++)
    for (let k = 0; k < zsE.length - 1; k++) {
      const outer = i === 0 || k === 0 || i === xsE.length - 2 || k === zsE.length - 2;
      const lx0 = xsE[i] + inset,
        lx1 = xsE[i + 1] - inset,
        lz0 = zsE[k] + inset,
        lz1 = zsE[k + 1] - inset;
      const mx = (lx0 + lx1) / 2,
        mz = (lz0 + lz1) / 2;
      const core = Math.max(0, 1 - Math.hypot(mx - cx, mz - cz) / 420);
      // split the lot into parcels with alleys between them
      const nc = rnd() < 0.5 ? 2 : 3,
        nr = rnd() < 0.5 ? 2 : 3,
        alley = 4;
      const pw = (lx1 - lx0 - alley * (nc - 1)) / nc,
        pd = (lz1 - lz0 - alley * (nr - 1)) / nr;
      // sometimes one big tower takes the whole lot
      const merged = !outer && rnd() < core * 0.45;
      const parcels = [];
      if (merged) parcels.push([mx, mz, lx1 - lx0, lz1 - lz0]);
      else for (let a = 0; a < nc; a++) for (let b = 0; b < nr; b++) parcels.push([lx0 + pw / 2 + a * (pw + alley), lz0 + pd / 2 + b * (pd + alley), pw, pd]);
      for (const [px, pz, w, d] of parcels) {
        if (!clear(px, pz, w, d, 0)) continue;
        const [color, style] = FACADES[Math.floor(rnd() * FACADES.length)];
        const seed = rnd();
        const tall = !city.lowrise && !outer && rnd() < Math.pow(core, 1.3) * (merged ? 1 : 0.75);
        if (tall) {
          const pod = 8 + rnd() * 8,
            h = 55 + rnd() * rnd() * 150 + core * 40;
          const [pc] = FACADES[3 + Math.floor(rnd() * 5)];
          box(px, pz, w, d, 0, pod, 1, pc, seed);
          const ti = 2 + rnd() * Math.min(10, Math.min(w, d) * 0.18);
          const glass = rnd() < 0.7;
          const [tc, ts] = glass ? FACADES[Math.floor(rnd() * 3)] : [color, style];
          box(px, pz, w - ti * 2, d - ti * 2, pod, h, glass ? 0 : ts, tc, seed);
          if (rnd() < 0.55) box(px, pz, (w - ti * 2) * 0.62, (d - ti * 2) * 0.62, pod + h, 6 + rnd() * 14, glass ? 0 : ts, tc, seed);
        } else {
          const h = city.lowrise ? 5 + rnd() * (outer ? 7 : 12) : outer ? 9 + rnd() * 22 : 12 + rnd() * (18 + core * 40);
          box(px, pz, w, d, 0, h, style, color, seed);
          if (!outer && rnd() < 0.3) box(px + (rnd() - 0.5) * w * 0.2, pz + (rnd() - 0.5) * d * 0.2, w * 0.5, d * 0.5, h, 4 + rnd() * 10, style, color, seed);
        }
      }
    }
  // South of town (round the highway): low warehouses and yards, kept off the highway corridor.
  for (let n = 0; n < 70; n++) {
    const x = Math.min(...xs) - 200 + rnd() * (Math.max(...xs) - Math.min(...xs) + 400),
      z = Math.min(...zs) - 60 - rnd() * 420;
    const w = 18 + rnd() * 30,
      d = 14 + rnd() * 26;
    if (!clear(x, z, w, d, 0)) continue;
    const [color, style] = FACADES[3 + Math.floor(rnd() * 5)];
    box(x, z, w, d, 0, 6 + rnd() * 10, style, color, rnd());
  }
  return list;
}
function buildingMesh(list, tier) {
  const g = new T.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  g.deleteAttribute("uv");
  const st = new Float32Array(list.length * 2);
  list.forEach((b, i) => st.set([b.style, b.seed], i * 2));
  g.setAttribute("bstyle", new T.InstancedBufferAttribute(st, 2));
  const im = new T.InstancedMesh(g, buildingMaterial(), list.length);
  const m4 = new T.Matrix4(),
    col = new T.Color();
  list.forEach((b, i) => {
    im.setMatrixAt(i, m4.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y - 0.1, b.z));
    im.setColorAt(i, col.setHex(b.color));
  });
  im.castShadow = tier >= 1;
  im.receiveShadow = tier >= 1;
  im.computeBoundingSphere();
  return im;
}
// The far skyline: plain towers in a ring, seen through the haze.
function skyline(city, rnd) {
  const cx = (Math.min(...city.xs) + Math.max(...city.xs)) / 2,
    cz = (Math.min(...city.zs) + Math.max(...city.zs)) / 2;
  const list = [];
  for (let n = 0; n < 260; n++) {
    const a = rnd() * Math.PI * 2,
      r = 900 + rnd() * 1300;
    const x = cx + Math.cos(a) * r,
      z = cz + Math.sin(a) * r;
    const big = rnd() < 0.25;
    const w = 25 + rnd() * 45;
    list.push({ x, z, w, d: w * (0.6 + rnd() * 0.8), y: 0, h: big ? 80 + rnd() * 200 : 20 + rnd() * 60, style: rnd() < 0.5 ? 0 : 1, color: FACADES[Math.floor(rnd() * FACADES.length)][0], seed: rnd() });
  }
  const im = buildingMesh(list, 0);
  im.castShadow = im.receiveShadow = false;
  return im;
}

/* ---------- Highway structure ---------- */
function highway(track, tier, concrete) {
  const g = new T.Group();
  const up = (o) => o.y > 0.25;
  const E = (o) => o.w + o.r + 0.65;
  // deck underside (only well above the ground) and the fascia / retaining walls down the outside
  const under = ribbon(track, [(o) => [-E(o), up(o) && o.y > 1.4 ? -1.25 : -60], (o) => [E(o), up(o) && o.y > 1.4 ? -1.25 : -60]], { every: 2, flip: true });
  const bottom = (o) => (!up(o) ? -60 : o.y > 4.5 ? -1.25 : -(o.y + 0.15));
  const sides = [-1, 1].map((sd) => ribbon(track, [(o) => [sd * E(o), up(o) ? -0.35 : -60], (o) => [sd * E(o), bottom(o)]], { every: 2, flip: sd < 0 }));
  const mat = concrete.clone();
  mat.side = T.DoubleSide;
  for (const geo of [under, ...sides]) {
    const m = new T.Mesh(geo, mat);
    m.castShadow = tier >= 1;
    m.receiveShadow = tier >= 1;
    g.add(m);
  }
  // pillars every 30 m where the deck is high, with a cap beam
  const cols = [],
    caps = [];
  for (let s = 0; s < track.length; s += 30) {
    const p = pointAt(track, s, 0),
      o = track.samples[p.i];
    if (o.y < 4.5) continue;
    const hgt = o.y - 1.25 - 0.9;
    for (const d of [-o.w * 0.45, o.w * 0.45]) cols.push([p.x + p.nx * d, p.z + p.nz * d, hgt]);
    caps.push([p.x, o.y - 1.25 - 0.45, p.z, p.yaw, (E(o) - 0.3) * 2]);
  }
  const colG = new T.CylinderGeometry(0.75, 0.85, 1, 14);
  colG.translate(0, 0.5, 0);
  const ci = new T.InstancedMesh(colG, mat, cols.length);
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    upV = new T.Vector3(0, 1, 0);
  cols.forEach(([x, z, h], i) => ci.setMatrixAt(i, m4.compose(new T.Vector3(x, -0.1, z), q.identity(), new T.Vector3(1, h + 0.1, 1))));
  const capG = new T.BoxGeometry(1, 0.9, 1.8);
  const cap = new T.InstancedMesh(capG, mat, caps.length);
  caps.forEach(([x, y, z, yaw, w], i) => cap.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(upV, yaw), new T.Vector3(w, 1, 1)).multiply(new T.Matrix4().makeRotationY(Math.PI / 2))));
  for (const im of [ci, cap]) {
    im.castShadow = tier >= 1;
    im.receiveShadow = tier >= 1;
    im.computeBoundingSphere();
    g.add(im);
  }
  // overhead sign gantries
  const S = track.samples;
  const hw = [];
  for (let i = 0; i < track.count; i++) if (S[i].y > 11 && S[i].w > 9) hw.push(S[i].s);
  if (hw.length) {
    const labels = [
      ["DOWNTOWN", "NEXT EXIT"],
      ["HARBOR  ·  CANYON RD", "EXIT 7  →"],
    ];
    const picks = [hw[Math.floor(hw.length * 0.25)], hw[Math.floor(hw.length * 0.7)]];
    const steel = new T.MeshStandardMaterial({ color: 0x8c9196, roughness: 0.45, metalness: 0.8 });
    picks.forEach((s, k) => {
      const p = pointAt(track, s, 0),
        o = S[p.i],
        span = o.w + o.r + 0.4;
      const gg = new T.Group();
      gg.position.set(p.x, p.y, p.z);
      gg.rotation.y = p.yaw;
      const parts = [];
      for (const sd of [-1, 1]) parts.push(new T.BoxGeometry(0.35, 7.4, 0.35).translate(sd * span, 3.7, 0));
      parts.push(new T.BoxGeometry(span * 2 + 0.4, 0.3, 0.3).translate(0, 7.2, 0), new T.BoxGeometry(span * 2 + 0.4, 0.3, 0.3).translate(0, 5.0, 0));
      gg.add(new T.Mesh(mergeGeometries(parts), steel));
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 160;
      const x = c.getContext("2d");
      x.fillStyle = "#0b6b3a";
      x.fillRect(0, 0, 512, 160);
      x.strokeStyle = "#f4f4ee";
      x.lineWidth = 6;
      x.strokeRect(8, 8, 496, 144);
      x.fillStyle = "#f4f4ee";
      x.textAlign = "center";
      x.font = "700 54px 'Saira Condensed', Arial Narrow, sans-serif";
      x.fillText(labels[k][0], 256, 76);
      x.font = "600 36px 'Saira Condensed', Arial Narrow, sans-serif";
      x.fillText(labels[k][1], 256, 128);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      const sign = new T.Mesh(new T.PlaneGeometry(span * 1.2, span * 0.375), new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 }));
      sign.position.set(span * 0.25, 6.1, -0.2);
      sign.rotation.y = Math.PI; // faces oncoming traffic
      gg.add(sign);
      g.add(gg);
    });
  }
  return g;
}

/* ---------- Traffic signals ---------- */
const LAMP = { r: new T.Color(7, 0.35, 0.15), y: new T.Color(6, 3.4, 0.2), g: new T.Color(0.25, 5, 1.8), off: [new T.Color(0.09, 0.02, 0.02), new T.Color(0.08, 0.06, 0.01), new T.Color(0.01, 0.07, 0.04)] };
function signals(track, junc, tier) {
  const g = new T.Group();
  const poles = [],
    arms = [],
    heads = [],
    lamps = []; // { j, who: "route" | "cross", k: 0 red 1 amber 2 green }
  for (const j of junc) {
    const t = [j.tx, j.tz],
      n = [j.nx, j.nz],
      E = j.w + j.r + 0.8;
    const at = (a, b) => [j.x + t[0] * a + n[0] * b, j.z + t[1] * a + n[1] * b];
    // route signal: far right corner, mast arm reaching over the lanes, two heads facing the approach
    const add = (base, armDir, armLen, face, who, headAt) => {
      poles.push([base[0], j.y, base[1]]);
      arms.push([base[0] + (armDir[0] * armLen) / 2, j.y + 6.4, base[1] + (armDir[1] * armLen) / 2, Math.atan2(armDir[0], armDir[1]), armLen]);
      for (const h of headAt) {
        const hx = base[0] + armDir[0] * h,
          hz = base[1] + armDir[1] * h;
        const yaw = Math.atan2(face[0], face[1]);
        heads.push([hx, j.y + 5.75, hz, yaw]);
        for (let k = 0; k < 3; k++) lamps.push({ j: j.id, who, k, x: hx + face[0] * 0.2, y: j.y + 6.12 - k * 0.36, z: hz + face[1] * 0.2, yaw });
      }
    };
    add(at(BOX + 1, -E), n, j.w + E - 1.5, [-t[0], -t[1]], "route", [E - j.w + TRAFFIC.laneW, E - j.w + TRAFFIC.laneW * 3]);
    // cross signals: far right corner for each direction
    add(at(BOX + 0.8, E), [-t[0], -t[1]], 9, [-n[0], -n[1]], "cross", [BOX + 0.8 - TRAFFIC.laneW, BOX + 0.8 - TRAFFIC.laneW * 2.6]);
    add(at(-(BOX + 0.8), -E), t, 9, n, "cross", [BOX + 0.8 - TRAFFIC.laneW, BOX + 0.8 - TRAFFIC.laneW * 2.6]);
  }
  const dark = new T.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5, metalness: 0.6 });
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  const poleG = new T.CylinderGeometry(0.12, 0.16, 6.6, 8).translate(0, 3.3, 0);
  const pi = new T.InstancedMesh(poleG, dark, poles.length);
  poles.forEach(([x, y, z], i) => pi.setMatrixAt(i, m4.makeTranslation(x, y, z)));
  const armG = new T.BoxGeometry(0.12, 0.12, 1);
  const ai = new T.InstancedMesh(armG, dark, arms.length);
  arms.forEach(([x, y, z, yaw, len], i) => ai.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new T.Vector3(1, 1, len))));
  const headG = mergeGeometries([new T.BoxGeometry(0.42, 1.16, 0.3), new T.BoxGeometry(0.36, 0.06, 0.2).translate(0, 0.42, 0.2), new T.BoxGeometry(0.36, 0.06, 0.2).translate(0, 0.06, 0.2), new T.BoxGeometry(0.36, 0.06, 0.2).translate(0, -0.3, 0.2)]);
  const hi = new T.InstancedMesh(headG, new T.MeshStandardMaterial({ color: 0x23272b, roughness: 0.6 }), heads.length);
  heads.forEach(([x, y, z, yaw], i) => hi.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new T.Vector3(1, 1, 1))));
  const lampG = new T.CircleGeometry(0.13, 14);
  const li = new T.InstancedMesh(lampG, new T.MeshBasicMaterial({ toneMapped: false }), lamps.length);
  lamps.forEach((l, i) => {
    li.setMatrixAt(i, m4.compose(new T.Vector3(l.x, l.y, l.z), q.setFromAxisAngle(up, l.yaw), new T.Vector3(1, 1, 1)));
    li.setColorAt(i, LAMP.off[l.k]);
  });
  for (const im of [pi, ai, hi, li]) {
    im.castShadow = tier >= 2 && im !== li;
    im.computeBoundingSphere();
    g.add(im);
  }
  li.frustumCulled = false;
  const state = junc.map(() => ({ route: "", cross: "" }));
  return {
    group: g,
    lamps: li,
    /** Light the lamps for the race clock. */
    update(clock) {
      let dirty = false;
      junc.forEach((j, k) => {
        const l = lightAt(j, clock);
        if (l.route === state[k].route && l.cross === state[k].cross) return;
        state[k] = l;
        dirty = true;
      });
      if (!dirty) return;
      lamps.forEach((l, i) => {
        const st = state[l.j][l.who];
        const on = (l.k === 0 && st === "r") || (l.k === 1 && st === "y") || (l.k === 2 && st === "g");
        li.setColorAt(i, on ? LAMP["ryg"[l.k]] : LAMP.off[l.k]);
      });
      li.instanceColor.needsUpdate = true;
    },
    state: () => state,
  };
}

/* ---------- Street furniture: bollards, trees, lamps' spots, props ---------- */
function furniture(track, junc, tier, rnd, models) {
  const g = new T.Group();
  const L = track.length;
  const opening = (s, pad) => junc.some((j) => Math.abs(((s - j.s + L * 1.5) % L) - L / 2) < BOX + pad);
  const street = (o) => o.y < 0.4 && o.w < 8.5;
  const bol = [],
    trees = [],
    props = { metal_trash_can: [], fire_hydrant: [], utility_box_01: [], modular_street_seating: [] };
  const k = [0.45, 0.75, 1, 1][tier];
  for (let s = 0; s < L; s += 2.6) {
    const p = pointAt(track, s, 0),
      o = track.samples[p.i];
    if (!street(o) || opening(s, 0.5)) continue;
    for (const sd of [-1, 1]) bol.push([p.x + p.nx * sd * (o.w + o.r + 0.25), p.y, p.z + p.nz * sd * (o.w + o.r + 0.25)]);
  }
  for (let s = 7; s < L; s += 17) {
    const p = pointAt(track, s, 0),
      o = track.samples[p.i];
    if (!street(o) || opening(s, 3) || rnd() > k) continue;
    for (const sd of [-1, 1]) if (rnd() < 0.8) trees.push([p.x + p.nx * sd * (o.w + o.r + 1.05), p.y, p.z + p.nz * sd * (o.w + o.r + 1.05), rnd()]);
  }
  const ids = Object.keys(props);
  for (let s = 3; s < L; s += 9) {
    const p = pointAt(track, s + rnd() * 4, 0),
      o = track.samples[p.i];
    if (!street(o) || opening(s, 2) || rnd() > 0.55 * k) continue;
    const sd = rnd() < 0.5 ? -1 : 1,
      id = ids[Math.floor(rnd() * ids.length)];
    if (tier < 1 && (id === "fire_hydrant" || id === "modular_street_seating")) continue;
    const off = o.w + o.r + 1.1;
    props[id].push([p.x + p.nx * sd * off, p.y - 0.02, p.z + p.nz * sd * off, p.yaw + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), 1]);
  }
  const m4 = new T.Matrix4();
  const bg = new T.CylinderGeometry(0.11, 0.13, 0.95, 8).translate(0, 0.47, 0);
  const bi = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.7 }), bol.length);
  bol.forEach(([x, y, z], i) => bi.setMatrixAt(i, m4.makeTranslation(x, y, z)));
  bi.computeBoundingSphere();
  g.add(bi);
  // trees: a trunk and a two-lobed canopy, tinted per tree
  const trunk = new T.CylinderGeometry(0.12, 0.18, 3.2, 6).translate(0, 1.6, 0);
  const crown = mergeGeometries([new T.IcosahedronGeometry(1.9, 1).translate(0, 4.4, 0), new T.IcosahedronGeometry(1.4, 1).translate(0.7, 5.5, 0.3)]);
  crown.deleteAttribute("uv");
  const ti = new T.InstancedMesh(trunk, new T.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }), trees.length);
  const ci = new T.InstancedMesh(crown, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), trees.length);
  const q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    col = new T.Color();
  trees.forEach(([x, y, z, r], i) => {
    const sc = 0.85 + r * 0.4;
    m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, r * 6.28), new T.Vector3(sc, sc, sc));
    ti.setMatrixAt(i, m4);
    ci.setMatrixAt(i, m4);
    ci.setColorAt(i, col.setRGB(0.18 + r * 0.08, 0.32 + r * 0.1, 0.12));
  });
  for (const im of [ti, ci]) {
    im.castShadow = tier >= 1;
    im.receiveShadow = tier >= 1;
    im.computeBoundingSphere();
    g.add(im);
  }
  for (const [id, spots] of Object.entries(props)) instance(g, models[id], spots, { sink: 0, shadow: tier >= 2, far: 240, chunk: tier >= 1 ? 300 : 1600 });
  return g;
}

/** Parking spots along the grid streets (for the civilian renderer): [x, z, yaw]. */
function parking(track, city, rnd, n) {
  const out = [];
  const xs = city.xs,
    zs = city.zs;
  const lines = [...xs.map((X) => [X, Math.min(...zs), 0, 1, Math.max(...zs) - Math.min(...zs), zs]), ...zs.map((Z) => [Math.min(...xs), Z, 1, 0, Math.max(...xs) - Math.min(...xs), xs])];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const [x0, z0, dx, dz, len, cross] = lines[Math.floor(rnd() * lines.length)];
    const a = rnd() * len;
    const along = dx ? x0 + a : z0 + a;
    if (cross.some((c) => Math.abs(c - along) < BOX + 3)) continue;
    const sd = rnd() < 0.5 ? -1 : 1;
    const x = x0 + dx * a + dz * sd * (SW - 1.15),
      z = z0 + dz * a - dx * sd * (SW - 1.15);
    const o = track.samples[nearestIndex(track, x, z)];
    if (Math.hypot(x - o.x, z - o.z) < o.w + o.r + 4) continue; // never on the route
    if (out.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 36)) continue;
    // parked on the right, facing the way that side of the street drives
    const yaw = Math.atan2(dx, dz) + (sd < 0 ? 0 : Math.PI);
    out.push([x, z, yaw]);
  }
  return out;
}

/** Build the city. Returns its group (add to the scene), the junctions and a per-frame update for the signals. */
export function buildCity(track, def, tier, { models, concrete, asphaltMap }) {
  const city = def.city;
  const rnd = rng(9001);
  const junc = junctions(track, city);
  const group = new T.Group();
  // ground: city paving everywhere under the blocks
  const gt = tex("concrete", "d", tier, 1, true);
  gt.repeat.set(700, 700);
  // A desert town only paves its own blocks (the terrain is flattened under them); a city paves to the horizon.
  const box = def.desert ? townBox(city) : null;
  const gw = box ? box.x1 - box.x0 : 5600,
    gd = box ? box.z1 - box.z0 : 5600;
  if (box) gt.repeat.set(gw / 8, gd / 8);
  const ground = new T.Mesh(new T.PlaneGeometry(gw, gd).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: gt, color: box ? 0x9c9283 : 0x8b8780, roughness: 0.95 }));
  const cx = box ? (box.x0 + box.x1) / 2 : (Math.min(...city.xs) + Math.max(...city.xs)) / 2,
    cz = box ? (box.z0 + box.z1) / 2 : (Math.min(...city.zs) + Math.max(...city.zs)) / 2;
  ground.position.set(cx, -0.09, cz);
  ground.receiveShadow = tier >= 1;
  group.add(ground);
  group.add(...streets(track, city, junc, tier, asphaltMap));
  const blocks = buildings(track, city, tier, rnd);
  const bmesh = buildingMesh(blocks, tier);
  group.add(bmesh);
  if (!def.desert) group.add(skyline(city, rnd), highway(track, tier, concrete));
  const sig = signals(track, junc, tier);
  group.add(sig.group);
  group.add(furniture(track, junc, tier, rnd, models));
  const parked = parking(track, city, rnd, [50, 110, 170, 200][tier]);
  return { group, junctions: junc, signals: sig, parked, buildings: blocks.length, update: (clock) => sig.update(clock) };
}
