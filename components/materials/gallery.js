// The case at the entrance of /materials: real scans floating under a gallery light. They drift, lean with the pointer and
// turn when dragged. Drawing only; the still pictures underneath stay until each scan has arrived, or for good without WebGL.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { galleryLight, centred, clearGlass } from "./light.js";
import { NAMES, PIECES, PLACES } from "./pieces.mjs";

export function openCase(box, { onName } = {}) {
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, tall = matchMedia("(max-width:899px)"), shut = [], listen = (on, name, go) => { on.addEventListener(name, go, { passive: true }); shut.push(() => on.removeEventListener(name, go)); };
  const cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { return { end() {} }; }
  box.append(cv); shut.push(() => cv.remove());
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 1, 80), D = 5 / Math.tan(THREE.MathUtils.degToRad(11)); // 10 units high where the pieces stand
  const { key } = galleryLight(THREE, R, S); key.position.multiplyScalar(2.4); key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); key.shadow.camera.updateProjectionMatrix();

  // dust in the beam
  const dust = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "rgba(255,240,214,1)"); r.addColorStop(1, "rgba(255,240,214,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    let n = 7; const chance = () => ((n = (n * 16807) % 2147483647) / 2147483647), at = new Float32Array(110 * 3); for (let i = 0; i < 110; i++) { const y = chance() * 11 - 5.5, wide = 1 + (5.5 - y) * 0.36; at.set([(chance() - 0.5) * 2 * wide, y, (chance() - 0.5) * 4], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(at, 3)); const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.055, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending })); if (!still) S.add(p); return p; })();

  const things = []; let over = false, raf = 0, last = 0, seen = true, W = 1, H = 1, mx = 0, my = 0, tx = 0, ty = 0, held = null, dirty = true;
  const place = (o) => { const [x, y, size, z] = o.place[tall.matches ? "tall" : "wide"], a = W / H, k = (D - z) / D; o.home.set((x - 0.5) * 10 * a * k, (0.5 - y) * 10 * k, z); o.size = (size * 10 * Math.min(1, a) * k) / 2; };
  const measure = () => { W = box.clientWidth; H = box.clientHeight; if (!W || !H) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); things.forEach(place); dirty = true; };

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  PLACES.forEach((place_, i) => loader.loadAsync(`/materials/gallery/${place_.id}.glb`).then((g) => {
    if (over) return;
    g.scene.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; for (const q of [m.material].flat()) { if (q.map) q.map.anisotropy = 8; clearGlass(q); q.envMapIntensity = PIECES[place_.id].glow ?? 1; q.color?.multiplyScalar(PIECES[place_.id].lift ?? 1); } });
    const look = PIECES[place_.id], model = centred(THREE, g.scene), turn = new THREE.Group(), hold = new THREE.Group(); turn.add(model); turn.rotation.order = "ZXY"; hold.add(turn); S.add(hold);
    const o = { id: place_.id, i, place: place_, hold, turn, look, half: model.userData.half, home: new THREE.Vector3(), size: 1, spin: 0, push: 0, rise: still ? 0 : -0.9, v: 0 }; things.push(o); place(o); dirty = true;
    box.querySelector(`[data-piece="${place_.id}"]`)?.classList.add("gone");
  }).catch(() => {}));

  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), mid = new THREE.Vector3();
  const under = (e) => { const b = box.getBoundingClientRect(); at.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(at, cam); let best = null, near = 1; for (const o of things) { o.hold.getWorldPosition(mid); const r = o.size * Math.max(o.half.x, o.half.y), d = ray.ray.distanceToPoint(mid) / r; if (d < near) { near = d; best = o; } } return best; };
  listen(cv, "pointerdown", (e) => { const o = under(e); if (!o) return; held = { o, x: e.clientX }; o.push = 0; cv.setPointerCapture?.(e.pointerId); cv.style.cursor = "grabbing"; onName?.(NAMES[o.id]); });
  listen(cv, "pointermove", (e) => { if (held) { const d = e.clientX - held.x; held.x = e.clientX; held.o.spin += d * 0.011; held.o.push = d * 0.6; dirty = true; return; } if (e.pointerType !== "mouse") return; const o = under(e); cv.style.cursor = o ? "grab" : "auto"; if (o) onName?.(NAMES[o.id]); });
  for (const name of ["pointerup", "pointercancel"]) listen(cv, name, () => { held = null; cv.style.cursor = "auto"; });
  listen(window, "pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; } });

  const frame = (now) => {
    if (over) return; raf = requestAnimationFrame(frame); if (!seen || document.hidden) return; const dt = Math.min(0.034, (now - last) / 1000 || 0.016), t = now / 1000; last = now;
    if (still && !dirty && !held && !things.some((o) => Math.abs(o.push) > 0.01)) return; dirty = false;
    if (!still) { mx += (tx - mx) * Math.min(1, dt * 2.4); my += (ty - my) * Math.min(1, dt * 2.4); dust.rotation.y = Math.sin(t * 0.07) * 0.5; dust.position.y = Math.sin(t * 0.11) * 0.25; }
    cam.position.set(mx * 2.2, -my * 1.4, D); cam.lookAt(0, 0, 0);
    for (const o of things) {
      o.v += (-o.rise * 38 - o.v * 9) * dt; o.rise += o.v * dt; // it comes up on a spring
      if (held?.o !== o) { o.push *= Math.exp(-dt * 2.2); o.spin += o.push * dt * 0.6; }
      const drift = still ? 0 : 1, bob = Math.sin(t * 0.62 + o.i * 1.9) * (o.i ? 0.14 : 0.07) * drift;
      o.hold.position.set(o.home.x, o.home.y + bob + o.rise, o.home.z); o.hold.scale.setScalar(o.size);
      o.hold.rotation.set((o.look.tip ?? 0.16) * 0.6 + Math.sin(t * 0.4 + o.i) * 0.03 * drift, 0, Math.sin(t * 0.33 + o.i * 2.3) * (o.i ? 0.05 : 0.008) * drift);
      o.turn.rotation.set(0, (o.look.turn ?? 0) + o.spin + Math.sin(t * 0.23 + o.i * 1.3) * (o.i ? 0.55 : 0.4) * drift, o.look.roll ?? 0);
    }
    R.render(S, cam);
  };
  const eye = new IntersectionObserver((e) => { seen = e[0].isIntersecting; dirty = true; }); eye.observe(box); const size = new ResizeObserver(measure); size.observe(box); listen(tall, "change", measure); measure(); raf = requestAnimationFrame(frame);
  shut.push(() => { eye.disconnect(); size.disconnect(); S.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } }); S.environment?.dispose(); R.dispose(); R.forceContextLoss(); });
  return { end: () => { over = true; cancelAnimationFrame(raf); for (const f of shut) f(); } };
}
