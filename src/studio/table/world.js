// The table in depth. One picture is many quick ones added together, each with
// the lamp, the sky and the lens moved a hair: that is what makes the shadows
// soft and the corners dark. The printed looks take the light found this way
// and ink it. Nothing here decides anything; acts.ts says where it all is.
import * as THREE from "three";
import { beadShape, blockShape, chartShape, coinShape, groundShape, ownShape, paint, WHITE, personShape, pieceShape, plankShape, propShape } from "./shapes.js";
import { GROUND, LAND, SEA } from "./history.ts";
import { FOV } from "./acts.ts";
import { looks } from "./looks.ts";
import { sheetFor } from "./sheets.js";

let gl, scene, mirror, camera, sun, sky, amb, floor, paints, light, flat, info, quad, screen, passes, targets = {}, room, coins, blocks, coinsLow, blocksLow, beads, beadsLow, pool = [], sheets = new Map(), skins = new Map();
const COINS = 360, SAMPLES = 16, DUST = { wake: "#FFFFFF", track: "#C2342C", dust: "#D8C39C", smoke: "#F4F2EE" };
const HASH = `float h3(ivec3 p){ uint h = uint(p.x)*374761393u ^ uint(p.y)*668265263u ^ uint(p.z)*2246822519u; h = (h ^ (h >> 13u))*1274126177u; return float((h ^ (h >> 16u)) & 0xffffffu)/16777215.0; }
float vn(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); ivec3 q=ivec3(i); return mix(mix(mix(h3(q),h3(q+ivec3(1,0,0)),f.x),mix(h3(q+ivec3(0,1,0)),h3(q+ivec3(1,1,0)),f.x),f.y),mix(mix(h3(q+ivec3(0,0,1)),h3(q+ivec3(1,0,1)),f.x),mix(h3(q+ivec3(0,1,1)),h3(q+ivec3(1,1,1)),f.x),f.y),f.z); }`;
const uni = { uRough: { value: 0.4 }, uMetal: { value: 0.5 }, uLumps: { value: 0 }, uWood: { value: 0 }, uBoil: { value: 0 }, uFull: { value: 1 }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() }, uTable: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uMirror: { value: 0 }, uLit: { value: 1 }, uFar: { value: 1 }, uFade: { value: 0 }, uTile: { value: 0 } }, uClear = { value: 0 }; // 1: only what stands there, on nothing

