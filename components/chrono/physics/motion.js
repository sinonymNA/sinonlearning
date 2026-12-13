export const mph = (v) => Math.abs(v) * 2.23694;
export function body(x = 0, z = 0) {
  return {
    x,
    z,
    y: 0,
    yaw: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    steer: 0,
    vy: 0,
    pitch: 0,
    roll: 0,
  };
}
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
// `pad` is an optional analog stick { x, y } in -1..1 (touch); keys and stick add together.
export function drive(b, keys, dt, ground, pad) {
  const f = clamp1(Number(keys.has("KeyW")) - Number(keys.has("KeyS")) + (pad?.y ?? 0));
  const braking = f * b.speed < 0,
    hand = keys.has("Space");
  const acc =
    f * (braking ? 22 : f < 0 ? 5 : 12) -
    b.speed * (hand ? 1.6 : 0.1) -
    0.001 * b.speed * Math.abs(b.speed);
  b.speed = Math.max(-8, Math.min(55, b.speed + acc * dt));
  const steer = clamp1(Number(keys.has("KeyA")) - Number(keys.has("KeyD")) - (pad?.x ?? 0));
  b.steer +=
    ((steer * 0.54) / (1 + Math.abs(b.speed) * 0.06) - b.steer) *
    Math.min(1, 8 * dt);
  b.yaw += (b.speed * Math.tan(b.steer) * dt) / 2.65;
  const grip = 1 - Math.exp(-(hand ? 1.5 : 10) * dt);
  b.vx += (-Math.sin(b.yaw) * b.speed - b.vx) * grip;
  b.vz += (-Math.cos(b.yaw) * b.speed - b.vz) * grip;
  const x = b.x + b.vx * dt,
    z = b.z + b.vz * dt;
  if (ground(x, z, 1.35) === null) {
    b.speed *= -0.18;
    b.vx = b.vz = 0;
  } else {
    b.x = x;
    b.z = z;
  }
  const h = ground(b.x, b.z, 1.35) ?? 0;
  b.vy += ((h - b.y) * 110 - b.vy * 15) * dt;
  b.y += b.vy * dt;
  b.roll += (-b.steer * b.speed * 0.012 - b.roll) * grip;
  b.pitch += (acc * 0.003 - b.pitch) * grip;
}
export function walk(b, keys, angle, dt, ground, pad) {
  const side = Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + (pad?.x ?? 0),
    front = Number(keys.has("KeyW")) - Number(keys.has("KeyS")) + (pad?.y ?? 0);
  const length = Math.hypot(side, front),
    // A part-pushed stick walks slower; keys are always full speed.
    speed = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 7 : 3.4) * Math.min(1, length);
  if (length) {
    const dx = (side * Math.cos(angle) - front * Math.sin(angle)) / length,
      dz = (-side * Math.sin(angle) - front * Math.cos(angle)) / length;
    const x = b.x + dx * speed * dt,
      z = b.z + dz * speed * dt;
    if (ground(x, b.z, 0.3) !== null) b.x = x;
    if (ground(b.x, z, 0.3) !== null) b.z = z;
    const turn = Math.atan2(-dx, -dz) - b.yaw;
    b.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
  }
  const floor = ground(b.x, b.z, 0.3) ?? 0;
  if (b.y <= floor + 0.01 && keys.has("Space")) b.vy = 5;
  b.vy -= 14 * dt;
  b.y = Math.max(floor, b.y + b.vy * dt);
  if (b.y === floor) b.vy = 0;
  b.speed = length ? speed : 0;
}
