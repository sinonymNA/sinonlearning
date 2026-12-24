// The front door's objects: an enamel pitcher that pours letters, a mango, a star lantern, a microphone and a jeepney.
// They are tied to empty boxes in the page (data-o) and move on springs. Same ways as components/throwlab/stage.js. Drawing only.
import * as THREE from "three";
import { jeepney } from "./jeepney.js";
const rad = (d) => (d * Math.PI) / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

export function stage(root) {
  const shut = [], still = matchMedia("(prefers-reduced-motion:reduce)").matches, listen = (on, name, go) => { on.addEventListener(name, go, { passive: true }); shut.push(() => on.removeEventListener(name, go)); };
  const cv = document.createElement("canvas"); cv.className = "stage"; cv.setAttribute("aria-hidden", "true"); let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { root.classList.add("flat"); return { pour() {}, end() {} }; }
  root.append(cv); shut.push(() => cv.remove()); R.toneMapping = THREE.NoToneMapping;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 400);
  { const e = new THREE.Scene(), box = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new THREE.Color(0.46, 0.47, 0.5); box(10, 6, 0, 9, 3, 2); box(3, 9, -9, 3, 4, 3); box(1.6, 9, 8, 2, 5, 3.4); box(16, 6, 0, -7, 3, 0.12); box(5, 1, 3, 5, 10, 4);
    const g = new THREE.PMREMGenerator(R); S.environment = g.fromScene(e, 0.03).texture; g.dispose(); }
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(-5, 8, 6); S.add(sun);
  const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2, ...o }), steel = mat(0xdfe2e6, { metalness: 1, roughness: 0.24, clearcoat: 0 }), dark = mat(0x24272c, { roughness: 0.55, clearcoat: 0.2 }), cream = mat(0xfdfaf0, { roughness: 0.32 }), guava = mat(0xf0386b), sea = mat(0x155a9c), mango = mat(0xffb81c);
  const night = matchMedia("(prefers-color-scheme:dark)"), dim = () => dark.color.set(night.matches ? 0x6b727b : 0x24272c); dim(); night.addEventListener("change", dim); shut.push(() => night.removeEventListener("change", dim));
  const M = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }, lathe = (p, m, seg = 72) => new THREE.Mesh(new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg), m);
  const round = (w, h, r, d, b) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 10 }).center(); };

  function pitcher() { // the lip is pulled out on one side to make a spout, and the handle sits across from it
    const o = new THREE.Group(), lip = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = clamp((y - 0.42) / 0.55, 0, 1), a = Math.atan2(z, x), k = Math.exp(-((a / 0.42) ** 2)) * up * up; p.setX(i, x + k * 0.34); p.setZ(i, z * (1 - k * 0.45)); p.setY(i, y + k * 0.07); } g.computeVertexNormals(); return g; };
    const out = [[0, -1], [0.56, -1], [0.63, -0.96], [0.7, -0.75], [0.74, -0.4], [0.71, 0], [0.6, 0.35], [0.5, 0.6], [0.48, 0.76], [0.53, 0.94]], a = lathe(out, cream); lip(a.geometry); o.add(a);
    const inn = lathe([[0.51, 0.94], [0.46, 0.76], [0.48, 0.6], [0.57, 0.35], [0.67, 0], [0.68, -0.6], [0, -0.7]], mat(0xfdfaf0, { side: 2, roughness: 0.4 })); lip(inn.geometry); o.add(inn);
    const rim = lathe([[0.505, 0.925], [0.515, 0.96], [0.535, 0.96], [0.545, 0.925], [0.525, 0.91], [0.505, 0.925]], sea); lip(rim.geometry); o.add(rim); o.add(lathe([[0.57, -1.01], [0.65, -0.985], [0.655, -0.95], [0.6, -0.95]], sea));
    for (const [y, r] of [[-0.18, 0.742], [-0.3, 0.75]]) { const b = lathe([[r - 0.012, y - 0.03], [r, y - 0.02], [r, y + 0.02], [r - 0.016, y + 0.03]], sea); o.add(b); }
    const h = new THREE.CatmullRomCurve3([[-0.5, 0.74], [-0.86, 0.72], [-1.06, 0.4], [-0.98, 0], [-0.7, -0.24]].map(([x, y]) => new THREE.Vector3(x, y, 0))); o.add(new THREE.Mesh(new THREE.TubeGeometry(h, 48, 0.075, 16), sea));
    o.add(M(new THREE.CircleGeometry(0.5, 48).rotateX(-Math.PI / 2), mat(0xffb01c, { roughness: 0.15 }), 0, 0.56)); o.scale.setScalar(0.88); return o;
  }
  function fruit() {
    const g = new THREE.SphereGeometry(0.78, 64, 48), p = g.attributes.position, c = [], A = new THREE.Color(0xffc21a), B = new THREE.Color(0xf2542d), C = new THREE.Color(0x9dbb2f), q = new THREE.Color();
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const z = p.getZ(i), t = y / 0.78; x = x * (1 - 0.12 * t) + 0.16 * (1 - t * t) - 0.1 + (t < -0.6 ? (t + 0.6) * 0.35 : 0); y *= 1.24; p.setXYZ(i, x, y, z * 0.86); q.copy(A).lerp(B, clamp(t * 0.75 + x * 0.4 - 0.1, 0, 0.85)).lerp(C, clamp((t - 0.72) * 2, 0, 0.6)); c.push(q.r, q.g, q.b); }
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const o = new THREE.Group(); o.add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, roughness: 0.5, clearcoat: 0.35 })));
    o.add(M(new THREE.CylinderGeometry(0.035, 0.055, 0.2, 12), mat(0x6b4a2a, { roughness: 0.8, clearcoat: 0 }), -0.1, 1.03)); const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.35, 0.24, 0.92, 0); s.quadraticCurveTo(0.35, -0.24, 0, 0); const lf = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.01, bevelThickness: 0.01 }), mat(0x2f8f4a)); lf.position.set(-0.09, 1.05, 0); lf.rotation.set(0.3, 0.2, 0.35); o.add(lf); return o;
  }
  function lantern() {
    const o = new THREE.Group(), pt = (r, a) => [Math.sin(a) * r, Math.cos(a) * r, 0], tri = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals(); return g; }, glow = (c) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.34, roughness: 0.35, clearcoat: 0.6, side: 2, flatShading: true }), two = [glow(0xf0386b), glow(0xffb81c)];
    for (let i = 0; i < 5; i++) for (const z of [0.3, -0.3]) for (const s of [1, -1]) { const a = (i * 2 * Math.PI) / 5; o.add(new THREE.Mesh(tri([0, 0, z], pt(0.95, a), pt(0.4, a + (s * Math.PI) / 5)), two[s > 0 ? 0 : 1])); }
    o.add(new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.035, 12, 80), cream)); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; o.add(M(new THREE.SphereGeometry(0.06, 16, 12), i % 2 ? sea : mango, Math.sin(a) * 0.98, Math.cos(a) * 0.98)); }
    for (const s of [1, -1]) { const t = new THREE.Group(); t.position.set(s * 0.6, -0.86, 0); t.add(M(new THREE.SphereGeometry(0.075, 16, 12), mango)); for (let i = 0; i < 9; i++) { const m = M(new THREE.CylinderGeometry(0.012, 0.016, 0.55, 6), i % 2 ? guava : mango, Math.sin(i * 0.7) * 0.05, -0.32, Math.cos(i * 0.7) * 0.05); t.add(m); } o.add(t); }
    o.position.y = 0.12; const h = new THREE.Group(); h.add(o); h.scale.setScalar(0.88); return h;
  }
  function mic() {
    const o = new THREE.Group(), net = document.createElement("canvas"); net.width = net.height = 256; const g = net.getContext("2d"); g.fillStyle = "#c9ced4"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#565b62"; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc(x * 16 + (y % 2) * 8 + 4, y * 16 + 8, 4.6, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(net); t.wrapS = t.wrapT = 1000; t.repeat.set(5, 3); t.colorSpace = THREE.SRGBColorSpace;
    o.add(M(new THREE.SphereGeometry(0.44, 48, 32), new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.7, roughness: 0.38 }), 0, 0.72)); o.add(M(new THREE.TorusGeometry(0.44, 0.045, 12, 64).rotateX(Math.PI / 2), steel, 0, 0.7)); o.add(lathe([[0.18, -1.12], [0.21, -1.1], [0.23, -1.0], [0.3, 0.22], [0.36, 0.36], [0.38, 0.44], [0, 0.44]], guava)); o.add(lathe([[0, -1.13], [0.18, -1.13], [0.2, -1.08]], dark)); o.add(M(round(0.12, 0.26, 0.05, 0.05, 0.015), cream, 0, -0.1, 0.29)); o.scale.setScalar(0.95); return o;
  }
  const ride = () => { const o = jeepney({ steel, dark, cream, guava, sea, mango }), h = new THREE.Group(); o.scale.setScalar(0.74); o.position.x = -0.08; h.add(o); return h; };

  const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(20,24,30,.32)"); r.addColorStop(0.5, "rgba(20,24,30,.11)"); r.addColorStop(1, "rgba(20,24,30,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const make = { pitcher, mango: fruit, parol: lantern, mic, jeepney: ride };
  const things = Object.keys(make).map((k, i) => { const g = make[k](), hold = new THREE.Group(), sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false })); sh.renderOrder = -1; hold.rotation.order = "ZXY"; hold.add(g); S.add(hold, sh); return { k, g, hold, sh, i, x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0, born: false, stops: [] }; }), jug = things[0];
  // the letters: a pool of small tiles that leave the lip, fall, and are used again
  const tile = round(0.52, 0.52, 0.12, 0.12, 0.035), side = [cream, mango, guava], faces = [..."ABGHIKLMNOPSTUWY", "NG"].map((ch) => { const c = document.createElement("canvas"); c.width = c.height = 128; const t = new THREE.CanvasTexture(c), go = () => { const g = c.getContext("2d"); g.clearRect(0, 0, 128, 128); g.fillStyle = "#1b1c1e"; g.font = `700 ${ch.length > 1 ? 66 : 92}px "Throw Hanken",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 64, 70); t.needsUpdate = true; }; go(); document.fonts?.load('700 40px "Throw Hanken"').then(go, () => {}); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }); }), plate = new THREE.PlaneGeometry(0.5, 0.5);
  const drops = Array.from({ length: 34 }, (_, i) => { const h = new THREE.Group(), f = M(plate, faces[i % faces.length], 0, 0, 0.1); h.add(new THREE.Mesh(tile, side[i % 7 === 3 ? 2 : i % 3 === 1 ? 1 : 0]), f); const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -0.1; h.add(b); h.visible = false; S.add(h); return { h, on: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, b: 0, vb: 0, s: 0 }; });

  let W = 0, H = 0, over = false, raf = 0, last = 0, mx = 0, my = 0, tx = 0, ty = 0, lean = 0, oldY = scrollY, want = 0, tilt = 0, vt = 0, owe = 0, nudge = 0;
  const field = root.querySelector(".spill");
  const measure = () => { W = document.documentElement.clientWidth; H = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75)); R.setSize(W, H, false); cam.aspect = W / H; cam.position.z = H / 100 / 2 / Math.tan(rad(12)); cam.updateProjectionMatrix(); for (const o of things) o.stops = [...root.querySelectorAll(`[data-o=${o.k}]`)].map((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, s: Math.min(b.width, b.height), r: e.dataset.r.split(",").map((v) => rad(+v)) }; }); };
  const goal = (o) => { const c = scrollY + H / 2, s = o.stops; let i = 0; while (i < s.length - 1 && c > s[i + 1].y) i++; if (i === s.length - 1 || c <= s[i].y) return s[i]; const a = s[i], b = s[i + 1], t = ease(clamp((c - a.y) / Math.max(1, b.y - H * 0.42 - a.y), 0, 1)); return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: mix(a.s, b.s, t), r: a.r.map((v, j) => mix(v, b.r[j], t)) }; };
  listen(window, "pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / W - 0.5; ty = e.clientY / H - 0.5; } });
  const grip = root.querySelector(".hero .disc"); listen(grip, "pointerdown", () => { nudge = 2.2; });
  const tip = new THREE.Vector3();
  const frame = (now) => {
    if (over) return; raf = requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min(0.034, (now - last) / 1000 || 0.016), t = now / 1000, sy = scrollY; last = now;
    mx += (tx - mx) * Math.min(1, dt * 4); my += (ty - my) * Math.min(1, dt * 4); lean += (clamp((sy - oldY) / Math.max(dt, 0.008) / 1000, -3, 3) - lean) * Math.min(1, dt * 6); oldY = sy; nudge = Math.max(0, nudge - dt);
    const front = sy < H * 0.5, rate = still ? 0 : want || (nudge ? 6 : front ? (Math.sin(t * 0.55 - 1.2) > -0.45 ? 5.5 : 0) : 0), to = still ? 0.42 : rate ? 1.22 : 0.1; vt += ((to - tilt) * 26 - vt * 7) * dt; tilt += vt * dt; // the pitcher tips on a spring of its own
    const fb = field.getBoundingClientRect(), mid = (fb.top + fb.height / 2 - H / 2) / H, away = ease(clamp(mid > 0 ? 1.4 - mid / 0.55 : 1.3 + mid / 0.42, 0, 1)); // the small things leave while a word is being read
    for (const o of things) {
      const g = goal(o); if (!g) continue; const gx = g.x + (o === jug ? 0 : (o.i % 2 ? -1 : 1) * W * 0.8 * away), gy = g.y - sy;
      if (!o.born || still) { o.x = gx; o.y = gy; o.s = still ? g.s : g.s * 0.55; o.born = true; }
      if (!still) { const k = 120 - o.i * 14, c = 2 * Math.sqrt(k) * 0.72, h = dt / 2; for (let j = 0; j < 2; j++) { o.vx += ((gx - o.x) * k - o.vx * c) * h; o.x += o.vx * h; o.vy += ((gy - o.y) * k - o.vy * c) * h; o.y += o.vy * h; o.vs += ((g.s - o.s) * 90 - o.vs * 14) * h; o.s += o.vs * h; } }
      const id = still ? 0 : 1, near = (o.i + 2) * 8, bob = Math.sin(t * 0.9 + o.i * 1.9) * o.s * 0.025 * id, vis = o.y > -o.s && o.y < H + o.s; o.hold.visible = o.sh.visible = vis; if (!vis) continue;
      o.hold.position.set((o.x - W / 2 - mx * near) / 100, (H / 2 - o.y + bob + my * near) / 100, 0); o.hold.scale.setScalar(Math.max(o.s, 1) / 212);
      o.hold.rotation.set(g.r[0] + my * 0.4 + lean * 0.1, g.r[1] + mx * 0.7 + Math.sin(t * 0.5 + o.i) * 0.14 * id * (o === jug ? 0.3 : 1), g.r[2] - mx * 0.14 - (o === jug ? tilt : Math.sin(t * 0.6 + o.i * 2) * 0.045 * id));
      const z = o.s / 190, far = 1 + z / cam.position.z; o.sh.position.set(((o.x - W / 2 - mx * near * 0.5) / 100) * far, ((H / 2 - o.y - o.s * 0.58) / 100) * far, -z); o.sh.scale.set((o.s * 1.1) / 100, (o.s * 0.18) / 100, 1); o.sh.material.opacity = o === jug ? 1 - clamp(tilt, 0, 1) * 0.5 : 1;
    }
    const size = clamp(jug.s * 0.17, 26, 58); if (rate && tilt > 0.95 && jug.hold.visible) { owe += rate * dt; while (owe > 1) { owe--; const d = drops.find((q) => !q.on); if (!d) break; jug.hold.updateMatrixWorld(true); tip.set(0.82, 0.96, 0).applyMatrix4(jug.g.matrixWorld); Object.assign(d, { on: true, x: tip.x * 100 + W / 2, y: H / 2 - tip.y * 100 + sy, vx: 60 + Math.random() * 90, vy: -30 + Math.random() * 50, a: Math.random() * 6, va: (Math.random() - 0.5) * 7, b: Math.random(), vb: (Math.random() - 0.5) * 5, s: size * 0.3 }); } }
    const floor = field.getBoundingClientRect().bottom + sy; // letters sink into the coloured field, or leave by the bottom of the window
    for (const d of drops) { if (!d.on) { d.h.visible = false; continue; } d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; d.b += d.vb * dt; d.s += (size - d.s) * Math.min(1, dt * 9); const y = d.y - sy; if (d.y > floor + size || y > H + size * 2) { d.on = false; d.h.visible = false; continue; } const sink = clamp((floor - d.y) / size + 0.6, 0, 1); d.h.visible = true; d.h.position.set((d.x - W / 2) / 100, (H / 2 - y) / 100, 0.6); d.h.rotation.set(d.b * 0.5, d.b, d.a * 0.35); d.h.scale.setScalar(Math.max(0.001, (d.s * sink) / 52)); }
    R.render(S, cam);
  };
  const eye = new ResizeObserver(measure); eye.observe(root); listen(window, "resize", measure); document.fonts?.ready.then(() => !over && measure()); measure(); raf = requestAnimationFrame(frame);
  shut.push(() => { eye.disconnect(); S.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); S.environment?.dispose(); R.dispose(); R.forceContextLoss(); });
  return { pour: (r) => { want = r; }, end: () => { over = true; cancelAnimationFrame(raf); for (const f of shut) f(); } };
}
