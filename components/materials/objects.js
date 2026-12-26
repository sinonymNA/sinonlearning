// The objects at the door of /materials: a ring binder, a donut and coins from the economics units, and the desk globe and pencil from AP World.
// They stand in the boxes marked data-o and are moved by components/apworld/stage.js.
export function objects({ THREE, M, mat, lathe, paint, brass, white, rad, globe, pencil }) {
  const round = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const slab = (w, h, d, r, m, x = 0, y = 0, z = 0) => M(new THREE.ExtrudeGeometry(round(w, h, r), { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 16 }), m, x, y, z);
  function binder() {
    const o = new THREE.Group(), green = mat(0x1f8f68, { roughness: 0.38 }), steel = mat(0xcfd4d9, { metalness: 1, roughness: 0.24, clearcoat: 0 }), w = 1.34, h = 1.74;
    o.add(slab(w, h, 0.03, 0.05, green, 0, 0, -0.24), slab(w - 0.22, h - 0.12, 0.2, 0.015, white, 0.09, 0, -0.17));
    [0xf5b921, 0xd8432b, 0x1f4e8c, 0xf5b921, 0x1f8f68].forEach((c, i) => o.add(slab(0.17, 0.25, 0.008, 0.03, mat(c, { roughness: 0.5, clearcoat: 0.2 }), w / 2 + 0.05, 0.56 - i * 0.28, -0.02 - i * 0.032)));
    const lid = new THREE.Group(); lid.position.set(-w / 2, 0, 0.06); lid.rotation.y = rad(-17); lid.add(slab(w, h, 0.03, 0.05, green, w / 2, 0, 0)); o.add(lid);
    const label = paint(640, 420, (g, a, b) => { g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, a, b); g.fillStyle = "#1b1c1e"; g.font = '700 92px "Throw Hanken",sans-serif'; g.textAlign = "center"; g.fillText("Class", a / 2, 200); g.fillText("materials", a / 2, 296); });
    lid.add(M(new THREE.PlaneGeometry(0.86, 0.564), mat(0xffffff, { map: label, roughness: 0.6, clearcoat: 0.3 }), w / 2, 0.3, 0.046));
    o.add(M(new THREE.CapsuleGeometry(0.15, h - 0.3, 10, 28), green, -w / 2, 0, -0.09)); for (const y of [0.56, 0, -0.56]) o.add(M(new THREE.TorusGeometry(0.17, 0.018, 12, 48).rotateX(Math.PI / 2), steel, -w / 2 + 0.15, y, -0.04));
    o.scale.setScalar(0.98); return o;
  }
  function donut() {
    const o = new THREE.Group(), dough = mat(0xd99a52, { roughness: 0.62, clearcoat: 0.15 }), pink = mat(0xf08bb0, { roughness: 0.2, clearcoat: 1 }), ring = new THREE.TorusGeometry(0.62, 0.33, 40, 96); ring.scale(1, 1, 0.86); o.add(new THREE.Mesh(ring, dough));
    const ice = new THREE.TorusGeometry(0.62, 0.342, 36, 160, Math.PI * 2), p = ice.attributes.position; // the icing stops along a wavy edge and folds in under it
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), edge = 0.02 + Math.sin(a * 7) * 0.035 + Math.sin(a * 4 + 1) * 0.03; p.setZ(i, Math.max(z, edge) * 0.86 + 0.008); if (z < edge) { const r = Math.hypot(x, y), k = 0.62 + (r - 0.62) * 0.95; p.setX(i, (x / r) * k); p.setY(i, (y / r) * k); } } ice.computeVertexNormals(); o.add(new THREE.Mesh(ice, pink));
    const bit = new THREE.CapsuleGeometry(0.02, 0.075, 4, 10), hues = [0xffffff, 0xf5b921, 0x1f8f68, 0x1f4e8c, 0xd8432b]; let s = 11; const chance = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 54; i++) { const a = chance() * Math.PI * 2, b = rad(28 + chance() * 124), r = 0.62 + Math.cos(b) * 0.345, q = M(bit, mat(hues[i % 5], { roughness: 0.4 }), Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.345 * 0.86 + 0.014); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)).normalize()); q.rotateZ(chance() * 6.3); o.add(q); }
    return o;
  }
  function coins() {
    const o = new THREE.Group(), face = paint(256, 256, (g, a) => { g.fillStyle = "#d9a441"; g.fillRect(0, 0, a, a); g.strokeStyle = "#a87722"; g.lineWidth = 7; g.beginPath(); g.arc(a / 2, a / 2, a * 0.41, 0, 7); g.stroke(); g.fillStyle = "#a87722"; g.font = '800 150px "Throw Hanken",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", a / 2, a / 2 + 8); }), top = mat(0xffffff, { map: face, metalness: 0.75, roughness: 0.3, clearcoat: 0 });
    const coin = (x, y, z, r = 0) => { const c = new THREE.Group(); c.add(lathe([[0, -0.06], [0.4, -0.06], [0.44, -0.045], [0.44, 0.045], [0.4, 0.06], [0, 0.06]], brass), M(new THREE.CircleGeometry(0.4, 48).rotateX(-Math.PI / 2), top, 0, 0.062)); c.position.set(x, y, z); c.rotation.y = r; return c; };
    for (let i = 0; i < 6; i++) o.add(coin(-0.34 + (i % 2) * 0.03, -0.62 + i * 0.135, 0, i)); for (let i = 0; i < 3; i++) o.add(coin(0.52 - (i % 2) * 0.03, -0.62 + i * 0.135, 0.12, i)); const up = coin(0.5, 0.42, 0.1); up.rotation.set(rad(72), 0, rad(-14)); o.add(up); o.rotation.x = rad(14); const g = new THREE.Group(); g.add(o); return g;
  }
  return { binder, donut, globe, coins, pencil };
}
