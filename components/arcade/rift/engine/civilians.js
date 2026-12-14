// Civilian cars for city tracks: six everyday body shapes made in code (side profile extruded, glass greenhouse,
// wheels), drawn as one instanced mesh per shape plus two shared meshes for head- and tail-lights. The race state
// (arcade-server/rift/traffic.mjs) says where every car is; this only draws it. Parked cars line the grid streets.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { VEHICLES } from "../../../../arcade-server/rift/config.mjs";

const PAINT = [0xeeeeec, 0xb9bdc3, 0x1b1d21, 0x4b5058, 0x1f3a66, 0x9b1b1e, 0x24452f, 0xcbbd9a, 0x2d6fb5, 0x6e1f3a, 0xd7d9db, 0x30343a];
const TAXI = 0xf2b705;

// Side profiles (x forward, y up) per shape: the painted body and the greenhouse (glass sides, painted roof).
function profiles(id, L) {
  const f = L / 2,
    r = -L / 2;
  switch (id) {
    case "hatch":
      return { body: [[r, 0.3], [f - 0.1, 0.3], [f, 0.45], [f, 0.7], [f - 1.0, 0.9], [r + 0.15, 0.98], [r, 0.9], [r, 0.45]], cab: [[f - 1.0, 0.9], [f - 1.75, 1.46], [r + 0.4, 1.46], [r + 0.12, 0.98]], top: 1.46, light: [0.68, 0.86] };
    case "suv":
      return { body: [[r, 0.38], [f - 0.1, 0.38], [f, 0.55], [f, 0.88], [f - 1.1, 1.08], [r + 0.2, 1.12], [r, 1.04], [r, 0.55]], cab: [[f - 1.1, 1.08], [f - 1.85, 1.74], [r + 0.35, 1.76], [r + 0.15, 1.12]], top: 1.76, light: [0.82, 1.0] };
    case "van":
      return { body: [[r, 0.36], [f - 0.1, 0.36], [f, 0.55], [f, 0.95], [f - 0.55, 1.12], [r, 1.12], [r, 0.55]], cab: [[f - 0.55, 1.12], [f - 1.05, 2.12], [r + 0.05, 2.16], [r + 0.02, 1.12]], top: 2.16, light: [0.86, 1.0], tall: true };
    case "pickup":
      return { body: [[r, 0.4], [f - 0.1, 0.4], [f, 0.58], [f, 0.95], [f - 1.2, 1.1], [r, 1.1], [r, 0.58]], cab: [[f - 1.2, 1.1], [f - 1.85, 1.82], [f - 2.9, 1.84], [f - 3.0, 1.1]], top: 1.84, light: [0.86, 0.98], bed: true };
    default: // sedan, taxi
      return { body: [[r, 0.3], [f - 0.1, 0.3], [f, 0.45], [f, 0.68], [f - 1.2, 0.9], [r + 0.9, 0.96], [r, 0.88], [r, 0.45]], cab: [[f - 1.2, 0.9], [f - 2.0, 1.42], [r + 1.45, 1.43], [r + 0.9, 0.96]], top: 1.43, light: [0.64, 0.84] };
  }
}
function extrude(pts, width) {
  const sh = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
  const g = new T.ExtrudeGeometry(sh, { depth: width, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2); // shape x (forward) -> +z
  g.deleteAttribute("uv");
  return g.toNonIndexed();
}
function paint(g, fn) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const pos = g.getAttribute("position"),
    nor = g.getAttribute("normal"),
    col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) col.set(fn(pos.getY(i), nor.getY(i), pos.getZ(i)), i * 3);
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  return g;
}
const BODY = [1, 1, 1],
  GLASS = [0.045, 0.055, 0.07],
  TRIM = [0.12, 0.12, 0.12],
  TYRE = [0.035, 0.035, 0.035];
function shapeGeometry(V) {
  const P = profiles(V.id, V.len);
  const W = V.wid;
  const parts = [];
  parts.push(paint(extrude(P.body, W - 0.08), (y) => (y < 0.42 ? TRIM : BODY)));
  parts.push(paint(extrude(P.cab, W - 0.26), (y, ny) => (ny > 0.8 && y > P.top - 0.08 ? BODY : GLASS)));
  if (P.bed) parts.push(paint(new T.BoxGeometry(W - 0.3, 0.05, V.len * 0.38).translate(0, 1.06, -V.len / 2 + V.len * 0.2).toNonIndexed(), () => TRIM));
  if (V.id === "taxi") parts.push(paint(new T.BoxGeometry(0.62, 0.22, 0.26).translate(0, P.top + 0.13, -0.2).toNonIndexed(), () => [1.1, 1.05, 0.9]));
  const wheel = new T.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2);
  wheel.deleteAttribute("uv");
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) parts.push(paint(wheel.clone().translate(sx * (W / 2 - 0.14), 0.34, sz * (V.len / 2 - (V.id === "van" ? 0.75 : 0.88))).toNonIndexed(), (y, ny, z) => (Math.abs(z) > 0 && Math.abs(ny) < 0.9 ? TYRE : [0.35, 0.36, 0.38])));
  // bumpers
  for (const sz of [-1, 1]) parts.push(paint(new T.BoxGeometry(W - 0.1, 0.16, 0.14).translate(0, 0.38, sz * (V.len / 2 + 0.02)).toNonIndexed(), () => TRIM));
  const g = mergeGeometries(parts);
  g.computeBoundingSphere();
  return { geo: g, top: P.top, light: P.light };
}
// Head- and tail-light pairs on a 1 m wide car (scaled to each car's width).
function lampPair(depth) {
  const a = new T.BoxGeometry(0.2, 0.12, depth).translate(-0.34, 0, 0),
    b = new T.BoxGeometry(0.2, 0.12, depth).translate(0.34, 0, 0);
  return mergeGeometries([a, b]);
}

