// Real car body: the Khronos "Car Concept" scan-quality model (CC-BY 4.0, logos removed by scripts/rift-assets.mjs).
// Loaded once, flattened into a few merged meshes per material (shared by every car), scaled so its axles sit
// exactly on the physics wheelbase (CAR.a / CAR.b). Wheels are split out as one template wheel for the instanced
// wheel system. Each car then costs ~10 draw calls; repaint = swapping the paint and roof materials.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR } from "../../../../arcade-server/rift/config.mjs";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// Material roles: which original materials the game replaces per car.
export const ROLE = { "Paint 1 Carmine": "paint", "Paint 2 Carmine": "accent", Glass: "glass", Headlight: "head", Brakelight: "tail", Signallight: "signal" };

// Compressed (meshopt/quantized) attributes come as Int16/Int8 arrays, often normalized: unpack to plain floats.
function f32(a, size) {
  const n = a.count,
    out = new Float32Array(n * size);
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
  return new T.BufferAttribute(out, size);
}
function plain(g) {
  // Same attribute set everywhere so meshes merge: position, normal, uv (all Float32, non-indexed).
  const src = g.index ? g.toNonIndexed() : g;
  if (!src.getAttribute("normal")) src.computeVertexNormals();
  const o = new T.BufferGeometry();
  o.setAttribute("position", f32(src.getAttribute("position"), 3));
  o.setAttribute("normal", f32(src.getAttribute("normal"), 3));
  const uv = src.getAttribute("uv");
  o.setAttribute("uv", uv ? f32(uv, 2) : new T.BufferAttribute(new Float32Array(src.getAttribute("position").count * 2), 2));
  return o;
}

/** Returns { body: [{ key, role, geo, mat }], wheel: [{ key, geo, mat, spin }], wheels: [{x,z,front}], radius, box } or null. */
export async function loadCarTemplate(tier, base = "/rift/cars/concept") {
  let gltf;
  try {
    gltf = await loader.loadAsync(`${base}-${tier >= 2 ? "hi" : "lo"}.glb`);
  } catch {
    return null;
  }
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  // Wheel centres (world space) from the four wheel nodes.
  const centres = {};
  scene.traverse((o) => {
    const m = /^Wheel(Front|Rear)([LR])$/.exec(o.name);
    if (m) {
      const b = new T.Box3().setFromObject(o);
      centres[o.name] = { c: b.getCenter(new T.Vector3()), r: (b.max.y - b.min.y) / 2, front: m[1] === "Front", left: m[2] === "L" };
    }
  });
  const fl = centres.WheelFrontL,
    rl = centres.WheelRearL;
  if (!fl || !rl) return null;
  // Scale so the model's wheelbase equals the physics wheelbase, then slide it so the axles sit at +a / -b.
  const s = (CAR.a + CAR.b) / (fl.c.z - rl.c.z);
  const dz = CAR.a - fl.c.z * s;
  const place = new T.Matrix4().makeTranslation(0, 0, dz).multiply(new T.Matrix4().makeScale(s, s, s));

  const inWheel = (o) => {
    for (let p = o; p; p = p.parent) if (/^Wheel(Front|Rear)[LR]$/.test(p.name)) return p.name;
    return null;
  };
  const bodyGroups = new Map(),
    wheelGroups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const w = inWheel(o);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute("position").count, materialIndex: 0 }];
    for (const g of groups) {
      const mat = mats[g.materialIndex ?? 0];
      let geo = o.geometry;
      if (o.geometry.groups.length) {
        geo = o.geometry.clone();
        geo.clearGroups();
        if (geo.index) geo.setIndex(Array.from(geo.index.array.slice(g.start, g.start + g.count)));
      }
      geo = plain(geo).applyMatrix4(o.matrixWorld);
      geo.normalizeNormals?.();
      if (w) {
        if (w !== "WheelFrontL") continue; // one template wheel (outer face +x), placed four times by instancing
        geo.translate(-fl.c.x, -fl.c.y, -fl.c.z);
        geo.scale(s, s, s);
        const key = mat.name;
        if (!wheelGroups.has(key)) wheelGroups.set(key, { key, mat, geos: [], spin: mat.name !== "Brake" });
        wheelGroups.get(key).geos.push(geo);
      } else {
        geo.applyMatrix4(place);
        const key = /^BodyRoofPanel/.test(o.name) ? "roof" : mat.name || "trim";
        const role = key === "roof" ? "roof" : ROLE[mat.name] ?? "keep";
        if (!bodyGroups.has(key)) bodyGroups.set(key, { key, role, mat, geos: [] });
        bodyGroups.get(key).geos.push(geo);
      }
    }
  });
  // Low/Medium: fold every untouched trim material into ONE vertex-coloured mesh (draw calls matter on Chromebooks).
  if (tier < 2) {
    const keep = [...bodyGroups.values()].filter((g) => g.role === "keep");
    if (keep.length > 1) {
      const c = new T.Color();
      for (const g of keep) {
        c.copy(g.mat.color ?? c.set(0x222222));
        if (g.mat.emissive && !g.mat.emissiveMap) c.add(g.mat.emissive);
        for (const geo of g.geos) {
          const n = geo.getAttribute("position").count,
            col = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
          geo.setAttribute("color", new T.BufferAttribute(col, 3));
        }
        bodyGroups.delete(g.key);
      }
      const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4, name: "trim-baked" });
      bodyGroups.set("baked", { key: "baked", role: "keep", mat, geos: keep.flatMap((g) => g.geos) });
    }
  }
  const merge = (g) => ({ ...g, geo: mergeGeometries(g.geos, false), geos: undefined });
  const body = [...bodyGroups.values()].map(merge);
  // Paint first: other code treats body.children[0] as the paint mesh.
  body.sort((a, b) => (a.role === "paint" ? -1 : b.role === "paint" ? 1 : 0));
  for (const b of body) {
    b.geo.computeBoundingSphere();
    // Original materials kept as-is get light tuning for the game's lighting.
    if (b.role === "keep" && b.mat.isMeshStandardMaterial) b.mat.envMapIntensity = 1;
  }
  const wheel = [...wheelGroups.values()].map(merge);
  const box = new T.Box3();
  for (const b of body) box.union(new T.Box3().setFromBufferAttribute(b.geo.getAttribute("position")));
  const wheels = Object.values(centres).map((w) => ({ x: (w.left ? 1 : -1) * Math.abs(w.c.x) * s, z: w.front ? CAR.a : -CAR.b, front: w.front }));
  wheels.sort((a, b) => (b.front - a.front) || b.x - a.x); // FL(+x), FR, RL, RR, like WHEELS
  return { body, wheel, wheels, radius: fl.r * s, box };
}
