// Draws a battlefield as a scale model: real ground, water, walls, trees, and
// everybody on it, lit by one sun. One 3D canvas is shared by every scene,
// thumbnail and export (phones allow only a few), and the finished picture is
// copied onto an ordinary canvas. A picture follows from the scene and the
// second alone. Units are field pixels; north is -z.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { focusAt, trailPoints } from "../battle.ts";
import { crowdOf, everybody, lightAt, MAN, puffsAt, reachOf } from "../ranks.ts";
import { away, coverAt, FH, FW, housesOf, landOf, roll, seaAt, treesOf, WATER } from "../terrain.ts";
import * as figures from "./figures.js";

const TEX = "/studio/field/", NAMES = ["grass", "turf", "turf-n", "dirt", "sand", "rock", "wall", "roof", "plaster"];
let gl = null, tex = null, scene, camera, sun, sky, pools, marks, smoke, sea, uni;
const lands = new Map();
const c3 = (hex) => new THREE.Color(hex);

// sun: colour, strength, where it stands. sky, floor: the light from above and below. haze: what the distance turns into.
const HOURS = {
  day: { sun: "#ffe9c8", power: 3.5, at: [-0.74, 0.66, 0.24], sky: "#c3d8ee", floor: "#8d7f5c", fill: 1.35, haze: "#cdd3c8", water: "#2f5560", glow: "#b7cbd0", light: 1 },
  dawn: { sun: "#ffd3a6", power: 3.2, at: [0.84, 0.36, 0.2], sky: "#cfd2e6", floor: "#85786a", fill: 1.55, haze: "#e2d2c2", water: "#4b6471", glow: "#f3cfae", light: 1 },
  dusk: { sun: "#ffb27a", power: 3.3, at: [-0.88, 0.32, 0.16], sky: "#b4b3d8", floor: "#7a6454", fill: 1.5, haze: "#d6ab8c", water: "#3f4f63", glow: "#f0ac7c", light: 0.98 },
  night: { sun: "#b4caf4", power: 2.3, at: [-0.62, 0.66, 0.1], sky: "#6f89bd", floor: "#39404f", fill: 1.35, haze: "#27344d", water: "#3b4c58", glow: "#5d7aa8", light: 0.95 },
  storm: { sun: "#dfe5ea", power: 1.3, at: [-0.4, 0.9, -0.15], sky: "#aeb9c4", floor: "#5f5f58", fill: 1.7, haze: "#9ba5ab", water: "#35494f", glow: "#9fadb2", light: 0.92 },
};

