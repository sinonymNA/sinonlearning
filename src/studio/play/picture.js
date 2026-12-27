// Puts a moment of an acted scene in front of the camera: the place, whoever
// is there, and the weather, all as shapes that table/world.js draws.
import * as THREE from "three";
import { draw } from "../table/world.js";
import { looks } from "../table/looks.ts";
import { bit, figure, goose, lone, passer } from "./figure.js";
import { gooseAt } from "./gags.ts";
import { castAt } from "./stage.ts";
import { groundSlab, lightOf, setShape, weather } from "./sets.js";

const nothing = { pieces: [], people: [], piles: [], planks: [], labels: [], props: [], beads: [] }, here = new THREE.Matrix4();
export function drawPlay(to, s, seconds, cam, look, how) {
  const cast = castAt(s, seconds), solids = [[setShape(s), here, 0.4]], set = lightOf(s);
  if (looks[look].kind !== "lit") { solids.push([groundSlab(set.light.floor), new THREE.Matrix4().makeTranslation(0, set.low, 0), 0.5]); delete set.light.back; }
  for (const a of cast.actors) figure(a, solids);
  for (const e of cast.extras) passer(e, solids);
  for (const b of cast.bits) bit(b, solids);
  for (const l of cast.loose) lone(l, solids);
  const g = gooseAt(s, seconds, cast.shot); if (g) goose(g, solids);
  weather(s, seconds, solids);
  draw(to, { ...nothing, solids, set }, cam, look, { ...how, seconds });
}
