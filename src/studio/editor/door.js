// The front door's objects: a globe drawn from the app's own map with a ship
// sailing round it, and toys out of the 3D scenes, each tied to an empty box
// in the page (data-o). Drawing only. The page works the same without it.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { pieceShape } from "../table/shapes.js";

const rad = (d) => (d * Math.PI) / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SEA = "#1C7A9E", LAND = "#F6E4B4", EDGE = "#C9A862", CORAL = "#FF5229";
// A route that is water all the way: Lisbon, round the Cape, Goa, Malacca and Canton.
const ROUTE = [[-9.5, 38.5], [-17, 30], [-20, 15], [-14, 3], [0, -12], [10, -28], [18, -36.5], [30, -34], [40, -26], [50, -8], [62, 6], [73, 13], [77, 6], [82, 4.5], [94, 6], [98.5, 5], [103.8, 1], [107, 7], [111, 13], [114, 20]];

/** Bring the door to life. `land` is polygons in degrees. Returns { show(kind), stop() }. */
export function door(root, land) {
  const shut = []; let over = false, raf = 0, near = true;
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const canvas = document.createElement("canvas"); canvas.className = "mv-stage"; canvas.setAttribute("aria-hidden", "true");
  let R; try { R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { root.classList.add("flat"); return { show() {}, stop() {} }; }
  root.append(canvas); shut.push(() => canvas.remove());
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 400);
  { // a photographer's room, seen only in reflections
    const e = new THREE.Scene(), box = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new THREE.Color(0.5, 0.51, 0.53); box(10, 6, 0, 9, 3, 1.8); box(3, 9, -9, 3, 4, 2.6); box(1.6, 9, 8, 2, 5, 3); box(16, 6, 0, -7, 3, 0.2);
    const g = new THREE.PMREMGenerator(R); S.environment = g.fromScene(e, 0.03).texture; g.dispose();
  }
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-5, 8, 6); S.add(sun);
  const toy = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.3 });
  const own = []; // what is made here is thrown away here; the toys belong to the tabletop
  const mat = (color, more = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25, ...more }); own.push(m); return m; };
  const mesh = (g, m) => { own.push(g); return new THREE.Mesh(g, m); };

  function piece(id) {
    const g = new THREE.Group(), m = new THREE.Mesh(pieceShape(id, [0, 1]), toy), b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
    m.position.copy(mid).negate(); g.add(m); g.scale.setScalar(2 / Math.max(size.x, size.y, size.z)); return g;
  }
  const spot = ([lon, lat], r = 1) => { const a = rad(lon), b = rad(lat); return new THREE.Vector3(Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r); };
  function globe() {
    const g = new THREE.Group(), W = 2048, H = 1024, sheet = (go) => { const c = document.createElement("canvas"); c.width = W; c.height = H; go(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; own.push(t); return t; };
    // A shore over the date line goes on past the edge of the sheet, and is drawn once more on the other side.
    const rings = land.flat().flatMap((ring) => {
      let by = 0; const on = ring.map(([lon, lat], i) => { const d = i ? lon - ring[i - 1][0] : 0; by += d > 180 ? -360 : d < -180 ? 360 : 0; return [lon + by, lat]; });
      return on.some((p) => Math.abs(p[0]) > 180.01) ? [on, on.map(([a, b]) => [a - 360, b]), on.map(([a, b]) => [a + 360, b])] : [on];
    });
    const trace = (x) => { x.beginPath(); for (const ring of rings) { ring.forEach(([lon, lat], i) => x[i ? "lineTo" : "moveTo"](((lon + 180) / 360) * W, ((90 - lat) / 180) * H)); x.closePath(); } };
    const map = sheet((x) => { x.fillStyle = SEA; x.fillRect(0, 0, W, H); x.lineJoin = "round"; trace(x); x.strokeStyle = "#5FB0CB"; x.lineWidth = 15; x.stroke(); x.fillStyle = LAND; x.fill("evenodd"); x.strokeStyle = EDGE; x.lineWidth = 2.5; x.stroke(); });
    map.colorSpace = THREE.SRGBColorSpace;
    const bump = sheet((x) => { x.fillStyle = "#000"; x.fillRect(0, 0, W, H); x.filter = "blur(2px)"; trace(x); x.fillStyle = "#fff"; x.fill("evenodd"); });
    const ball = mesh(new THREE.SphereGeometry(1, 96, 64), mat(0xffffff, { map, bumpMap: bump, bumpScale: 3.5, roughness: 0.5 })); ball.rotation.y = -Math.PI / 2; // so that the middle of the map faces us
    g.add(ball);
    const line = new THREE.CatmullRomCurve3(ROUTE.map((p) => spot(p, 1.012))), n = 74, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 10, 8), mat(CORAL), n), at = new THREE.Matrix4(); own.push(dots.geometry);
    for (let i = 0; i < n; i++) dots.setMatrixAt(i, at.makeTranslation(...line.getPointAt(i / (n - 1)).normalize().multiplyScalar(1.012)));
    g.add(dots);
    const ship = piece("sailship"), seat = new THREE.Group(); ship.scale.multiplyScalar(0.2); ship.position.y = 0.16; seat.add(ship); g.add(seat);
    g.userData.tick = (t) => {
      const u = still ? 0.62 : (t * 0.035) % 1.12, k = clamp(u, 0, 1), up = line.getPointAt(k).normalize(), on = line.getTangentAt(clamp(k, 0.001, 0.999)), stand = new THREE.Vector3(up.x * 0.3, up.y * 0.3 + 1, up.z * 0.3).normalize(); // upright, like a toy on a map, so that its sails show
      const side = new THREE.Vector3().crossVectors(on.setY(on.y * 0.15), stand).normalize(), fore = new THREE.Vector3().crossVectors(stand, side).normalize();
      seat.position.copy(up); seat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fore, stand, side)); seat.rotateX(still ? 0 : Math.sin(t * 2.1) * 0.08);
      seat.scale.setScalar(Math.max(0.001, Math.min(1, u * 18, (1.1 - u) * 14))); dots.count = Math.max(1, Math.ceil(k * n));
    };
    return g;
  }
  function clapper() {
    const g = new THREE.Group(), dark = mat(0x23262b, { roughness: 0.5 }), white = mat(0xf7f6f1), yellow = mat(0xffc930), body = mesh(new RoundedBoxGeometry(1.9, 1.24, 0.16, 4, 0.06), dark); body.position.y = -0.28; g.add(body);
    const lines = [[0, -0.12, 1.62, 0.035], [0, -0.42, 1.62, 0.035], [-0.28, -0.63, 0.035, 0.4], [0.28, -0.63, 0.035, 0.4]]; for (const [x, y, w, h] of lines) { const m = mesh(new THREE.BoxGeometry(w, h, 0.02), white); m.position.set(x, y, 0.082); g.add(m); }
    const bar = (into, y) => { const m = mesh(new RoundedBoxGeometry(1.9, 0.27, 0.17, 4, 0.05), dark); m.position.set(0, y, 0); into.add(m); for (let i = 0; i < 5; i++) { const q = 0.17, x = -0.76 + i * 0.38, s = new THREE.Shape([[x - 0.1 - 0.06, -q / 1.6], [x + 0.08 - 0.06, -q / 1.6], [x + 0.1 + 0.06, q / 1.6], [x - 0.08 + 0.06, q / 1.6]].map((p) => new THREE.Vector2(...p))), k = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.176, bevelEnabled: false }), i % 2 ? yellow : white); k.position.set(0, y, -0.088); into.add(k); } };
    bar(g, 0.48); const arm = new THREE.Group(); arm.position.set(-0.86, 0.62, 0); const inner = new THREE.Group(); inner.position.x = 0.86; arm.add(inner); bar(inner, 0.15); g.add(arm);
    g.userData.tick = (t) => { const u = still ? 0 : (t % 6.5) / 6.5; arm.rotation.z = 0.42 * (u > 0.9 ? Math.max(0, 1 - (u - 0.9) * 34) : Math.min(1, u * 9)); };
    return g;
  }
  const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(20,24,30,.34)"); r.addColorStop(0.5, "rgba(20,24,30,.12)"); r.addColorStop(1, "rgba(20,24,30,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); own.push(t); return t; })();
  // What stands in each box, for each kind of film.
  const casts = { history: { a: "castle", b: "clapper", c: "cannon", d: "crown" }, money: { a: "shop", b: "clapper", c: "piggy", d: "coin" } };
  const make = (id) => (id === "clapper" ? clapper() : piece(id)), made = new Map(), get = (id) => { if (!made.has(id)) made.set(id, make(id)); return made.get(id); };
  const slots = [...root.querySelectorAll("[data-o]")].map((el, i) => {
    const hold = new THREE.Group(), sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false })); own.push(sh.geometry, sh.material); sh.renderOrder = -1; hold.rotation.order = "ZXY"; S.add(hold, sh);
    return { el, i, name: el.dataset.o, r: (el.dataset.r ?? "0,0,0").split(",").map((v) => rad(+v)), hold, sh, body: null, x: 0, y: 0, s: 0, want: 0, v: 0, grow: 0, to: null };
  });
  const put = (o, g) => { if (o.body) o.hold.remove(o.body); o.body = g; o.hold.add(g); };
  let kind = "history"; for (const o of slots) put(o, o.name === "globe" ? globe() : get(casts[kind][o.name]));

  let W = 1, H = 1;
  function measure() {
    const b = root.getBoundingClientRect(); W = Math.max(1, b.width); H = Math.max(1, b.height);
    R.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75)); R.setSize(W, H, false); cam.aspect = W / H; cam.position.z = H / 100 / 2 / Math.tan(rad(12)); cam.updateProjectionMatrix();
    for (const o of slots) { const e = o.el.getBoundingClientRect(); o.x = e.left - b.left + e.width / 2; o.y = e.top - b.top + e.height / 2; o.want = Math.min(e.width, e.height); }
  }
  let mx = 0, my = 0, tx = 0, ty = 0, turn = 0.35, sv = 0.12, last = 0, drag = null;
  const hear = (on, name, go) => { on.addEventListener(name, go, { passive: true }); shut.push(() => on.removeEventListener(name, go)); };
  hear(window, "pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; } });
  const grip = root.querySelector("[data-o=globe]");
  if (grip) { hear(grip, "pointerdown", (e) => { drag = e.clientX; try { grip.setPointerCapture(e.pointerId); } catch {} }); hear(grip, "pointermove", (e) => { if (drag !== null) { const d = (e.clientX - drag) / Math.max(80, slots.find((o) => o.name === "globe").want / 2); turn += d; sv = clamp(d * 30, -9, 9); drag = e.clientX; } }); for (const n of ["pointerup", "pointercancel"]) hear(grip, n, () => (drag = null)); }

  function frame(now) {
    if (over) return; raf = requestAnimationFrame(frame); if (document.hidden || !near) return;
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016), t = now / 1000; last = now;
    mx += (tx - mx) * Math.min(1, dt * 4); my += (ty - my) * Math.min(1, dt * 4);
    if (drag === null) { sv += ((still ? 0 : 0.12) - sv) * Math.min(1, dt * 1.4); turn += sv * dt; }
    for (const o of slots) {
      const hero = o.name === "globe", goal = o.to ? 0 : 1;
      if (still) o.grow = goal; else { const h = dt / 2; for (let j = 0; j < 2; j++) { o.v += ((goal - o.grow) * (o.to ? 260 : 110 - o.i * 9) - o.v * (o.to ? 26 : 14)) * h; o.grow += o.v * h; } }
      if (o.to && o.grow < 0.06) { put(o, o.to); o.to = null; o.grow = 0.05; o.v = 0; }
      const s = Math.max(0.5, o.want * o.grow), id = still ? 0 : 1, deep = (o.i + 1) * 7, bob = Math.sin(t * 0.9 + o.i * 1.9) * o.want * 0.03 * id;
      o.hold.position.set((o.x - W / 2 - mx * deep) / 100, (H / 2 - o.y + bob + my * deep) / 100, 0); o.hold.scale.setScalar(s / 200);
      if (hero) o.hold.rotation.set(rad(20) + my * 0.4, turn, rad(-8)); else o.hold.rotation.set(o.r[0] + my * 0.5, o.r[1] + mx * 0.8 + Math.sin(t * 0.5 + o.i) * 0.16 * id, o.r[2] - mx * 0.14 + Math.sin(t * 0.6 + o.i * 2) * 0.045 * id);
      o.body.userData.tick?.(t);
      const z = s / 190, far = 1 + z / cam.position.z; o.sh.position.set(((o.x - W / 2 - mx * deep * 0.5) / 100) * far, ((H / 2 - o.y - s * (hero ? 0.53 : 0.6)) / 100) * far, -z); o.sh.scale.set((s * 1.1) / 100, (s * 0.17) / 100, 1); o.sh.material.opacity = clamp(o.grow, 0, 1) * (1 - (bob / Math.max(1, o.want)) * 6);
    }
    R.render(S, cam);
  }
  const sizes = new ResizeObserver(measure); sizes.observe(root); for (const o of slots) sizes.observe(o.el);
  const eye = new IntersectionObserver((e) => { near = e.at(-1).isIntersecting; }); eye.observe(root);
  shut.push(() => { sizes.disconnect(); eye.disconnect(); }); document.fonts?.ready.then(() => !over && measure());
  measure(); raf = requestAnimationFrame(frame);
  return {
    show(next) { if (next === kind || !casts[next]) return; kind = next; for (const o of slots) if (o.name !== "globe") { const g = get(casts[kind][o.name]); if (g !== o.body) { o.to = g; o.v = 0; } else o.to = null; } },
    stop() { over = true; cancelAnimationFrame(raf); for (const f of shut) f(); for (const x of own) x.dispose(); toy.dispose(); S.environment?.dispose(); R.dispose(); R.forceContextLoss(); },
  };
}
