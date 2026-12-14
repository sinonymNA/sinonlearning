// The Red Mesa Canyon world: image-based sky and light (Poly Haven HDRI), canyon terrain shaped around the track,
// asphalt with painted lines, kerbs, run-off, concrete barriers, the start gantry with its five start lights,
// and instanced scanned rocks, cliffs and plants. Quality tiers: 0 Low (Chromebooks/phones) .. 3 Ultra.
import * as T from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { pointAt, nearestIndex } from "../../../../arcade-server/rift/track.mjs";
import { KERB, TRAFFIC } from "../../../../arcade-server/rift/config.mjs";
import { buildCity, CITY_U, townBox } from "./city.js";
import { junctions } from "../../../../arcade-server/rift/traffic.mjs";
import { buildHaulScenery } from "./haulScenery.js";
import { buildFormations } from "./formations.js";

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

export function tex(role, k, tier, repeat = 1, color = false) {
  const t = texLoader.load(`${BASE}/tex/${role}/${k}${tier >= 2 ? "" : "-512"}.webp`);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = tier >= 2 ? 8 : 2;
  if (color) t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function surfaceMat(role, tier, opts = {}) {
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

// Night backdrop: deep navy overhead, a violet city glow on the horizon and a scatter of stars (made in code).
function nightSky() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, "#020208");
  grd.addColorStop(0.32, "#090a1e");
  grd.addColorStop(0.46, "#241640");
  grd.addColorStop(0.5, "#4a2458");
  grd.addColorStop(0.53, "#1a1022");
  grd.addColorStop(1, "#06050a");
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);
  const r = rng(77);
  for (let i = 0; i < 420; i++) {
    const y = r() * r() * 230;
    g.fillStyle = `rgba(255,255,255,${(0.25 + r() * 0.6) * (1 - y / 260)})`;
    g.fillRect(r() * 1024, y, r() < 0.1 ? 2 : 1, r() < 0.1 ? 2 : 1);
  }
  const t = new T.CanvasTexture(c);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
async function loadHdr(id) {
  return new RGBELoader().setDataType(T.FloatType).loadAsync(`${BASE}/sky/${id}.hdr`);
}
// Average colour of a background image's horizon row (the fog colour that matches the sky).
function horizon(bg, row = 15) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d");
  g.drawImage(bg.image, 0, 0, 64, 32);
  const px = g.getImageData(0, row, 64, 1).data;
  let r = 0,
    gg = 0,
    b = 0;
  for (let i = 0; i < 64; i++) (r += px[i * 4]), (gg += px[i * 4 + 1]), (b += px[i * 4 + 2]);
  return new T.Color(r / 64 / 255, gg / 64 / 255, b / 64 / 255).convertSRGBToLinear();
}

// Two looks the world can flip between at a rift gate: "mesa" (golden-hour canyon) and "neon" (night city).
async function skyAndLight(scene, renderer, tier, city = false) {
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
  // the city reflects grey streets and buildings below the horizon, the canyon warm sand
  groundEnv(hdr, city ? [0.075, 0.072, 0.068] : undefined);
  const env = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  const size = tier >= 2 ? "" : "-1k";
  const bg = await texLoader.loadAsync(`${BASE}/sky/sky${size}.webp`);
  bg.mapping = T.EquirectangularReflectionMapping;
  bg.colorSpace = T.SRGBColorSpace;
  const haze = horizon(bg);
  // Night city: a real skyline at night (lights reflect in the paint); the ground below the horizon is covered by terrain.
  let nenv = env;
  if (!city) {
    const nhdr = await loadHdr("shanghai_bund");
    nhdr.mapping = T.EquirectangularReflectionMapping;
    groundEnv(nhdr, [0.03, 0.025, 0.04]);
    nenv = pmrem.fromEquirectangular(nhdr).texture;
    nhdr.dispose();
  }
  pmrem.dispose();
  const nbg = city ? bg : nightSky();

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
  const themes = {
    mesa: { night: 0, env, bg, envI: 0.85, bgI: 1, fog: haze.clone().multiplyScalar(1.05), fogD: 0.00042, sun: 0xffd4a8, sunI: 3.1, sky: 0xbfd6ff, ground: 0x8a5a3a, hemiI: 0.35, exposure: 1 },
    metro: { night: 0, city: 1, env, bg, envI: 0.95, bgI: 1, fog: haze.clone().lerp(new T.Color(0.42, 0.47, 0.53), 0.45), fogD: 0.00075, sun: 0xffdcbc, sunI: 3.0, sky: 0xc4d8f0, ground: 0x6b6660, hemiI: 0.5, exposure: 1 },
    neon: { night: 1, env: nenv, bg: nbg, envI: 1.1, bgI: 1, fog: new T.Color(0x120c22), fogD: 0.0017, sun: 0x8ea6ff, sunI: 0.45, sky: 0x4a3fa8, ground: 0x120a16, hemiI: 0.3, exposure: 0.98 },
  };
  scene.fog = new T.FogExp2(themes.mesa.fog.clone(), themes.mesa.fogD);
  return { sun, sunDir, haze, hemi, themes };
}

