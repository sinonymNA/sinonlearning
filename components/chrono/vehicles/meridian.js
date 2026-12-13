import { T, box, tube, part, paint, lamp } from "../engine/art";
function shell(rows) {
  const vertices = [],
    indices = [];
  for (const [z, bottom, top, width, roof] of rows)
    vertices.push(
      -width,
      bottom,
      z,
      width,
      bottom,
      z,
      roof,
      top,
      z,
      -roof,
      top,
      z,
    );
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      let a = i * 4 + j,
        b = i * 4 + ((j + 1) % 4);
      indices.push(a, b, b + 4, a, b + 4, a + 4);
    }
  const end = vertices.length / 3 - 4;
  indices.push(0, 2, 1, 0, 3, 2, end, end + 1, end + 2, end, end + 2, end + 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function meridian() {
  const root = new T.Group(),
    frame = new T.Group();
  root.add(frame);
  const metal = paint(0xa7b3ba, 0.84, 0.27),
    dark = paint(0x192027, 0.58, 0.38),
    rubber = paint(0x191a1d),
    glass = paint(0x30505a, 0.65, 0.13),
    seat = paint(0x8e513c),
    rim = paint(0xb9aba1, 0.85, 0.3),
    amber = lamp(0xff9446),
    cyan = lamp(0x70fff0),
    tail = lamp(0xfe371d),
    light = lamp(0xffedc2);
  for (const m of [metal, glass, dark]) m.side = T.DoubleSide;
  function hull(rows, m) {
    const n = new T.Mesh(shell(rows), m);
    n.castShadow = true;
    frame.add(n);
  }
  hull(
    [
      [-2.55, 0.35, 0.55, 0.87, 0.9],
      [-1.45, 0.31, 0.85, 1.08, 1.04],
      [0.95, 0.32, 0.95, 1.09, 1.03],
      [2.25, 0.44, 0.89, 0.94, 0.92],
    ],
    metal,
  );
  hull(
    [
      [-2.54, 0.27, 0.38, 0.88, 0.89],
      [-1, 0.25, 0.38, 1, 1.05],
      [2.3, 0.28, 0.46, 0.94, 0.94],
    ],
    dark,
  );
  const windshield = glass.clone();
  windshield.transparent = true;
  windshield.opacity = 0.54;
  hull(
    [
      [-1.05, 0.81, 0.82, 0.96, 0.95],
      [-0.38, 0.81, 1.52, 0.97, 0.72],
      [0.57, 0.84, 1.47, 0.96, 0.71],
      [1.27, 0.9, 0.92, 0.94, 0.91],
    ],
    windshield,
  );
  part(frame, box, metal, 0, 1.52, 0.09, 1.47, 0.09, 1.01);
  const wheelGroups = [],
    wheels = [],
    doors = [];
  for (const s of [-1, 1]) {
    const hinge = new T.Group();
    hinge.position.set(s * 0.72, 1.49, 0.03);
    frame.add(hinge);
    doors.push(hinge);
    const pillar = part(
      hinge,
      box,
      metal,
      s * 0.13,
      -0.31,
      0.53,
      0.065,
      0.68,
      0.09,
    );
    pillar.rotation.z = s * 0.31;
    part(hinge, box, metal, s * 0.29, -0.7, 0, 0.095, 0.25, 1.32);
    part(frame, box, dark, s * 1.07, 0.48, 0, 0.04, 0.065, 2.6);
    for (const z of [-1.58, 1.42]) {
      const arch = new T.Mesh(
        new T.TorusGeometry(0.456, 0.043, 6, 24, Math.PI),
        metal,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(s * 1.087, 0.42, z);
      frame.add(arch);
    }
    const rocker = part(
      frame,
      box,
      metal,
      s * 1.068,
      0.38,
      -0.06,
      0.11,
      0.12,
      2.06,
    );
    rocker.rotation.x = -0.025;
    for (let j = 0; j < 5; j++)
      part(
        frame,
        box,
        dark,
        s * 1.057,
        0.71,
        0.5 + j * 0.09,
        0.032,
        0.16,
        0.036,
      ).rotation.x = -0.28;
    part(frame, box, dark, s * 0.79, 1.25, -0.22, 0.24, 0.052, 0.08);
    part(frame, box, metal, s * 0.94, 1.29, -0.21, 0.24, 0.104, 0.16);
    const rail = part(
      frame,
      box,
      metal,
      s * 0.83,
      1.16,
      -0.68,
      0.061,
      0.93,
      0.068,
    );
    rail.rotation.x = 0.77;
    rail.rotation.z = s * 0.28;
    part(frame, box, light, s * 0.65, 0.54, -2.55, 0.42, 0.1, 0.04);
    part(frame, box, tail, s * 0.64, 0.7, 2.24, 0.48, 0.09, 0.045);
    part(frame, box, seat, s * 0.45, 0.89, 0.22, 0.54, 0.15, 0.56);
    const back = part(frame, box, seat, s * 0.45, 1.07, 0.47, 0.52, 0.5, 0.15);
    back.rotation.x = -0.14;
    for (const z of [-1.58, 1.42]) {
      const pivot = new T.Group();
      pivot.position.set(s * 1.01, 0.425, z);
      frame.add(pivot);
      wheelGroups.push(pivot);
      const w = new T.Group();
      pivot.add(w);
      wheels.push(w);
      part(w, tube, rubber, 0, 0, 0, 0.424, 0.22, 0.424).rotation.z =
        Math.PI / 2;
      part(w, tube, dark, s * 0.12, 0, 0, 0.31, 0.026, 0.31).rotation.z =
        Math.PI / 2;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        part(
          w,
          box,
          rim,
          s * 0.14,
          0.17 * Math.cos(a),
          0.17 * Math.sin(a),
          0.024,
          0.19,
          0.05,
        ).rotation.x = a;
      }
    }
    const path = new T.CatmullRomCurve3([
      new T.Vector3(s * 1.05, 0.66, 0.72),
      new T.Vector3(s * 1.09, 1.05, 1.3),
      new T.Vector3(s * 0.7, 1.12, 1.98),
    ]);
    frame.add(new T.Mesh(new T.TubeGeometry(path, 20, 0.036, 8, false), amber));
  }
  for (let i = 0; i < 9; i++)
    part(frame, box, dark, 0, 0.99, 1.12 + i * 0.116, 1.45, 0.1, 0.055);
  for (let i = -2; i <= 2; i++)
    part(frame, tube, cyan, i * 0.24, 1.12, 1.69, 0.085, 0.27, 0.085);
  part(frame, box, dark, 0, 1.05, -0.68, 1.46, 0.18, 0.3);
  const steering = new T.Mesh(new T.TorusGeometry(0.19, 0.027, 8, 24), dark);
  steering.position.set(-0.45, 1.15, -0.46);
  frame.add(steering);
  const dash = document.createElement("canvas");
  dash.width = 512;
  dash.height = 128;
  const ctx = dash.getContext("2d"),
    display = new T.CanvasTexture(dash);
  const instruments = new T.Mesh(
    new T.PlaneGeometry(0.94, 0.235),
    new T.MeshBasicMaterial({ map: display }),
  );
  instruments.position.set(-0.15, 1.14, -0.505);
  frame.add(instruments);
  let lastSpeed = -1,
    lastYear;
  function gauges(v, year) {
    ctx.fillStyle = "#182528";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#ffbe7a";
    ctx.font = "bold 42px monospace";
    ctx.fillText(v + " MPH", 15, 63);
    ctx.font = "20px monospace";
    ctx.fillText(
      "FROM " + (year === 1500 ? 1986 : "----") + "   NOW " + year,
      12,
      98,
    );
    ctx.fillText("DEST 1500", 310, 98);
    for (let i = 0; i < 2; i++) {
      const x = 308 + i * 106;
      ctx.strokeStyle = "#a6c6b6";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, 64, 37, Math.PI, 0);
      ctx.stroke();
      const a = Math.PI + ((v % 110) / 110) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 32 * Math.cos(a), 64 + 32 * Math.sin(a));
      ctx.stroke();
    }
    display.needsUpdate = true;
  }
  const badge = document.createElement("canvas");
  badge.width = 512;
  badge.height = 64;
  const label = badge.getContext("2d");
  label.fillStyle = "#243038";
  label.fillRect(0, 0, 512, 64);
  label.font = "38px monospace";
  label.textAlign = "center";
  label.fillStyle = "#d4dbd0";
  label.fillText("M E R I D I A N", 256, 46);
  const brand = new T.Mesh(
    new T.PlaneGeometry(1.04, 0.13),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(badge) }),
  );
  brand.position.set(0, 0.63, 2.257);
  frame.add(brand);
  const beam = new T.SpotLight(0xffeac2, 78, 42, 0.48, 0.5, 1.25);
  beam.position.set(0, 0.65, -2);
  beam.target.position.set(0, 0.1, -22);
  root.add(beam, beam.target);
  return {
    root,
    update(b, dt, open, lights, brake, year) {
      const v = Math.round(Math.abs(b.speed) * 2.23694);
      if (v !== lastSpeed || year !== lastYear) {
        gauges(v, year);
        lastSpeed = v;
        lastYear = year;
      }
      root.position.set(b.x, b.y, b.z);
      root.rotation.y = b.yaw;
      frame.rotation.x = b.pitch;
      frame.rotation.z = b.roll;
      wheels.forEach((w) => (w.rotation.x -= (b.speed * dt) / 0.424));
      wheelGroups.forEach((p, i) => (p.rotation.y = i % 2 === 0 ? b.steer : 0));
      doors.forEach(
        (d, i) =>
          (d.rotation.z +=
            ((i ? 1 : -1) * (open ? 1.15 : 0) - d.rotation.z) *
            Math.min(1, dt * 6)),
      );
      steering.rotation.z = b.steer * 4;
      beam.visible = lights;
      light.emissiveIntensity = lights ? 3 : 0.1;
      tail.emissiveIntensity = brake ? 4 : 0.6;
      cyan.emissiveIntensity = 1 + Math.abs(b.speed) * 0.1;
    },
  };
}
