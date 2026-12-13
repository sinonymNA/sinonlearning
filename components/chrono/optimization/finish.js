import { Vector2 } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export function finish(renderer, camera) {
  const composer = new EffectComposer(renderer);
  const view = new RenderPass(null, camera),
    glow = new UnrealBloomPass(new Vector2(128, 128), 0.16, 0.25, 1.24),
    output = new OutputPass();
  composer.addPass(view);
  composer.addPass(glow);
  composer.addPass(output);
  return {
    render(scene) {
      view.scene = scene;
      composer.render();
    },
    resize(w, h, ratio) {
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
    },
    dispose() {
      glow.dispose();
      output.dispose();
      composer.dispose();
    },
  };
}