/* ---------- Track meshes ---------- */
// A ribbon along the track between two lateral offsets. across: list of [lateral, heightOffset]. Adds attribute `road` = (lateral, s).
export function ribbon(track, across, { every = 1, uScale = 0.25, vScale = 0.25, flip = false } = {}) {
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
function paintRoad(m, junc = null) {
  const J = junc ? junc.slice(0, 16).map((j) => j.s) : [];
  while (J.length < 16) J.push(-1e5);
  if (junc) {
    m.defines = { CITY: 1 };
    m.customProgramCacheKey = () => "riftroadcity";
  }
  m.onBeforeCompile = (s) => {
    s.uniforms.uJ = { value: J };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 road;\nvarying vec3 vRoad;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRoad = road;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoad; uniform float uJ[16];\nfloat rh(float x){return fract(sin(x*91.7)*43758.5);}")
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
        #ifdef CITY
        // city: lane lines every lane, open junctions with crosswalks and stop lines
        float lanes = floor(2.0 * halfW / ${TRAFFIC.laneW.toFixed(2)} + 0.05), lw = 2.0 * halfW / lanes;
        float lp = (lat + halfW) / lw, lf = abs(fract(lp + 0.5) - 0.5) * lw;
        float laneDash = (1.0 - smoothstep(0.09, 0.09 + aa, lf)) * step(0.5, lp) * step(lp, lanes - 0.5) * step(fract(s / 12.0), 0.25);
        float jd = 1e4, stop = 0.0;
        for (int i = 0; i < 16; i++) { float sd = s - uJ[i]; jd = min(jd, abs(sd)); stop = max(stop, step(-${(TRAFFIC.crossW + TRAFFIC.crossWalk + 1.4).toFixed(1)}, sd) * step(sd, -${(TRAFFIC.crossW + TRAFFIC.crossWalk + 0.9).toFixed(1)})); }
        float open = 1.0 - step(${(TRAFFIC.crossW + TRAFFIC.crossWalk).toFixed(1)}, jd);
        float zebra = step(${TRAFFIC.crossW.toFixed(1)}, jd) * open * step(0.5, fract(lat / 1.2)) * (1.0 - step(halfW - 0.25, al));
        paint = max(max(edge, laneDash) * (1.0 - open), max(zebra, stop * (1.0 - step(halfW - 0.3, al))));
        #endif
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

function buildTrack(track, tier, mats, junc = null) {
  const g = new T.Group();
  const W = (o) => o.w;
  // City: raised pavements (dropped where a cross street opens onto the route), barriers only on the highway.
  const L = track.length;
  const open = (o) => !!junc && junc.some((j) => Math.abs(((o.s - j.s + L * 1.5) % L) - L / 2) < TRAFFIC.crossW);
  const street = (o) => !!junc && o.w < 8.5 && o.y < 0.6;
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
  // Run-off dirt (city: a pavement with a kerb, out to the building line; a flat shoulder on the highway).
  for (const side of [-1, 1]) {
    const curb = (o) => (open(o) ? -0.5 : o.w < 8.5 && o.y < 1.5 ? 0.13 : 0.01);
    const ro = junc
      ? ribbon(
          track,
          [(o) => [side * W(o), open(o) ? -0.5 : -0.01], (o) => [side * (W(o) + 0.06), curb(o)], (o) => [side * (W(o) + o.r + (street(o) ? 2.1 : 0.4)), curb(o)]],
          { uScale: 1 / 3, vScale: 1 / 3, flip: side < 0 },
        )
      : ribbon(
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
      [(o) => [e(o, 0.0), -0.12], (o) => [e(o, 0.02), 0.25], (o) => [e(o, 0.2), 0.45], (o) => [e(o, 0.26), 1.0], (o) => [e(o, 0.5), 1.0], (o) => [e(o, 0.62), -0.4]].map((f) => (o) => {
        const [lat, dy] = f(o);
        return [lat, street(o) ? -4 : dy]; // city streets: bollards and buildings instead of barriers
      }),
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
    // city: level blocks near the road; the desert behind the rift still has its distant mesas
    h += (1 - c) * (canyon.flat ? 1.2 : 5) * smooth(3, 140, e) * fbm(x / 90, z / 90, 3);
    if (!canyon.flat) h += fbm(x / 28, z / 28, 3) * 2.2 * smooth(3, 25, e);
    // Distant mesas: flat tops, steep terraced sides.
    const m = fbm(x / 420 + 7, z / 420 - 3, 4);
    const mesa = smooth(0.48, 0.56, m) * 95 + smooth(0.6, 0.63, m) * 40;
    h += mesa * smooth(160, 420, e);
  }
  // Long Haul: the desert town and the stops' lots are level ground (the buildings stand on them).
  if (canyon.town || canyon.lots) {
    let k = 0,
      lvl = h;
    const b = canyon.town;
    if (b) {
      const out = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
      const w = 1 - smooth(0, 80, out);
      if (w > k) (k = w), (lvl = -0.6);
    }
    for (const L of canyon.lots ?? []) {
      const w = 1 - smooth(L.r, L.r + 70, Math.hypot(x - L.x, z - L.z));
      if (w > k) (k = w), (lvl = L.y - 0.6);
    }
    h += (lvl - h) * k;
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
  const N = canyon.big ? (tier >= 2 ? 380 : tier >= 1 ? 280 : 230) : tier >= 2 ? 300 : 200;
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0, N, N);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.getAttribute("position");
  // Coarse nearest-sample hints: brute force against every 6th sample, then refine with the windowed search.
  const coarse = [];
  for (let i = 0, st = Math.max(6, Math.round(S.length / 520)); i < S.length; i += st) coarse.push(i);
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
const nightU = { value: 0 }; // 0 day .. 1 neon night: the ground turns to dark city ground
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
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D rockMap; uniform sampler2D rockNormal; uniform float uNight;\nfloat th(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}")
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
        col = mix(col, vec3(0.2, 0.19, 0.22) * (0.75 + 0.5 * macro) * (0.8 + 0.4 * texture2D(map, vW.xz / 9.0).r), uNight * (1.0 - rockAmt * 0.55));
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
export function instance(parent, model, spots, { shadow = true, receive = true, sink = 0.15, tint, far = Infinity, chunk = 240 } = {}) {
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
    if (canyon.keep && !canyon.keep(x, z)) continue; // Long Haul: not in town or on a stop's lot
    // Facade scans (cliffs, rock faces) are open at the back: turn their +z face toward the road.
    const yaw = face ? Math.atan2(q.x - x, q.z - z) + (rnd() - 0.5) * 0.5 : rnd() * Math.PI * 2;
    out.push([x, terrainHeight(track, canyon, x, z, j), z, yaw, scale[0] + rnd() * (scale[1] - scale[0]), face ? 0 : (rnd() - 0.5) * 0.15]);
  }
  return out;
}

/* ---------- Start gantry with start lights ---------- */
function gantry(track, label = "RIFT  RUNNER", startLights = true) {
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
  x.fillText(label, 512, 70);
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
    if (startLights) g.add(h);
    const lm = new T.MeshStandardMaterial({ color: 0x220303, emissive: 0xff1a0a, emissiveIntensity: 0, roughness: 0.3 });
    const l = new T.Mesh(new T.CircleGeometry(0.24, 20), lm);
    l.position.set((i - 2) * 0.9, 5.65, -0.46);
    l.rotation.y = Math.PI;
    if (startLights) g.add(l);
    lights.push(lm);
  }
  return { group: g, lights };
}

/* ---------- Neon world (the other side of the rift) ---------- */
const gateU = { value: 0 }; // rift gate shimmer clock
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new T.CanvasTexture(c);
  return glowTex;
}

// City blocks: one instanced box mesh; lit windows, shop fronts and a neon roof line are drawn in the shader at night.
function cityMaterial() {
  const m = new T.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 accent;\nvarying vec3 vCW; varying vec3 vCN; varying vec2 vBox; varying vec3 vAcc;")
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 cw = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vCW = cw.xyz;
        vCN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
        vBox = vec2(length(instanceMatrix[1].xyz), position.y); vAcc = accent;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCW; varying vec3 vCN; varying vec2 vBox; varying vec3 vAcc; uniform float uNight;\nfloat ch(vec2 p){return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5);}")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 cn = normalize(vCN);
        float wall = 1.0 - step(0.5, abs(cn.y));
        vec2 tg = normalize(vec2(-cn.z, cn.x) + 1e-4);
        float hz = dot(vCW.xz, tg), yy = vBox.y * vBox.x;
        vec2 cell = vec2(floor(hz / 3.1), floor(vCW.y / 3.5)), fw = vec2(fract(hz / 3.1), fract(vCW.y / 3.5));
        float win = step(0.16, fw.x) * step(fw.x, 0.84) * step(0.24, fw.y) * step(fw.y, 0.8) * step(5.0, yy) * step(yy, vBox.x - 1.6);
        float seed = ch(cell + floor(vCW.xz / 37.0) * 13.0);
        vec3 wc = mix(vec3(1.0, 0.66, 0.36), vec3(0.6, 0.82, 1.0), step(0.86, seed));
        float shop = step(0.8, yy) * step(yy, 3.6) * wall;
        float roof = step(vBox.x - 0.7, yy) * wall;
        diffuseColor.rgb *= 1.0 - win * 0.45;
        totalEmissiveRadiance += uNight * wall * (win * step(0.66, seed) * wc * (0.8 + 0.7 * fract(seed * 7.3)) + roof * vAcc * 3.2 + shop * vAcc * 0.7 * (0.6 + 0.4 * step(0.5, fract(hz / 7.0))));`,
      );
  };
  m.customProgramCacheKey = () => "riftcity";
  return m;
}

function cityBlocks(track, canyon, rnd, tier) {
  const S = track.samples,
    flat = !!canyon.flat,
    keep = [0.45, 0.7, 1, 1][tier];
  const rows = flat ? [[6, 8, 9, 26], [36, 24, 20, 55], [80, 60, 45, 110]] : [[40, 30, 26, 60], [90, 70, 50, 120]];
  const list = [],
    lamps = [];
  for (const [near, spread, hMin, hMax] of rows)
    for (const side of [-1, 1]) {
      let s = rnd() * 20;
      while (s < track.length) {
        const wdt = 10 + rnd() * 14,
          dep = 10 + rnd() * 16;
        s += wdt + 3 + rnd() * (near > 20 ? 14 : 5);
        if (rnd() > keep) continue;
        const i = Math.floor(s / track.step) % track.count,
          o = S[i];
        const off = o.w + o.r + near + rnd() * spread + dep / 2;
        const x = o.x + o.nx * side * off,
          z = o.z + o.nz * side * off;
        const q = S[nearestIndex(track, x, z)];
        if (Math.hypot(x - q.x, z - q.z) - (q.w + q.r) < Math.hypot(wdt, dep) / 2 + 3) continue; // keep every stretch of road clear
        const base = terrainHeight(track, canyon, x, z) - 2;
        const h = hMin + rnd() * rnd() * (hMax - hMin) + (flat ? 0 : canyon[i] * 30) + 2;
        const yaw = Math.atan2(o.tx, o.tz);
        list.push({ x, y: base, z, w: wdt, h, d: dep, yaw, acc: [[2.6, 0.25, 1.8], [0.2, 1.9, 2.6], [2.8, 0.9, 0.15], [0.5, 2.4, 0.6], [2.2, 0.2, 0.5]][Math.floor(rnd() * 5)] });
        // a wall lamp on road-facing fronts of the first row
        if (near < 10 && rnd() < 0.7) lamps.push([x - o.nx * side * (dep / 2), base + 6.5, z - o.nz * side * (dep / 2), yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2), 1.6]);
      }
    }
  const g = new T.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  g.deleteAttribute("uv");
  const acc = new Float32Array(list.length * 3);
  list.forEach((b, i) => acc.set(b.acc, i * 3));
  g.setAttribute("accent", new T.InstancedBufferAttribute(acc, 3));
  const im = new T.InstancedMesh(g, cityMaterial(), list.length);
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  list.forEach((b, i) => im.setMatrixAt(i, m4.compose(new T.Vector3(b.x, b.y, b.z), q.setFromAxisAngle(up, b.yaw), new T.Vector3(b.w, b.h, b.d))));
  im.receiveShadow = tier >= 1;
  im.computeBoundingSphere();
  return { mesh: im, lamps, count: list.length };
}

// Neon light strips on the inside face of both barriers (magenta left, cyan right).
function neonStrips(track) {
  const g = new T.Group();
  for (const side of [-1, 1]) {
    const e = (o) => side * (o.w + o.r + 0.235);
    const geo = ribbon(track, [(o) => [e(o), 0.78], (o) => [e(o), 0.9]], { every: 2, flip: side > 0 });
    const mat = new T.MeshBasicMaterial({ color: side < 0 ? new T.Color(3.2, 0.25, 1.9) : new T.Color(0.2, 2.2, 3.4), toneMapped: false, side: T.DoubleSide, fog: true });
    g.add(new T.Mesh(geo, mat));
  }
  return g;
}

// Street light poles over the run-off (built in code), with glowing heads and pools of light on the road.
function streetLights(track, tier, every = 46, skip = () => false, edge = (o) => o.w + o.r + 0.9) {
  const parts = [];
  const pole = new T.CylinderGeometry(0.09, 0.14, 8, 8);
  pole.translate(0, 4, 0);
  const arm = new T.BoxGeometry(0.1, 0.1, 2.6);
  arm.translate(0, 7.9, 1.25);
  const head = new T.BoxGeometry(0.34, 0.12, 0.7);
  head.translate(0, 7.82, 2.4);
  for (const p of [pole, arm, head]) {
    p.deleteAttribute("uv");
    parts.push(p);
  }
  const geo = mergeGeometries(parts);
  const spots = [],
    heads = [],
    pools = [];
  let k = 0;
  for (let s = 20; s < track.length - 10; s += every, k++) {
    if (skip(s)) continue;
    const p = pointAt(track, s, 0),
      o = track.samples[p.i],
      side = k % 2 ? 1 : -1,
      off = edge(o);
    const x = p.x + p.nx * side * off,
      z = p.z + p.nz * side * off;
    const yaw = Math.atan2(-p.nx * side, -p.nz * side); // arm reaches over the road
    spots.push([x, p.y - 0.5, z, yaw]);
    const hx = x - p.nx * side * 2.4,
      hz = z - p.nz * side * 2.4;
    heads.push(hx, p.y + 7.2, hz);
    pools.push([hx, p.y + 0.09, hz]);
  }
  const im = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.4, metalness: 0.8 }), spots.length);
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1);
  spots.forEach(([x, y, z, yaw], i) => im.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), one)));
  im.castShadow = tier >= 2;
  im.computeBoundingSphere();
  const pg = new T.BufferGeometry();
  pg.setAttribute("position", new T.Float32BufferAttribute(heads, 3));
  const glow = new T.Points(pg, new T.PointsMaterial({ map: glowTexture(), size: 4.2, color: new T.Color(1.6, 1.15, 0.75), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  const pool = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glowTexture(), color: new T.Color(0.36, 0.25, 0.15), transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6 }), pools.length);
  pools.forEach(([x, y, z], i) => pool.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q.identity(), new T.Vector3(13, 1, 13))));
  pool.computeBoundingSphere();
  pool.renderOrder = 2;
  return [im, glow, pool];
}

// Rift gates: a glowing arch over the road with a shimmering portal film (seen in both worlds).
function riftGates(track, rifts) {
  const g = new T.Group();
  const ring = new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.55, 4.4), toneMapped: false });
  const film = new T.ShaderMaterial({
    uniforms: { t: gateU },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t; varying vec2 vUv;
      void main(){
        vec2 c = (vUv - 0.5) * 2.0; float r = length(c), a = atan(c.y, c.x);
        float sw = sin(a * 7.0 + r * 11.0 - t * 3.2) * 0.5 + 0.5, sw2 = sin(a * 3.0 - r * 17.0 + t * 2.1) * 0.5 + 0.5;
        float rim = smoothstep(0.72, 1.0, r);
        float k = (0.05 + 0.22 * sw * sw2 * (0.25 + r) + rim * 0.55) * (1.0 - smoothstep(0.98, 1.0, r));
        gl_FragColor = vec4(mix(vec3(0.55, 0.18, 1.0), vec3(0.15, 0.95, 1.0), sw) * k * 1.4, 1.0);
      }`,
  });
  for (const f of rifts) {
    const p = pointAt(track, f * track.length, 0),
      o = track.samples[p.i],
      R = o.w + o.r * 0.6 + 1.4;
    const gate = new T.Group();
    gate.position.set(p.x, p.y - 0.4, p.z);
    gate.rotation.y = p.yaw;
    gate.add(new T.Mesh(new T.TorusGeometry(R, 0.32, 10, 72, Math.PI), ring));
    const disc = new T.Mesh(new T.CircleGeometry(R - 0.1, 64, 0, Math.PI), film);
    disc.renderOrder = 3;
    gate.add(disc);
    for (const sx of [-1, 1]) {
      const base = new T.Mesh(new T.BoxGeometry(1.1, 1.2, 1.1), new T.MeshStandardMaterial({ color: 0x15161b, roughness: 0.35, metalness: 0.8 }));
      base.position.set(sx * R, 0.6, 0);
      gate.add(base);
    }
    g.add(gate);
  }
  return g;
}

