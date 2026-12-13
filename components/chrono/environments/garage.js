import {
  T,
  box,
  tube,
  part,
  paint,
  grain,
  lamp,
  batch,
  sky,
} from "../engine/art";
import { motes } from "../shaders/particles";
import { surface, kit, scatter } from "../engine/assets";
export function garage(quality = 1) {
  const scene = new T.Scene();
  sky(scene, false);
  const staticArt = new T.Group();
  scene.add(staticArt);
  scene.environmentIntensity = 0.48;
  scene.children.find((n) => n.isDirectionalLight).intensity = 0.65;
  const iron = paint(0x31434c, 0.65),
    floor = surface("concrete", { tier: quality, scale: 4, tint: 0x6f787e, grime: 0, macro: 0.35 }),
    wall = surface("blockwall", { tier: quality, scale: 2.2, tint: [1.7, 1.8, 1.9], grime: 0.25 }),
    stripe = paint(0xbb864b),
    bulb = lamp(0xcffff8),
    red = paint(0x864737);
  const block = (m, x, y, z, w, h, d) =>
    part(staticArt, box, m, x, y, z, w, h, d);
  block(floor, 0, -0.2, -175, 26, 0.4, 390);
  for (const side of [-1, 1]) {
    block(wall, side * 13, 3, -174, 0.5, 6.4, 390);
    for (let z = 15; z > -365; z -= 10) {
      block(iron, side * 12.4, 2.8, z, 0.65, 5.6, 0.55);
      block(stripe, side * 8, 0.009, z, 0.1, 0.015, 8);
      block(bulb, side * 11.9, 2.8, z, 0.12, 0.17, 2.7);
      if (z > -16) {
        block(iron, side * 6, 4.1, z, 0.16, 0.15, 0.9);
        block(bulb, side * 6, 4, z, 0.22, 0.1, 2.8);
      }
    }
  }
  for (let z = 14; z > -22; z -= 5) {
    block(iron, 0, 5.9, z, 25, 0.32, 0.22);
    block(iron, 0, 6.2, z, 25, 0.14, 5);
  }
  for (let i = 0; i < 6; i++) {
    block(
      i % 2 ? red : iron,
      7 + (i % 2) * 1.4,
      0.63,
      6 - i * 2,
      1.3,
      1.25,
      1.6,
    );
    for (let k = 0; k < 4; k++)
      block(
        iron,
        6.32 + (i % 2) * 1.4,
        0.25 + k * 0.24,
        6 - i * 2,
        0.03,
        0.032,
        1.4,
      );
  }
  for (let i = 0; i < 7; i++)
    part(staticArt, tube, iron, -9, 0.85, -7 + i * 1.6, 0.48, 1.7, 0.48);
  for (const s of [-1, 1])
    for (let i = 0; i < 12; i++) {
      block(
        stripe,
        s * 2.5,
        0.014,
        6 - i * 0.47,
        0.48,
        0.015,
        0.13,
      ).rotation.y = s * 0.54;
    }
  for (let i = 0; i < 3; i++) {
    const pipe = part(
      staticArt,
      tube,
      iron,
      -12.1,
      3.3 + i * 0.34,
      -18,
      0.12,
      72,
      0.12,
    );
    pipe.rotation.x = Math.PI / 2;
  }
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 256;
  const ctx = panel.getContext("2d");
  ctx.fillStyle = "#24333b";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = "#b79b76";
  ctx.font = "bold 94px sans-serif";
  ctx.fillText("MERIDIAN", 36, 124);
  ctx.font = "32px monospace";
  ctx.fillText("MOTOR WORKS   /   TEST CELL 07", 40, 200);
  const sign = new T.Mesh(
    new T.PlaneGeometry(7.2, 1.8),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(panel) }),
  );
  sign.position.set(-12.65, 2.8, 4);
  sign.rotation.y = Math.PI / 2;
  staticArt.add(sign);
  batch(staticArt);
  // Scanned shop props (CC0, public/chrono/CREDITS.md). Loaded after the garage opens; they only dress the bay.
  kit(["tool_cart", "steel_frame_shelves_01", "barrel_03", "Barrel_01", "old_tyre", "plastic_crate_02", "propane_tank",
    "metal_trash_can", "wooden_crate_01", "wooden_ladder"]).then((p) => {
    const put = (id, spots, o) => scatter(scene, p[id], spots, o);
    const R = Math.PI / 2;
    put("steel_frame_shelves_01", [[-12.2, 0, 12, R, 1], [12.2, 0, 12, -R, 1], [12.2, 0, -12, -R, 1]], { height: 2.3 });
    put("tool_cart", [[9.6, 0, 10.6, -0.4, 1]], { height: 0.96 });
    put("propane_tank", [[10.6, 0, 9.4, 0, 1], [-11.6, 0, -9.6, 0, 1]], { height: 0.55 });
    put("old_tyre", [[-11.4, 0, 9.6, R, 1], [-11.4, 0, 9.0, R + 0.1, 1], [-11.4, 0, 8.4, R - 0.1, 1], [-10.9, 0, 7.4, 0.5, 1]], { height: 0.62 });
    put("barrel_03", [[10.6, 0, -9.6, 0, 1], [11.3, 0, -10.4, 1, 1]], { height: 0.9 });
    put("Barrel_01", [[-10.6, 0, -13.6, 0.4, 1], [10.6, 0, -16.4, 2, 1]], { height: 0.88 });
    put("plastic_crate_02", [[-11.9, 0.02, 10.9, 0.1, 1], [-11.9, 0.27, 10.9, -0.1, 1], [11.7, 0, -14.6, 0.3, 1]], { height: 0.25 });
    put("wooden_crate_01", [[-11.8, 0, 13.4, R, 1], [11.6, 0, 13.4, -R, 1]], { height: 0.35 });
    put("metal_trash_can", [[-11.9, 0, -2.6, R, 1]], { height: 0.9 });
    put("wooden_ladder", [[12.35, 0, 1.5, -R, 1]], { height: 2.2, shadow: quality > 1 });
  });
  const glow = new T.PointLight(0xff9962, 48, 18);
  glow.position.set(-3, 2, 3);
  scene.add(glow);
  const dust = motes(260, new T.Vector3(18, 4, 21));
  scene.add(dust.mesh);
  return {
    scene,
    ground: (x, z, r) =>
      Math.abs(x) < 7 - r && z < 14 - r && z > -361 + r ? 0 : null,
    update: dust.update,
  };
}
