import * as T from "three";
export { T };
export const box = new T.BoxGeometry(1, 1, 1),
  tube = new T.CylinderGeometry(1, 1, 1, 16),
  orb = new T.SphereGeometry(1, 12, 8);
export function paint(color, metalness = 0, roughness = 0.78) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export function lamp(color, intensity = 2) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
  });
}
export function part(parent, geo, mat, x, y, z, w, h, d) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function grain(base, brick = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 3500; i++) {
    g.fillStyle = i % 2 ? "rgba(25,19,14,.10)" : "rgba(255,244,215,.13)";
    g.fillRect(
      Math.random() * 128,
      Math.random() * 128,
      1 + Math.random() * 3,
      1,
    );
  }
  if (brick) {
    g.strokeStyle = "rgba(48,36,25,.36)";
    for (let y = 0; y < 128; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      for (let x = y % 32 ? 16 : 0; x < 128; x += 32) {
        g.moveTo(x, y);
        g.lineTo(x, y + 16);
      }
      g.stroke();
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  const material = new T.MeshStandardMaterial({ map: tex, roughness: 0.87 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
 vec4 surface=vec4(position,1.);
 #ifdef USE_INSTANCING
 surface=instanceMatrix*surface;
 #endif
 surface=modelMatrix*surface;
 vec3 face=abs(normal);
 vMapUv=(face.y>.55?surface.xz:face.x>.55?surface.zy:surface.xy)*.28;
 `,
    );
  };
  return material;
}
// Group repeated static parts by geometry/material for one draw call per batch.
export function batch(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((n) => {
    if (!n.isMesh || n.isInstancedMesh) return;
    const key = n.geometry.uuid + n.material.uuid;
    const list = groups.get(key) || [];
    list.push(n);
    groups.set(key, list);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const first = list[0],
      mesh = new T.InstancedMesh(first.geometry, first.material, list.length);
    list.forEach((n, i) => {
      mesh.setMatrixAt(i, n.matrixWorld);
      n.removeFromParent();
    });
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
}
export function sky(scene, day) {
  scene.background = new T.Color(day ? 0xb8d4da : 0x101c26);
  scene.fog = new T.FogExp2(day ? 0xc5ccbf : 0x142634, day ? 0.0038 : 0.009);
  const sun = new T.DirectionalLight(day ? 0xffdea7 : 0xc5f5ff, day ? 3 : 3.5);
  sun.position.set(-38, 56, 22);
  sun.castShadow = true;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -65;
  sun.shadow.camera.right = sun.shadow.camera.top = 65;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0003;
  scene.add(
    sun,
    new T.HemisphereLight(
      day ? 0xc9e7ff : 0x9bc9db,
      day ? 0xa57c56 : 0x414258,
      day ? 1.7 : 1.2,
    ),
  );
  return sun;
}
