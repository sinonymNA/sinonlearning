import { test } from "node:test";
import assert from "node:assert/strict";
import {
  body,
  drive,
  walk,
  mph,
} from "../../components/chrono/physics/motion.js";
const ground = (x, z, r) =>
  Math.abs(x) < 7 - r && z > -360 && z < 14 ? 0 : null;
const run = (b, keys, n, terrain = ground) => {
  for (let i = 0; i < n; i++) drive(b, new Set(keys), 1 / 60, terrain);
};
test("Meridian reaches the corridor on the test straight and brakes to reverse", () => {
  const b = body();
  run(b, ["KeyW"], 300);
  assert.ok(mph(b.speed) >= 90 && b.z > -360);
  run(b, ["KeyS"], 240);
  assert.ok(b.speed < 0 && mph(b.speed) < 20);
});
test("steering preserves momentum and barriers keep the entire car inside", () => {
  const b = body();
  run(b, ["KeyW"], 60);
  run(b, ["KeyW", "KeyA"], 300);
  assert.ok(b.yaw > 0 && b.x < 0 && Math.abs(b.x) < 5.65);
});
test("character climbs and lands on the ground surface", () => {
  const b = body(),
    floor = (x, z) => (Math.abs(x) > 2 ? null : Math.max(0, -z * 0.2));
  for (let i = 0; i < 45; i++)
    walk(b, new Set(["KeyW", "ShiftLeft"]), 0, 1 / 60, floor);
  const y = b.y;
  walk(b, new Set(["Space"]), 0, 1 / 60, floor);
  assert.ok(b.y > y);
  for (let i = 0; i < 100; i++) walk(b, new Set(), 0, 1 / 60, floor);
  assert.equal(b.y, floor(b.x, b.z));
});
