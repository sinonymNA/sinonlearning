// The Red Mesa Canyon world: image-based sky and light (Poly Haven HDRI), canyon terrain shaped around the track,
// asphalt with painted lines, kerbs, run-off, concrete barriers, the start gantry with its five start lights,
// and instanced scanned rocks, cliffs and plants. Quality tiers: 0 Low (Chromebooks/phones) .. 3 Ultra.
import * as T from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { pointAt, nearestIndex } from "../../../../arcade-server/rift/track.mjs";
import { KERB } from "../../../../arcade-server/rift/config.mjs";

const BASE = "/rift";
const texLoader = new T.TextureLoader();
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Value noise / fbm for terrain (deterministic).
function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx),
    uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz),
    b = hash(ix + 1, iz),
    c = hash(ix, iz + 1),
    d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm(x, z, oct = 5) {
  let v = 0,
    a = 0.5,
    f = 1;
  for (let i = 0; i < oct; i++) {
    v += a * vnoise(x * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function tex(role, k, tier, repeat = 1, color = false) {
  const t = texLoader.load(`${BASE}/tex/${role}/${k}${tier >= 2 ? "" : "-512"}.webp`);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = tier >= 2 ? 8 : 2;
  if (color) t.colorSpace = T.SRGBColorSpace;
  return t;
}
function surfaceMat(role, tier, opts = {}) {
  const m = new T.MeshStandardMaterial({ map: tex(role, "d", tier, 1, true), color: opts.color ?? 0xffffff, roughness: 1, metalness: 0 });
  if (opts.gain) m.color.multiplyScalar(opts.gain); // some scans are far darker than the real surface
  if (tier >= 1) {
    m.normalMap = tex(role, "n", tier);
    m.roughnessMap = tex(role, "a", tier);
    m.normalScale.set(opts.bump ?? 1, opts.bump ?? 1);
  }
  return m;
}

/* ---------- Sky and light ---------- */
/** A "pure sky" HDRI has a bright blurred lower half; real ground bounces warm, dark light. Replace it before
 *  prefiltering so car bodies and the underside reflect earth, not a second sky. data: Float32 RGBA. */
export function groundEnv(hdr, ground = [0.2, 0.12, 0.075]) {
  const { data, width, height } = hdr.image,
    step = data.length / (width * height);
  for (let y = 0; y < height; y++) {
    const v = 1 - (y + 0.5) / height; // 1 = zenith (flipY)
    const f = smooth(0.5, 0.44, v);
    if (f <= 0) continue;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * step;
      for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * (1 - f) + ground[c] * f;
    }
  }
  hdr.needsUpdate = true;
  return hdr;
}
export async function loadSky() {
  return new RGBELoader().setDataType(T.FloatType).loadAsync(`${BASE}/sky/evening_road_01_puresky.hdr`);
}

async function skyAndLight(scene, renderer, tier) {
  const pmrem = new T.PMREMGenerator(renderer);
  const hdr = await loadSky();
  // Find the sun: the brightest pixel of the HDR gives the light direction, so shadows match the sky.
  const { data, width, height } = hdr.image;
  let best = 0,
    bi = 0;
  const step = data.length / (width * height);
  for (let i = 0; i < width * height; i++) {
    const l = data[i * step] * 0.2126 + data[i * step + 1] * 0.7152 + data[i * step + 2] * 0.0722;
    if (l > best) (best = l), (bi = i);
  }
  const px = bi % width,
    py = Math.floor(bi / width);
  const u = (px + 0.5) / width,
    v = 1 - (py + 0.5) / height;
  const phi = (u - 0.5) * 2 * Math.PI,
    lat = Math.max(0.12, (v - 0.5) * Math.PI); // keep the sun a little above the horizon for readable shadows
  const sunDir = new T.Vector3(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)).normalize();
  hdr.mapping = T.EquirectangularReflectionMapping;
  groundEnv(hdr);
  const env = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.85;
  const bg = await texLoader.loadAsync(`${BASE}/sky/${tier >= 2 ? "sky" : "sky-1k"}.webp`);
  bg.mapping = T.EquirectangularReflectionMapping;
  bg.colorSpace = T.SRGBColorSpace;
  scene.background = bg;
  scene.backgroundIntensity = 1.0;
  // Haze colour: the sky just above the horizon, averaged round the whole view.
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d");
  g.drawImage(bg.image, 0, 0, 64, 32);
  const row = g.getImageData(0, 15, 64, 1).data;
  let r = 0,
    gg = 0,
    b = 0;
  for (let i = 0; i < 64; i++) (r += row[i * 4]), (gg += row[i * 4 + 1]), (b += row[i * 4 + 2]);
  const haze = new T.Color(r / 64 / 255, gg / 64 / 255, b / 64 / 255).convertSRGBToLinear();
  scene.fog = new T.FogExp2(haze.clone().multiplyScalar(1.05), 0.00042);

  const sun = new T.DirectionalLight(0xffd4a8, 3.1);
  sun.position.copy(sunDir).multiplyScalar(400);
  scene.add(sun, sun.target);
  if (tier >= 1) {
    sun.castShadow = true;
    const S = tier >= 2 ? 2048 : 1024;
    sun.shadow.mapSize.set(S, S);
    const cam = sun.shadow.camera;
    const half = tier >= 2 ? 70 : 50;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 1;
    cam.far = 900;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
  }
  const hemi = new T.HemisphereLight(0xbfd6ff, 0x8a5a3a, 0.35);
  scene.add(hemi);
  return { sun, sunDir, haze };
}

/* ---------- Track meshes ---------- */
// A ribbon along the track between two lateral offsets. across: list of [lateral, heightOffset]. Adds attribute `road` = (lateral, s).
function ribbon(track, across, { every = 1, uScale = 0.25, vScale = 0.25, flip = false } = {}) {
  const S = track.samples,
    n = track.count,
    rows = Math.ceil(n / every) + 1;
  const pos = [],
    uv = [],
    road = [],
    idx = [];
  for (let r = 0; r < rows; r++) {
    const i = Math.min(r * every, n) % n,
      o = S[i],
      sdist = r * every >= n ? track.length : o.s;
    for (let a = 0; a < across.length; a++) {
      const [lat, dy] = across[a](o);
      pos.push(o.x + o.nx * lat, o.y + dy + lat * Math.sin(o.bank), o.z + o.nz * lat);
      uv.push(lat * uScale, sdist * vScale);
      road.push(lat, sdist, o.w);
    }
  }
  const A = across.length;
  for (let r = 0; r < rows - 1; r++)
    for (let a = 0; a < A - 1; a++) {
      const p = r * A + a,
        q = p + A;
      if (flip) idx.push(p, p + 1, q, p + 1, q + 1, q);
      else idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("road", new T.Float32BufferAttribute(road, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Painted lines, start/finish checker, grid boxes and rubbered-in racing line, drawn in the asphalt shader.
function paintRoad(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 road;\nvarying vec3 vRoad;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRoad = road;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoad;\nfloat rh(float x){return fract(sin(x*91.7)*43758.5);}")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float lat = vRoad.x, s = vRoad.y, al = abs(lat), halfW = vRoad.z;
        float aa = fwidth(lat) * 1.2 + 0.01;
        // rubbered-in racing line and dusty edges
        diffuseColor.rgb *= 1.0 - 0.18 * (1.0 - smoothstep(1.5, halfW - 0.5, al)) * (0.6 + 0.4 * rh(floor(s * 0.2)));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.08, 0.92), smoothstep(halfW - 1.6, halfW, al) * 0.5);
        float edge = smoothstep(halfW - 0.55 - aa, halfW - 0.55, al) * (1.0 - smoothstep(halfW - 0.3, halfW - 0.3 + aa, al));
        float dash = step(fract(s / 14.0), 0.42) * (1.0 - smoothstep(0.1, 0.1 + aa, al));
        float paint = max(edge, dash * step(14.0, s) );
        // start/finish: chequered band across the road, plus grid boxes behind it
        float sl = s;
        float chk = step(sl, 2.4) * step(0.0, sl);
        float cell = mod(floor(lat / 0.6) + floor(sl / 0.6), 2.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(cell * 0.9 + 0.05), chk * (1.0 - step(halfW - 0.3, al)));
        paint *= 1.0 - chk;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.8), paint * 0.92);`,
      );
  };
}

function kerbShader(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 road;\nvarying vec3 vRoad;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRoad = road;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoad;")
      .replace("#include <map_fragment>", "#include <map_fragment>\nfloat st = step(0.5, fract(vRoad.y / 3.0));\ndiffuseColor.rgb = mix(vec3(0.62, 0.04, 0.03), vec3(0.9, 0.88, 0.84), st) * (0.82 + 0.18 * diffuseColor.r);");
  };
}

function buildTrack(track, tier, mats) {
  const g = new T.Group();
  const W = (o) => o.w;
  // Asphalt (slight crown so it catches the light).
  const road = ribbon(track, [(o) => [-W(o), 0], (o) => [-W(o) * 0.5, 0.04], (o) => [0, 0.06], (o) => [W(o) * 0.5, 0.04], (o) => [W(o), 0]], { uScale: 1 / 6, vScale: 1 / 6 });
  const roadMesh = new T.Mesh(road, mats.asphalt);
  roadMesh.receiveShadow = true;
  g.add(roadMesh);
  // Kerbs: raised striped strips in corners only; elsewhere a flat dusty shoulder strip.
  const kerbG = [];
  for (const side of [-1, 1]) {
    const h = (o) => (o.kerb ? 1 : 0);
    kerbG.push(
      ribbon(
        track,
        [(o) => [side * W(o), 0], (o) => [side * (W(o) + KERB * 0.35), 0.07 * h(o)], (o) => [side * (W(o) + KERB), 0.02 * h(o)]],
        { uScale: 0.5, vScale: 0.5, flip: side < 0 },
      ),
    );
  }
  for (const k of kerbG) {
    // Hide kerb strips where there is no kerb by pushing them under the dirt (cheaper than splitting meshes).
    const pos = k.getAttribute("position"),
      rd = k.getAttribute("road");
    for (let i = 0; i < pos.count; i++) {
      const idx = Math.min(track.count - 1, Math.round(rd.getY(i) / track.step) % track.count);
      if (!track.samples[idx].kerb) pos.setY(i, pos.getY(i) - 0.12);
    }
    k.computeVertexNormals();
    const m = new T.Mesh(k, mats.kerb);
    m.receiveShadow = true;
    g.add(m);
  }
  // Run-off dirt.
  for (const side of [-1, 1]) {
    const ro = ribbon(
      track,
      [(o) => [side * (W(o) + 0.2), -0.04], (o) => [side * (W(o) + o.r * 0.5), -0.1], (o) => [side * (W(o) + o.r + 0.4), -0.12]],
      { uScale: 1 / 5, vScale: 1 / 5, flip: side < 0 },
    );
    const m = new T.Mesh(ro, mats.dirt);
    m.receiveShadow = true;
    g.add(m);
  }
  // Concrete barriers (jersey profile, facing the track) with a painted cap.
  for (const side of [-1, 1]) {
    const e = (o, d) => side * (o.w + o.r + d);
    const wall = ribbon(
      track,
      [(o) => [e(o, 0.0), -0.12], (o) => [e(o, 0.02), 0.25], (o) => [e(o, 0.2), 0.45], (o) => [e(o, 0.26), 1.0], (o) => [e(o, 0.5), 1.0], (o) => [e(o, 0.62), -0.4]],
      { uScale: 0.5, vScale: 0.25, flip: side > 0, every: 2 },
    );
    const m = new T.Mesh(wall, mats.concrete);
    m.castShadow = tier >= 2;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/* ---------- Terrain ---------- */
function canyonAlong(track, def) {
  const sc = def.scale ?? 1,
    P = def.points.map((p) => [p[0] * sc, p[1] * sc]);
  const raw = track.samples.map((o) => {
    let bi = 0,
      bd = Infinity;
    P.forEach((p, i) => {
      const d = (p[0] - o.x) ** 2 + (p[1] - o.z) ** 2;
      if (d < bd) (bd = d), (bi = i);
    });
    return def.canyon[bi];
  });
  const n = raw.length,
    out = new Float32Array(n),
    W = 80;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let d = -W; d <= W; d++) s += raw[(i + d + n) % n];
    out[i] = s / (2 * W + 1);
  }
  return out;
}

export function terrainHeight(track, canyon, x, z, hint = -1) {
  const i = nearestIndex(track, x, z, hint, 60);
  const o = track.samples[i];
  const dist = Math.hypot(x - o.x, z - o.z);
  const e = dist - (o.w + o.r);
  const c = canyon[i];
  let h = o.y - 0.55;
  if (e > 3) {
    const near = smooth(3, 46, e);
    h += c * 34 * Math.pow(near, 1.3) * (0.75 + 0.5 * fbm(x / 60, z / 60, 3));
    h += (1 - c) * 5 * smooth(3, 140, e) * fbm(x / 90, z / 90, 3);
    h += fbm(x / 28, z / 28, 3) * 2.2 * smooth(3, 25, e);
    // Distant mesas: flat tops, steep terraced sides.
    const m = fbm(x / 420 + 7, z / 420 - 3, 4);
    const mesa = smooth(0.48, 0.56, m) * 95 + smooth(0.6, 0.63, m) * 40;
    h += mesa * smooth(160, 420, e);
  }
  return h;
}

function buildTerrain(track, canyon, tier, mats) {
  const S = track.samples;
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const o of S) (minX = Math.min(minX, o.x)), (maxX = Math.max(maxX, o.x)), (minZ = Math.min(minZ, o.z)), (maxZ = Math.max(maxZ, o.z));
  const pad = 1300;
  const x0 = minX - pad,
    x1 = maxX + pad,
    z0 = minZ - pad,
    z1 = maxZ + pad;
  const N = tier >= 2 ? 300 : 200;
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0, N, N);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.getAttribute("position");
  // Coarse nearest-sample hints: brute force against every 6th sample, then refine with the windowed search.
  const coarse = [];
  for (let i = 0; i < S.length; i += 6) coarse.push(i);
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v),
      z = pos.getZ(v);
    let bi = 0,
      bd = Infinity;
    for (const i of coarse) {
      const o = S[i],
        d = (o.x - x) ** 2 + (o.z - z) ** 2;
      if (d < bd) (bd = d), (bi = i);
    }
    pos.setY(v, terrainHeight(track, canyon, x, z, bi));
  }
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, mats.terrain);
  mesh.receiveShadow = tier >= 1;
  return mesh;
}

// Terrain shader: sand on flats, triplanar cliff rock on slopes, world-space UVs (no stretching on canyon walls).
function terrainMaterial(tier) {
  const sand = tex("sand", "d", tier, 1, true),
    rock = tex("rock", "d", tier, 1, true),
    sandN = tex("sand", "n", tier),
    rockN = tex("rock", "n", tier);
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  m.map = sand; // enables vMapUv/map defines; we sample ourselves
  if (tier >= 1) m.normalMap = sandN;
  m.onBeforeCompile = (s) => {
    s.uniforms.rockMap = { value: rock };
    s.uniforms.rockNormal = { value: rockN };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D rockMap; uniform sampler2D rockNormal;\nfloat th(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}")
      .replace(
        "#include <map_fragment>",
        `vec3 bw = pow(abs(vWN), vec3(4.)); bw /= dot(bw, vec3(1.));
        vec3 sandC = texture2D(map, vW.xz / 9.0).rgb * 0.6 + texture2D(map, vW.xz / 37.0).rgb * 0.4;
        vec3 rk = texture2D(rockMap, vW.zy / 14.0).rgb * bw.x + texture2D(rockMap, vW.xz / 14.0).rgb * bw.y + texture2D(rockMap, vW.xy / 14.0).rgb * bw.z;
        float slope = 1.0 - vWN.y;
        float rockAmt = smoothstep(0.07, 0.24, slope + (texture2D(map, vW.xz / 61.0).g - 0.5) * 0.16);
        // red canyon strata on the rock faces: banded layers of rust, cream and dark red, wobbling along the walls
        float yb = vW.y + sin(vW.x * 0.021) * 2.2 + sin(vW.z * 0.017) * 1.8;
        float band = sin(yb * 0.85) * 0.5 + 0.5, band2 = sin(yb * 0.31 + 1.7) * 0.5 + 0.5;
        vec3 layer = mix(vec3(1.32, 0.78, 0.52), vec3(1.25, 1.02, 0.8), smoothstep(0.55, 0.9, band));
        layer = mix(layer, vec3(0.86, 0.48, 0.34), smoothstep(0.6, 0.95, band2) * 0.7);
        vec3 rockC = rk * layer * (0.9 + 0.2 * band);
        vec3 col = mix(sandC * vec3(1.55, 1.18, 0.92), rockC, rockAmt);
        float macro = texture2D(map, vW.xz / 230.0).r;
        col *= 0.82 + 0.36 * macro;
        diffuseColor.rgb *= col;`,
      );
  };
  return m;
}

/* ---------- Scenery ---------- */
async function loadModel(id) {
  try {
    const g = await gltf.loadAsync(`${BASE}/models/${id}.glb`);
    const parts = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (o.isMesh) {
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        geo.morphAttributes = {}; // shape keys (e.g. the car cover's cloth) can't be used by instanced scenery
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (geo.groups.length > 1) for (const g of geo.groups) { const sub = geo.clone(); sub.clearGroups(); sub.addGroup(g.start, g.count, 0); sub.setDrawRange(g.start, g.count); parts.push({ geo: sub, mat: mats[g.materialIndex ?? 0] }); }
        else parts.push({ geo, mat: mats[0] });
      }
    });
    const box = new T.Box3();
    for (const p of parts) {
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox);
    }
    return { parts, box };
  } catch {
    return null;
  }
}
// Instanced scenery, split into square chunks so the camera and shadow frusta can cull what is off screen.
// far (m): chunks of small props further than this from the camera are hidden by cull().
const culled = [];
function instance(parent, model, spots, { shadow = true, receive = true, sink = 0.15, tint, far = Infinity, chunk = 240 } = {}) {
  if (!model || !spots.length) return;
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    v = new T.Vector3(),
    sc = new T.Vector3();
  const cells = new Map();
  for (const sp of spots) {
    const key = Math.floor(sp[0] / chunk) + "," + Math.floor(sp[2] / chunk);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(sp);
  }
  const mats = model.parts.map((p) => {
    const mat = p.mat.clone();
    if (tint) mat.color = new T.Color(tint);
    return mat;
  });
  for (const list of cells.values())
    model.parts.forEach((p, k) => {
      const im = new T.InstancedMesh(p.geo, mats[k], list.length);
      list.forEach(([x, y, z, yaw, s, tilt = 0], i) => {
        e.set(tilt, yaw, tilt * 0.6);
        q.setFromEuler(e);
        v.set(x, y - model.box.min.y * s - sink * s * (model.box.max.y - model.box.min.y), z);
        sc.setScalar(s);
        im.setMatrixAt(i, m4.compose(v, q, sc));
      });
      im.castShadow = shadow;
      im.receiveShadow = receive;
      im.computeBoundingSphere();
      if (far < Infinity) culled.push({ im, far: far + im.boundingSphere.radius, c: im.boundingSphere.center });
      parent.add(im);
    });
}

function scatterSpots(track, canyon, count, rnd, { min, max, where = () => true, scale = [1, 1], face = false }) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const i = Math.floor(rnd() * track.count),
      o = track.samples[i];
    if (!where(canyon[i], o)) continue;
    const side = rnd() < 0.5 ? -1 : 1,
      off = o.w + o.r + min + rnd() * (max - min);
    const x = o.x + o.nx * side * off + (rnd() - 0.5) * 6,
      z = o.z + o.nz * side * off + (rnd() - 0.5) * 6;
    const j = nearestIndex(track, x, z, i, 80),
      q = track.samples[j];
    if (Math.hypot(x - q.x, z - q.z) < q.w + q.r + min * 0.8) continue; // too close to another stretch of road
    // Facade scans (cliffs, rock faces) are open at the back: turn their +z face toward the road.
    const yaw = face ? Math.atan2(q.x - x, q.z - z) + (rnd() - 0.5) * 0.5 : rnd() * Math.PI * 2;
    out.push([x, terrainHeight(track, canyon, x, z, j), z, yaw, scale[0] + rnd() * (scale[1] - scale[0]), face ? 0 : (rnd() - 0.5) * 0.15]);
  }
  return out;
}

/* ---------- Start gantry with start lights ---------- */
function gantry(track) {
  const g = new T.Group();
  const p = pointAt(track, 2, 0);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = p.yaw;
  const steel = new T.MeshStandardMaterial({ color: 0x23262b, roughness: 0.45, metalness: 0.85 });
  const w = track.samples[0].w + 2.2;
  for (const s of [-1, 1]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.55, 7.2, 0.55), steel);
    leg.position.set(s * w, 3.6, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const beam = new T.Mesh(new T.BoxGeometry(w * 2 + 0.8, 1.5, 0.7), steel);
  beam.position.y = 6.9;
  beam.castShadow = true;
  g.add(beam);
  // Banner face (canvas text) on both sides.
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 96;
  const x = c.getContext("2d");
  const grd = x.createLinearGradient(0, 0, 1024, 0);
  grd.addColorStop(0, "#0b0d10");
  grd.addColorStop(0.5, "#16191f");
  grd.addColorStop(1, "#0b0d10");
  x.fillStyle = grd;
  x.fillRect(0, 0, 1024, 96);
  x.fillStyle = "#ff3b1f";
  x.fillRect(0, 88, 1024, 8);
  x.font = "800 64px 'Saira Condensed', Arial Narrow, sans-serif";
  x.textAlign = "center";
  x.fillStyle = "#f4efe6";
  x.fillText("RIFT  RUNNER", 512, 70);
  const bt = new T.CanvasTexture(c);
  bt.colorSpace = T.SRGBColorSpace;
  bt.anisotropy = 4;
  const banner = new T.MeshStandardMaterial({ map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.35, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const b = new T.Mesh(new T.PlaneGeometry(w * 2, 1.1), banner);
    b.position.set(0, 7.05, s * 0.36);
    if (s < 0) b.rotation.y = Math.PI;
    g.add(b);
  }
  // Five start lights per side, facing the grid (behind the line = -z in gantry space).
  const lights = [];
  const housing = new T.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const h = new T.Mesh(new T.BoxGeometry(0.7, 0.7, 0.3), housing);
    h.position.set((i - 2) * 0.9, 5.65, -0.3);
    g.add(h);
    const lm = new T.MeshStandardMaterial({ color: 0x220303, emissive: 0xff1a0a, emissiveIntensity: 0, roughness: 0.3 });
    const l = new T.Mesh(new T.CircleGeometry(0.24, 20), lm);
    l.position.set((i - 2) * 0.9, 5.65, -0.46);
    l.rotation.y = Math.PI;
    g.add(l);
    lights.push(lm);
  }
  return { group: g, lights };
}

/* ---------- Public ---------- */
export async function buildWorld(scene, renderer, track, def, tier, onProgress = () => {}) {
  culled.length = 0;
  const light = await skyAndLight(scene, renderer, tier);
  onProgress(0.25);
  const mats = {
    asphalt: surfaceMat("asphalt", tier, { color: 0xf2eee8, bump: 0.8, gain: 3.4 }),
    kerb: new T.MeshStandardMaterial({ map: tex("concrete", "d", tier, 1, true), roughness: 0.7 }),
    dirt: surfaceMat("shoulder", tier, { color: 0xe0b48e }),
    concrete: surfaceMat("concrete", tier, { color: 0xd8d2c8, bump: 0.6 }),
    terrain: terrainMaterial(tier),
  };
  paintRoad(mats.asphalt);
  kerbShader(mats.kerb);
  const canyon = canyonAlong(track, def);
  scene.add(buildTrack(track, tier, mats));
  onProgress(0.4);
  scene.add(buildTerrain(track, canyon, tier, mats));
  onProgress(0.6);
  const gate = gantry(track);
  scene.add(gate.group);

  // Scanned scenery (counts scale with tier).
  const k = [0.35, 0.6, 1, 1.4][tier];
  const ids = ["namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_05", "quiver_tree_01", "dead_quiver_trunk", "wild_rooibos_bush", "old_tyre", "concrete_road_barrier_02", "flood_lights", "covered_car", "barrel_03", "tool_cart", "metal_toolbox", "rusted_wheel_rim_01", "tire_pump"];
  const models = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadModel(id)])));
  onProgress(0.85);
  const rnd = rng(1729);
  const props = new T.Group();
  const rockTint = 0xd9997a;
  const C = tier >= 2 ? 240 : 400; // chunk size: fewer, bigger chunks on weak GPUs (draw calls)
  // Rock formations: big solid boulder scans (the facade cliff scans read as pasted-on blocks, so they stay out).
  instance(props, models.namaqualand_boulder_03, scatterSpots(track, canyon, Math.round(60 * k), rnd, { min: 9, max: 70, scale: [3.5, 9] }), { tint: rockTint, sink: 0.3, chunk: C });
  instance(props, models.namaqualand_boulder_02, scatterSpots(track, canyon, Math.round(40 * k), rnd, { min: 9, max: 60, scale: [3, 7] }), { tint: rockTint, sink: 0.3, chunk: C });
  instance(props, models.namaqualand_boulder_03, scatterSpots(track, canyon, Math.round(50 * k), rnd, { min: 2.5, max: 30, scale: [0.8, 2] }), { tint: rockTint, chunk: C, far: 450 });
  instance(props, models.namaqualand_boulder_02, scatterSpots(track, canyon, Math.round(50 * k), rnd, { min: 2.5, max: 40, scale: [0.8, 2.4] }), { tint: rockTint, chunk: C, far: 450 });
  instance(props, models.namaqualand_boulder_05, scatterSpots(track, canyon, Math.round(80 * k), rnd, { min: 1.5, max: 18, scale: [0.6, 1.4] }), { tint: rockTint, shadow: tier >= 2, chunk: C, far: 260 });
  instance(props, models.quiver_tree_01, scatterSpots(track, canyon, Math.round(55 * k), rnd, { min: 4, max: 60, where: (c) => c < 0.75, scale: [1.6, 2.6] }), { sink: 0.02, chunk: C, far: 600 });
  instance(props, models.dead_quiver_trunk, scatterSpots(track, canyon, Math.round(25 * k), rnd, { min: 4, max: 50, scale: [1.5, 2.4] }), { sink: 0.02, chunk: C, far: 400 });
  instance(props, models.wild_rooibos_bush, scatterSpots(track, canyon, Math.round(110 * k), rnd, { min: 1.5, max: 45, where: (c) => c < 0.85, scale: [0.9, 1.7] }), { shadow: tier >= 2, sink: 0.05, chunk: C, far: 260 });
  // Tyre walls on the outside of the tightest corners.
  const tyres = [];
  for (let i = 0; i < track.count; i += 2) {
    const o = track.samples[i];
    if (Math.abs(o.k) < 0.012) continue;
    const side = -Math.sign(o.k); // outside of the bend
    const off = o.w + o.r - 0.6;
    for (let stack = 0; stack < 3; stack++) tyres.push([o.x + o.nx * side * off, o.y - 0.55 + 0.17 * stack + 0.35, o.z + o.nz * side * off, i * 0.7 + stack, 1.35, Math.PI / 2]);
  }
  instance(props, models.old_tyre, tyres, { shadow: tier >= 2, sink: 0, chunk: C, far: 300 });
  // Floodlight towers around the start straight.
  const flood = [];
  for (const s of [60, 220, 420, track.length - 120]) {
    const p = pointAt(track, s, 0),
      side = s % 2 ? 1 : -1,
      off = track.samples[p.i].w + track.samples[p.i].r + 4;
    flood.push([p.x + p.nx * side * off, p.y - 0.5, p.z + p.nz * side * off, p.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2), 1.6]);
  }
  instance(props, models.flood_lights, flood, { sink: 0 });
  // Paddock dressing beside the start straight: covered cars, fuel drums and work benches (outside the barrier).
  const pit = { covered_car: [], barrel_03: [], tool_cart: [], metal_toolbox: [], rusted_wheel_rim_01: [], tire_pump: [] };
  const at = (s, out, along = 0) => {
    const p = pointAt(track, s + along, 0),
      o = track.samples[p.i],
      d = o.w + o.r + out;
    return [p.x - p.nx * d, p.y - 0.5, p.z - p.nz * d, p.yaw];
  };
  for (const [n, s] of [[0, 40], [1, 75], [2, 150]]) {
    const [x, y, z, yaw] = at(s, 9);
    pit.covered_car.push([x, y, z, yaw + 0.25 * (n - 1) + Math.PI / 2, 1]);
    pit.barrel_03.push(...[0, 1, 2].map((b) => { const q = at(s + 4 + b * 0.75, 6.5); return [q[0], q[1], q[2], b * 1.7, 1]; }));
    pit.tool_cart.push((() => { const q = at(s - 4, 6.2); return [q[0], q[1], q[2], q[3] + 0.4, 1]; })());
    pit.metal_toolbox.push((() => { const q = at(s - 6, 5.6); return [q[0], q[1], q[2], q[3] - 0.3 + n, 1]; })());
    pit.rusted_wheel_rim_01.push(...[0, 1].map((b) => { const q = at(s + 8 + b * 0.5, 5.8); return [q[0], q[1] + 0.02 + b * 0.13, q[2], b, 1, Math.PI / 2]; }));
    pit.tire_pump.push((() => { const q = at(s + 9.5, 6.4); return [q[0], q[1], q[2], q[3] + 2, 1]; })());
  }
  for (const [id, spots] of Object.entries(pit)) if (tier >= 1 || id === "covered_car" || id === "barrel_03") instance(props, models[id], spots, { sink: 0, shadow: tier >= 1, far: 380 });
  scene.add(props);
  onProgress(1);

  return {
    sun: light.sun,
    sunDir: light.sunDir,
    haze: light.haze,
    startLights: gate.lights,
    canyon,
    heightAt: (x, z, hint) => terrainHeight(track, canyon, x, z, hint),
    /** Hide far chunks of small props (call once a frame with the camera position). */
    cull(pos) {
      for (const o of culled) o.im.visible = (o.c.x - pos.x) ** 2 + (o.c.z - pos.z) ** 2 < o.far * o.far;
    },
  };
}
