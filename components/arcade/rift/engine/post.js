// Film finish for High (2) and Ultra (3): HDR multisampled scene -> bloom on genuinely bright things (lights, sun glints)
// -> speed blur (radial, edges only, grows with speed; chromatic fringe on nitro) -> tone map + sRGB -> grade, vignette, grain.
import { Vector2, HalfFloatType, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const VS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const Speed = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0 }, fringe: { value: 0 }, center: { value: new Vector2(0.5, 0.52) } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amount, fringe; uniform vec2 center; varying vec2 vUv;
  void main(){
    vec2 d = vUv - center; float r = length(d);
    float k = amount * smoothstep(0.18, 0.75, r);
    vec3 c = vec3(0.); float w = 0.;
    for (int i = 0; i < 10; i++) { float t = float(i) / 9.; float s = 1. - k * t * 0.06; c += texture2D(tDiffuse, center + d * s).rgb; w += 1.; }
    c /= w;
    if (fringe > 0.001) {
      vec2 o = d * fringe * 0.012 * smoothstep(0.2, 0.8, r);
      c.r = mix(c.r, texture2D(tDiffuse, vUv + o).r, 0.8);
      c.b = mix(c.b, texture2D(tDiffuse, vUv - o).b, 0.8);
    }
    gl_FragColor = vec4(c, 1.);
  }`,
};
const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.32 }, grain: { value: 0.014 } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(vec3(l), c, 1.1);                                       // a touch more saturation
    c += vec3(.022,.008,-.016) * (1. - l) * l * 2.;                 // warm golden-hour midtones
    c = mix(c, c * vec3(0.92, 0.98, 1.08), (1. - l) * 0.35);        // cooler shadows (teal/orange)
    c = (c - .5) * 1.07 + .5;
    vec2 q = vUv - .5; c *= 1. - vignette * dot(q, q) * 1.7;
    c += (h(vUv * vec2(1931., 1061.) + time) - .5) * grain;
    gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
  }`,
};

export function makePost(renderer, camera, tier) {
  const size = renderer.getDrawingBufferSize(new Vector2());
  const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const view = new RenderPass(null, camera);
  const bloom = new UnrealBloomPass(new Vector2(size.x / 2, size.y / 2), tier > 2 ? 0.5 : 0.42, 0.6, 1.3);
  const speed = new ShaderPass(Speed);
  const out = new OutputPass();
  const grade = new ShaderPass(Grade);
  composer.addPass(view);
  composer.addPass(bloom);
  composer.addPass(speed);
  composer.addPass(out);
  composer.addPass(grade);
  let clock = 0;
  return {
    render(scene, fx = {}) {
      view.scene = scene;
      speed.uniforms.amount.value = fx.speed ?? 0;
      speed.uniforms.fringe.value = fx.fringe ?? 0;
      speed.enabled = (fx.speed ?? 0) > 0.02 || (fx.fringe ?? 0) > 0.01;
      grade.uniforms.time.value = clock = (clock + 1) % 1000;
      composer.render();
    },
    resize(w, h, ratio) {
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
    },
    dispose() {
      bloom.dispose();
      out.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
