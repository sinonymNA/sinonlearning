// Outdoor light for a CHRONO world: physically based sky, a lit cloud layer, image-based lighting made FROM that sky,
// a sun whose colour follows its height, ground-hugging height fog (aerial perspective) and a shadow frustum that
// follows the player so shadows stay sharp. Everything is generated here; no downloaded textures.
import { T } from "./art";
import { Sky } from "three/addons/objects/Sky.js";

/* ---- Height fog: replaces three's fog chunks once, for every built-in material in CHRONO.
   Fog thickens with distance and thins with height, so distant mountains fade at their base but keep their peaks. */
const HEIGHT_FALLOFF = "0.035";
let patched = false;
function patchFog() {
  if (patched) return;
  patched = true;
  const C = T.ShaderChunk;
  C.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogWorld;\n#endif";
  C.fog_vertex =
    "#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogWorld = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );\n#endif";
  C.fog_pars_fragment =
    "#ifdef USE_FOG\n uniform vec3 fogColor;\n varying float vFogDepth;\n varying vec3 vFogWorld;\n #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear;\n  uniform float fogFar;\n #endif\n#endif";
  C.fog_fragment = `#ifdef USE_FOG
 #ifdef FOG_EXP2
  vec3 fogRay = vFogWorld - cameraPosition;
  float fogLen = length( fogRay );
  float fogK = ${HEIGHT_FALLOFF} * fogRay.y;
  float fogAmount = fogDensity * exp( - ${HEIGHT_FALLOFF} * max( cameraPosition.y, 0.0 ) ) * fogLen * ( abs( fogK ) > 1e-4 ? ( 1.0 - exp( - fogK ) ) / fogK : 1.0 );
  float fogFactor = 1.0 - exp( - max( fogAmount, 0.0 ) );
 #else
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
 #endif
 gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}
/** The same fog as GLSL, for custom shaders (water). Needs uniforms fogColor, fogDensity and a world position. */
export const FOG_GLSL = `float heightFog(vec3 world){vec3 r=world-cameraPosition;float l=length(r);float k=${HEIGHT_FALLOFF}*r.y;float a=fogDensity*exp(-${HEIGHT_FALLOFF}*max(cameraPosition.y,0.))*l*(abs(k)>1e-4?(1.-exp(-k))/k:1.);return 1.-exp(-max(a,0.));}`;

const CLOUD_FRAG = `
uniform float clock, coverage; uniform vec3 sunDir, sunColor, shade;
varying vec3 vDir;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
void main(){
  vec3 d=normalize(vDir); float h=d.y; if(h<=0.) discard;
  vec2 p=d.xz/(h+.22)*1.05+vec2(clock*.006,clock*.002);
  float n=fbm(p), density=smoothstep(coverage,coverage+.32,n);
  if(density<.003) discard;
  float lit=clamp(.55+(n-fbm(p+sunDir.xz*.18))*4.,0.,1.);              // brighter on the side facing the sun
  float halo=pow(max(dot(d,sunDir),0.),10.);                              // silver lining near the sun
  vec3 col=mix(shade,sunColor,lit)+sunColor*halo*.6*(1.-density);
  gl_FragColor=vec4(col,density*smoothstep(0.,.2,h)*.85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * opts: elevation/azimuth (degrees), turbidity, rayleigh, mie, mieG (sky look), skyGain (brightness of the sky dome),
 * sunIntensity, envIntensity, hemi (ambient fill), fogDensity, fogColor (hex, or null to take it from the sky),
 * coverage (0.35 cloudy .. 0.75 clear), shadowSize (half width of the shadow box in metres).
 */
export function atmosphere(scene, renderer, opts = {}) {
  patchFog();
  const o = {
    elevation: 27, azimuth: 236, turbidity: 3.2, rayleigh: 1.35, mie: 0.0045, mieG: 0.82, skyGain: 0.13,
    sunIntensity: 4.2, envIntensity: 0.9, hemi: 0.25, fogDensity: 0.0038, fogColor: null, coverage: 0.52, shadowSize: 48,
    ...opts,
  };
  const phi = T.MathUtils.degToRad(90 - o.elevation),
    theta = T.MathUtils.degToRad(o.azimuth),
    sunDir = new T.Vector3().setFromSphericalCoords(1, phi, theta);

  // Sky dome: three's Preetham sky with a brightness control so it sits under the same exposure as the lit scene.
  const sky = new Sky();
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace("uniform vec3 up;", "uniform vec3 up;\nuniform float skyGain;")
    .replace("gl_FragColor = vec4( retColor, 1.0 );", "gl_FragColor = vec4( retColor * skyGain, 1.0 );");
  const su = sky.material.uniforms;
  su.skyGain = { value: o.skyGain };
  su.turbidity.value = o.turbidity;
  su.rayleigh.value = o.rayleigh;
  su.mieCoefficient.value = o.mie;
  su.mieDirectionalG.value = o.mieG;
  su.sunPosition.value.copy(sunDir);
  sky.scale.setScalar(500);
  sky.frustumCulled = false;
  sky.renderOrder = -2;

  // Light colour from sun height: warm and lower near the horizon, near-white at midday.
  const warm = new T.Color(0xffb36b), noon = new T.Color(0xfff3e2),
    sunColor = warm.clone().lerp(noon, T.MathUtils.smoothstep(o.elevation, 4, 45));

  // Image-based lighting rendered from the sky itself, so reflections and ambient light match what you see.
  const pmrem = new T.PMREMGenerator(renderer),
    envScene = new T.Scene(),
    envSky = new Sky();
  envSky.material = sky.material;
  envSky.scale.setScalar(500);
  envScene.add(envSky);
  const env = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  scene.environmentIntensity = o.envIntensity;

  // Clouds: one transparent dome, lit from the sun side.
  const clouds = new T.Mesh(
    new T.SphereGeometry(420, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.ShaderMaterial({
      side: T.BackSide, transparent: true, depthWrite: false,
      uniforms: {
        clock: { value: 0 }, coverage: { value: o.coverage }, sunDir: { value: sunDir.clone() },
        sunColor: { value: sunColor.clone().multiplyScalar(1.25) }, shade: { value: new T.Color(0xa3adb8) },
      },
      vertexShader: "varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: CLOUD_FRAG,
    }),
  );
  clouds.frustumCulled = false;
  clouds.renderOrder = -1;
  // Both domes ride with the camera so the horizon never comes closer.
  const ride = (r, s, cam) => {
    sky.position.copy(cam.position);
    clouds.position.copy(cam.position);
    sky.updateMatrixWorld();
    clouds.updateMatrixWorld();
  };
  sky.onBeforeRender = ride;
  scene.add(sky, clouds);

  // Fog colour: the sky colour just above the horizon, looking away from the sun.
  const horizon = o.fogColor != null ? new T.Color(o.fogColor) : new T.Color(0xb9c6c8);
  scene.fog = new T.FogExp2(horizon, o.fogDensity);
  scene.background = null;

  const sun = new T.DirectionalLight(sunColor, o.sunIntensity);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -o.shadowSize;
  sc.right = sc.top = o.shadowSize;
  sc.near = 1;
  sc.far = 260;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  const fill = new T.HemisphereLight(0xbcd6ea, 0x8a6f52, o.hemi);
  scene.add(fill);

  const at = new T.Vector3();
  return {
    sun, sunDir, sunColor, horizon, environment: env.texture,
    zenith: new T.Color(0x4f86b4),
    /** Keep the shadow box centred on the player, moved in whole shadow-map texels so edges do not shimmer. */
    follow(x, z) {
      const texel = (o.shadowSize * 2) / (sun.shadow.mapSize.x || 2048);
      at.set(Math.round(x / texel) * texel, 0, Math.round(z / texel) * texel);
      sun.target.position.copy(at);
      sun.position.copy(at).addScaledVector(sunDir, 120);
    },
    update(t) {
      clouds.material.uniforms.clock.value = t;
    },
    dispose() {
      env.dispose();
      clouds.geometry.dispose();
      clouds.material.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
    },
  };
}