/* ---------- Public ---------- */
export async function buildWorld(scene, renderer, track, def, tier, onProgress = () => {}) {
  culled.length = 0;
  const light = await skyAndLight(scene, renderer, tier, !!def.city);
  onProgress(0.25);
  if (def.city && !def.desert) return buildMetro(scene, renderer, track, def, tier, light, onProgress);
  const desert = !!def.desert; // Long Haul's route: the canyon world plus a small town and the stops
  const junc = desert ? junctions(track, def.city) : null;
  const mats = {
    asphalt: surfaceMat("asphalt", tier, { color: 0xf2eee8, bump: 0.8, gain: 3.4 }),
    kerb: new T.MeshStandardMaterial({ map: tex("concrete", "d", tier, 1, true), roughness: 0.7 }),
    dirt: desert ? surfaceMat("concrete", tier, { color: 0xd6cfc3, bump: 0.4 }) : surfaceMat("shoulder", tier, { color: 0xe0b48e }), // paved shoulders and lay-bys
    concrete: surfaceMat("concrete", tier, { color: 0xd8d2c8, bump: 0.6 }),
    terrain: terrainMaterial(tier),
  };
  paintRoad(mats.asphalt, junc);
  kerbShader(mats.kerb);
  const canyon = canyonAlong(track, def);
  const cityHome = (def.world ?? "mesa") === "neon";
  if (cityHome) canyon.flat = true;
  if (desert) {
    canyon.big = true;
    const box = townBox(def.city);
    canyon.town = box;
    canyon.lots = (def.stops ?? []).filter((st) => st.kind !== "depot").map((st) => {
      const q = track.samples[nearestIndex(track, st.x, st.z)];
      return { x: st.x + q.nx * -(q.w + q.r + 30), z: st.z + q.nz * -(q.w + q.r + 30), r: 55, y: q.y };
    });
    canyon.keep = (x, z) => x < box.x0 - 40 || x > box.x1 + 40 || z < box.z0 - 40 || z > box.z1 + 40 ? canyon.lots.every((L) => Math.hypot(x - L.x, z - L.z) > L.r + 25) : false;
  }
  scene.add(buildTrack(track, tier, mats, junc));
  onProgress(0.4);
  scene.add(buildTerrain(track, canyon, tier, mats));
  onProgress(0.6);
  const gate = desert ? gantry(track, "MESA  FREIGHT  ·  INTERSTATE  7", false) : gantry(track);
  scene.add(gate.group);

  // Scanned scenery (counts scale with tier).
  const lenK = desert ? Math.min(2.2, track.length / 4400) : 1; // a longer route needs more scenery to fill it
  const k = [0.35, 0.6, 1, 1.4][tier] * lenK;
  const ids = ["namaqualand_boulder_02", "namaqualand_boulder_05", "quiver_tree_01", "dead_quiver_trunk", "wild_rooibos_bush", "old_tyre", "concrete_road_barrier_02", "flood_lights", "covered_car", "barrel_03", "tool_cart", "metal_toolbox", "rusted_wheel_rim_01", "tire_pump", "street_lamp_02", "metal_trash_can", "fire_hydrant", "utility_box_01", "exterior_aircon_unit", "modular_street_seating"];
  const models = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadModel(id)])));
  onProgress(0.85);
  const rnd = rng(1729);
  const props = new T.Group(),
    rocks = new T.Group(),
    flora = new T.Group();
  props.add(rocks, flora);
  const rockTint = 0xd9997a;
  const C = tier >= 2 ? 240 : 400; // chunk size: fewer, bigger chunks on weak GPUs (draw calls)
  // Rock formations: sandstone buttes and hoodoos built in code with the terrain material, so the strata run through
  // them (scanned boulders blown up 5-9x read as faceted crates). Mid-size scans stay as rubble near their feet.
  if (!cityHome) {
    const form = [],
      kf = [0.7, 0.85, 1, 1.25][tier] * lenK; // merged into a few meshes, so even Low can afford the skyline
    const add = (list, kind, s) => list.forEach(([x, y, z, yaw, sc]) => form.push({ x, y, z, yaw, kind, s: sc * s }));
    add(scatterSpots(track, canyon, Math.round(16 * kf), rnd, { min: 48, max: 170, scale: [0.7, 1.2] }), "butte", 1);
    add(scatterSpots(track, canyon, Math.round(34 * kf), rnd, { min: 11, max: 70, scale: [0.7, 1.3] }), "hoodoo", 1);
    add(scatterSpots(track, canyon, Math.round(70 * k), rnd, { min: 3, max: 60, scale: [0.6, 1.6] }), "boulder", 1);
    rocks.add(buildFormations(form, mats.terrain, rnd, tier));
  }
  instance(rocks, models.namaqualand_boulder_02, scatterSpots(track, canyon, Math.round(50 * k), rnd, { min: 2.5, max: 40, scale: [0.8, 2.4] }), { tint: rockTint, chunk: C, far: 450 });
  instance(rocks, models.namaqualand_boulder_05, scatterSpots(track, canyon, Math.round(80 * k), rnd, { min: 1.5, max: 18, scale: [0.6, 1.4] }), { tint: rockTint, shadow: tier >= 2, chunk: C, far: 260 });
  instance(flora, models.quiver_tree_01, scatterSpots(track, canyon, Math.round(55 * k), rnd, { min: 4, max: 60, where: (c) => c < 0.75, scale: [1.6, 2.6] }), { sink: 0.02, chunk: C, far: 600 });
  instance(flora, models.dead_quiver_trunk, scatterSpots(track, canyon, Math.round(25 * k), rnd, { min: 4, max: 50, scale: [1.5, 2.4] }), { sink: 0.02, chunk: C, far: 400 });
  instance(flora, models.wild_rooibos_bush, scatterSpots(track, canyon, Math.round(110 * k), rnd, { min: 1.5, max: 45, where: (c) => c < 0.85, scale: [0.9, 1.7] }), { shadow: tier >= 2, sink: 0.05, chunk: C, far: 260 });
  // Tyre walls on the outside of the tightest corners.
  const tyres = [];
  for (let i = 0; i < (desert ? 0 : track.count); i += 2) {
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
  if (!desert) instance(props, models.flood_lights, flood, { sink: 0 });
  // Paddock dressing beside the start straight: covered cars, fuel drums and work benches (outside the barrier).
  const pit = { covered_car: [], barrel_03: [], tool_cart: [], metal_toolbox: [], rusted_wheel_rim_01: [], tire_pump: [] };
  const at = (s, out, along = 0) => {
    const p = pointAt(track, s + along, 0),
      o = track.samples[p.i],
      d = o.w + o.r + out;
    return [p.x - p.nx * d, p.y - 0.5, p.z - p.nz * d, p.yaw];
  };
  for (const [n, s] of desert ? [] : [[0, 40], [1, 75], [2, 150]]) {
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

  // Long Haul: the town (streets, low buildings, signals) and the stops (yards, signs, pads, speed cameras).
  let town = null;
  if (desert) {
    town = buildCity(track, def, tier, { models, concrete: mats.concrete, asphaltMap: mats.asphalt.map });
    scene.add(town.group, buildHaulScenery(track, def, tier, { concrete: mats.concrete, terrain: mats.terrain, heightAt: (x, z) => terrainHeight(track, canyon, x, z) }));
    scene.add(...streetLights(track, tier, 60, (s) => junc.some((j) => Math.abs(((s - j.s + track.length * 1.5) % track.length) - track.length / 2) < TRAFFIC.crossW + TRAFFIC.crossWalk + 3), (o) => o.w + o.r + 0.6).slice(0, 1));
  }
  // The neon world: city blocks, barrier neon, street lights and kerbside clutter (shown only at night).
  const neon = new T.Group();
  const city = desert ? { mesh: new T.Group(), lamps: [], count: town.buildings } : cityBlocks(track, canyon, rng(4242), tier);
  if (!desert) neon.add(city.mesh, neonStrips(track), ...streetLights(track, tier, cityHome ? 40 : 52));
  if (tier >= 1) instance(neon, models.street_lamp_02, city.lamps, { sink: 0, shadow: false, far: 420 });
  const street = (count, min, max) => scatterSpots(track, canyon, Math.round(count * k), rnd, { min, max, where: (c) => c < 0.5 });
  // Kerbside clutter. Low: two kinds in big chunks (draw calls matter on Chromebooks).
  const kerbside = desert ? 0 : cityHome ? 1 : 0.4,
    NC = tier >= 1 ? C : 1600;
  instance(neon, models.metal_trash_can, street(40 * kerbside, 1.4, 5), { sink: 0, far: 260, shadow: tier >= 2, chunk: NC });
  instance(neon, models.utility_box_01, street(30 * kerbside, 1.5, 6), { sink: 0, far: 260, shadow: tier >= 2, chunk: NC });
  if (tier >= 1) {
    instance(neon, models.fire_hydrant, street(30 * kerbside, 1.2, 4), { sink: 0, far: 220, shadow: false });
    instance(neon, models.exterior_aircon_unit, street(22 * kerbside, 2, 7), { sink: 0, far: 260, shadow: false });
    instance(neon, models.modular_street_seating, street(16 * kerbside, 2.5, 7), { sink: 0, far: 300, shadow: false });
  }
  scene.add(neon);
  const gates = riftGates(track, def.rifts ?? []);
  scene.add(gates);
  onProgress(1);

  // Flip between the two worlds (lighting, sky, fog, surfaces and which scenery shows).
  const home = cityHome ? "neon" : "mesa";
  let current = null;
  function setWorld(name) {
    const th = light.themes[name] ?? light.themes.mesa;
    current = name;
    scene.environment = th.env;
    scene.environmentIntensity = th.envI;
    scene.background = th.bg;
    scene.backgroundIntensity = th.bgI;
    scene.fog.color.copy(th.fog);
    scene.fog.density = th.fogD;
    light.sun.color.setHex(th.sun);
    light.sun.intensity = th.sunI;
    light.hemi.color.setHex(th.sky);
    light.hemi.groundColor.setHex(th.ground);
    light.hemi.intensity = th.hemiI;
    renderer.toneMappingExposure = th.exposure;
    nightU.value = th.night;
    mats.asphalt.roughness = th.night ? 0.5 : 1; // wet city streets catch the lights
    mats.asphalt.envMapIntensity = th.night ? 0.45 : 1;
    mats.dirt.envMapIntensity = mats.concrete.envMapIntensity = th.night ? 0.3 : 1;
    mats.concrete.roughness = th.night ? 0.7 : 1;
    mats.terrain.envMapIntensity = th.night ? 0.18 : 1; // the city lights the cars, not the hills
    neon.visible = !!th.night;
    flora.visible = !th.night;
    rocks.visible = !th.night || !cityHome;
  }
  setWorld(home);

  return {
    sun: light.sun,
    sunDir: light.sunDir,
    haze: light.haze,
    startLights: gate.lights,
    canyon,
    home,
    other: home === "neon" ? "mesa" : "neon",
    /** "mesa" or "neon" */
    setWorld,
    get world() {
      return current;
    },
    get night() {
      return light.themes[current]?.night ?? 0;
    },
    buildings: city.count,
    city: town, // Long Haul's town: signals and parked cars (as on Downtown)
    /** Animate the rift gates (call once a frame). */
    update(dt) {
      gateU.value += dt;
    },
    heightAt: (x, z, hint) => terrainHeight(track, canyon, x, z, hint),
    /** Hide far chunks of small props (call once a frame with the camera position). */
    cull(pos) {
      for (const o of culled) o.im.visible = (o.c.x - pos.x) ** 2 + (o.c.z - pos.z) ** 2 < o.far * o.far;
    },
  };
}

/* ---------- Downtown (a city track: def.city) ---------- */
async function buildMetro(scene, renderer, track, def, tier, light, onProgress) {
  const mats = {
    asphalt: surfaceMat("asphalt", tier, { color: 0xd9d5cf, bump: 0.7, gain: 3.0 }),
    kerb: new T.MeshStandardMaterial({ map: tex("concrete", "d", tier, 1, true), roughness: 0.7 }),
    dirt: surfaceMat("concrete", tier, { color: 0xc4beb4, bump: 0.4 }), // the pavements
    concrete: surfaceMat("concrete", tier, { color: 0xc9c4ba, bump: 0.6 }),
  };
  const ids = ["metal_trash_can", "fire_hydrant", "utility_box_01", "modular_street_seating", "flood_lights"];
  const models = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadModel(id)])));
  onProgress(0.5);
  const city = buildCity(track, def, tier, { models, concrete: mats.concrete, asphaltMap: mats.asphalt.map });
  paintRoad(mats.asphalt, city.junctions);
  scene.add(buildTrack(track, tier, mats, city.junctions));
  scene.add(city.group);
  onProgress(0.8);
  const gate = gantry(track);
  scene.add(gate.group);
  // street lights on the pavement strip (on the barrier along the highway), never in a junction's mouth
  const L = track.length;
  const skip = (s) => city.junctions.some((j) => Math.abs(((s - j.s + L * 1.5) % L) - L / 2) < TRAFFIC.crossW + TRAFFIC.crossWalk + 3);
  const lights = streetLights(track, tier, 38, skip, (o) => (o.y > 1 ? o.w + o.r + 0.32 : o.w + o.r + 0.9));
  lights[1].visible = lights[2].visible = false; // daytime: lamp heads and light pools are off
  scene.add(...lights);
  onProgress(1);
  let current = null;
  function setWorld(name) {
    const th = light.themes.metro;
    current = "metro";
    scene.environment = th.env;
    scene.environmentIntensity = th.envI;
    scene.background = th.bg;
    scene.backgroundIntensity = th.bgI;
    scene.fog.color.copy(th.fog);
    scene.fog.density = th.fogD;
    light.sun.color.setHex(th.sun);
    light.sun.intensity = th.sunI;
    light.hemi.color.setHex(th.sky);
    light.hemi.groundColor.setHex(th.ground);
    light.hemi.intensity = th.hemiI;
    renderer.toneMappingExposure = th.exposure;
    nightU.value = 0;
    CITY_U.dusk.value = 0.35;
    void name;
  }
  setWorld("metro");
  return {
    sun: light.sun,
    sunDir: light.sunDir,
    haze: light.haze,
    startLights: gate.lights,
    canyon: null,
    home: "metro",
    other: "metro",
    setWorld,
    get world() {
      return current;
    },
    night: 0,
    buildings: city.buildings,
    city,
    update(dt) {
      gateU.value += dt;
    },
    heightAt: () => -0.09,
    cull(pos) {
      for (const o of culled) o.im.visible = (o.c.x - pos.x) ** 2 + (o.c.z - pos.z) ** 2 < o.far * o.far;
    },
  };
}
