import * as T from "three";
// Local-space field effects keep their position relative to the moving chassis.
export function fieldCoil(root) {
  const points = 24,
    paths = 4,
    positions = new Float32Array(paths * (points - 1) * 6);
  const geo = new T.BufferGeometry(),
    attribute = new T.BufferAttribute(positions, 3);
  attribute.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", attribute);
  const arcs = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0xabfbff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  arcs.frustumCulled = false;
  root.add(arcs);
  const light = new T.PointLight(0x73e9ef, 0, 7);
  light.position.set(0, 1.8, 1.4);
  root.add(light);
  const trailMat = new T.MeshBasicMaterial({
    color: 0x79dfdf,
    transparent: true,
    side: T.DoubleSide,
    opacity: 0.35,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const trails = [-1, 1].map((s) => {
    const m = new T.Mesh(new T.PlaneGeometry(0.105, 1), trailMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(s * 0.85, 0.14, 2);
    root.add(m);
    return m;
  });
  let age = 0;
  return (speed, dt, reduced) => {
    age += dt;
    arcs.visible = speed >= 75;
    light.intensity = speed >= 60 ? Math.min(10, (speed - 59) * 0.45) : 0;
    for (const trail of trails) {
      trail.visible = speed >= 85;
      trail.scale.y = Math.max(0, speed - 82) * 0.34;
      trail.position.z = 2 + trail.scale.y * 0.5;
    }
    if (!arcs.visible) return;
    let index = 0;
    for (let path = 0; path < paths; path++) {
      const sign = path % 2 ? 1 : -1;
      for (let i = 0; i < points - 1; i++)
        for (const j of [i, i + 1]) {
          const f = j / (points - 1),
            env = Math.sin(f * Math.PI),
            phase = reduced ? age : Math.floor(age * 12) * 0.64;
          positions[index++] =
            sign * (0.45 + 0.62 * env) +
            env * 0.06 * Math.sin(j * 4.3 + phase * 11);
          positions[index++] =
            1.05 + env * (0.48 + 0.16 * Math.sin(j * 2.2 + phase + path));
          positions[index++] = 1.8 - f * (path < 2 ? 2.75 : 1.35);
        }
    }
    attribute.needsUpdate = true;
  };
}