export function makeCivilians(scene, tier, parked = [], seed = 5) {
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const shapes = VEHICLES.map(shapeGeometry);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55, envMapIntensity: 1.1 });
  const MOVING = 64;
  // parked cars: a type and colour each, fixed for the session
  const park = parked.map(([x, z, yaw]) => {
    let k = rnd() * 100,
      type = 0;
    for (let i = 0; i < VEHICLES.length; i++) if ((k -= VEHICLES[i].w) < 0) {
      type = i;
      break;
    }
    return { x, z, yaw, type, color: VEHICLES[type].id === "taxi" ? TAXI : PAINT[Math.floor(rnd() * PAINT.length)] };
  });
  const per = VEHICLES.map((_, i) => park.filter((p) => p.type === i));
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    v = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    col = new T.Color();
  const meshes = shapes.map((sh, i) => {
    const im = new T.InstancedMesh(sh.geo, mat, per[i].length + MOVING);
    per[i].forEach((p, k) => {
      im.setMatrixAt(k, m4.compose(v.set(p.x, -0.02, p.z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), p.yaw), one));
      im.setColorAt(k, col.setHex(p.color));
    });
    if (!im.instanceColor) im.setColorAt(0, col.setHex(PAINT[0]));
    im.count = per[i].length;
    im.castShadow = tier >= 1;
    im.receiveShadow = tier >= 2;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  });
  const head = new T.InstancedMesh(lampPair(0.05), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.55, 1.35), toneMapped: false }), MOVING);
  const tail = new T.InstancedMesh(lampPair(0.05), new T.MeshBasicMaterial({ toneMapped: false }), MOVING);
  tail.setColorAt(0, col.setRGB(0.6, 0.04, 0.03));
  for (const im of [head, tail]) {
    im.count = 0;
    im.frustumCulled = false;
    scene.add(im);
  }
  const colorOf = (c) => (VEHICLES[c.type].id === "taxi" ? TAXI : PAINT[Math.floor(c.paint * PAINT.length) % PAINT.length]);
  const local = new T.Matrix4(),
    rel = new T.Matrix4(),
    wide = new T.Vector3();
  return {
    /** Draw the race's traffic (or nothing). camera: only cars within `far` metres are drawn. */
    update(tf, camera, far = 420) {
      const used = per.map((p) => p.length);
      let lights = 0;
      if (tf)
        for (const c of tf.cars) {
          if (c.gone) continue;
          if (camera && (c.x - camera.position.x) ** 2 + (c.z - camera.position.z) ** 2 > far * far) continue;
          const im = meshes[c.type],
            k = used[c.type];
          if (k >= im.instanceMatrix.count) continue;
          used[c.type]++;
          const w = c.wreck;
          e.set(0, c.yaw, w ? Math.sin(c.id * 1.7) * 0.05 : 0);
          m4.compose(v.set(c.x, c.y - 0.02, c.z), q.setFromEuler(e), one);
          im.setMatrixAt(k, m4);
          im.setColorAt(k, col.setHex(colorOf(c)));
          if (lights < MOVING && !w) {
            const V = VEHICLES[c.type],
              L = shapes[c.type].light;
            wide.set(V.wid, 1, 1);
            head.setMatrixAt(lights, local.copy(m4).multiply(rel.compose(v.set(0, L[0], V.len / 2 + 0.03), q.identity(), wide)));
            tail.setMatrixAt(lights, local.copy(m4).multiply(rel.compose(v.set(0, L[1], -V.len / 2 - 0.03), q.identity(), wide)));
            tail.setColorAt(lights, c.brake ? col.setRGB(4.5, 0.25, 0.12) : col.setRGB(0.7, 0.05, 0.04));
            lights++;
          }
        }
      meshes.forEach((im, i) => {
        im.count = used[i];
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      });
      head.count = tail.count = lights;
      head.instanceMatrix.needsUpdate = tail.instanceMatrix.needsUpdate = true;
      if (tail.instanceColor) tail.instanceColor.needsUpdate = true;
    },
    parked: park.length,
  };
}
