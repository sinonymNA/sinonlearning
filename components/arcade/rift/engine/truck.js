// Long Haul's rig, built in code: a generic long-nose tractor (no brand: plain grille, own badge-free styling) and a box
// trailer in the fictional "Mesa Freight" livery. Parts are merged per material (a dozen draw calls for the whole rig).
// The tractor follows the physics car; the trailer follows haul.mjs's hitch kinematics. Rendering only: nothing here
// changes the race state.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { HAUL } from "../../../../arcade-server/rift/config.mjs";

const WR = 0.52; // wheel radius (matches RIG.wheelRadius, so the tyres roll at the right speed)
// Tractor axles (local z, + = forward from the centre of mass): steer axle, then a tandem round the fifth wheel.
export const RIG_AXLES = { front: 1.7, drive: [-1.45, -2.75], trackF: 1.03, trackR: 0.92 };
// Trailer axles, measured back from the kingpin.
const T_AXLES = [-(HAUL.trailerAxle - 0.65), -(HAUL.trailerAxle + 0.65)];

function box(w, h, l, x, y, z, r = 0.04) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, l, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, l / 2 - 0.001)) : new T.BoxGeometry(w, h, l);
  g.translate(x, y, z);
  return g;
}
function cyl(r, len, x, y, z, axis = "x", seg = 16) {
  const g = new T.CylinderGeometry(r, r, len, seg);
  if (axis === "x") g.rotateZ(Math.PI / 2);
  if (axis === "z") g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
const strip = (g) => {
  // mergeGeometries needs the same attributes on every part
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  return g.index ? g.toNonIndexed() : g;
};
const merge = (list) => mergeGeometries(list.map(strip));

// A sloped hood: a rounded box whose top falls away toward the front.
function hood() {
  const g = new RoundedBoxGeometry(1.95, 1.15, 1.75, 3, 0.16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      y = p.getY(i),
      t = (z + 0.875) / 1.75; // 0 at the cab, 1 at the grille
    if (y > 0) p.setY(i, y - t * 0.26);
    p.setX(i, p.getX(i) * (1 - t * 0.07));
  }
  g.computeVertexNormals();
  g.translate(0, 1.55, 2.0);
  return g;
}
// Roof fairing: a wedge that smooths the air over the cab onto the taller trailer.
function fairing() {
  const g = new RoundedBoxGeometry(2.3, 0.75, 1.5, 2, 0.12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      y = p.getY(i),
      t = (z + 0.75) / 1.5; // 1 at the front
    if (y > 0) p.setY(i, y - t * 0.55);
  }
  g.computeVertexNormals();
  g.translate(0, 3.62, 0.25);
  return g;
}

// The trailer livery: white box, a sunset band and a mesa skyline, the company name (all original).
function liveryTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#eceae4";
  g.fillRect(0, 0, 2048, 512);
  const grd = g.createLinearGradient(0, 0, 2048, 0);
  grd.addColorStop(0, "#f2a43a");
  grd.addColorStop(0.5, "#e2552b");
  grd.addColorStop(1, "#8a2a2a");
  g.fillStyle = grd;
  g.fillRect(0, 352, 2048, 70);
  // mesa skyline above the band
  g.fillStyle = "#b9442a";
  g.beginPath();
  g.moveTo(0, 352);
  const tops = [[0, 352], [120, 352], [170, 300], [330, 300], [370, 352], [900, 352], [960, 270], [1180, 270], [1230, 330], [1320, 330], [1360, 352], [2048, 352]];
  for (const [x, y] of tops) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillStyle = "#1d2226";
  g.font = "900 150px 'Saira Condensed', 'Arial Narrow', Arial, sans-serif";
  g.textBaseline = "middle";
  g.fillText("MESA FREIGHT", 1420 - g.measureText("MESA FREIGHT").width / 2, 170);
  g.font = "600 52px 'Saira Condensed', 'Arial Narrow', Arial, sans-serif";
  g.fillStyle = "#5b5f63";
  g.fillText("LONG HAUL · DESERT ROUTES", 1420 - g.measureText("LONG HAUL · DESERT ROUTES").width / 2, 270);
  g.fillStyle = "#e2552b";
  g.beginPath();
  g.arc(1420 - 520, 170, 58, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#eceae4";
  g.fillRect(1420 - 590, 178, 140, 50);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Wheels: one instanced tyre + rim set for the tractor (10 wheels: duals on the drive axles) and the trailer (8).
function wheelGeometries() {
  const tyre = new T.CylinderGeometry(WR, WR, 0.3, 26, 1, true);
  tyre.rotateZ(Math.PI / 2);
  const side = new T.RingGeometry(0.3, WR, 26);
  const a = side.clone().rotateY(Math.PI / 2).translate(0.15, 0, 0),
    b = side.clone().rotateY(-Math.PI / 2).translate(-0.15, 0, 0);
  const rubber = merge([tyre, a, b]);
  const rim = merge([cyl(0.32, 0.31, 0, 0, 0, "x", 20), cyl(0.12, 0.34, 0, 0, 0, "x", 10), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => box(0.33, 0.05, 0.05, 0, Math.cos((k * Math.PI) / 4) * 0.22, Math.sin((k * Math.PI) / 4) * 0.22, 0).rotateX(0))]);
  return { rubber, rim };
}

/** The rig: { root (tractor placement), body (pitch/roll), trailer (placement), setBrake, setPaint, update(car, haulState) } */
export function makeRig(scene, { tier = 2, color = 0xc4281c } = {}) {
  const paint =
    tier >= 1
      ? new T.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 })
      : new T.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 });
  const chrome = new T.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.12, metalness: 1, envMapIntensity: 1.4 });
  const dark = new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.65, metalness: 0.25 });
  const steel = new T.MeshStandardMaterial({ color: 0x55595e, roughness: 0.5, metalness: 0.7 });
  const glass = new T.MeshPhysicalMaterial({ color: 0x0a0e12, roughness: 0.05, metalness: 0, clearcoat: 1, envMapIntensity: 1.5 });
  const head = new T.MeshBasicMaterial({ color: new T.Color(4, 3.9, 3.6), toneMapped: false });
  const amber = new T.MeshBasicMaterial({ color: new T.Color(3, 1.3, 0.15), toneMapped: false });
  const tail = new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.05, 0.03), toneMapped: false });
  const boxMat = new T.MeshStandardMaterial({ map: liveryTexture(), roughness: 0.55, metalness: 0.05 });
  const white = new T.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.6, metalness: 0.1 });
  const shadowCast = tier >= 1;

  /* ---------- Tractor ---------- */
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const add = (parent, geo, mat, cast = shadowCast) => {
    const m = new T.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = tier >= 2;
    parent.add(m);
    return m;
  };
  // painted shell: hood, cab, fairing, fenders, side skirts
  const cabZ = 0.38;
  add(
    body,
    merge([
      hood(),
      box(2.36, 2.1, 1.7, 0, 2.2, cabZ, 0.14), // cab
      fairing(),
      box(2.3, 0.5, 1.5, 0, 0.95, -0.65, 0.08).translate(0, 0, 0), // side boxes behind the cab (steps, tanks shroud)
      ...[-1, 1].map((s) => box(0.5, 0.16, 1.05, s * 0.98, 1.18, 1.7, 0.06)), // front fenders over the steer axle
    ]),
    paint,
  );
  // chrome: grille surround, bumper, exhaust stacks, mirror arms, fuel tanks, visor
  const grilleZ = 2.87;
  const stacks = [-1, 1].map((s) => cyl(0.1, 2.5, s * 1.07, 2.55, -0.55, "y", 12));
  add(
    body,
    merge([
      box(1.3, 1.05, 0.08, 0, 1.45, grilleZ, 0.03), // grille frame
      box(2.42, 0.34, 0.3, 0, 0.72, 3.0, 0.1), // bumper
      ...stacks,
      ...[-1, 1].map((s) => cyl(0.34, 1.1, s * 1.02, 0.78, -0.62, "z", 18)), // fuel tanks
      box(2.2, 0.08, 0.25, 0, 3.3, 1.3, 0.03), // sun visor
    ]),
    chrome,
  );
  // dark: grille bars, chassis rails, fifth wheel, mudflaps, mirror heads, step plates, bumper underside
  const bars = [];
  for (let k = 0; k < 7; k++) bars.push(box(1.14, 0.06, 0.05, 0, 1.06 + k * 0.13, grilleZ + 0.02, 0));
  add(
    body,
    merge([
      ...bars,
      ...[-1, 1].map((s) => box(0.16, 0.3, 6.1, s * 0.48, 0.92, -0.35, 0)), // chassis rails
      cyl(0.6, 0.18, 0, 1.16, -HAUL.hitch, "y", 24), // fifth wheel plate
      ...[-1, 1].map((s) => box(0.55, 0.62, 0.03, s * 0.95, 0.72, -3.42, 0)), // mudflaps
      ...[-1, 1].map((s) => box(0.3, 0.05, 0.5, s * 1.08, 0.55, 0.45, 0)), // steps
      ...[-1, 1].map((s) => box(0.3, 0.05, 0.5, s * 1.08, 1.0, 0.45, 0)),
    ]),
    dark,
  );
  // door mirrors: arms and heads, their own mesh so the driver's seat view can hide them
  const outsideMirrors = add(body, merge([...[-1, 1].map((s) => cyl(0.025, 0.55, s * 1.42, 2.55, 1.15, "y", 6)), ...[-1, 1].map((s) => box(0.08, 0.42, 0.22, s * 1.44, 2.55, 1.15, 0.02))]), dark);
  // glass: windscreen (raked), side windows
  const ws = new T.PlaneGeometry(2.1, 0.95);
  ws.rotateX(-0.2);
  ws.translate(0, 2.68, cabZ + 0.86);
  const side = (s) => {
    const g = new T.PlaneGeometry(1.05, 0.75);
    g.rotateY(s * Math.PI * 0.5);
    g.translate(s * 1.185, 2.62, cabZ + 0.2);
    return g;
  };
  add(body, merge([ws, side(-1), side(1)]), glass, false);
  // lamps: headlights, roof clearance lamps (amber), indicators
  const lamps = [...[-1, 1].map((s) => box(0.32, 0.22, 0.06, s * 0.82, 1.45, 2.76, 0.03))];
  add(body, merge(lamps), head, false);
  add(body, merge([...[-2, -1, 0, 1, 2].map((k) => box(0.12, 0.06, 0.06, k * 0.24, 3.29, 1.38, 0.02)), ...[-1, 1].map((s) => box(0.08, 0.14, 0.06, s * 1.12, 0.78, 3.12, 0.02))]), amber, false);
  // tail lamps on the tractor frame
  const tractorTail = tail.clone();
  add(body, merge([-1, 1].map((s) => box(0.22, 0.1, 0.05, s * 0.75, 0.95, -3.45, 0.02))), tractorTail, false);

  /* ---------- Trailer (origin at the kingpin; +z toward the tractor) ---------- */
  const trailer = new T.Group();
  const tBody = new T.Group();
  trailer.add(tBody);
  const front = HAUL.trailerFront,
    back = HAUL.trailerAxle + HAUL.trailerRear,
    len = front + back,
    mid = (front - back) / 2;
  const floorY = 1.3,
    topY = 4.05,
    tw = HAUL.trailerHalfW * 2;
  // the box: livery on the sides (UVs run along the trailer), plain white front/back/roof
  const sides = [-1, 1].map((s) => {
    const g = new T.PlaneGeometry(len, topY - floorY);
    g.rotateY(s * Math.PI * 0.5);
    if (s < 0) {
      // mirror the UVs on the left so the name reads front to back on both sides
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    g.translate(s * (tw / 2 + 0.005), (floorY + topY) / 2, mid);
    return g;
  });
  add(tBody, merge(sides), boxMat);
  add(tBody, box(tw, topY - floorY, len, 0, (floorY + topY) / 2, mid, 0.06), white);
  // underframe, landing legs, side underride guards, bumper, axle hangers
  add(
    tBody,
    merge([
      box(tw - 0.1, 0.22, len - 0.2, 0, floorY - 0.11, mid, 0),
      ...[-1, 1].map((s) => box(0.1, 0.9, 0.1, s * 0.85, 0.75, -1.6, 0)), // landing gear
      ...[-1, 1].map((s) => box(0.25, 0.06, 0.4, s * 0.85, 0.3, -1.6, 0)),
      ...[-1, 1].map((s) => box(0.04, 0.42, 5.6, s * (tw / 2 - 0.08), 0.82, -5.2, 0)), // side guards
      box(tw - 0.2, 0.14, 0.14, 0, 0.6, -back - 0.05, 0), // rear underride bar
      ...[-1, 1].map((s) => box(0.6, 0.55, 0.03, s * 0.8, 0.62, -back + 0.6, 0)), // mudflaps
    ]),
    dark,
  );
  // rear doors: hinge lines and lock bars
  add(tBody, merge([...[-0.62, -0.22, 0.22, 0.62].map((x) => box(0.035, topY - floorY - 0.3, 0.04, x, (floorY + topY) / 2, -back - 0.03, 0)), box(tw - 0.1, 0.05, 0.05, 0, topY - 0.1, -back - 0.03, 0)]), steel, false);
  const tailMat = tail;
  add(tBody, merge([-1, 1].flatMap((s) => [box(0.26, 0.14, 0.05, s * 1.0, 1.1, -back - 0.06, 0.02), box(0.26, 0.14, 0.05, s * 1.0, topY - 0.25, -back - 0.06, 0.02)])), tailMat, false);
  // side marker lamps along the box
  const markers = [];
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) markers.push(box(0.04, 0.07, 0.12, s * (tw / 2 + 0.02), floorY + 0.1, mid + len / 2 - 0.5 - k * (len - 1) / 4, 0.01));
  add(tBody, merge(markers), amber, false);

  /* ---------- Wheels (instanced: 10 on the tractor, 8 on the trailer) ---------- */
  const wg = wheelGeometries();
  const rubberMat = new T.MeshStandardMaterial({ color: 0x141414, roughness: 0.88 });
  const rimMat = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.25, metalness: 0.9 });
  const N = 18;
  const tyres = new T.InstancedMesh(wg.rubber, rubberMat, N),
    rims = new T.InstancedMesh(wg.rim, rimMat, N);
  for (const m of [tyres, rims]) {
    m.castShadow = tier >= 2;
    m.frustumCulled = false;
    scene.add(m);
  }
  // [group ("t" tractor | "r" trailer), x, z, steer?]
  const wheelSpots = [
    ["t", -RIG_AXLES.trackF, RIG_AXLES.front, true],
    ["t", RIG_AXLES.trackF, RIG_AXLES.front, true],
    ...RIG_AXLES.drive.flatMap((z) => [-1, 1].flatMap((s) => [["t", s * (RIG_AXLES.trackR - 0.16), z], ["t", s * (RIG_AXLES.trackR + 0.16), z]])),
    ...T_AXLES.flatMap((z) => [-1, 1].flatMap((s) => [["r", s * 0.78, z], ["r", s * 1.1, z]])),
  ];

  // contact shadows (every tier): one under the tractor, one under the trailer
  const blobTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const img = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const u = Math.abs((x + 0.5) / 32 - 1),
          v = Math.abs((y + 0.5) / 32 - 1);
        const d = Math.max(0, Math.max(u - 0.7, 0) / 0.3) ** 2 + Math.max(0, Math.max(v - 0.85, 0) / 0.15) ** 2;
        img.data[(y * 64 + x) * 4 + 3] = Math.round(200 * Math.max(0, 1 - Math.sqrt(d)));
      }
    g.putImageData(img, 0, 0);
    return new T.CanvasTexture(c);
  })();
  const blobMat = new T.MeshBasicMaterial({ map: blobTex, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const cabShadow = new T.Mesh(new T.PlaneGeometry(3.0, 7.2).rotateX(-Math.PI / 2), blobMat);
  cabShadow.position.set(0, 0.04, -0.2);
  cabShadow.renderOrder = 1;
  root.add(cabShadow);
  const trShadow = new T.Mesh(new T.PlaneGeometry(3.0, len + 0.6).rotateX(-Math.PI / 2), blobMat);
  trShadow.position.set(0, 0.04, mid);
  trShadow.renderOrder = 1;
  trailer.add(trShadow);

  scene.add(root, trailer);
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    qs = new T.Quaternion(),
    v = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    xAxis = new T.Vector3(1, 0, 0),
    yAxis = new T.Vector3(0, 1, 0),
    flip = new T.Quaternion().setFromAxisAngle(yAxis, Math.PI);

  return {
    root,
    body,
    trailer,
    tailMat,
    outsideMirrors,
    set visible(on) {
      root.visible = trailer.visible = tyres.visible = rims.visible = on;
    },
    get visible() {
      return root.visible;
    },
    setBrake(on) {
      for (const m of [tailMat, tractorTail]) m.color.setRGB(on ? 5 : 1.6, on ? 0.12 : 0.05, on ? 0.08 : 0.03);
    },
    setPaint(c) {
      paint.color.setHex(c);
    },
    /** car: the physics car; tr: haul trailer state { hx, hz, ax, az, yaw }; groundAt(x, z) -> road height there. */
    update(car, tr, groundAt) {
      root.position.set(car.x, car.y, car.z);
      root.rotation.set(0, car.yaw, 0);
      body.rotation.set(car.pitch * 0.6, 0, car.roll * 0.7);
      root.updateMatrixWorld(true);
      let ty = 0,
        pitch = 0;
      if (tr) {
        const yk = car.y + 0.0,
          ya = groundAt(tr.ax, tr.az);
        pitch = Math.atan2(yk - ya, HAUL.trailerAxle);
        ty = yk;
        trailer.position.set(tr.hx, ty, tr.hz);
        trailer.rotation.set(0, tr.yaw, 0);
        tBody.rotation.set(-pitch, 0, car.roll * 0.35);
        trailer.updateMatrixWorld(true);
      }
      wheelSpots.forEach(([g, x, z, steer], i) => {
        const parent = g === "t" ? root : trailer;
        v.set(x, WR, z).applyMatrix4(parent.matrixWorld);
        if (g === "r") v.y = parent.position.y + WR + Math.sin(pitch) * z; // the trailer's wheels sit on the road
        q.copy(parent.quaternion);
        if (steer) q.multiply(qs.setFromAxisAngle(yAxis, car.steer));
        if (x < 0) q.multiply(flip);
        q.multiply(qs.setFromAxisAngle(xAxis, x < 0 ? -car.spin : car.spin));
        m4.compose(v, q, one);
        tyres.setMatrixAt(i, m4);
        rims.setMatrixAt(i, m4);
      });
      tyres.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(root, trailer, tyres, rims);
    },
  };
}
