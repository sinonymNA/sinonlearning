// The front door's objects: a desk globe that turns to the unit you point at, a porcelain vase, a compass, a pencil and a stapled test.
// They are tied to empty boxes in the page (data-o) and move on springs. Same ways as components/salin/stage.js. Drawing only.
import * as THREE from "three";
import { geoEquirectangular, geoGraticule10, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import world from "world-atlas/land-110m.json";
const rad = (d) => (d * Math.PI) / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

// `kit` gives another page its own objects (components/materials/objects.js); the first one is the large one.
export function stage(root, kit) {
  const shut = [], still = matchMedia("(prefers-reduced-motion:reduce)").matches, listen = (on, name, go) => { on.addEventListener(name, go, { passive: true }); shut.push(() => on.removeEventListener(name, go)); };
  const cv = document.createElement("canvas"); cv.className = "stage"; cv.setAttribute("aria-hidden", "true"); let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { root.classList.add("flat"); return { turn() {}, end() {} }; }
  root.append(cv); shut.push(() => cv.remove()); R.toneMapping = THREE.NoToneMapping;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 400);
  { const e = new THREE.Scene(), box = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new THREE.Color(0.46, 0.47, 0.5); box(10, 6, 0, 9, 3, 2); box(3, 9, -9, 3, 4, 3); box(1.6, 9, 8, 2, 5, 3.4); box(16, 6, 0, -7, 3, 0.12); box(5, 1, 3, 5, 10, 4);
    const g = new THREE.PMREMGenerator(R); S.environment = g.fromScene(e, 0.03).texture; g.dispose(); }
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(-5, 8, 6); S.add(sun);
  const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2, ...o }), brass = mat(0xd9a441, { metalness: 1, roughness: 0.26, clearcoat: 0 }), wood = mat(0x6b3a22, { roughness: 0.5, clearcoat: 0.5 }), white = mat(0xfbfaf6, { roughness: 0.6, clearcoat: 0.1 }), red = mat(0xd8432b);
  const M = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }, lathe = (p, m, seg = 72) => new THREE.Mesh(new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg), m);
  const paint = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c), go = () => { draw(c.getContext("2d"), w, h); t.needsUpdate = true; }; go(); document.fonts?.load('700 40px "Throw Hanken"').then(() => !over && go(), () => {}); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  let W = 0, H = 0, over = false, raf = 0, last = 0, mx = 0, my = 0, tx = 0, ty = 0, lean = 0, oldY = scrollY, ball = null, spin = rad(-20), vs = 0, tilt = rad(18), vt = 0, aim = null, flick = 0;

  function globe() {
    const o = new THREE.Group(), map = paint(2048, 1024, (g, w, h) => {
      const p = geoPath(geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, h / 2]), g), land = feature(world, world.objects.land); g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, w, h);
      g.beginPath(); p(geoGraticule10()); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1.5; g.stroke(); g.beginPath(); p(land); g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 12; g.lineJoin = "round"; g.stroke();
      g.beginPath(); p(land); g.fillStyle = "#f3e3bd"; g.fill(); g.strokeStyle = "#8c6a35"; g.lineWidth = 2; g.stroke(); });
    ball = new THREE.Mesh(new THREE.SphereGeometry(0.8, 96, 64), mat(0xffffff, { map, roughness: 0.34 })); const axis = new THREE.Group(); axis.add(ball); axis.rotation.z = rad(-14); axis.position.y = 0.16; ball.rotation.order = "XYZ";
    axis.add(M(new THREE.TorusGeometry(0.89, 0.028, 16, 120, Math.PI).rotateZ(-Math.PI / 2), brass)); for (const s of [1, -1]) { axis.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 20), brass, 0, s * 0.86)); axis.add(M(new THREE.SphereGeometry(0.052, 24, 16), brass, 0, s * 0.95)); }
    o.add(axis); o.add(lathe([[0, -1.16], [0.52, -1.16], [0.54, -1.12], [0.5, -1.06], [0.36, -1.03], [0.14, -0.97], [0.085, -0.9], [0.1, -0.84], [0.075, -0.78], [0.06, -0.72], [0, -0.72]], wood)); o.add(lathe([[0.1, -0.845], [0.115, -0.83], [0.1, -0.815]], brass)); o.scale.setScalar(0.96); return o;
  }
  function vase() { // blue and white, after the bottles of the Ming kilns: bands, waves, leaves and flowers
    const o = new THREE.Group(), out = [[0.3, -1], [0.33, -0.98], [0.34, -0.9], [0.46, -0.74], [0.6, -0.46], [0.63, -0.2], [0.56, 0.06], [0.38, 0.28], [0.22, 0.44], [0.165, 0.62], [0.17, 0.8], [0.235, 0.96], [0.255, 1]], curve = new THREE.SplineCurve(out.map((q) => new THREE.Vector2(...q))).getPoints(90);
    const map = paint(1024, 1024, (g, w, h) => {
      g.fillStyle = "#f7f8f7"; g.fillRect(0, 0, w, h); const Y = (v) => h - v * h, blue = "#1f4e9c"; g.strokeStyle = g.fillStyle = blue; g.lineCap = "round"; const band = (v, t) => g.fillRect(0, Y(v) - t / 2, w, t);
      for (const [v, t] of [[0.03, 14], [0.065, 5], [0.2, 5], [0.225, 9], [0.565, 9], [0.59, 5], [0.72, 5], [0.95, 12], [0.985, 16]]) band(v, t);
      g.lineWidth = 7; for (let i = 0; i < 16; i++) { const x = (i + 0.5) * (w / 16); g.beginPath(); g.moveTo(x - 26, Y(0.075)); g.quadraticCurveTo(x - 24, Y(0.15), x, Y(0.185)); g.quadraticCurveTo(x + 24, Y(0.15), x + 26, Y(0.075)); g.stroke(); g.beginPath(); g.ellipse(x, Y(0.115), 9, 26, 0, 0, 7); g.fill(); }
      g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = Y(0.395) + Math.sin((x / w) * Math.PI * 8) * 62; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
      for (let i = 0; i < 8; i++) { const x = (i + 0.25) * (w / 8) + (i % 2 ? 0 : 0), up = i % 2 ? 1 : -1, y = Y(0.395) + up * 26; for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * 25, y + Math.sin(a) * 27, 17, 10, a, 0, 7); g.globalAlpha = 0.82; g.fill(); } g.globalAlpha = 1; g.fillStyle = "#f7f8f7"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = blue; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 58, y - up * 66, 26, 11, s * up * 0.7, 0, 7); g.fill(); } }
      g.lineWidth = 6; for (let i = 0; i < 20; i++) { const x = (i + 0.5) * (w / 20); g.beginPath(); g.moveTo(x, Y(0.605)); g.lineTo(x, Y(0.7)); g.stroke(); g.beginPath(); g.arc(x, Y(0.655), 13, 0, 7); g.stroke(); }
      for (let i = 0; i < 10; i++) { const x = (i + 0.5) * (w / 10); g.beginPath(); g.moveTo(x - 32, Y(0.735)); g.quadraticCurveTo(x - 10, Y(0.84), x, Y(0.925)); g.quadraticCurveTo(x + 10, Y(0.84), x + 32, Y(0.735)); g.stroke(); } });
    const g = new THREE.LatheGeometry(curve, 96), glaze = mat(0xffffff, { map, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }); o.add(new THREE.Mesh(g, glaze)); o.add(lathe([[0.255, 1], [0.235, 1.005], [0.21, 0.96], [0.14, 0.8], [0.13, 0.62]], mat(0xf7f8f7, { side: 2, roughness: 0.2 }))); o.add(lathe([[0, -1], [0.3, -1]], white)); o.scale.setScalar(0.92); return o;
  }
  function compass() {
    const o = new THREE.Group(), c = new THREE.Group(); c.rotation.x = Math.PI / 2; o.add(c); c.add(lathe([[0, -0.2], [0.74, -0.2], [0.86, -0.16], [0.92, -0.06], [0.93, 0.08], [0.9, 0.17], [0.83, 0.19], [0.79, 0.12]], brass, 96));
    const face = paint(512, 512, (g, n) => { const k = n / 2; g.fillStyle = "#fbf6e6"; g.fillRect(0, 0, n, n); g.save(); g.translate(k, k); for (let i = 0; i < 72; i++) { g.fillStyle = "#3b2a18"; g.fillRect(i % 9 ? -1.2 : -3, -k * 0.95, i % 9 ? 2.4 : 6, i % 9 ? 12 : 24); g.rotate(Math.PI / 36); }
      for (let i = 0; i < 8; i++) { const long = i % 2 ? 0.42 : 0.62; for (const s of [1, -1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(s * k * 0.1, -k * 0.13); g.lineTo(0, -k * long); g.closePath(); g.fillStyle = s > 0 ? "#1f4e8c" : "#f0b43c"; g.fill(); } g.rotate(Math.PI / 4); }
      g.fillStyle = "#1b1c1e"; g.font = '700 62px "Throw Hanken",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; for (const [l, a] of [["N", 0], ["E", 1], ["S", 2], ["W", 3]]) { const q = (a * Math.PI) / 2; g.fillText(l, Math.sin(q) * k * 0.74, -Math.cos(q) * k * 0.74 + 4); } g.restore(); });
    o.add(M(new THREE.CircleGeometry(0.8, 80), mat(0xffffff, { map: face, roughness: 0.6, clearcoat: 0 }), 0, 0, 0.1)); const needle = new THREE.Group(), half = (m, s) => { const q = new THREE.Shape(); q.moveTo(-0.065, 0); q.lineTo(0, s * 0.62); q.lineTo(0.065, 0); return new THREE.Mesh(new THREE.ExtrudeGeometry(q, { depth: 0.02, bevelEnabled: false }), m); };
    needle.add(half(red, 1), half(mat(0xe8ebee, { metalness: 1, roughness: 0.25 }), -1), M(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 24).rotateX(Math.PI / 2), brass, 0, 0, 0.02)); needle.position.z = 0.15; needle.name = "needle"; o.add(needle);
    o.add(M(new THREE.CircleGeometry(0.8, 64), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.1, roughness: 0.04, clearcoat: 1 }), 0, 0, 0.2)); o.add(M(new THREE.TorusGeometry(0.13, 0.035, 12, 40), brass, 0, 1.05)); return o;
  }
  function pencil() {
    const o = new THREE.Group(), a = new THREE.Group(), r = 0.105, yellow = mat(0xf5b921, { roughness: 0.32 }); a.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.62, 6, 1), yellow)); const cone = new THREE.CylinderGeometry(0.03, r, 0.3, 24), bare = mat(0xe9c48d, { roughness: 0.75, clearcoat: 0 }); a.add(M(cone, bare, 0, 0.955)); a.add(M(new THREE.ConeGeometry(0.031, 0.1, 20), mat(0x2b2d31, { roughness: 0.5 }), 0, 1.15));
    a.add(M(new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.2, 32), mat(0xcfd4d9, { metalness: 1, roughness: 0.28, clearcoat: 0 }), 0, -0.9)); for (const y of [-0.84, -0.9, -0.96]) a.add(M(new THREE.TorusGeometry(r * 1.05, 0.012, 8, 40).rotateX(Math.PI / 2), brass, 0, y)); a.add(M(new THREE.CylinderGeometry(r * 0.98, r * 0.92, 0.18, 32), mat(0xe8857d, { roughness: 0.8, clearcoat: 0 }), 0, -1.08));
    a.rotation.z = rad(-38); o.add(a); return o;
  }
  function packet() { // a stapled test: the top sheet is printed, with a few bubbles filled in
    const o = new THREE.Group(), w = 1.36, h = 1.76, sheet = (z, dx, r) => { const m = M(new THREE.BoxGeometry(w, h, 0.012), white, dx, 0, z); m.rotation.z = r; return m; }; for (let i = 0; i < 6; i++) o.add(sheet(-i * 0.02, (i % 3) * 0.008, (i % 2 ? 1 : -1) * i * 0.004));
    const face = paint(512, 662, (g, a, b) => { g.fillStyle = "#fdfdfb"; g.fillRect(0, 0, a, b); g.fillStyle = "#1b1c1e"; g.font = '700 34px "Throw Hanken",sans-serif'; g.fillText("Unit 3 test", 44, 76); g.fillRect(44, 98, a - 88, 3); g.fillStyle = "#1f4e8c"; g.fillRect(44, 124, 5, 96); g.fillStyle = "#9da3aa"; for (let i = 0; i < 5; i++) g.fillRect(62, 128 + i * 19, i === 4 ? 210 : a - 116 - (i % 3) * 14, 7); for (let i = 0; i < 8; i++) { const col = i % 2, x = 44 + col * 222, y = 262 + Math.floor(i / 2) * 94; g.fillStyle = "#5d6167"; g.fillRect(x, y, 176 - (i % 3) * 20, 7); for (let k = 0; k < 4; k++) { const on = k === [2, 0, 3, 1, 1, 2, 0, 3][i]; g.beginPath(); g.arc(x + 9 + k * 44, y + 38, 11, 0, 7); g.lineWidth = 3; g.strokeStyle = "#5d6167"; if (on) { g.fillStyle = "#1b1c1e"; g.fill(); } g.stroke(); } } });
    o.add(M(new THREE.PlaneGeometry(w, h), mat(0xffffff, { map: face, roughness: 0.7, clearcoat: 0 }), 0, 0, 0.0075)); const pin = M(new THREE.CapsuleGeometry(0.012, 0.13, 6, 12), mat(0xcfd4d9, { metalness: 1, roughness: 0.25 }), -0.55, 0.78, 0.016); pin.rotation.z = rad(-52); o.add(pin); o.scale.setScalar(1.02); return o;
  }

  const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(20,24,30,.32)"); r.addColorStop(0.5, "rgba(20,24,30,.11)"); r.addColorStop(1, "rgba(20,24,30,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const make = kit ? kit({ THREE, M, mat, lathe, paint, brass, white, red, rad, globe, pencil, packet }) : { globe, vase, compass, pencil, packet };
  const things = Object.keys(make).map((k, i) => { const g = make[k](), hold = new THREE.Group(), sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false })); sh.renderOrder = -1; hold.rotation.order = "ZXY"; hold.add(g); S.add(hold, sh); return { k, g, hold, sh, i, x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0, born: false, stops: [] }; }), main = things[0], needle = things.find((o) => o.k === "compass")?.g.getObjectByName("needle");
  const course = root.querySelector(".course");
  const measure = () => { W = document.documentElement.clientWidth; H = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75)); R.setSize(W, H, false); cam.aspect = W / H; cam.position.z = H / 100 / 2 / Math.tan(rad(12)); cam.updateProjectionMatrix(); for (const o of things) o.stops = [...root.querySelectorAll(`[data-o=${o.k}]`)].map((e) => { const b = e.getBoundingClientRect(), stick = getComputedStyle(e).position === "sticky" && e.closest("[data-stick]"); if (!stick) return { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, s: Math.min(b.width, b.height), r: e.dataset.r.split(",").map((v) => rad(+v)) }; const p = stick.getBoundingClientRect(); return { x: b.left + b.width / 2, y: p.top + scrollY + H / 2, end: p.bottom + scrollY - H / 2, s: Math.min(b.width, b.height), r: e.dataset.r.split(",").map((v) => rad(+v)) }; }); };
  // Where a thing should be. A stop inside a sticky box holds it in the middle of the window while its section passes.
  const goal = (o) => { const c = scrollY + H / 2, s = o.stops; if (!s.length) return null; let i = 0; while (i < s.length - 1 && c > s[i + 1].y) i++; const here = (q) => (q.end ? { ...q, y: clamp(c, q.y, Math.max(q.y, q.end)) } : q); if (i === s.length - 1 || c <= s[i].y) return here(s[i]); const a = here(s[i]), b = s[i + 1], from = s[i].end ?? a.y, t = ease(clamp((c - from) / Math.max(1, b.y - H * (b.end ? 0 : 0.42) - from), 0, 1)); return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: mix(a.s, b.s, t), r: a.r.map((v, j) => mix(v, b.r[j], t)) }; };
  listen(window, "pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / W - 0.5; ty = e.clientY / H - 0.5; } });
  const grip = root.querySelector(".hero .disc"); let held = null; if (grip) { listen(grip, "pointerdown", (e) => { held = e.clientX; aim = null; }); listen(window, "pointermove", (e) => { if (held === null) return; const d = e.clientX - held; held = e.clientX; spin += d * 0.008; flick = d * 0.4; }); listen(window, "pointerup", () => { held = null; }); listen(window, "pointercancel", () => { held = null; }); }
  const frame = (now) => {
    if (over) return; raf = requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min(0.034, (now - last) / 1000 || 0.016), t = now / 1000, sy = scrollY; last = now;
    mx += (tx - mx) * Math.min(1, dt * 4); my += (ty - my) * Math.min(1, dt * 4); lean += (clamp((sy - oldY) / Math.max(dt, 0.008) / 1000, -3, 3) - lean) * Math.min(1, dt * 6); oldY = sy;
    // the globe: it idles, follows a hand, or swings round to a place on a spring
    if (aim) { const d = Math.atan2(Math.sin(aim[0] - spin), Math.cos(aim[0] - spin)); if (still) { spin = aim[0]; tilt = aim[1]; } else { vs += (d * 46 - vs * 9.5) * dt; vt += ((aim[1] - tilt) * 46 - vt * 9.5) * dt; spin += vs * dt; tilt += vt * dt; } }
    else if (!still && held === null) { flick *= Math.exp(-dt * 1.6); spin += (0.16 + flick) * dt; tilt += (rad(16) - tilt) * Math.min(1, dt * 2); }
    ball?.rotation.set(tilt, spin, 0); if (needle) needle.rotation.z = rad(24) + Math.sin(t * 1.7) * 0.05 * (still ? 0 : 1) - mx * 0.9;
    const cb = course?.getBoundingClientRect(), away = !cb ? 0 : ease(clamp(1.25 - Math.max(cb.top - H * 0.35, H * 0.65 - cb.bottom, 0) / (H * 0.3), 0, 1)); // the small things step aside while the units are being read
    for (const o of things) {
      const g = goal(o); if (!g) continue; // on a page with its own objects, a thing on its way between two places goes round the side, never across the words
      const far = kit && o !== main ? ease(clamp((Math.min(...o.stops.map((q) => Math.abs(q.y - g.y))) - 8) / (H * 0.22), 0, 1)) : 0, gx = g.x + (o === main ? 0 : (o.i % 2 ? -1 : 1) * W * 0.75 * away) + (g.x > W / 2 ? 1 : -1) * (W * 0.5 + o.s) * far, gy = g.y - sy;
      if (!o.born || still) { o.x = gx; o.y = gy; o.s = still ? g.s : g.s * 0.55; o.born = true; }
      if (!still) { const k = 120 - o.i * 12, c = 2 * Math.sqrt(k) * 0.72, h = dt / 2; for (let j = 0; j < 2; j++) { o.vx += ((gx - o.x) * k - o.vx * c) * h; o.x += o.vx * h; o.vy += ((gy - o.y) * k - o.vy * c) * h; o.y += o.vy * h; o.vs += ((g.s - o.s) * 90 - o.vs * 14) * h; o.s += o.vs * h; } }
      const id = still ? 0 : 1, near = (o.i + 2) * 7, bob = Math.sin(t * 0.9 + o.i * 1.9) * o.s * (o === main ? 0.008 : 0.025) * id, vis = o.y > -o.s && o.y < H + o.s; o.hold.visible = o.sh.visible = vis; if (!vis) continue;
      o.hold.position.set((o.x - W / 2 - mx * near) / 100, (H / 2 - o.y + bob + my * near) / 100, 0); o.hold.scale.setScalar(Math.max(o.s, 1) / 212);
      o.hold.rotation.set(g.r[0] + my * 0.3 + lean * 0.08, g.r[1] + mx * (o === main ? 0.25 : 0.7) + Math.sin(t * 0.5 + o.i) * 0.14 * id * (o === main ? 0 : 1), g.r[2] - mx * 0.1 - Math.sin(t * 0.6 + o.i * 2) * (o === main ? 0.01 : 0.045) * id);
      o.g.userData.tick?.(t, dt, spin); // an object may move by itself (components/courses/objects.js)
      const z = o.s / 190, back = 1 + z / cam.position.z; o.sh.position.set(((o.x - W / 2 - mx * near * 0.5) / 100) * back, ((H / 2 - o.y - o.s * 0.58) / 100) * back, -z); o.sh.scale.set((o.s * 1.1) / 100, (o.s * 0.18) / 100, 1);
    }
    R.render(S, cam);
  };
  const eye = new ResizeObserver(measure); eye.observe(root); listen(window, "resize", measure); document.fonts?.ready.then(() => !over && measure()); measure(); raf = requestAnimationFrame(frame);
  shut.push(() => { eye.disconnect(); S.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); S.environment?.dispose(); R.dispose(); R.forceContextLoss(); });
  // turn([lon, lat]) swings that place to the front. turn(null) lets the globe drift again.
  return { turn: (at) => { aim = at ? [rad(-90 - at[0]), rad(at[1] * 0.75)] : null; if (!at) { flick = 0; vs = vt = 0; } }, end: () => { over = true; cancelAnimationFrame(raf); for (const f of shut) f(); } };
}
