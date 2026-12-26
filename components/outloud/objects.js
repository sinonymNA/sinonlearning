// The front door's objects: an old stage microphone, a book, headphones and a pencil. Drawing only; components/apworld/stage.js moves them.
export function objects({ THREE, M, mat, lathe, rad, pencil }) {
  const steel = mat(0xd6dade, { metalness: 1, roughness: 0.22, clearcoat: 0 }), dark = mat(0x24262b, { roughness: 0.55, clearcoat: 0.3 }), hot = mat(0xf2552e, { roughness: 0.34 }), page = mat(0xf6f1e4, { roughness: 0.85, clearcoat: 0 });
  const slab = (w, h, d, r, m, x = 0, y = 0, z = 0) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const e = Math.min(0.02, d / 4), g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -d / 2 + e); return M(g, m, x, y, z); };
  function mic() { // the kind singers stood at in the fifties: a chrome shell with ribs, cloth behind them, on a swivel and a round foot
    const o = new THREE.Group(), head = new THREE.Group(), w = 0.36, top = 0.42, shape = (k, r) => { const s = new THREE.Shape(); s.moveTo(-w * k, -0.46 * r); s.lineTo(-w * k, 0.16 * r); s.absarc(0, 0.16 * r, w * k, Math.PI, 0, true); s.lineTo(w * k, -0.46 * r); s.quadraticCurveTo(0, -0.56 * r, -w * k, -0.46 * r); return s; };
    const body = new THREE.ExtrudeGeometry(shape(0.88, 0.95), { depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.09, bevelSegments: 10, curveSegments: 40 }); body.translate(0, 0, -0.12); head.add(M(body, hot));
    const edge = (x) => (Math.abs(x) >= w ? 0.16 : 0.16 + Math.sqrt(w * w - x * x)); // how high the shell is at x
    for (const x of [-0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27]) { const hi = edge(x) + 0.045, pts = [[-0.5, 0.11], [-0.42, 0.225], [-0.1, 0.262], [hi - 0.16, 0.235], [hi - 0.03, 0.13], [hi + 0.012, 0]], half = pts.map(([y, z]) => new THREE.Vector3(x, y, z)), back = [...pts].reverse().slice(1).map(([y, z]) => new THREE.Vector3(x, y, -z)); head.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...half, ...back]), 70, 0.024, 12), steel)); }
    const ring = new THREE.CatmullRomCurve3(shape(1.08, 1.04).getPoints(30).map((p) => new THREE.Vector3(p.x, p.y, 0)), true); head.add(M(new THREE.TubeGeometry(ring, 140, 0.05, 16, true), steel));
    for (const [y, h] of [[-0.16, 0.09]]) { head.add(slab(0.8, h, 0.6, 0.04, steel, 0, y, 0)); head.add(slab(0.44, h * 0.5, 0.02, 0.012, dark, 0, y, 0.305)); }
    head.position.y = top; head.rotation.x = rad(-9); o.add(head);
    o.add(M(new THREE.SphereGeometry(0.09, 32, 24), steel, 0, -0.14)); o.add(M(new THREE.CylinderGeometry(0.036, 0.036, 0.74, 28), steel, 0, -0.5)); o.add(M(new THREE.CylinderGeometry(0.058, 0.058, 0.13, 28), dark, 0, -0.3));
    o.add(lathe([[0, -1.03], [0.46, -1.03], [0.49, -1.0], [0.48, -0.95], [0.3, -0.91], [0.1, -0.87], [0.06, -0.8], [0, -0.8]], dark)); o.add(M(new THREE.TorusGeometry(0.475, 0.014, 12, 90).rotateX(Math.PI / 2), steel, 0, -0.985)); o.scale.setScalar(1.06); return o;
  }
  function book() { // lying a little open, a ribbon hanging out
    const o = new THREE.Group(), cover = mat(0x2c3e63, { roughness: 0.5, clearcoat: 0.25 }), w = 1.12, h = 1.5; o.add(slab(w, h, 0.045, 0.035, cover, 0, 0, 0.17), slab(w, h, 0.045, 0.035, cover, 0, 0, -0.17), slab(w - 0.08, h - 0.1, 0.29, 0.012, page, 0.02, 0, 0));
    const spine = M(new THREE.CylinderGeometry(0.193, 0.193, h, 32, 1, false, Math.PI, Math.PI), cover, -w / 2 + 0.02); spine.scale.x = 0.4; o.add(spine); for (const y of [0.52, 0.4, -0.46]) o.add(slab(w * 0.72, 0.022, 0.012, 0.006, mat(0xe9c46a, { metalness: 0.8, roughness: 0.3 }), 0.02, y, 0.196)); o.add(slab(0.075, 0.5, 0.012, 0.004, hot, 0.22, -h / 2 - 0.06, 0.02)); const g = new THREE.Group(); g.add(o); return g;
  }
  function phones() {
    const o = new THREE.Group(), arc = new THREE.TorusGeometry(0.66, 0.06, 20, 80, Math.PI); arc.scale(1, 1.08, 1.5); o.add(M(arc, dark, 0, 0.1)); const pad = new THREE.TorusGeometry(0.6, 0.045, 14, 50, Math.PI * 0.5); pad.rotateZ(Math.PI * 0.25); pad.scale(1, 1.08, 2.1); o.add(M(pad, hot, 0, 0.12));
    for (const s of [-1, 1]) { const cup = new THREE.Group(); cup.add(M(new THREE.CylinderGeometry(0.3, 0.33, 0.16, 48).rotateZ(Math.PI / 2 * -s), hot, 0.07 * s)); const cushion = new THREE.TorusGeometry(0.215, 0.1, 22, 48); cushion.rotateY(Math.PI / 2); cup.add(M(cushion, dark, -0.07 * s)); cup.add(M(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 40).rotateZ(Math.PI / 2), steel, 0.155 * s)); cup.position.set(0.68 * s, -0.2, 0); cup.rotation.z = rad(7 * s); o.add(cup); o.add(slab(0.05, 0.42, 0.13, 0.02, steel, 0.675 * s, 0.05, 0)); }
    o.position.y = -0.1; const g = new THREE.Group(); g.add(o); return g;
  }
  return { mic, book, phones, pencil };
}
