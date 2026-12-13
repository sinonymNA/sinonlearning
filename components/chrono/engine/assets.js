// Scanned CC0 surfaces and props (Poly Haven, see public/chrono/CREDITS.md; built by scripts/chrono-assets.mjs).
// Surfaces are mapped in world space so scaled boxes never stretch, get a low-frequency colour variation so tiling
// does not show, and optionally darken towards the waterline. Props are drawn as one InstancedMesh per part.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const BASE = "/chrono/";
const texCache = new Map(),
  loader = new T.TextureLoader();
function tex(role, map, small, color) {
  const key = role + map + small;
  if (!texCache.has(key)) {
    const t = loader.load(BASE + "tex/" + role + "/" + map + (small ? "-512" : "") + ".webp");
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = small ? 4 : 8;
    if (color) t.colorSpace = T.SRGBColorSpace;
    texCache.set(key, t);
  }
  return texCache.get(key);
}

const MACRO = `
float chronoHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float chronoNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(chronoHash(i),chronoHash(i+vec2(1,0)),f.x),mix(chronoHash(i+vec2(0,1)),chronoHash(i+vec2(1,1)),f.x),f.y);}`;

/**
 * A scanned PBR surface.
 * @param role   texture role in public/chrono/tex (plaster, paving, tezontle, mud, planks, bark, reed, concrete, blockwall)
 * @param o.tier quality tier 0-3 (0: colour only at 512px; 1: all maps at 512px; 2+: all maps at 1024px)
 * @param o.tint multiplies the scan (paint a white plaster red, etc.)
 * @param o.scale metres per texture repeat
 * @param o.grime darken towards the waterline / ground (0-1)
 * @param o.macro strength of large-scale colour variation
 */
export function surface(role, o = {}) {
  const tier = o.tier ?? 1,
    small = tier < 2,
    m = new T.MeshStandardMaterial({
      // tint: a hex colour, or [r, g, b] multipliers that may exceed 1 to brighten a dark scan.
      color: Array.isArray(o.tint) ? new T.Color(...o.tint) : (o.tint ?? 0xffffff),
      map: tex(role, "d", small, true),
      roughness: 1,
      metalness: 0,
    });
  if (tier > 0) {
    m.normalMap = tex(role, "n", small);
    m.normalScale.setScalar(o.bump ?? 1);
    const arm = tex(role, "a", small);
    m.roughnessMap = arm;
    m.aoMap = arm;
    m.aoMapIntensity = 0.8;
  }
  const scale = 1 / (o.scale ?? 2),
    grime = o.grime ?? 0.35,
    macro = o.macro ?? 0.22;
  m.customProgramCacheKey = () => "chrono-surface";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uvScale = { value: scale };
    shader.uniforms.grime = { value: grime };
    shader.uniforms.macro = { value: macro };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uvScale;varying vec3 vSurfWorld;varying float vSurfUp;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
  vec4 surfP=vec4(position,1.);vec3 surfN=normal;
  #ifdef USE_INSTANCING
  surfP=instanceMatrix*surfP;surfN=mat3(instanceMatrix)*surfN;
  #endif
  surfP=modelMatrix*surfP;surfN=abs(normalize(mat3(modelMatrix)*surfN));
  vSurfWorld=surfP.xyz;vSurfUp=surfN.y;
  vec2 surfUv=(surfN.y>.55?surfP.xz:surfN.x>.55?surfP.zy:surfP.xy)*uvScale;
  #ifdef USE_MAP
  vMapUv=surfUv;
  #endif
  #ifdef USE_NORMALMAP
  vNormalMapUv=surfUv;
  #endif
  #ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv=surfUv;
  #endif
  #ifdef USE_AOMAP
  vAoMapUv=surfUv;
  #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float grime,macro;varying vec3 vSurfWorld;varying float vSurfUp;" + MACRO)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  float surfMacro=chronoNoise(vSurfWorld.xz*.09)*.65+chronoNoise(vSurfWorld.xz*.31+7.)*.35;
  diffuseColor.rgb*=1.-macro*.5+macro*surfMacro;
  // Damp, dirty footings on walls only (floors stay clean).
  diffuseColor.rgb*=mix(mix(1.-grime,1.,smoothstep(-.45,1.1,vSurfWorld.y)),1.,smoothstep(.4,.7,vSurfUp));`,
      );
  };
  return m;
}

// ---- Props -----------------------------------------------------------------
let gltf;
const modelCache = new Map();
function loadModel(id) {
  if (!modelCache.has(id)) {
    gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    modelCache.set(
      id,
      gltf.loadAsync(BASE + "models/" + id + ".glb").then(({ scene }) => {
        scene.updateMatrixWorld(true);
        const parts = [],
          bounds = new T.Box3().setFromObject(scene);
        scene.traverse((n) => {
          if (!n.isMesh) return;
          const mats = Array.isArray(n.material) ? n.material : [n.material];
          for (const m of mats) {
            m.envMapIntensity = 1;
            if (m.transparent && m.alphaTest === 0) {
              m.transparent = false;
              m.alphaTest = 0.5;
            }
          }
          parts.push({ geometry: n.geometry, material: n.material, matrix: n.matrixWorld.clone() });
        });
        return { id, parts, bounds, size: bounds.getSize(new T.Vector3()) };
      }),
    );
  }
  return modelCache.get(id);
}

/** Load several props in parallel. Resolves to { id: model }; failures are skipped so the world still opens. */
export async function kit(ids) {
  const out = {};
  await Promise.all(
    ids.map((id) =>
      loadModel(id)
        .then((m) => (out[id] = m))
        .catch(() => {}),
    ),
  );
  return out;
}

const _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  _p = new T.Vector3(),
  _s = new T.Vector3(),
  _e = new T.Euler(),
  _base = new T.Matrix4();
/**
 * Place many copies of a prop. `spots` are [x, y, z, yaw, scale]. If `o.height` is given the model is scaled so its
 * height is that many metres (Poly Haven files are mostly real-world scale, but not all), then by the spot's scale.
 * The model's base sits on y.
 */
export function scatter(parent, model, spots, o = {}) {
  if (!model || !spots.length) return [];
  const fit = o.height ? o.height / model.size.y : (o.fit ?? 1),
    lift = -model.bounds.min.y * fit;
  return model.parts.map(({ geometry, material, matrix }) => {
    const mesh = new T.InstancedMesh(geometry, material, spots.length);
    spots.forEach(([x, y, z, yaw = 0, s = 1], i) => {
      _base.compose(
        _p.set(x, y + lift * s, z),
        _q.setFromEuler(_e.set(o.tilt ? (i % 7) * 0.02 : 0, yaw, 0)),
        _s.setScalar(fit * s),
      );
      mesh.setMatrixAt(i, _m.multiplyMatrices(_base, matrix));
    });
    mesh.castShadow = o.shadow ?? true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  });
}
