// Long Haul's cab interior: what the driver sees from the seat. A dashboard with a lit gauge cluster, a steering wheel
// that turns with the front wheels, A-pillars, the roof header, a sun visor and the door panels. Built in code and merged
// per material (5 draw calls), parented to the rig's body so it pitches and rolls with the cab. Shown only in the cab
// view. Rendering only: nothing here changes the race state.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// The driver's eye in the tractor's frame (+x = left, +z = forward, y up from the road). Left-hand drive.
export const EYE = { x: 0.5, y: 2.8, z: 0.25 };
// Where the two door mirrors are (the cab-view mirror cameras sit here).
export const MIRRORS = { x: 1.5, y: 2.55, z: 1.1 };

function rbox(w, h, l, x, y, z, r = 0.03) {
  const g = new RoundedBoxGeometry(w, h, l, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, l / 2 - 0.001));
  g.translate(x, y, z);
  return g;
}
const clean = (g) => {
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
};
const merge = (list) => mergeGeometries(list.map(clean));

export function makeCockpit(rig, { tier = 1 } = {}) {
  const group = new T.Group();
  group.visible = false;
  const dashMat = new T.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.86, metalness: 0.05 });
  const trimMat = new T.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.55, metalness: 0.2 });
  const wheelMat = new T.MeshStandardMaterial({ color: 0x121315, roughness: 0.5, metalness: 0.1 });
  const lean = -0.2; // the windscreen's rake (matches truck.js)
  const add = (geo, mat) => {
    const m = new T.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = tier >= 2;
    group.add(m);
    return m;
  };

  // Dashboard: the main body under the windscreen, a padded top, the gauge binnacle in front of the driver, a centre
  // stack, and the door panels on both sides (from inside, the cab's own walls are see-through).
  const pillar = (s) => {
    const g = new RoundedBoxGeometry(0.11, 1.02, 0.12, 2, 0.04);
    g.rotateX(lean);
    g.translate(s * 1.1, 2.69, 1.25);
    return g;
  };
  add(
    merge([
      rbox(2.26, 0.46, 0.56, 0, 1.95, 1.04, 0.05), // dash body (top at 2.18)
      rbox(2.26, 0.07, 0.34, 0, 2.2, 0.93, 0.03), // padded top
      rbox(0.64, 0.24, 0.18, EYE.x, 2.35, 1.11, 0.06), // binnacle behind the gauges
      rbox(0.5, 0.36, 0.3, -0.15, 2.05, 0.82, 0.04), // centre stack
      ...[-1, 1].map((s) => rbox(0.08, 0.9, 1.6, s * 1.12, 1.82, 0.4, 0.03)), // door panels
      rbox(2.3, 0.14, 1.25, 0, 3.22, 0.55, 0.03), // roof header / headliner
    ]),
    dashMat,
  );
  add(
    merge([
      pillar(1),
      pillar(-1),
      ...[-1, 1].map((s) => rbox(0.1, 0.06, 1.5, s * 1.13, 2.29, 0.42, 0.02)), // door sills under the side windows
      rbox(0.95, 0.03, 0.3, EYE.x + 0.05, 3.11, 1.02, 0.01), // sun visor (driver's side)
      rbox(2.0, 0.05, 0.05, 0, 3.14, 1.15, 0.01), // windscreen header rail
      rbox(0.36, 0.1, 0.03, -0.15, 2.17, 0.67, 0.01), // radio face
    ]),
    trimMat,
  );

  // Gauge cluster: a canvas face (tach, speed, gear, cargo), redrawn a few times a second.
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 176;
  const cx = cv.getContext("2d");
  const face = new T.CanvasTexture(cv);
  face.colorSpace = T.SRGBColorSpace;
  face.anisotropy = 4;
  const faceGeo = new T.PlaneGeometry(0.56, 0.19);
  faceGeo.rotateY(Math.PI);
  faceGeo.rotateX(0.5); // tipped back toward the driver
  faceGeo.translate(EYE.x, 2.4, 1.0);
  add(faceGeo, new T.MeshBasicMaterial({ map: face, toneMapped: false }));

  // Steering wheel: rim, three spokes, hub; its own mesh so it can turn. Tilted to face the driver.
  const wheel = new T.Group();
  const rim = new T.TorusGeometry(0.22, 0.03, 10, 40);
  const spokes = [0, 1, 2].map((k) => {
    const g = new T.BoxGeometry(0.2, 0.035, 0.02);
    g.translate(0.1, 0, 0);
    g.rotateZ(-Math.PI / 2 + (k - 1) * (Math.PI * 0.62));
    return g;
  });
  const hub = new T.CylinderGeometry(0.06, 0.07, 0.05, 16);
  hub.rotateX(Math.PI / 2);
  const column = new T.CylinderGeometry(0.035, 0.045, 0.45, 10);
  column.rotateX(Math.PI / 2);
  column.translate(0, 0, -0.24);
  const wheelMesh = new T.Mesh(merge([rim, ...spokes, hub]), wheelMat);
  const colMesh = new T.Mesh(column, trimMat);
  wheel.add(wheelMesh, colMesh);
  wheel.position.set(EYE.x, 2.4, 0.76);
  wheel.rotation.set(0.85, Math.PI, 0); // face the driver; the top of the rim leans away, like a real truck wheel
  group.add(wheel);

  rig.body.add(group);

  let next = 0;
  const v = new T.Vector3();
  function drawFace(s) {
    const g = cx,
      W = cv.width,
      Hh = cv.height;
    g.fillStyle = "#07090b";
    g.fillRect(0, 0, W, Hh);
    // tach arc on the left
    const r = 62,
      ox = 92,
      oy = 104,
      a0 = Math.PI * 0.8,
      a1 = Math.PI * 2.2;
    g.lineWidth = 9;
    g.strokeStyle = "#1e2630";
    g.beginPath();
    g.arc(ox, oy, r, a0, a1);
    g.stroke();
    const rev = Math.max(0, Math.min(1, s.rev));
    g.strokeStyle = rev > 0.9 ? "#ff5a3c" : "#ffb340";
    g.beginPath();
    g.arc(ox, oy, r, a0, a0 + (a1 - a0) * rev);
    g.stroke();
    g.fillStyle = "#8fa3b5";
    g.font = "700 18px 'Saira Condensed', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("RPM ×100", ox, oy + 44);
    g.font = "800 40px 'Saira Condensed', Arial, sans-serif";
    g.fillStyle = "#e9eef3";
    g.fillText(String(Math.round(s.rpm / 100)), ox, oy + 12);
    // speed in the middle
    g.font = "800 92px 'Saira Condensed', Arial, sans-serif";
    g.fillStyle = s.over ? "#ff6a4d" : "#f4f7fa";
    g.fillText(String(s.speed), 262, 110);
    g.font = "700 22px 'Saira Condensed', Arial, sans-serif";
    g.fillStyle = "#8fa3b5";
    g.fillText(s.unit, 262, 142);
    // gear and cargo on the right
    g.textAlign = "left";
    g.font = "800 46px 'Saira Condensed', Arial, sans-serif";
    g.fillStyle = "#7fe3ff";
    g.fillText(s.gear, 372, 76);
    g.font = "700 18px 'Saira Condensed', Arial, sans-serif";
    g.fillStyle = "#8fa3b5";
    g.fillText("GEAR", 412, 70);
    g.fillText("CARGO " + Math.round(s.cond) + "%", 372, 116);
    g.fillStyle = "#1e2630";
    g.fillRect(372, 126, 112, 10);
    g.fillStyle = s.cond > 70 ? "#3dff8a" : s.cond > 40 ? "#ffd23c" : "#ff5a3c";
    g.fillRect(372, 126, 112 * Math.max(0, Math.min(1, s.cond / 100)), 10);
    // warning lamps
    if (s.brake) {
      g.fillStyle = "#ff5a3c";
      g.beginPath();
      g.arc(190, 30, 8, 0, Math.PI * 2);
      g.fill();
    }
    if (s.cruise) {
      g.fillStyle = "#3dff8a";
      g.font = "800 18px 'Saira Condensed', Arial, sans-serif";
      g.textAlign = "center";
      g.fillText("CRUISE", 262, 32);
    }
    face.needsUpdate = true;
  }

  return {
    group,
    get visible() {
      return group.visible;
    },
    set visible(on) {
      group.visible = on;
      if (rig.outsideMirrors) rig.outsideMirrors.visible = !on; // from the seat they would hang in front of the glass
    },
    /** World position of the driver's eye (and a point to look at, a little down the road). */
    eye(out = new T.Vector3()) {
      rig.body.updateWorldMatrix(true, false);
      return out.set(EYE.x, EYE.y, EYE.z).applyMatrix4(rig.body.matrixWorld);
    },
    lookAt(out = new T.Vector3()) {
      return out.set(EYE.x, EYE.y - 4.2, EYE.z + 40).applyMatrix4(rig.body.matrixWorld);
    },
    /** World position of a door mirror (side +1 = left, -1 = right). */
    mirror(side, out = new T.Vector3()) {
      return out.set(side * MIRRORS.x, MIRRORS.y, MIRRORS.z).applyMatrix4(rig.body.matrixWorld);
    },
    /** steer: the front wheels' angle (rad, + = left); gauges: { speed, unit, gear, rpm, rev, cond, over, brake, cruise }. */
    update(steer, gauges, now) {
      // a truck's steering ratio is slow: about 2.5 turns lock to lock for ~0.6 rad at the road wheels
      wheelMesh.rotation.z = -steer * 7.5;
      if (group.visible && now >= next) {
        next = now + 0.12;
        drawFace(gauges);
      }
      return v;
    },
    dispose() {
      rig.body.remove(group);
      for (const m of [dashMat, trimMat, wheelMat]) m.dispose();
      face.dispose();
      group.traverse((o) => o.geometry?.dispose());
    },
  };
}
