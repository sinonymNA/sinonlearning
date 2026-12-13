import { T, box, tube, orb, part, paint } from "../engine/art";
const skin = [0xb97850, 0x996648, 0xc28a61].map((c) => paint(c));
const linen = [0xeee1c4, 0xb27054, 0x778e87, 0xd1ad81].map((c) => paint(c)),
  hair = paint(0x302824),
  boots = paint(0x4f4035),
  suit = paint(0x596e78),
  scarf = paint(0xc47140);
export function person(seed, traveler = false) {
  const root = new T.Group(),
    trunk = new T.Group();
  root.add(trunk);
  const cloth = traveler ? suit : linen[seed % 4],
    face = skin[seed % 3];
  part(trunk, tube, cloth, 0, 1.02, 0, 0.23, 0.53, 0.16);
  part(trunk, orb, face, 0, 1.53, -0.015, 0.148, 0.19, 0.14);
  part(trunk, orb, hair, 0, 1.65, 0.01, 0.154, 0.095, 0.147);
  part(
    trunk,
    box,
    traveler ? scarf : linen[(seed + 1) % 4],
    0,
    1.22,
    -0.005,
    0.44,
    0.13,
    0.31,
  ).rotation.z = 0.14;
  part(trunk, tube, face, 0, 1.32, 0, 0.074, 0.13, 0.074);
  part(trunk, orb, face, 0, 1.51, -0.147, 0.031, 0.039, 0.035);
  for (const s of [-1, 1]) {
    part(trunk, orb, hair, s * 0.057, 1.559, -0.138, 0.021, 0.012, 0.008);
    part(trunk, orb, face, s * 0.145, 1.53, 0, 0.023, 0.041, 0.026);
  }
  if (traveler) {
    part(trunk, box, boots, 0, 1.1, 0.18, 0.32, 0.42, 0.15);
    part(trunk, box, scarf, -0.11, 1.1, -0.145, 0.048, 0.3, 0.028).rotation.z =
      -0.2;
  } else {
    part(trunk, tube, cloth, 0, 0.77, 0, 0.235, 0.25, 0.17);
    part(trunk, tube, linen[(seed + 2) % 4], 0, 0.88, 0, 0.237, 0.059, 0.171);
    if (seed % 3 === 1)
      part(trunk, orb, hair, 0, 1.57, 0.13, 0.108, 0.12, 0.09);
    if (seed % 4 === 3) {
      part(
        trunk,
        box,
        linen[0],
        -0.12,
        1.06,
        -0.142,
        0.072,
        0.38,
        0.043,
      ).rotation.z = -0.4;
      part(trunk, orb, boots, 0.17, 0.85, -0.12, 0.115, 0.15, 0.08);
    }
    if (seed % 5 === 0)
      part(trunk, tube, linen[3], 0, 1, 0.22, 0.18, 0.42, 0.16);
  }
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(s * 0.105, 0.81, 0);
    trunk.add(leg);
    legs.push(leg);
    part(leg, tube, traveler ? suit : face, 0, -0.35, 0, 0.084, 0.72, 0.083);
    part(leg, orb, boots, 0, -0.73, -0.043, 0.09, 0.07, 0.14);
    const arm = new T.Group();
    arm.position.set(s * 0.26, 1.24, 0);
    trunk.add(arm);
    arms.push(arm);
    part(arm, tube, traveler ? suit : face, 0, -0.23, 0, 0.065, 0.5, 0.067);
  }
  return {
    root,
    animate(t, speed) {
      const step = Math.sin(t) * (speed ? 0.58 : 0.025);
      legs[0].rotation.x = arms[1].rotation.x = step;
      legs[1].rotation.x = arms[0].rotation.x = -step;
      trunk.position.y = Math.abs(step) * 0.055;
    },
  };
}