export async function wake() {
  if (gl) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const made = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  const load = new THREE.TextureLoader();
  tex = Object.fromEntries(await Promise.all(NAMES.map(async (n) => {
    const t = await load.loadAsync(`${TEX}${n}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = n === "turf-n" ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = 1;
    return [n, t];
  })));
  made.shadowMap.enabled = true;
  made.shadowMap.type = THREE.PCFShadowMap;
  made.toneMapping = THREE.ACESFilmicToneMapping;
  made.setPixelRatio(1);
  made.autoClear = true;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 10, 100);
  scene.background = new THREE.Color();
  camera = new THREE.PerspectiveCamera(28, 1, 10, 9000);
  sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.1;
  sky = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  scene.add(sun, sun.target, sky);
  uni = { time: { value: 0 }, haze: { value: c3("#fff") }, glow: { value: c3("#fff") }, tone: { value: c3("#fff") }, warm: { value: 0.2 }, grey: { value: 0 }, soil: { value: new THREE.Vector4() }, ...speckle() };
  pools = new Map();
  marks = decals();
  smoke = clouds();
  scene.add(marks.mesh, smoke.mesh);
  sea = waterStuff();
  gl = made;
}
export const lost = () => !!gl && gl.getContext().isContextLost();

// Noise is worked out once and looked up, never computed for each pixel:
// phones round such sums differently, and it is work saved on every one.
const NOISE = "uniform sampler2D tNoise; float n2(vec2 p) { vec2 i = floor(p), f = fract(p); return texture2D(tNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }";
function speckle() {
  const n = 256, a = new Uint8Array(n * n), h = new Float32Array(n * n), b = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) a[i] = roll(i % n, Math.floor(i / n), 71) * 255;
  // A sheet of ripples that repeats without a seam.
  const cell = (x, y, m, k) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), r = (c, d) => roll(c % m, d % m, k); return (r(i, j) * (1 - p) + r(i + 1, j) * p) * (1 - q) + (r(i, j + 1) * (1 - p) + r(i + 1, j + 1) * p) * q; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = [[12, 0.55], [25, 0.3], [51, 0.15]].reduce((s, [m, w], k) => s + w * cell((i / n) * m, (j / n) * m, m, 72 + k), 0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)], byte = (v) => Math.max(0, Math.min(255, 127.5 + v * 127.5)), k = (j * n + i) * 4;
    b.set([byte((at(i + 1, j) - at(i - 1, j)) * 5), byte((at(i, j + 1) - at(i, j - 1)) * 5), h[j * n + i] * 255, 255], k);
  }
  const make = (data, format) => { const t = new THREE.DataTexture(data, n, n, format); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return { value: t }; };
  return { tNoise: make(a, THREE.RedFormat), tRipple: make(b, THREE.RGBAFormat) };
}

// ---- Everything that stands or moves ----------------------------------------
const limbs = /* glsl */ `
  attribute vec4 tint; attribute vec4 part; varying vec3 vOwn; varying float vCloth; attribute vec3 hue; attribute vec4 life;
  uniform float time;
  varying vec4 vTint; varying vec3 vHue; varying float vDim; varying float vSeed;`;
const bend = /* glsl */ `
  vOwn = position; vCloth = part.x > 2.5 && part.x < 3.5 ? 1.0 : 0.0; vTint = tint; vHue = hue; vDim = life.w; vSeed = fract(life.x * 7.13);
  float beat = time * 8.6 + life.x * 40.0;
  if (part.x > 0.5) {
    float turn = 0.0;
    if (part.x < 1.5) turn = sin(beat) * 0.62 * part.w * life.y;
    else if (part.x < 2.5) turn = -1.28 * smoothstep(0.1, 0.8, life.z) + life.z * 0.16 * sin(time * 7.0 + life.x * 50.0) - 0.05 * life.y * sin(beat);
    else if (part.x > 3.5) turn = sin(beat * 1.25 + (part.z > 0.0 ? 1.9 : 0.0)) * 0.6 * part.w * life.y;
    if (part.x > 2.5 && part.x < 3.5) {
      float far = transformed.x;
      transformed.z += sin(time * 5.2 + life.x * 30.0 - far * 6.5) * 0.12 * far;
      transformed.y -= far * far * 0.07 + sin(time * 3.4 + life.x * 20.0 - far * 4.0) * 0.03 * far;
    } else {
      float a = cos(turn), b = sin(turn), y = transformed.y - part.y, z = transformed.z - part.z;
      transformed.y = part.y + y * a - z * b;
      transformed.z = part.z + y * b + z * a;
    }
  }
  transformed.y += abs(sin(beat)) * 0.035 * life.y;`;
function figureStuff(leaves = false) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + limbs).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + bend);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 tone; uniform float grey; uniform vec4 soil; varying vec3 vOwn; varying float vCloth; varying vec4 vTint; varying vec3 vHue; varying float vDim; varying float vSeed;\n" + (leaves ? NOISE : ""))
      .replace("#include <color_fragment>", /* glsl */ `
        diffuseColor.rgb = mix(vTint.rgb * (0.78 + vSeed * 0.42), vHue * (0.86 + vSeed * 0.24), vTint.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, tone * (0.2 + 0.75 * dot(diffuseColor.rgb, vec3(0.333))), vDim);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), grey * (1.0 - vTint.a * (1.0 - vDim)));${leaves ? LEAVES : ""}`)
      // A thin edge of light, so that figures stand out from the ground.
      .replace("#include <opaque_fragment>", "outgoingLight += (vCloth * 0.3 + 0.12) * diffuseColor.rgb + (1.0 - vDim) * diffuseColor.rgb * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0) * 0.55;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `figure ${leaves}`;
  return m;
}
// Clumps of leaves: broken edges, dark hollows and light tips, no two trees quite the same green.
const LEAVES = /* glsl */ `
        if (vOwn.y > 0.42) {
          vec3 l = vOwn * 25.0 + vSeed * 17.0;
          float n = 0.5 * (n2(l.xy) + n2(l.zy + 9.0)); n = clamp((n - 0.5) * 1.5 + 0.5, 0.0, 1.0);
          float edge = abs(dot(normalize(vViewPosition), normalize(vNormal)));
          if (edge < 0.72 * n) discard;
          float top = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)) * (gl_FrontFacing ? 1.0 : -1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1))) * vec3(1.12, 1.05, 0.62), 0.45 + vSeed * 0.35) * (0.5 + 1.0 * n * n + 0.32 * smoothstep(0.5, 1.3, vOwn.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))), grey);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.92), soil.z * smoothstep(0.1, 0.65, top + n * 0.3));
        }`;
let cloth;
// A pool: many copies of one figure in one go.
function pool(key, make) {
  let p = pools.get(key);
  if (!p) {
    p = { geo: make(), flat: key === "flag", mesh: null, room: 0, n: 0 };
    pools.set(key, p);
  }
  return p;
}
const spare = new THREE.Object3D(), hue = new THREE.Color();
function fill(p, list, hues) {
  p.n = list.length;
  if (p.room < list.length) {
    p.mesh?.removeFromParent();
    p.mesh?.dispose();
    p.room = Math.ceil(list.length * 1.25) + 4;
    p.geo.setAttribute("hue", new THREE.InstancedBufferAttribute(new Float32Array(p.room * 3), 3));
    p.geo.setAttribute("life", new THREE.InstancedBufferAttribute(new Float32Array(p.room * 4), 4));
    p.mesh = new THREE.InstancedMesh(p.geo, (cloth ??= figureStuff()), p.room);
    p.mesh.castShadow = !p.flat; // a flag's shadow is only a dark square
    p.mesh.receiveShadow = true;
    p.mesh.frustumCulled = false;
    scene.add(p.mesh);
  }
  if (!p.mesh) return;
  p.mesh.count = list.length;
  p.mesh.visible = list.length > 0;
  const { hue: h, life } = p.geo.attributes;
  list.forEach((o, i) => {
    const whole = o.part === "ship" || o.part === "plane" || o.part === "boat", big = whole ? o.size : MAN * o.size * (o.part === "tank" ? 0.86 : o.part === "gun" ? 1.05 : o.part === "flag" ? 1.05 : 0.94 + o.seed * 0.12);
    spare.position.set(o.x, o.h, o.y);
    spare.rotation.set(0, (-o.turn * Math.PI) / 180, 0);
    if (o.down > 0 && !whole) {
      // Fallen: over on one side, and lying flat.
      spare.rotateZ((o.seed > 0.5 ? 1 : -1) * o.down * 1.5);
      spare.position.y += o.down * big * 0.07;
    } else if (o.part === "ship" || o.part === "boat") {
      spare.rotateX(o.tilt * 0.24);
      spare.rotateZ(o.tilt * 0.4 + Math.sin(uni.time.value * 0.9 + o.seed * 9) * 0.035);
    } else if (o.part === "plane") {
      spare.rotateX(-o.tilt * 0.9);
      spare.rotateZ(Math.sin(uni.time.value * 0.8 + o.seed * 9) * 0.12 + o.tilt * 0.8);
    }
    spare.scale.setScalar(Math.max(0.001, big));
    spare.updateMatrix();
    p.mesh.setMatrixAt(i, spare.matrix);
    hue.copy(hues[o.side] ?? hues[0]);
    h.setXYZ(i, hue.r, hue.g, hue.b);
    life.setXYZW(i, o.seed, o.walk, o.fight, o.dim);
  });
  p.mesh.instanceMatrix.needsUpdate = h.needsUpdate = life.needsUpdate = true;
}

// ---- Paint on the ground: whose men these are, and where they went ------------
function decals() {
  const geo = new THREE.BufferGeometry(), most = 24000, at = new Float32Array(most * 3), col = new Float32Array(most * 4);
  geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let n = 0;
  return { mesh, begin: () => (n = 0), put(x, y, z, c, a) { if (n < most) { at.set([x, y, z], n * 3); col.set([c.r, c.g, c.b, a], n * 4); n++; } }, end() { geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; } };
}
const FOAM = new THREE.Color("#eef6f5");
function paintGround(now, all, hues, land, dims, crowd) {
  marks.begin();
  // Paint stays on the ground. On water it would be a floor to stand on.
  const dry = (x, y) => Math.min(1, Math.max(0, (land.high(x, y) - WATER) / 3));
  const high = (x, y) => Math.max(land.high(x, y), WATER) + 2.4;
  const quad = (a, b, c, d, col, al) => { for (const [p, q] of [[a, al[0]], [b, al[1]], [c, al[2]], [b, al[1]], [d, al[3]], [c, al[2]]]) marks.put(p[0], high(p[0], p[1]), p[1], col, q); };
  for (const n of now) {
    const c = hues[n.unit.side] ?? hues[0], seen = n.show * (1 - (dims.get(n.unit.id) ?? 0)), kind = n.unit.kind;
    if (n.trail && n.trail.fade > 0 && n.trail.u > 0.03) {
      const pts = trailPoints(n.trail, 30).map(([x, y]) => [x * FW, y * FH]), upto = Math.max(2, Math.round(n.trail.u * 30)), w = Math.min(30, 13 + n.unit.w * 60), soft = 0.62 * n.trail.fade * seen, side = (i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(30, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const neck = Math.max(1, upto - 4), e = (i, k) => { const s = side(i); return [pts[i][0] + s[0] * k, pts[i][1] + s[1] * k]; };
      for (let i = 0; i < neck; i++) { const [k, q] = [i, i + 1].map((j) => w * (0.35 + 0.65 * (j / neck))), f = (j) => soft * Math.min(1, j / 6) * (kind === "ships" || kind === "planes" ? 1 : 0.2 + 0.8 * dry(pts[j][0], pts[j][1])); quad(e(i, -k), e(i + 1, -q), e(i, k), e(i + 1, q), c, [f(i), f(i + 1), f(i), f(i + 1)]); }
      const tip = pts[upto], [l, r] = [e(neck, -w * 1.9), e(neck, w * 1.9)];
      for (const [p, q] of [[l, soft], [tip, soft], [r, soft]]) marks.put(p[0], high(p[0], p[1]), p[1], c, q);
    }
    if (kind === "planes" || n.status === "gone" || seen <= 0.02) continue;
    // A soft patch of the side's colour under each unit.
    const [rw, rd] = reachOf(n.unit, crowd), a = (n.angle * Math.PI) / 180, fx = Math.sin(a), fy = -Math.cos(a), W = rw + 15, D = rd + 13, broken = n.status === "breaks" ? n.turn : n.was === "breaks" ? 1 - n.turn : 0, X = [-1, -0.86, -0.57, -0.28, 0, 0.28, 0.57, 0.86, 1], Y = [-1, -0.78, -0.4, 0, 0.4, 0.78, 1], swims = kind === "ships" || seaAt(land, n.x * FW, n.y * FH) < -4;
    const p = (i, j) => [n.x * FW - fy * X[i] * W - fx * Y[j] * D, n.y * FH + fx * X[i] * W - fy * Y[j] * D], al = (i, j) => (i === 0 || i === 8 || j === 0 || j === 6 ? 0 : 0.5) * (swims ? 1 : Math.min(1, Math.max(0, (seaAt(land, ...p(i, j)) - 4) / 14)) * dry(...p(i, j))) * seen * (1 - broken * 0.75);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) quad(p(i, j), p(i + 1, j), p(i, j + 1), p(i + 1, j + 1), c, [al(i, j), al(i + 1, j), al(i, j + 1), al(i + 1, j + 1)]);
  }
  // The water parts round whoever wades: a white ring where it meets them.
  let rings = 0;
  for (const o of all) {
    if (o.h > WATER - 2 || !["foot", "horse", "gun", "tank"].includes(o.part) || ++rings > 260) continue;
    const beat = 1 + 0.1 * Math.sin(o.seed * 40), a = (o.turn * Math.PI) / 180, [s, c] = [Math.sin(a), Math.cos(a)], [w, d] = o.part === "foot" ? [6.5, 6.5] : [7.5, 15], al = 0.75 * (1 - o.dim * 0.6), at = (k, r) => { const q = (k / 8) * Math.PI * 2, u = Math.cos(q) * w * r * beat * crowd, v = Math.sin(q) * d * r * beat * crowd; return [o.x + c * u - s * v, o.y + s * u + c * v]; };
    for (let k = 0; k < 8; k++) quad(at(k, 0.6), at(k + 1, 0.6), at(k, 1.35), at(k + 1, 1.35), FOAM, [al, al, 0, 0]);
  }
  marks.end();
}

// ---- Smoke -------------------------------------------------------------------
function clouds() {
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), most = 1400;
  geo.index = quad.index;
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("uv", quad.attributes.uv);
  geo.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4));
  geo.setAttribute("look", new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4));
  geo.setAttribute("bright", new THREE.InstancedBufferAttribute(new Float32Array(most), 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tNoise: uni.tNoise },
    vertexShader: /* glsl */ `attribute vec4 spot; attribute vec4 look; attribute float bright; varying vec2 vUv; varying vec4 vLook; varying float vSeed; varying float vBright;
      void main() { vUv = uv - 0.5; vLook = look; vSeed = bright > 9.0 ? 0.0 : fract(bright * 13.7); vBright = bright;
        vec4 p = viewMatrix * vec4(spot.xyz, 1.0); p.xy += position.xy * spot.w; p.z += spot.w * 0.35; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec4 vLook; varying float vSeed; varying float vBright;
      ${NOISE}
      void main() { float d = length(vUv) * 2.0; vec2 q = vUv * 4.0 + vSeed * 40.0; float c = n2(q) * 0.6 + n2(q * 2.3) * 0.4;
        float a = smoothstep(1.0, 0.15, d + (c - 0.5) * 0.85) * vLook.a;
        vec3 col = vLook.rgb * (vBright > 9.0 ? 1.0 : 0.72 + 0.5 * c + vUv.y * 0.35);
        if (a < 0.004) discard; gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, most, geo };
}
const TONES = { smoke: c3("#d9d5cc"), dust: c3("#b99b70"), fire: c3("#ff9a3a").multiplyScalar(3), flash: c3("#ffd58a").multiplyScalar(5), foam: c3("#eef4f2") };
function puff(list, lit, grey) {
  const { spot, look, bright } = smoke.geo.attributes, dir = camera.getWorldDirection(new THREE.Vector3()), deep = (p) => p.x * dir.x + p.h * dir.y + p.y * dir.z;
  const l = list.sort((a, b) => deep(b) - deep(a)).slice(0, smoke.most);
  l.forEach((p, i) => { const c = grey ? plainly(TONES[p.tone].clone(), true) : TONES[p.tone], k = p.tone === "fire" || p.tone === "flash" ? 1 : lit; spot.setXYZW(i, p.x, p.h, p.y, p.size); look.setXYZW(i, c.r * k, c.g * k, c.b * k, p.alpha); bright.setX(i, p.tone === "flash" ? 10 : p.seed); });
  smoke.geo.instanceCount = l.length;
  spot.needsUpdate = look.needsUpdate = bright.needsUpdate = true;
}

