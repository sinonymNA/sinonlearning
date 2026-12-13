// Leaf-card foliage: crowns are clusters of alpha-tested cards whose normals point away from the crown centre, so
// they light like a soft volume instead of flat planes. The leaf sheet is painted on a canvas at start-up (original
// art, no download). Trees are merged per kind and drawn with instancing.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

let sheet;
// Narrow willow-type leaves in a few greens, densest at the centre of the card.
function leafSheet() {
  if (sheet) return sheet;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) {
    const a = rnd() * Math.PI * 2,
      r = Math.pow(rnd(), 0.7) * 118,
      x = 128 + Math.cos(a) * r,
      y = 128 + Math.sin(a) * r * 1.05,
      len = 9 + rnd() * 12,
      ang = Math.PI / 2 + (rnd() - 0.5) * 1.4 + Math.cos(a) * 0.3,
      shade = 0.55 + rnd() * 0.45 - (r / 118) * 0.15;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = `rgb(${Math.round(78 * shade)},${Math.round(112 * shade)},${Math.round(52 * shade)})`;
    g.beginPath();
    g.ellipse(0, 0, len, 2.3 + rnd() * 1.3, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  sheet = new T.CanvasTexture(c);
  sheet.colorSpace = T.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

const wind = { value: 0 };
export function foliageTime(t) {
  wind.value = t;
}
function leafMaterial(tint) {
  const m = new T.MeshStandardMaterial({
    map: leafSheet(),
    color: tint,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.85,
  });
  m.customProgramCacheKey = () => "chrono-leaf";
  m.onBeforeCompile = (s) => {
    s.uniforms.windTime = wind;
    s.vertexShader =
      "uniform float windTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float sway=position.y*.035;
        #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17;
        #else
        float ph=0.;
        #endif
        transformed.x+=sway*sin(windTime*1.3+ph)+.012*position.y*sin(windTime*4.1+position.z*3.+ph);
        transformed.z+=sway*.6*cos(windTime*1.1+ph);`,
      );
    // Light the back of a card like the front (translucent leaves), never black.
    s.fragmentShader = s.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\n normal = faceDirection < 0. ? -normal : normal;",
    );
  };
  return m;
}

// One card: a quad centred at p, facing a random direction, with normals pointing from `centre` through p.
function card(p, size, centre, rnd) {
  const q = new T.PlaneGeometry(size, size * (0.9 + rnd() * 0.3));
  q.rotateY(rnd() * Math.PI);
  q.rotateX((rnd() - 0.5) * 0.9);
  q.translate(p.x, p.y, p.z);
  const pos = q.attributes.position,
    n = q.attributes.normal,
    v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(centre);
    v.y *= 0.6;
    v.normalize();
    n.setXYZ(i, v.x, v.y + 0.25, v.z);
  }
  return q;
}

/**
 * An ahuejote-style willow: a straight trunk with a tall, narrow crown (as planted along chinampa banks).
 * Returns { trunk, crown } geometries in local space with the base at y = 0.
 */
export function willowGeometry(seed = 1, height = 7) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const trunkH = height * 0.42,
    trunk = new T.CylinderGeometry(0.09, 0.17, trunkH + height * 0.3, 7, 1, true).translate(0, (trunkH + height * 0.3) / 2, 0);
  const cards = [],
    centre = new T.Vector3(0, trunkH + (height - trunkH) * 0.5, 0);
  const n = 26;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1),
      y = trunkH + f * (height - trunkH),
      r = (0.25 + 0.8 * Math.sin(Math.PI * Math.min(1, f * 1.08))) * (0.75 + rnd() * 0.35),
      a = rnd() * Math.PI * 2,
      p = new T.Vector3(Math.cos(a) * r * 0.75, y, Math.sin(a) * r * 0.75);
    cards.push(card(p, 1.15 + 0.6 * Math.sin(Math.PI * f) + rnd() * 0.3, centre, rnd));
  }
  return { trunk, crown: mergeGeometries(cards) };
}

/** A low rounded shrub (garden edges, distant chinampas). */
export function shrubGeometry(seed = 1, size = 1.2) {
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cards = [],
    centre = new T.Vector3(0, size * 0.35, 0);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2,
      r = rnd() * size * 0.35;
    cards.push(card(new T.Vector3(Math.cos(a) * r, size * (0.25 + rnd() * 0.35), Math.sin(a) * r), size * (0.7 + rnd() * 0.3), centre, rnd));
  }
  return mergeGeometries(cards);
}

const _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  _e = new T.Euler(),
  _v = new T.Vector3(),
  _s = new T.Vector3();
let leafDepth;
function instanced(geo, mat, spots, shadow) {
  const mesh = new T.InstancedMesh(geo, mat, spots.length);
  // Shadows must respect the leaf cut-outs, or every card casts a solid square.
  if (mat.alphaTest)
    mesh.customDepthMaterial = leafDepth ??= new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafSheet(), alphaTest: 0.45, side: T.DoubleSide });
  spots.forEach(([x, y, z, yaw = 0, sc = 1], i) => mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(sc))));
  mesh.castShadow = shadow;
  mesh.userData.noAO = !!mat.alphaTest;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Plant willows at spots [x, y, z, yaw, scale]; three crown variants keep rows from looking cloned. */
export function plantWillows(parent, spots, barkMaterial, o = {}) {
  const leaf = leafMaterial(o.tint ?? 0xd6e6b8);
  for (let v = 0; v < 3; v++) {
    const mine = spots.filter((_, i) => i % 3 === v);
    if (!mine.length) continue;
    const g = willowGeometry(v + 1, 7);
    parent.add(instanced(g.trunk, barkMaterial, mine, true), instanced(g.crown, leaf, mine, o.shadow ?? true));
  }
}

export function plantShrubs(parent, spots, o = {}) {
  const leaf = leafMaterial(o.tint ?? 0xc8dca8);
  for (let v = 0; v < 2; v++) {
    const mine = spots.filter((_, i) => i % 2 === v);
    if (mine.length) parent.add(instanced(shrubGeometry(v + 3, 1.3), leaf, mine, o.shadow ?? false));
  }
}
