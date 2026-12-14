// Class Grand Prix (client side): classmates as see-through ghost cars, drawn a little behind real time and smoothed
// between the samples the server relays. One instanced draw call for every ghost; name tags for the nearest few.
import * as T from "three";
import { project } from "../../../../arcade-server/rift/track.mjs";

const MAX = 24, // ghosts drawn at once (nearest first)
  TAGS = 5;
const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function makeGhosts(scene, geometry, root, track) {
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.5, depthWrite: false, emissive: 0x223344, emissiveIntensity: 0.6 });
  const im = new T.InstancedMesh(geometry, mat, MAX);
  im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  im.count = 0;
  im.frustumCulled = false;
  im.renderOrder = 2;
  scene.add(im);
  const tags = Array.from({ length: TAGS }, () => {
    const d = document.createElement("div");
    d.className = "rr-tag";
    d.hidden = true;
    root.append(d);
    return d;
  });
  const buf = new Map(); // id -> { name, color, s: [{t,x,z,yaw,v,p}], fin }
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    v3 = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    col = new T.Color();

  const live = []; // [{id, name, x, y, z, yaw, p, fin}] from the last render, for place and minimap

  return {
    /** Feed the latest server view (cars list). */
    update(cars, myId) {

      const seen = new Set();
      for (const c of cars) {
        if (c.id === myId) continue;
        seen.add(c.id);
        let b = buf.get(c.id);
        if (!b) buf.set(c.id, (b = { s: [] }));
        b.name = c.name;
        b.color = c.color;
        b.fin = c.fin;
        b.p = c.p;
        const last = b.s[b.s.length - 1];
        if (!last || c.t > last.t + 1e-4) {
          b.s.push({ t: c.t, x: c.x, z: c.z, yaw: c.yaw, v: c.v, p: c.p });
          if (b.s.length > 10) b.s.shift();
        }
      }
      for (const id of buf.keys()) if (!seen.has(id)) buf.delete(id);
    },
    /** Place the ghosts for race time `rt` (already delayed). Returns the interpolated field for HUD/minimap. */
    render(rt, camera, focus) {
      live.length = 0;
      for (const [id, b] of buf) {
        const s = b.s;
        if (!s.length) continue;
        let x, z, yaw, p;
        if (rt <= s[0].t) ({ x, z, yaw, p } = s[0]);
        else if (rt >= s[s.length - 1].t) {
          const l = s[s.length - 1],
            dt = Math.min(0.6, rt - l.t); // short extrapolation when a sample is late
          x = l.x + Math.sin(l.yaw) * l.v * dt;
          z = l.z + Math.cos(l.yaw) * l.v * dt;
          yaw = l.yaw;
          p = l.p + l.v * dt;
        } else {
          let i = 0;
          while (i < s.length - 2 && s[i + 1].t < rt) i++;
          const a = s[i],
            c = s[i + 1],
            k = (rt - a.t) / Math.max(1e-3, c.t - a.t);
          x = a.x + (c.x - a.x) * k;
          z = a.z + (c.z - a.z) * k;
          yaw = angLerp(a.yaw, c.yaw, k);
          p = a.p + (c.p - a.p) * k;
        }
        const y = project(track, x, z).y;
        live.push({ id, name: b.name, color: b.color, x, y, z, yaw, p: b.fin !== null ? b.p : p, fin: b.fin, d: (x - focus.x) ** 2 + (z - focus.z) ** 2 });
      }
      live.sort((a, b) => a.d - b.d);
      const n = Math.min(MAX, live.length);
      for (let i = 0; i < n; i++) {
        const g = live[i];
        e.set(0, g.yaw, 0);
        q.setFromEuler(e);
        im.setMatrixAt(i, m4.compose(v3.set(g.x, g.y, g.z), q, one));
        im.setColorAt(i, col.setHex(g.color));
      }
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      // Name tags over the nearest ghosts that are in front of the camera.
      const w = root.clientWidth,
        h = root.clientHeight;
      for (let k = 0; k < TAGS; k++) {
        const g = live[k],
          tag = tags[k];
        if (!g || g.d > 140 * 140) {
          tag.hidden = true;
          continue;
        }
        v3.set(g.x, g.y + 1.9, g.z).project(camera);
        if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) {
          tag.hidden = true;
          continue;
        }
        tag.hidden = false;
        if (tag.textContent !== g.name) tag.textContent = g.name;
        tag.style.transform = `translate(${((v3.x + 1) / 2) * w}px, ${((1 - v3.y) / 2) * h}px) translate(-50%, -100%)`;
        tag.style.opacity = String(Math.max(0.35, 1 - Math.sqrt(g.d) / 140));
      }
      return live;
    },
    hide() {
      im.count = 0;
      tags.forEach((t) => (t.hidden = true));
    },
    get field() {
      return live;
    },
    dispose() {
      scene.remove(im);
      mat.dispose();
      tags.forEach((t) => t.remove());
    },
  };
}