// Paint that knows what it is painted on: wood grain, thumb marks, crumbs, metal, glass.
function dress(m, plain) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 finish; varying vec2 vFinish; varying vec3 vRaw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = finish; vRaw = position;\n#ifdef USE_INSTANCING\nvRaw = (instanceMatrix * vec4(position, 1.0)).xyz;\n#endif");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vFinish; varying vec3 vRaw; uniform float uRough, uMetal, uLumps, uWood, uBoil; ${HASH}
      float hills(vec3 p){ float a = 0.0; if (vFinish.y > 0.02) a += vFinish.y * (0.5*vn(p*26.0) + 0.35*vn(p*58.0)); if (uLumps > 0.0) a += uLumps * (2.1*vn(p*3.6+uBoil) + 1.0*vn(p*8.5+uBoil*2.0) + 0.05*smoothstep(0.55, 0.75, vn(p*2.1+7.0))*sin(length(fract(p*1.3)-0.5)*150.0)); return a; }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if (vFinish.y > 0.02 || uLumps > 0.0) { vec3 px = dFdx(vRaw), py = dFdy(vRaw); float fine = max(length(px), length(py)); float keep = clamp(1.6 - fine*34.0, 0.0, 1.0), e = 0.012;
        float h0 = hills(vRaw); vec3 g = vec3(hills(vRaw+vec3(e,0,0))-h0, hills(vRaw+vec3(0,e,0))-h0, hills(vRaw+vec3(0,0,e))-h0) / e;
        vec3 gv = (viewMatrix * vec4(g, 0.0)).xyz; normal = normalize(normal - 0.022 * keep * (gv - dot(gv, normal)*normal)); }`)
      .replace("#include <roughnessmap_fragment>", "float dull = step(0.06, vFinish.x) * step(vFinish.x, 0.2); float roughnessFactor = roughness; roughnessFactor = 0.4 * dull + mix(uRough + vFinish.y*0.25, vFinish.x > 0.75 ? 0.26 : 0.12, step(0.25, vFinish.x)*(1.0-uLumps));")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness; metalnessFactor = step(0.75, vFinish.x)*(1.0-uLumps)*uMetal;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + uWood*0.16*(vn(vec3(vRaw.x*18.0,vRaw.y*1.6,vRaw.z*18.0))-0.5) + vFinish.y*0.22*(vn(vRaw*30.0)-0.5);")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - 0.85 * dull;\n#endif")
      .replace("#include <lights_fragment_maps>", plain ? "" : THREE.ShaderChunk.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "")); // the sky lamps already do this, with shadows
  };
  m.customProgramCacheKey = () => (plain ? "table-light" : "table-paint");
  return m;
}
const ROOM = `uniform vec3 uTop, uLow, uFloor; uniform float uTable; uniform vec2 uSize;
vec3 roomAt(){ vec2 q = gl_FragCoord.xy / uSize; vec3 c = mix(uLow, uTop, smoothstep(0.0, 1.0, q.y)); vec2 d = q - vec2(0.5, 0.52); return c * (1.06 - 0.42 * dot(d, d)); }`;
function ground(white) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRaw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRaw = (modelMatrix * vec4(position, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRaw; uniform float uFull, uMirror, uFar, uLit, uFade, uTile; ${ROOM} ${HASH}`)
      .replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;", `float got = clamp((reflectedLight.directDiffuse.g + reflectedLight.indirectDiffuse.g) / uFull, 0.0, 1.0); float away = length(vRaw.xz);
      ${white ? "vec3 outgoingLight = vec3(got);" : `vec3 base = mix(roomAt(), uFloor, uTable); if (uTile > 0.5) { float g = 0.55*vn(vec3(vRaw.xz*0.7, 1.0)) + 0.45*vn(vec3(vRaw.xz*3.1, 4.0)); base *= 0.9 + 0.2*g; } if (uFade > 0.0) base = mix(base, roomAt(), smoothstep(uFade*0.35, uFade, away));
      if (uMirror > 0.0) { float pool = exp(-dot(vRaw.xz, vRaw.xz) * 0.028); base = mix(roomAt(), uFloor * (0.12 + 2.5 * pool), smoothstep(1.0, 0.45, away / uFar)); base *= 0.9 + 0.2 * vn(vec3(vRaw.x*0.6, vRaw.z*9.0, 0.0)); diffuseColor.a = 1.0 - uMirror * smoothstep(9.0, 1.0, away); }
      vec3 outgoingLight = base * mix(vec3(0.16, 0.2, 0.26) * 0.9 + 0.12, vec3(1.0), got);`}`);
  };
  m.customProgramCacheKey = () => (white ? "table-ground-white" : "table-ground");
  return m;
}
const full = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader, depthTest: false, depthWrite: false, ...more });

const PRINT = `varying vec2 vUv; uniform float uClear; uniform sampler2D tLight, tFlat, tInfo, tSheet; uniform vec2 uPx, uShift; uniform float uKind, uTall, uSeed; uniform vec3 uInk, uAccent; ${HASH}
float lum(vec3 c){ return dot(c, vec3(0.2627, 0.678, 0.0593)); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float dots(vec2 p, float cell, float a, float dark){ float c = cos(a), s = sin(a); vec2 q = mat2(c, -s, s, c)*p/cell; q = fract(q) - 0.5; float r = sqrt(clamp(dark, 0.0, 1.0)/3.1416)*1.12; float w = 0.7/cell; return 1.0 - smoothstep(r - w, r + w, length(q)); }
float edge(vec2 uv, float r, out float outer){ vec4 a = texture2D(tInfo, uv); vec3 fa = texture2D(tFlat, uv).rgb; float e = 0.0; outer = 0.0;
  for (int i = 0; i < 8; i++) { float k = float(i)*0.7854; vec2 o = vec2(cos(k), sin(k))*r*uPx; vec4 b = texture2D(tInfo, uv + o); vec3 fb = texture2D(tFlat, uv + o).rgb;
    float id = step(0.002, abs(a.z - b.z)); outer = max(outer, id); float n = smoothstep(0.55, 0.9, length(a.xy - b.xy)); float p = smoothstep(0.16, 0.3, length(sqrt(fa) - sqrt(fb)))*smoothstep(0.04, 0.09, min(lum(fa), lum(fb))); e = max(e, max(id, max(n, p))); }
  return e; }
void main(){
  vec2 uv = vUv, p = vec2(vUv.x*uTall*uPx.y/uPx.x, vUv.y*uTall) + uShift; vec4 it = texture2D(tInfo, uv); float me = step(0.0005, it.z), L = texture2D(tLight, uv).g; vec3 paint = texture2D(tFlat, uv).rgb, sheet = texture2D(tSheet, uv).rgb, c; float cover = 0.0;
  float unit = 1.0; float o1, o2; vec2 one = uPx;
  if (uKind < 0.5) { // comic
    float in1 = edge(uv, 1.5*uTall_px, o1); edge(uv, 3.4*uTall_px, o2);
    vec3 full = srgb(paint); full = mix(vec3(lum(full)), full, 1.22); full = min(full*1.1, 1.0);
    float shade = smoothstep(0.60, 0.56, L), half1 = smoothstep(0.86, 0.6, L);
    vec3 dark = full*vec3(0.62, 0.52, 0.66);
    vec3 thing = mix(full, dark, max(shade, dots(p, 9.0, 0.785, half1*0.75)));
    thing = mix(thing, min(full*1.25 + 0.12, 1.0), smoothstep(0.985, 1.0, L)*0.0);
    vec3 under = srgb(sheet); float fall = smoothstep(0.93, 0.45, L); under = mix(under, under*vec3(0.78, 0.42, 0.25), max(smoothstep(0.5, 0.46, L), dots(p, 10.0, 0.785, fall*0.9)));
    c = mix(under, thing, me); c = mix(c, uInk, max(o2, in1*me)); cover = max(me, o2);
  } else if (uKind < 1.5) { // engraved
    float in1 = edge(uv, 1.1*uTall_px, o1); edge(uv, 2.0*uTall_px, o2);
    float t = pow(lum(paint), 0.42)*1.12*mix(0.2, 1.0, smoothstep(0.08, 1.0, L)); if (me < 0.5) t = mix(0.42, 1.0, smoothstep(0.3, 0.93, L));
    float k = 1.0 - clamp(t, 0.0, 1.0), bend = me*(it.y*15.0 + it.x*7.0) + 1.6*sin(p.x*0.012) ; float gap = 5.2;
    float w = k*1.02 + 0.03*me, y1 = abs(fract((p.y + bend)/gap) - 0.5)*2.0, aa = 0.32; float a1 = 1.0 - smoothstep(w - aa, w + aa*0.6, y1); if (me < 0.5) a1 *= step(0.045, k);
    float k2 = clamp((k - 0.5)*1.7, 0.0, 0.8), y2 = abs(fract((p.x*0.82 + p.y*0.57 - bend*0.6)/gap) - 0.5)*2.0, a2 = (1.0 - smoothstep(k2 - aa, k2 + aa, y2))*step(0.02, k2);
    vec3 ink = mix(uInk, uAccent, step(0.75, it.w)); float all = max(max(a1, a2), max(o2, in1*me*0.9));
    vec3 paper = srgb(sheet); if (me > 0.5) paper = mix(paper, vec3(0.925, 0.945, 0.875), 0.92);
    c = mix(paper, ink, all*0.94); cover = max(me, o2);
  } else { // cut and pasted
    float ring = 0.0, drop = 0.0; float rag = 8.5 + 5.0*(vn(vec3(p*0.022, uSeed)) - 0.5) + 2.0*(vn(vec3(p*0.11, uSeed)) - 0.5);
    for (int i = 0; i < 20; i++) { float k = float(i)*0.31416; vec2 o = vec2(cos(k), sin(k))*uTall_px*uPx; ring = max(ring, max(step(0.0005, texture2D(tInfo, uv + o*rag).z), step(0.0005, texture2D(tInfo, uv + o*rag*0.5).z))); for (int j = 0; j < 3; j++) drop += step(0.0005, texture2D(tInfo, uv + vec2(-9.0, 13.0)*uTall_px*uPx + o*(6.0 + float(j)*7.0)).z)/60.0; }
    float in1 = edge(uv, 1.0*uTall_px, o1);
    float t = pow(lum(paint), 0.45)*1.12*mix(0.22, 1.05, smoothstep(0.1, 0.98, L)); vec3 bw = mix(vec3(0.97, 0.955, 0.9), vec3(0.1, 0.09, 0.085), dots(p, 6.2, 0.6, 1.02 - clamp(t*1.05, 0.0, 1.0)));
    vec3 full = srgb(paint*mix(0.24, 1.12, smoothstep(0.05, 1.0, L))); full = mix(vec3(lum(full)), full, 1.12); float g = vn(vec3(p*0.55, 3.0)) - 0.5; vec3 col = full + 0.07*g - 0.12*(dots(p, 5.0, 0.26, 0.42 - 0.35*lum(full)));
    col = mix(col, vec3(0.93, 0.87, 0.74), 0.07);
    vec3 thing = mix(bw, col, step(0.25, it.w)); thing = mix(thing, vec3(0.1, 0.09, 0.08), in1*me*0.42*(1.0-o1) + o1*me*0.2);
    vec3 under = srgb(sheet)*(1.0 - 0.5*smoothstep(0.0, 1.0, drop)*(1.0 - ring)); vec3 white = vec3(0.985, 0.97, 0.925)*(0.96 + 0.05*vn(vec3(p*0.4, 9.0)));
    c = mix(mix(under, white, ring), thing, me); cover = max(me, ring);
  }
  float a = mix(1.0, cover, uClear); gl_FragColor = vec4(c*a, a);
}`;

export async function wake() {
  if (gl) return;
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 16;
  const made = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  if (!made.capabilities.isWebGL2 || !(made.extensions.has("EXT_color_buffer_float") || made.extensions.has("EXT_color_buffer_half_float"))) { made.dispose(); throw new Error("This browser cannot add light up"); }
  Object.assign(made.shadowMap, { enabled: true, type: THREE.PCFShadowMap, autoUpdate: false });
  made.toneMapping = THREE.NoToneMapping; made.outputColorSpace = THREE.LinearSRGBColorSpace; made.setPixelRatio(1); made.autoClear = false;
  scene = new THREE.Scene(); mirror = new THREE.Group(); mirror.scale.y = -1; camera = new THREE.PerspectiveCamera(27, 1, 1, 200);
  const lamp = (size, soft) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0012; l.shadow.normalBias = 0.025; l.shadow.radius = soft; scene.add(l, l.target); return l; };
  sun = lamp(1024, 2); sky = lamp(512, 4); amb = new THREE.AmbientLight(0xffffff, 0.3); scene.add(amb, mirror);
  // What shines is lit by three soft boxes that nobody sees.
  const set = new THREE.Scene(), glow = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); set.add(m); };
  set.background = new THREE.Color(0.22, 0.24, 0.27); glow(-7, 6, 4, 5, 6, 9); glow(7, 4, 2, 2, 7, 4); glow(0, 9, -3, 9, 3, 5); glow(0, -8, 0, 20, 20, 0.12);
  const pm = new THREE.PMREMGenerator(made); room = pm.fromScene(set, 0.03).texture; pm.dispose();
  paints = dress(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.18, envMap: room }));
  light = dress(new THREE.MeshLambertMaterial({ color: 0xffffff }), true); flat = new THREE.MeshBasicMaterial({ vertexColors: true });
  info = new THREE.ShaderMaterial({ uniforms: { id: { value: 0 }, tag: { value: 0 } }, vertexShader: "varying vec3 vN; void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\np = instanceMatrix*p; n = mat3(instanceMatrix)*(n/vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2])));\n#endif\nvN = normalize(normalMatrix*n); gl_Position = projectionMatrix*modelViewMatrix*p; }", fragmentShader: "varying vec3 vN; uniform float id, tag; void main(){ gl_FragColor = vec4(normalize(vN).xy, id, tag); }" });
  const plane = new THREE.PlaneGeometry(90, 90); plane.rotateX(-Math.PI / 2);
  floor = new THREE.Mesh(plane, null); floor.receiveShadow = true; floor.userData = { colour: ground(false), white: ground(true), ground: true }; floor.renderOrder = 5; scene.add(floor);
  const many = (g) => { const m = new THREE.InstancedMesh(g, paints, COINS); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); return m; };
  coins = many(coinShape()); blocks = many(blockShape()); coinsLow = many(coinShape()); blocksLow = many(blockShape()); beads = many(beadShape()); beadsLow = many(beadShape()); scene.add(coins, blocks, beads); mirror.add(coinsLow, blocksLow, beadsLow);
  coins.userData = { id: 0.93, tag: 0.5 }; blocks.userData = { id: 0.95, tag: 0.5 }; beads.userData = { id: 0.97, tag: 0.5 };
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; screen = new THREE.Scene(); screen.add(quad);
  const T = () => ({ value: null });
  passes = {
    room: full(`${ROOM} void main(){ gl_FragColor = vec4(roomAt(), 1.0); }`, uni),
    add: full("varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = texture2D(t, vUv)*k; }", { t: T(), k: { value: 1 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true }),
    // Bright paint keeps its colour: only what is brighter than paper is held back.
    show: full(`varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uGlow, uGrain, uClear; ${HASH} vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
      void main(){ vec4 at = texture2D(t, vUv); float a = mix(1.0, clamp(at.a, 0.0, 1.0), uClear); vec3 c = at.rgb / max(a, 0.001); vec3 g = vec3(0.0); if (uGlow > 0.0) { for (int i = 0; i < 12; i++) { float a = float(i)*2.4, r = 5.0 + float(i)*3.4; g += max(texture2D(t, vUv + vec2(cos(a), sin(a))*r*uPx).rgb - 0.9, 0.0)/12.0; } c += min(g, 1.0)*uGlow; }
        float p = max(c.r, max(c.g, c.b)); if (p > 0.76) { float d = 0.24, q = 1.0 - d*d/(p + d - 0.76); c *= q/p; c = mix(c, vec3(q), (1.0 - 1.0/(0.15*(p - q) + 1.0))); }
        vec3 s = srgb(c); s += (h3(ivec3(gl_FragCoord.xy, 7)) - 0.5)*uGrain; gl_FragColor = vec4(clamp(s, 0.0, 1.0)*a, a); }`, { t: T(), uClear, uPx: { value: new THREE.Vector2() }, uGlow: { value: 0 }, uGrain: { value: 0.012 } }),
    print: full(PRINT.replace("uniform vec2 uPx, uShift;", "uniform vec2 uPx, uShift; uniform float uTall_px;"), { uClear, tLight: T(), tFlat: T(), tInfo: T(), tSheet: T(), uPx: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uTall_px: { value: 1 }, uKind: { value: 0 }, uTall: { value: 1080 }, uSeed: { value: 0 }, uInk: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() } }),
    plain: full("varying vec2 vUv; uniform sampler2D t; uniform float uClear; void main(){ vec4 c = texture2D(t, vUv); gl_FragColor = vec4(c.rgb, mix(1.0, c.a, uClear)); }", { t: T(), uClear }),
  };
  gl = made;
}
// The pictures on things made from photos: each has a coat of its own for the lit
// and for the printed looks. `photo` is a canvas, or null when there is none.
export const photos = new Map();
const plain = (color) => { const c = document.createElement("canvas"); c.width = 4; c.height = 96; const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 4, 94); g.fillStyle = "#FFFFFF"; g.fillRect(0, 94, 4, 2); return c; };
function skinOf(o) {
  const photo = photos.get(o.mediaUrl) ?? null, key = photo ? o.mediaUrl : o.color; let k = skins.get(key);
  if (k) skins.delete(key);
  else {
    const map = new THREE.CanvasTexture(photo ?? plain(o.color)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
    k = { map, lit: dress(new THREE.MeshPhysicalMaterial({ vertexColors: true, map, roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.18, envMap: room })), flat: new THREE.MeshBasicMaterial({ vertexColors: true, map }) };
    if (skins.size > 14) { const [old, first] = skins.entries().next().value; first.map.dispose(); first.lit.dispose(); first.flat.dispose(); skins.delete(old); }
  }
  k.lit.clearcoat = paints.clearcoat; k.lit.envMapIntensity = paints.envMapIntensity; skins.set(key, k); return k;
}
// A photo made ready: the paint runs on past its edge, so that no dark line shows, and there is white under it for the sawn sides.
export function readyPhoto(img, brighten) {
  const k = Math.min(1, 1100 / Math.max(img.width, img.height)), w = Math.max(8, Math.round(img.width * k)), h = Math.max(8, Math.round(img.height * k)), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), strip = Math.ceil((h * WHITE) / (1 - WHITE)), all = document.createElement("canvas"), a = all.getContext("2d");
  c.width = w; c.height = h; g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
  const was = g.getImageData(0, 0, w, h); was.data.set(brighten(was.data)); g.putImageData(was, 0, 0);
  all.width = w; all.height = h + strip; a.imageSmoothingQuality = "high";
  for (const r of [24, 12, 6, 3, 1.5]) for (let i = 0; i < 12; i++) a.drawImage(c, Math.cos(i * 0.5236) * r, Math.sin(i * 0.5236) * r);
  a.drawImage(c, 0, 0); a.globalCompositeOperation = "destination-over"; a.fillStyle = "#8A8378"; a.fillRect(0, 0, w, h); a.globalCompositeOperation = "source-over"; a.fillStyle = "#FFFFFF"; a.fillRect(0, h, w, strip);
  return all;
}
export const lost = () => !!gl && gl.getContext().isContextLost();

const half = (i, b) => { let r = 0, f = 1; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function target(name, w, h, depth, near) {
  const had = targets[name];
  if (had && had.width === w && had.height === h) return had;
  had?.dispose();
  return (targets[name] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: near ? THREE.NearestFilter : THREE.LinearFilter, magFilter: near ? THREE.NearestFilter : THREE.LinearFilter }));
}
const pass = (m, to, clear) => { quad.material = m; gl.setRenderTarget(to); if (clear) gl.clear(); gl.render(screen, FLAT); }, FLAT = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function build(stage, reflect) {
  let used = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const x of pool) { x.visible = false; x.userData.low.visible = false; }
  const put = (shape, at, turn, tilt, lean, size, squash, tag, skin = null) => {
    let x = pool[used]; if (!x) { x = new THREE.Mesh(shape, paints); x.castShadow = x.receiveShadow = true; const low = new THREE.Mesh(shape, paints); x.userData.low = low; low.frustumCulled = false; scene.add(x); mirror.add(low); pool.push(x); }
    x.geometry = x.userData.low.geometry = shape; x.position.set(...at); x.rotation.set(lean, turn, tilt, "ZYX"); const wide = 1 / Math.sqrt(squash); x.scale.set(size * wide, size * squash, size * wide); x.visible = true; x.userData.id = 0.02 + ((used * 37) % 89) / 100; x.userData.tag = tag; x.userData.skin = skin; x.userData.low.material = skin?.lit ?? paints; used++;
    if (reflect) { const l = x.userData.low; l.position.copy(x.position); l.rotation.copy(x.rotation); l.scale.copy(x.scale); l.visible = true; }
  };
  // Bodies with joints and the places they are in come as shapes with a place of their own.
  for (const [shape, at, tag] of stage.solids ?? []) { put(shape, [0, 0, 0], 0, 0, 0, 1, 1, tag); const x = pool[used - 1]; at.decompose(x.position, x.quaternion, x.scale); if (reflect) { const l = x.userData.low; l.position.copy(x.position); l.quaternion.copy(x.quaternion); l.scale.copy(x.scale); } }
  if (stage.board) put(stage.board.kind === "chart" ? chartShape(stage.board.chart, SEA, LAND) : groundShape(stage.board.ground, stage.board.w, stage.board.d, SEA, GROUND), [0, 0, 0], 0, 0, 0, 1, 1, 0.5);
  const mine = stage.pieces.filter((p) => p.thing.startsWith("own:")).length > 4 ? 60 : 104;
  for (const p of stage.pieces) { const o = p.thing.startsWith("own:") && stage.own?.find((x) => x.id === p.thing); put(o ? ownShape(o, p.cut, mine) : pieceShape(p.thing, p.cut), p.at, p.turn, p.tilt, 0, p.size, p.squash, p.tag ?? (p.keep ? 1 : 0.5), o ? skinOf(o) : null); }
  for (const p of stage.people) put(personShape(p.who, p.skin, p.coat, p.armed), p.at, p.turn, p.lean, 0, p.size, 1, p.tag ?? (p.keep ? 0.2 : 0.1));
  for (const p of stage.props) if (p.size > 0.01) put(propShape(p.kind, p.color, p.flip), p.at, p.turn, p.tilt, p.kind === "burst" ? -0.45 : 0, p.size, 1, p.kind === "burst" ? 1 : 0.6);
  for (const p of stage.planks) put(plankShape(p.tone, p.size), p.at, 0, p.tilt, 0, 1, 1, 0.3);
  let [a, b, d] = [0, 0, 0]; const tints = ["#D8543C", "#3E8CC7", "#EDB92E", "#4E9E74", "#8A5BB0", "#EE8A3B", "#5B8DB8", "#D65A7A"], colour = new THREE.Color();
  for (const p of stage.piles) {
    const each = p.tall / p.coins, shown = p.up * p.coins;
    for (let i = 0; i < p.coins && i < shown; i++) {
      const part = Math.min(1, shown - i), fall = (1 - part) ** 2 * 0.9, wob = Math.sin(i * 12.9898 + p.tone * 4.1), wob2 = Math.sin(i * 78.233 + p.tone);
      m.compose(V(p.at[0] + wob * 0.022, p.at[1] + i * each + fall, p.at[2] + wob2 * 0.022), q.setFromAxisAngle(V(0, 1, 0), p.wood ? wob * 0.07 : wob * 3), V(1, each, 1));
      if (p.wood) { if (b < COINS) { blocks.setMatrixAt(b, m); blocks.setColorAt(b, colour.fromArray(paint(tints[p.tone % 8])).multiplyScalar(1 + 0.05 * wob)); b++; } } else if (a < COINS) { coins.setMatrixAt(a, m); coins.setColorAt(a, colour.setRGB(1, 1 - 0.03 * (i % 2), 1)); a++; }
    }
  }
  for (const p of stage.beads) { if (d >= COINS || p.size <= 0) continue; m.compose(V(...p.at), q.identity(), V(p.size, p.size, p.size)); beads.setMatrixAt(d, m); beads.setColorAt(d, colour.fromArray(paint(DUST[p.tone]))); d++; }
  const sum = (big, low, n) => { big.count = n; big.visible = n > 0; low.visible = reflect && n > 0; if (!n) return; big.instanceMatrix.needsUpdate = big.instanceColor.needsUpdate = true; if (reflect) { low.count = n; low.instanceMatrix.copy(big.instanceMatrix); low.instanceMatrix.needsUpdate = true; low.instanceColor.copy(big.instanceColor); low.instanceColor.needsUpdate = true; } };
  sum(coins, coinsLow, a); sum(blocks, blocksLow, b); sum(beads, beadsLow, d);
}
const solidOnes = () => [...pool.filter((x) => x.visible), coins, blocks, beads];
function wear(kind) { for (const x of solidOnes()) x.material = (x.userData.skin && (kind === paints ? x.userData.skin.lit : kind === flat && x.userData.skin.flat)) || kind; floor.material = kind === light ? floor.userData.white : floor.userData.colour; floor.visible = kind === paints || kind === light; }

export function draw(to, stage, cam, lookId, how) {
  const { W, H, px, samples = SAMPLES, seconds, clear = false } = how, set = stage.set, look = set ? { ...looks[lookId], ...set.light } : looks[lookId], lit = look.kind === "lit", w = Math.max(16, Math.round(W * px)), h = Math.max(16, Math.round(H * px)), N = Math.max(1, samples), K = lit ? 0 : Math.max(2, Math.ceil(samples / 2.6));
  if (gl.domElement.width !== w || gl.domElement.height !== h) gl.setSize(w, h, false);
  const c = (x, u) => u.value.set(x), reflect = look.mirror > 0 && !clear && !set; uClear.value = clear ? 1 : 0;
  uni.uRough.value = look.rough; uni.uMetal.value = look.mirror ? 0.72 : 0.25; uni.uLumps.value = look.lumps; uni.uWood.value = look.wood; uni.uBoil.value = look.steps ? Math.floor(seconds * 6) * 0.045 : 0; uni.uMirror.value = clear || set ? 0 : look.mirror; uni.uFade.value = set?.fade ?? 0; uni.uTile.value = set ? 1 : 0; uni.uTable.value = look.floor && !reflect ? 1 : 0; uni.uSize.value.set(w, h);
  c(look.back[0], uni.uTop); c(look.back[1], uni.uLow); c(look.floor ?? look.back[1], uni.uFloor);
  paints.clearcoat = look.coat; paints.envMapIntensity = look.env; floor.userData.colour.transparent = reflect; mirror.visible = reflect;
  build(stage, reflect);
  floor.position.y = set?.low ?? 0;
  if (set) { floor.scale.set(1, 1, 1); floor.position.z = 0; } else if (look.floor && !reflect) { floor.scale.set(1, 1, 0.5); floor.position.z = 22.5 - 5.2; } else { floor.scale.set(1, 1, 1); floor.position.z = 0; }
  uni.uFar.value = 17;
  camera.aspect = W / H; camera.fov = (FOV * 180) / Math.PI;
  const [ce, se, ca, sa] = [Math.cos(cam.el), Math.sin(cam.el), Math.cos(cam.az), Math.sin(cam.az)], T = new THREE.Vector3(...cam.target), eye = new THREE.Vector3(ce * sa, se, ce * ca).multiplyScalar(cam.dist).add(T), right = new THREE.Vector3(ca, 0, -sa), up = new THREE.Vector3(-se * sa, ce, -se * ca);
  const aim = (jx, jy, lx, ly) => {
    camera.near = Math.max(0.5, cam.dist - 14); camera.far = cam.dist + (set ? 90 : 60); camera.updateProjectionMatrix(); const e = camera.projectionMatrix.elements;
    // A lens has a width: what lies nearer or further than the table's middle blurs a little.
    const off = right.clone().multiplyScalar(lx).addScaledVector(up, ly); camera.position.copy(eye).add(off); if (cam.roll) camera.up.copy(up).multiplyScalar(Math.cos(cam.roll)).addScaledVector(right, Math.sin(cam.roll)); else camera.up.set(0, 1, 0); camera.lookAt(eye.clone().sub(T).multiplyScalar(-1).add(eye)); camera.updateMatrixWorld();
    e[8] = -cam.shift[0] + (jx * 2) / w + (lx / cam.dist) * e[0]; e[9] = -cam.shift[1] + (jy * 2) / h + (ly / cam.dist) * e[5]; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  const reach = Math.min(9.5, Math.max(3.4, cam.dist * 0.45)), middle = new THREE.Vector3(cam.target[0], 0.4, cam.target[2]), S = new THREE.Vector3(...look.sun).normalize(), s1 = new THREE.Vector3(0, 1, 0).cross(S).normalize(), s2 = S.clone().cross(s1);
  for (const l of [sun, sky]) { Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 44 }); l.shadow.camera.updateProjectionMatrix(); l.target.position.copy(middle); l.target.updateMatrixWorld(); }
  sun.color.set(look.warm[0]); sky.color.set(look.warm[1]); sun.intensity = look.key * Math.PI; sky.intensity = look.fill * 2 * Math.PI; amb.intensity = look.low * Math.PI;
  scene.environment = null; scene.background = null; gl.setClearColor(0x000000, 0);
  const one = target("one", w, h, true), sum = target("sum", w, h, false);
  wear(lit ? paints : light); gl.setRenderTarget(sum); gl.clear();
  for (let i = 0; i < N; i++) {
    const n = i + 1, a = half(n, 2) * Math.PI * 2, r = Math.sqrt(half(n, 3)) * look.wide, b = half(n, 5) * Math.PI * 2, up1 = 0.12 + 0.88 * half(n, 7), low = Math.sqrt(1 - up1 * up1);
    const d = S.clone().addScaledVector(s1, Math.cos(a) * r).addScaledVector(s2, Math.sin(a) * r).normalize(); sun.position.copy(middle).addScaledVector(d, 22);
    const f = new THREE.Vector3(Math.cos(b) * low, up1, Math.sin(b) * low); sky.position.copy(middle).addScaledVector(f, 22);
    uni.uFull.value = (sun.intensity * d.y * sun.color.g + sky.intensity * f.y * sky.color.g + amb.intensity) / Math.PI;
    aim(half(n, 2) - 0.5, half(n, 3) - 0.5, Math.cos(a) * Math.sqrt(half(n, 5)) * look.lens * cam.dist * 0.12, Math.sin(a) * Math.sqrt(half(n, 5)) * look.lens * cam.dist * 0.12);
    if (reflect) { mirror.position.set((half(n, 5) - 0.5) * 0.05, 0, (half(n, 7) - 0.5) * 0.16); mirror.updateMatrixWorld(true); }
    floor.visible = !clear; gl.shadowMap.needsUpdate = true; if (lit && clear) { gl.setRenderTarget(one); gl.clear(); } else if (lit) pass(passes.room, one, true); else { gl.setClearColor(0xffffff, 1); gl.setRenderTarget(one); gl.clear(); gl.setClearColor(0x000000, 0); }
    gl.setRenderTarget(one); gl.render(scene, camera);
    passes.add.uniforms.t.value = one.texture; passes.add.uniforms.k.value = 1 / N; pass(passes.add, sum);
  }
  const tall = Math.min(W, H) / 1080;
  if (lit) { const u = passes.show.uniforms; u.t.value = sum.texture; u.uPx.value.set((px * tall) / w, (px * tall) / h); u.uGlow.value = reflect ? 0.5 : 0; pass(passes.show, null, true); }
  else {
    const flatT = target("flat", w, h, true, true), infoT = target("info", w, h, true, true), ink = target("ink", w, h, false), all = target("all", w, h, false), u = passes.print.uniforms, key = `${lookId}:${W}:${H}`;
    let sheet = sheets.get(key); if (!sheet) { sheet = new THREE.CanvasTexture(sheetFor(look.kind, W, H)); sheet.colorSpace = THREE.SRGBColorSpace; sheet.generateMipmaps = true; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.anisotropy = 4; if (sheets.size > 5) { sheets.forEach((t) => t.dispose()); sheets.clear(); } sheets.set(key, sheet); }
    gl.setRenderTarget(all); gl.clear();
    for (let i = 0; i < K; i++) {
      const [jx, jy] = [half(i + 1, 2) - 0.5, half(i + 1, 3) - 0.5]; aim(jx, jy, 0, 0);
      wear(flat); gl.setRenderTarget(flatT); gl.clear(); gl.render(scene, camera);
      wear(info); gl.setRenderTarget(infoT); gl.clear(); for (const x of solidOnes()) x.onBeforeRender = tell; gl.render(scene, camera); for (const x of solidOnes()) x.onBeforeRender = quiet;
      u.tLight.value = sum.texture; u.tFlat.value = flatT.texture; u.tInfo.value = infoT.texture; u.tSheet.value = sheet; u.uPx.value.set(1 / w, 1 / h); u.uTall_px.value = px * tall; u.uTall.value = H / tall; u.uShift.value.set((jx + 0.5) / (px * tall), (jy + 0.5) / (px * tall)); u.uKind.value = look.kind === "comic" ? 0 : look.kind === "banknote" ? 1 : 2; u.uSeed.value = look.steps ? Math.floor(seconds * 6) * 0.35 : 0;
      u.uInk.value.setStyle(look.ink, THREE.LinearSRGBColorSpace); u.uAccent.value.setStyle(look.accent, THREE.LinearSRGBColorSpace); pass(passes.print, ink, true);
      passes.add.uniforms.t.value = ink.texture; passes.add.uniforms.k.value = 1 / K; pass(passes.add, all);
    }
    passes.plain.uniforms.t.value = all.texture; pass(passes.plain, null, true);
  }
  gl.setRenderTarget(null);
  if (to.canvas.width !== w || to.canvas.height !== h) { to.canvas.width = w; to.canvas.height = h; }
  if (clear) to.clearRect(0, 0, w, h);
  to.drawImage(gl.domElement, 0, 0, w, h);
}
function tell(r, s, c, g, m) { if (m !== info) return; m.uniforms.id.value = this.userData.id; m.uniforms.tag.value = this.userData.tag; m.uniformsNeedUpdate = true; }
const quiet = () => {};