// ---- The land ------------------------------------------------------------------
const MAP = { x: -420, y: -420, w: 2440, h: 1740, nx: 407, ny: 290 };
function coverMap(land) {
  const { nx, ny } = MAP, a = new Uint8Array(nx * ny * 4), b = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    b[j * nx + i] = land.high(MAP.x + ((i + 0.5) / nx) * MAP.w, MAP.y + ((j + 0.5) / ny) * MAP.h);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, [l, r] = [i ? k - 1 : k, i < nx - 1 ? k + 1 : k], [u, d] = [j ? k - nx : k, j < ny - 1 ? k + nx : k];
    coverAt(land, MAP.x + ((i + 0.5) / nx) * MAP.w, MAP.y + ((j + 0.5) / ny) * MAP.h, Math.hypot(b[r] - b[l], b[d] - b[u]) / 12).forEach((v, q) => (a[k * 4 + q] = v * 255));
  }
  const make = (data, format, type) => { const t = new THREE.DataTexture(data, nx, ny, format, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const half = new Uint16Array(b.length);
  b.forEach((v, i) => (half[i] = THREE.DataUtils.toHalfFloat(v)));
  return { cover: make(a, THREE.RGBAFormat, THREE.UnsignedByteType), high: make(half, THREE.RedFormat, THREE.HalfFloatType) };
}
const where = `vec2((vAt.x - ${MAP.x.toFixed(1)}) / ${MAP.w.toFixed(1)}, (vAt.z - ${MAP.y.toFixed(1)}) / ${MAP.h.toFixed(1)})`;
// Close together where the battle is, far apart in the distance.
function spread(lo, hi, near, far, fine) {
  const out = [];
  for (let v = near; v > lo; v -= Math.min(150, fine + (near - v) * 0.13)) out.unshift(v);
  for (let v = near + fine; v < far; v += fine) out.push(v);
  for (let v = far; v < hi; v += Math.min(150, fine + (v - far) * 0.13)) out.push(v);
  out.push(hi);
  return out;
}
function groundMesh(land, maps) {
  const xs = spread(-2600, FW + 2600, -120, FW + 120, 9.5), ys = spread(-3000, FH + 1400, -120, FH + 120, 9.5), at = new Float32Array(xs.length * ys.length * 3), index = [];
  ys.forEach((y, j) => xs.forEach((x, i) => at.set([x, land.high(x, y), y], (j * xs.length + i) * 3)));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, { cover: { value: maps.cover }, tGrass: { value: tex.grass }, tTurf: { value: tex.turf }, tTurfN: { value: tex["turf-n"] }, tDirt: { value: tex.dirt }, tSand: { value: tex.sand }, tRock: { value: tex.rock } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", /* glsl */ `#include <common>
      varying vec3 vAt; uniform sampler2D cover, tGrass, tTurf, tTurfN, tDirt, tSand, tRock; uniform vec3 tone; uniform float warm; uniform float grey; uniform vec4 soil;
      ${NOISE}`)
      .replace("#include <color_fragment>", /* glsl */ `
        vec2 g = vAt.xz; vec2 q = ${where};
        float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        vec4 c = texture2D(cover, clamp(q, 0.002, 0.998));
        if (inside < 0.5) c = vec4(smoothstep(0.55, 0.8, n2(g / 170.0)) * 0.4, 0.0, 0.0, 0.0);
        float big = n2(g / 230.0) * 0.6 + n2(g / 71.0) * 0.4, fine = n2(g / 9.0);
        vec2 r = mat2(0.8, -0.6, 0.6, 0.8) * g;
        vec3 sand = texture2D(tSand, g / 240.0).rgb * vec3(1.5, 1.38, 1.12), dirt = texture2D(tDirt, r / 300.0).rgb * vec3(1.1, 1.0, 0.86);
        vec3 raw = vec3(0.3), grass = vec3(0.0);
        if (soil.y < 0.5) {
          raw = mix(texture2D(tGrass, g / 330.0).rgb * 1.5, texture2D(tTurf, r / 250.0).rgb, 0.35 + 0.45 * big);
          grass = raw * mix(mix(vec3(0.52, 0.8, 0.36), vec3(0.86, 1.0, 0.52), big), mix(vec3(0.72, 0.86, 0.5), vec3(1.12, 1.02, 0.66), big), soil.x);
        } else grass = sand * mix(vec3(0.94, 0.84, 0.68), vec3(1.08, 0.98, 0.82), big);
        if (soil.w > 0.5) grass = mix(dirt * vec3(0.62, 0.56, 0.5), raw * vec3(0.55, 0.52, 0.36), smoothstep(0.55, 0.8, big) * 0.6);
        vec4 k = smoothstep(vec4(0.0), vec4(1.0), c + (fine - 0.5) * 0.5 * c * (1.0 - c) * 4.0);
        vec3 col = grass;
        col = mix(col, texture2D(tRock, r / 420.0).rgb, k.b);
        col = mix(col, dirt * mix(vec3(1.0), vec3(0.7, 0.64, 0.58), soil.w), k.r);
        col = mix(col, sand, k.g);
        col *= 1.0 - 0.5 * k.a;
        if (soil.z > 0.5) { float lum = dot(raw, vec3(0.333)), lie = 1.0 - 0.75 * max(k.r, k.b) - 0.35 * k.g; col = mix(col, vec3(0.8, 0.85, 0.92) * (0.82 + lum * 0.35 + (big - 0.5) * 0.14), smoothstep(0.25, 0.6, lie + (fine - 0.5) * 0.5 + (n2(g / 3.1) - 0.5) * 0.3)); }
        col *= mix(1.0, 0.55, smoothstep(-2.0, -7.5, vAt.y)); // wet at the water's edge
        float lum = dot(col, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(col, tone * (0.25 + lum * 2.3), warm * (1.0 - 0.7 * soil.z));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), grey);`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        vec3 bump = texture2D(tTurfN, (mat2(0.8, -0.6, 0.6, 0.8) * vAt.xz) / 250.0).xyz * 2.0 - 1.0;
        normal = normalize(normal + (viewMatrix * vec4(bump.x, 0.0, -bump.y, 0.0)).xyz * 0.75);`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
function waterStuff() {
  return (maps) => {
    const m = new THREE.MeshStandardMaterial({ color: "#2f6470", roughness: 0.36, transparent: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni, { high: { value: maps.high } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", /* glsl */ `#include <common>
        varying vec3 vAt; uniform sampler2D high; uniform float time; uniform vec3 glow;
        ${NOISE}
        uniform sampler2D tRipple;
        // Three sheets of ripples, each going its own way: slope across, slope along, height.
        vec3 swell(vec2 p) { return ((texture2D(tRipple, p / 520.0 + vec2(time * 0.021, time * 0.008)).rgb - 0.5) * vec3(0.6, 0.6, 1.0) + (texture2D(tRipple, p.yx / 217.0 - vec2(time * 0.036, -time * 0.02)).grb - 0.5) * vec3(0.9, 0.9, 0.7) + (texture2D(tRipple, p / 96.0 + vec2(-time * 0.06, time * 0.07)).rgb - 0.5) * vec3(0.5, 0.5, 0.3)); }`)
        .replace("#include <color_fragment>", /* glsl */ `
          vec2 q = ${where};
          float deep = ${WATER.toFixed(1)} - texture2D(high, clamp(q, 0.002, 0.998)).r;
          float edge = smoothstep(5.0, 0.4, deep + (n2(vAt.xz / 11.0 + time * 0.25) - 0.5) * 3.4 + sin(time * 1.1 + n2(vAt.xz / 60.0) * 9.0) * 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.7, 0.8, smoothstep(1.0, 20.0, deep)), vec3(0.82, 0.88, 0.86), edge * 0.75);
          diffuseColor.a = clamp(smoothstep(-0.4, 9.0, deep) * 0.5 + 0.45 + edge * 0.3, 0.0, 0.97) * smoothstep(-0.8, 0.6, deep);`)
        .replace("#include <normal_fragment_maps>", /* glsl */ `
          { vec3 w = swell(vAt.xz); normal = normalize((viewMatrix * vec4(normalize(vec3(-w.x * 1.35, 1.0, -w.y * 1.35)), 0.0)).xyz); }`)
        .replace("#include <opaque_fragment>", /* glsl */ `
          float slant = pow(1.0 - max(0.0, dot(normalize(vViewPosition), normal)), 3.0);
          outgoingLight += glow * (0.06 + slant * 0.9) * 0.75;
          #include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), m);
    mesh.position.y = WATER;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    return mesh;
  };
}
// A box whose picture keeps its scale, whatever the box's.
function block(x, y, z, at, turn, grain) {
  const g = new THREE.BoxGeometry(x, y, z), uv = g.attributes.uv, sizes = [[z, y], [z, y], [x, z], [x, z], [x, y], [x, y]];
  for (let i = 0; i < 24; i++) { const [a, b] = sizes[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * a) / grain, (uv.getY(i) * b) / grain); }
  g.rotateY(turn);
  g.translate(...at);
  return g;
}
function walls(land, castle) {
  const parts = [], high = castle ? 36 : 9, thick = castle ? 13 : 7;
  for (const g of land.patches) {
    if (g.kind !== "wall") continue;
    const tower = (x, y) => { const h = land.high(x, y), t = 24; parts.push(block(t, high * 1.75, t, [x, h + high * 0.72, y], 0, 34)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) parts.push(block(6.4, 7, 6.4, [x + a * 9.6, h + high * 1.6 + 3, y + b * 9.6], 0, 34)); };
    g.p.forEach((p, i) => {
      if (castle) tower(...p);
      const q = g.p[i + 1];
      if (!q) return;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(long / 22)), turn = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, h = land.high(x, y), wob = castle ? 0 : (roll(k, i, 5) - 0.5) * 2.4;
        parts.push(block(long / n + 1, high + 14 + wob, thick, [x, h + high / 2 - 7 + wob / 2, y], turn, 34));
        if (castle) for (const s of [-0.25, 0.25]) { const a = s * (long / n); parts.push(block(long / n / 3.4, 7, 3.4, [x + Math.cos(turn) * a + Math.sin(turn) * 4.6, h + high + 3, y - Math.sin(turn) * a + Math.cos(turn) * 4.6], turn, 34), block(long / n / 3.4, 7, 3.4, [x + Math.cos(turn) * a - Math.sin(turn) * 4.6, h + high + 3, y - Math.sin(turn) * a - Math.cos(turn) * 4.6], turn, 34)); }
      }
      if (castle) for (let k = 1, m = Math.floor(long / 130); k <= m; k++) tower(p[0] + ((q[0] - p[0]) * k) / (m + 1), p[1] + ((q[1] - p[1]) * k) / (m + 1));
    });
  }
  return parts.length ? solid(mergeGeometries(parts), new THREE.MeshLambertMaterial({ map: tex.wall, color: "#efe3cb" })) : null;
}
// Walls and roofs: paler than their photographs, snowed on, or in a film without colour.
const solid = (geo, mat, pale = 0) => { mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float grey; uniform vec4 soil;").replace("#include <map_fragment>", `#include <map_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * mix(vec3(1.25, 1.1, 0.95), vec3(1.0), grey), max(grey, ${pale.toFixed(2)}));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.92), soil.z * 0.92 * smoothstep(0.35, 0.75, dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))));`); }; mat.customProgramCacheKey = () => `solid ${pale}`; const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
function houses(land) {
  const list = housesOf(land), body = [], top = [];
  if (!list.length) return [];
  for (const t of list) {
    const w = t.size, d = t.size * (0.68 + t.sort * 0.2), h = 13 + t.sort * 15, r = w * 0.3;
    body.push(block(w, h + 10, d, [t.x, t.h + h / 2 - 5, t.y], t.turn, 30));
    // The gable: a wedge, closed at both ends.
    const a = [-w / 2 - 2, 0, -d / 2 - 2.6], P = [], U = [], v = (x, y, z, s, q) => { P.push(x, y, z); U.push(s, q); }, [X, Z] = [-a[0], -a[2]], slope = Math.hypot(r, Z) / 26, run = (2 * X) / 26;
    v(-X, 0, Z, 0, 0); v(X, 0, Z, run, 0); v(X, r, 0, run, slope); v(-X, 0, Z, 0, 0); v(X, r, 0, run, slope); v(-X, r, 0, 0, slope);
    v(X, 0, -Z, 0, 0); v(-X, 0, -Z, run, 0); v(-X, r, 0, run, slope); v(X, 0, -Z, 0, 0); v(-X, r, 0, run, slope); v(X, r, 0, 0, slope);
    v(X, 0, Z, 0, 0); v(X, 0, -Z, 0.4, 0); v(X, r, 0, 0.2, 0.3); v(-X, 0, -Z, 0, 0); v(-X, 0, Z, 0.4, 0); v(-X, r, 0, 0.2, 0.3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    g.computeVertexNormals();
    g.rotateY(t.turn);
    g.translate(t.x, t.h + h, t.y);
    top.push(g);
  }
  return [solid(mergeGeometries(body), new THREE.MeshLambertMaterial({ map: tex.plaster, color: "#fff1d8" })), solid(mergeGeometries(top), new THREE.MeshLambertMaterial({ map: tex.roof, color: "#e4dcd2" }), 0.62)];
}
let green;
const still = (geo, list, big, leaves = true, shadow = leaves) => {
  const g = geo.clone(), hues = new Float32Array(list.length * 3), life = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, (leaves ? (green ??= figureStuff(true)) : (cloth ??= figureStuff())), list.length);
  list.forEach((t, i) => { spare.position.set(t.x, t.h - 1, t.y); spare.rotation.set(0, t.turn, 0); spare.scale.setScalar(big * t.size); spare.updateMatrix(); m.setMatrixAt(i, spare.matrix); life[i * 4] = t.sort; });
  g.setAttribute("hue", new THREE.InstancedBufferAttribute(hues, 3));
  g.setAttribute("life", new THREE.InstancedBufferAttribute(life, 4));
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
};
function chain(land) {
  const list = [];
  for (const g of land.patches) if (g.kind === "chain") for (let i = 1; i < g.p.length; i++) { const [a, b] = [g.p[i - 1], g.p[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 9)); for (let k = 0; k < n; k++) list.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, -Math.atan2(b[1] - a[1], b[0] - a[0]), k]); }
  if (!list.length) return null;
  const parts = list.flatMap(([x, y, turn, k]) => { const l = new THREE.TorusGeometry(4.6, 1.35, 5, 10); l.scale(1.35, 0.85, 1); if (k % 2) l.rotateX(Math.PI / 2); l.rotateY(turn); l.translate(x, WATER + 3.4, y); if (k % 5) return [l]; const f = new THREE.CylinderGeometry(4, 4, 17, 9); f.rotateX(Math.PI / 2); f.rotateY(turn); f.translate(x, WATER + 1, y); return [l, f]; });
  return solid(mergeGeometries(parts), new THREE.MeshLambertMaterial({ color: "#4b3d30" }));
}
// Trees stand wherever nobody is going to: they are planted again when a unit is moved.
function plant(made, s) {
  const stands = [...s.units.map((u) => [u.x * FW, u.y * FH, u.w * 800 + 50]), ...s.phases.flatMap((p) => p.moves.map((m) => [m.x * FW, m.y * FH, (s.units.find((u) => u.id === m.unit)?.w ?? 0.1) * 800 + 50]))], key = JSON.stringify(stands);
  if (made.planted === key) return;
  made.planted = key;
  for (const m of made.trees) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); }
  const kinds = [[], [], [], []], near = (t) => t.x > -90 && t.x < FW + 90 && t.y > -90 && t.y < FH + 90;
  for (const t of treesOf(made.land, (x, y) => stands.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r), s.soil === "desert")) kinds[(t.sort > 0.72 ? 1 : 0) + (near(t) ? 0 : 2)].push(t);
  made.trees = kinds.flatMap((k, i) => (k.length ? [still(pool(i % 2 ? "pine" : "oak", i % 2 ? figures.pine : figures.oak).geo, k, i % 2 ? 42 : 46, true, i < 2)] : []));
  if (made.trees.length) made.group.add(...made.trees);
}
function build(s) {
  const key = JSON.stringify([s.ground.map((g) => [g.kind, g.points]), s.dress === "shields", s.soil]), had = lands.get(key);
  if (had) { lands.delete(key); lands.set(key, had); plant(had, s); return had; }
  const land = landOf(s.ground), maps = coverMap(land), group = new THREE.Group(), stones = [], tufts = [];
  for (let i = 0; i < 5200; i++) {
    const x = -160 + roll(i, 81) * (FW + 320), y = -160 + roll(i, 82) * (FH + 320), h = land.high(x, y);
    if (h < 0.5 || land.patches.some((g) => (g.kind === "road" || g.kind === "town" || g.kind === "sea" || g.kind === "river") && away(g, x, y, 30) < (g.kind === "town" ? 4 : 16))) continue;
    const t = { x, y, h: h + 0.6, size: 0.6 + roll(i, 83) * 0.8, turn: roll(i, 84) * 6.28, sort: roll(i, 85) };
    if (roll(i, 86) < 0.03) stones.push({ ...t, h }); else if (roll(i, 87) < { grass: 0.8, dry: 0.8, desert: 0.1, snow: 0.22, mud: 0.3 }[s.soil]) tufts.push(t);
  }
  const wet = land.patches.some((g) => ["river", "sea", "marsh", "island"].includes(g.kind));
  for (const m of [groundMesh(land, maps), wet && sea(maps), walls(land, s.dress === "shields"), ...houses(land), stones.length && still(figures.stone(), stones, 11), tufts.length && still(figures.tuft(), tufts, 7.5, false), chain(land)]) if (m) group.add(m);
  const made = { group, land, trees: [], planted: "", water: group.children.find((m) => m.renderOrder === 1), free: () => { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== green && o.material !== cloth) o.material.dispose(); }); maps.cover.dispose(); maps.high.dispose(); } };
  lands.set(key, made);
  if (lands.size > 6) { const [old, l] = lands.entries().next().value; l.free(); lands.delete(old); }
  scene.add(group);
  plant(made, s);
  return made;
}

