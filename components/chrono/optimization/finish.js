// Film-style finish for High (2) and Ultra (3). Medium and Low render straight to the screen (no extra passes).
// Order: scene into an HDR multisampled target -> ground-truth ambient occlusion -> bloom on genuinely bright things
// (sun glints, lamps) -> tone mapping + sRGB (OutputPass) -> colour grade, vignette and fine grain.
import { Vector2, HalfFloatType, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 0.018 }, vignette: { value: 0.28 } },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `uniform sampler2D tDiffuse;uniform float time,grain,vignette;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec3 c=texture2D(tDiffuse,vUv).rgb;
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.08);                                         // a little more saturation
  c=c+(vec3(.018,.010,-.012)*(1.-l))+(vec3(.012,.004,-.020)*l);  // warm highlights, slightly cooler shadows
  c=(c-.5)*1.06+.5;                                              // gentle contrast around mid grey
  vec2 q=vUv-.5;c*=1.-vignette*dot(q,q)*1.6;
  c+=(h(vUv*vec2(1873.,1031.)+time)-.5)*grain;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`,
};

export function finish(renderer, camera, tier = 2) {
  const size = renderer.getDrawingBufferSize(new Vector2());
  const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const view = new RenderPass(null, camera);
  const ao = new GTAOPass(null, camera, size.x, size.y);
  // Alpha-tested cards (leaves) would occlude as solid squares in the normal pre-pass: hide anything marked noAO.
  const hide = ao._overrideVisibility.bind(ao);
  ao._overrideVisibility = () => {
    hide();
    ao.scene.traverse((o) => {
      if (o.userData.noAO && o.visible) {
        o.visible = false;
        ao._visibilityCache.push(o);
      }
    });
  };
  ao.updateGtaoMaterial({ radius: tier > 2 ? 0.55 : 0.45, distanceExponent: 1.2, thickness: 1.2, scale: 1, distanceFallOff: 1 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: tier > 2 ? 6 : 4, rings: 2, samples: tier > 2 ? 16 : 8 });
  ao.blendIntensity = 0.9;
  const glow = new UnrealBloomPass(new Vector2(size.x / 2, size.y / 2), tier > 2 ? 0.32 : 0.24, 0.55, 0.92);
  const output = new OutputPass();
  const grade = new ShaderPass(Grade);
  composer.addPass(view);
  composer.addPass(ao);
  composer.addPass(glow);
  composer.addPass(output);
  composer.addPass(grade);
  let clock = 0,
    box;
  return {
    tier,
    render(scene) {
      view.scene = scene;
      ao.scene = scene;
      if (box !== scene.userData.aoBox) ao.setSceneClipBox((box = scene.userData.aoBox) ?? null); // keep AO off the sky and far hills
      grade.uniforms.time.value = (clock = (clock + 1) % 1000);
      composer.render();
    },
    resize(w, h, ratio) {
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
    },
    dispose() {
      ao.dispose();
      glow.dispose();
      output.dispose();
      grade.dispose?.();
      composer.dispose();
      target.dispose();
    },
  };
}
