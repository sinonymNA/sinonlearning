// Gallery light, used by the live case on /materials and by scripts/materials-gallery.mjs for the still pictures,
// so that both look like the same room: a warm spot from above, a cool edge from behind, and soft panels to reflect.
export function galleryLight(THREE, renderer, scene, { shadows = true } = {}) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const room = new THREE.Scene(); room.background = new THREE.Color(0.035, 0.032, 0.03);
  const panel = (w, h, x, y, z, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(5, 5, 1, 10, 4, 7, 6.2, 5.2); panel(2.2, 9, -9, 3, 4, 2.6, 2.4, 2.1); panel(0.9, 9, 8, 3, -5, 3.2, 3.8, 4.8); panel(12, 4, 0, 1, 10, 0.55, 0.5, 0.45); panel(14, 14, 0, -8, 0, 0.16, 0.12, 0.08);
  const gen = new THREE.PMREMGenerator(renderer); scene.environment = gen.fromScene(room, 0.02).texture; gen.dispose();
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  const key = new THREE.DirectionalLight(0xffe9c9, 2.6); key.position.set(-2.4, 5, 3.2);
  const rim = new THREE.DirectionalLight(0xbfd2ff, 1.9); rim.position.set(3.5, 2.2, -3.5);
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 }); }
  scene.add(key, rim);
  return { key, rim };
}

/** Put a loaded model in the middle of its own group, `size` units across its longest side. */
export function centred(THREE, model, size = 2) {
  const box = new THREE.Box3().setFromObject(model, true), span = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = size / Math.max(span.x, span.y, span.z);
  const group = new THREE.Group(); model.position.sub(mid); group.add(model); group.scale.setScalar(k); group.userData.half = { x: (span.x * k) / 2, y: (span.y * k) / 2, z: (span.z * k) / 2 }; return group;
}

/** Glass that bends the room behind it draws as a gray plate on a see-through page, so it becomes plain clear glass. */
export function clearGlass(m) { if (!(m.transmission > 0)) return; m.transmission = 0; m.transparent = true; m.opacity = 0.16; m.roughness = 0.04; m.metalness = 0; m.depthWrite = false; }