const plainly = (c, grey) => { if (grey) { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; c.setRGB(l, l, l); } return c; };
const mixed = (a, b, u) => c3(a).lerp(c3(b), u);
// Draws a moment onto `to`. `px` is how many real pixels one of the video's is.
export function draw(to, s, seconds, view, { W, H, colors, tone, warm, grey = false, px = 1 }) {
  const world = build(s), { land } = world, t = view.tilt, hour = lightAt(s, seconds), [a, b] = [HOURS[hour.from], HOURS[hour.to]], at = (k) => (typeof a[k] === "string" ? plainly(mixed(a[k], b[k], hour.u), grey) : a[k] + (b[k] - a[k]) * hour.u);
  for (const l of lands.values()) l.group.visible = l === world;
  uni.time.value = seconds;
  uni.tone.value.set(tone);
  uni.warm.value = warm;
  uni.grey.value = grey ? 1 : 0;
  uni.soil.value.set(...["dry", "desert", "snow", "mud"].map((k) => (s.soil === k ? 1 : 0)));
  const look = [(t.cx - view.x) / view.k, (t.cy - view.y) / view.k], pitch = (t.pitch * Math.PI) / 180, far = t.far / view.k;
  camera.fov = (2 * Math.atan(H / 2 / t.far) * 180) / Math.PI;
  camera.near = far * 0.25;
  camera.far = far * 4 + 1200;
  camera.setViewOffset(W, H, W / 2 - t.cx, H / 2 - t.cy, W, H);
  camera.aspect = W / H;
  camera.position.set(look[0], far * Math.sin(pitch), look[1] + far * Math.cos(pitch));
  camera.lookAt(look[0], 0, look[1]);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // Light.
  const dir = new THREE.Vector3(...a.at).lerp(new THREE.Vector3(...b.at), hour.u).normalize(), reach = Math.min(1500, (Math.max(W, H) / view.k) * 0.72 + 90);
  sun.color.copy(at("sun")); sun.intensity = at("power");
  sun.target.position.set(look[0], 0, look[1] - reach * 0.12);
  sun.position.copy(sun.target.position).addScaledVector(dir, 2200);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 200, far: 4200 });
  sun.shadow.camera.updateProjectionMatrix();
  sky.color.copy(at("sky")); sky.groundColor.copy(at("floor")); sky.intensity = at("fill");
  scene.fog.color.copy(at("haze")); scene.background.copy(scene.fog.color);
  scene.fog.near = far * 1.12; scene.fog.far = far * 2.5 + 500;
  uni.glow.value.copy(at("glow"));
  if (world.water) world.water.material.color.copy(at("water"));
  gl.toneMappingExposure = at("light");
  // Everybody.
  const crowd = crowdOf(s, W, H), { all, now } = everybody(s, seconds, crowd), hues = colors.map((c) => { const h = {}, x = c3(c); x.getHSL(h, THREE.SRGBColorSpace); return x.setHSL(h.h, h.s * 0.94, Math.min(0.6, Math.max(0.31, h.l * 1.06)), THREE.SRGBColorSpace); }), by = new Map();
  for (const o of all) { const key = o.part === "ship" ? `ship ${o.vessel}` : o.part === "foot" ? `foot ${s.dress} ${o.side % 2}` : ["flag", "tank", "plane"].includes(o.part) ? o.part : `${o.part} ${s.dress}`; if (!by.has(key)) by.set(key, []); by.get(key).push(o); }
  const make = { foot: (d, w) => figures.footman(d, Number(w)), horse: figures.horseman, gun: figures.gun, ship: figures.ship, flag: figures.flag, tank: figures.tank, boat: figures.boat, plane: figures.plane };
  for (const key of by.keys()) if (!pools.has(key)) { const [part, ...rest] = key.split(" "); pool(key, () => make[part](...rest)); }
  for (const [key, p] of pools) fill(p, by.get(key) ?? [], hues);
  const { on, back } = focusAt(s, seconds), dims = new Map(now.map((n) => [n.unit.id, back > 0 && !on.has(n.unit.id) ? back * 0.75 : 0]));
  paintGround(now, all, hues, land, dims, crowd);
  puff(puffsAt(s, seconds, now, crowd), 0.35 + 0.65 * Math.min(1, at("power") / 3) * at("light"), grey);
  // One canvas serves every size: it only ever grows.
  const w = Math.max(2, Math.round(W * px)), h = Math.max(2, Math.round(H * px)), c = gl.domElement;
  if (c.width < w || c.height < h) gl.setSize(Math.max(c.width, w), Math.max(c.height, h), false);
  gl.setViewport(0, 0, w, h);
  gl.setScissor(0, 0, w, h);
  gl.setScissorTest(true);
  gl.render(scene, camera);
  if (to.canvas.width !== w || to.canvas.height !== h) { to.canvas.width = w; to.canvas.height = h; }
  to.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h);
}
