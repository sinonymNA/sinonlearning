import {
  T,
  box,
  tube,
  orb,
  part,
  paint,
  grain,
  batch,
} from "../engine/art";
import { atmosphere, FOG_GLSL } from "../engine/atmosphere";
import { person } from "../characters/people";
import { sites } from "../data/atlas";

import { batchCrowd } from "../optimization/crowd";
import { motes } from "../shaders/particles";
export function lakeCity(quality, renderer) {
  const scene = new T.Scene();
  // Mid-morning over the basin: the sun comes from the left of the arrival causeway, lighting the temple front and raking long shadows across the plazas.
  const air = atmosphere(scene, renderer, {
    elevation: 26,
    azimuth: 302,
    fogDensity: 0.0026,
    fogColor: 0x9fb2bb,
    coverage: 0.56,
  });
  scene.userData.aoBox = new T.Box3(new T.Vector3(-130, -3, -140), new T.Vector3(130, 40, 160));
  const town = new T.Group();
  scene.add(town);
  const stone = grain("#a89983", true),
    stucco = grain("#dbcaab"),
    porphyry = grain("#9f5645"),
    earth = grain("#796546"),
    wood = grain("#78573f"),
    indigo = paint(0x496b79),
    reed = paint(0xb79968),
    leaf = paint(0x687a47),
    flower = paint(0xd68a42),
    jade = paint(0x517e6d),
    clay = paint(0xae6846);
  const cloth = [porphyry, indigo, jade, reed],
    walls = [],
    floors = [],
    actors = [];
  const slab = (mat, x, y, z, w, h, d) =>
    part(town, box, mat, x, y, z, w, h, d);
  const land = (x, z, w, d, mat = stone) => {
    slab(mat, x, -0.69, z, w, 1.38, d);
    floors.push([x, z, w / 2, d / 2]);
  };
  const solid = (x, z, w, d) => walls.push([x, z, w / 2, d / 2]);
  const wind = { value: 0 };
  leaf.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = wind;
    shader.vertexShader =
      "uniform float windTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed.x+=.055*(position.y+1.)*sin(windTime*1.8+instanceMatrix[3].z*.7);
      #endif`,
      );
  };
  land(0, 70, 15, 150);
  land(0, -26, 22, 94);
  land(0, 11, 112, 11);
  land(0, -24, 112, 10);
  for (const s of [-1, 1])
    for (const z of [10, -25])
      land(s * 33, z, 40, 29, z === 10 && s === -1 ? earth : stucco);
  land(0, -74, 94, 51);
  // Paired upper shrines and continuous stairways down the front of a stepped platform.
  for (let i = 0; i < 5; i++) {
    const w = 44 - i * 5,
      d = 29 - i * 3;
    slab(stucco, 0, 1.4 + i * 2.8, -77, w, 2.8, d);
    slab(porphyry, 0, 2.76 + i * 2.8, -77, w + 0.3, 0.25, d + 0.3);
  }
  solid(0, -77, 44, 29);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 44; i++)
      slab(
        stone,
        side * 4,
        (i + 1) * 0.16,
        -52 - i * 0.43,
        7.5,
        (i + 1) * 0.32,
        0.45,
      );
    const mat = side < 0 ? indigo : porphyry;
    slab(mat, side * 5, 16.2, -78, 7.2, 4.4, 6.2);
    slab(stucco, side * 5, 19, -78, 8, 1.3, 7);
    slab(mat, side * 5, 20, -78, 6, 1, 5);
    slab(wood, side * 5, 15.6, -74.85, 2.4, 3.2, 0.1);
    for (let j = -2; j <= 2; j++)
      slab(stucco, side * 5 + j * 1.15, 20.9, -77, 0.5, 1.3, 1.1);
  }
  // Porticoes and courtyard houses fringe the canals.
  function house(x, z, w, d, i) {
    const h = 2.7 + (i % 3) * 0.32;
    slab(stucco, x, h / 2, z, w, h, d);
    solid(x, z, w, d);
    slab(i % 3 ? porphyry : indigo, x, 0.41, z, w + 0.05, 0.66, d + 0.05);
    slab(wood, x, h, z, w + 0.5, 0.18, d + 0.55);
    slab(stucco, x, h + 0.22, z, w + 0.3, 0.28, d + 0.32);
    slab(wood, x, 1, z + d / 2 + 0.04, 1.25, 2, 0.1);
    for (let j = -1; j <= 1; j += 2)
      slab(wood, x + j * w * 0.31, 1.7, z + d / 2 + 0.06, 0.64, 0.72, 0.1);
  }
  for (let i = 0; i < 8; i++) {
    house(-48 + i * 4.8, -36, 4, 4, i);
    if (i !== 3) house(14 + i * 5.1, -36, 4.3, 4, i + 1);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) house(s * (28 + i * 7), -88, 5.5, 6, i);
  const jar = new T.LatheGeometry(
    [
      [0.09, 0],
      [0.16, 0.035],
      [0.22, 0.13],
      [0.23, 0.23],
      [0.19, 0.31],
      [0.105, 0.36],
      [0.097, 0.42],
      [0.122, 0.434],
      [0.124, 0.462],
      [0.096, 0.462],
      [0.086, 0.4],
    ].map(([x, y]) => new T.Vector2(x, y)),
    24,
  );
  const stripeGeom = new T.TorusGeometry(0.224, 0.011, 6, 24),
    weave = grain("#a87849");
  const awning = new T.PlaneGeometry(4.8, 3.1, 8, 5).rotateX(-Math.PI / 2);
  const position = awning.attributes.position;
  for (let k = 0; k < position.count; k++) {
    const x = position.getX(k),
      z = position.getZ(k);
    position.setY(
      k,
      0.18 * (x / 2.4) ** 2 + 0.16 * z + 0.025 * Math.sin(x * 6.5),
    );
  }
  awning.computeVertexNormals();
  for (let i = 0; i < 12; i++) {
    const x = 18 + (i % 4) * 9,
      z = 1 + Math.floor(i / 4) * 9;
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        slab(wood, x + s * 2, 1.4, z + k, 0.11, 2.8, 0.11);
    cloth[i % 4].side = T.DoubleSide;
    part(town, awning, cloth[i % 4], x, 2.7, z, 1, 1, 1);
    for (const sign of [-1, 1]) {
      slab(wood, x + sign * 1.55, 0.29, z, 0.22, 0.58, 0.98);
      slab(wood, x, 2.85 + sign * 0.18, z + sign, 4.5, 0.085, 0.085);
      for (let j = 0; j < 9; j++)
        part(
          town,
          tube,
          reed,
          x - 2.15 + 0.54 * j,
          2.61 + sign * 0.23,
          z + sign * 1.49,
          0.018,
          0.17,
          0.018,
        );
    }
    slab(wood, x, 0.59, z, 4, 0.18, 1.4);
    solid(x, z, 4, 1.4);
    for (let j = 0; j < 8; j++) {
      const sx = x - 1.5 + (j % 4) * 0.85,
        sz = z + (j < 4 ? -0.3 : 0.3);
      if (i % 3 === 0) {
        const height = 0.9 + (j % 3) * 0.14;
        part(town, jar, clay, sx, 0.68, sz, 1, height, 1);
        part(
          town,
          stripeGeom,
          porphyry,
          sx,
          0.68 + 0.2 * height,
          sz,
          1,
          1,
          1,
        ).rotation.x = Math.PI / 2;
      } else if (i % 3 === 1) {
        part(town, tube, weave, sx, 0.78, sz, 0.26, 0.2, 0.26);
        for (let k = 0; k < 7; k++)
          part(
            town,
            orb,
            i % 2 ? flower : earth,
            sx + 0.14 * Math.sin(k),
            0.9 + 0.035 * (k % 2),
            sz + 0.12 * Math.cos(k),
            0.066,
            0.072,
            0.058,
          );
      } else {
        for (let k = 0; k < 3; k++)
          slab(
            cloth[(i + j + k) % 4],
            sx,
            0.71 + k * 0.075,
            sz,
            0.64,
            0.075,
            0.43,
          );
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = -16 - i * 5.3;
    for (const z of [1, 20]) {
      slab(earth, x, 0.15, z, 3.8, 0.3, 6);
      for (let j = 0; j < (quality === 0 ? 8 : 18); j++) {
        const sx = x + ((j % 3) - 1) * 0.8,
          sz = z - 2.6 + Math.floor(j / 3) * 0.9;
        part(town, tube, reed, sx, 0.86, sz, 0.042, 1.3, 0.04);
        for (const s of [-1, 1])
          part(
            town,
            orb,
            leaf,
            sx + s * 0.14,
            1.05,
            sz,
            0.072,
            0.4,
            0.09,
          ).rotation.z = -s * 0.55;
      }
    }
  }
  // Extra lake gardens and settlements establish the scale of the basin.
  for (let i = 0; i < 64; i++) {
    const s = i % 2 ? 1 : -1,
      x = s * (65 + (i % 5) * 12),
      z = -110 + Math.floor(i / 2) * 6;
    slab(earth, x, -0.46, z, 9, 1.2, 4);
    for (let j = 0; j < 3; j++)
      part(town, orb, leaf, x - 3 + j * 3, 0.7, z, 0.9, 1.1, 1.5);
    if (i % 5 === 0) house(x, z, 5, 3, i);
  }
  // Continuous ridges, with an irregular profile and a snow line on the highest summit.
  for (let layer = 0; layer < 2; layer++) {
    const points = [],
      colors = [],
      indices = [],
      color = new T.Color(),
      segments = 216;
    for (let i = 0; i <= segments; i++) {
      const a = (i * 2 * Math.PI) / segments,
        r = 200 + layer * 50 + 8 * Math.sin(a * 9);
      const summit = 34 * Math.pow(Math.max(0, Math.cos(a * 2.1 - 0.5)), 18);
      const h =
        16 + layer * 17 + summit + 4 * Math.sin(a * 12) + 2 * Math.sin(a * 29);
      for (let j = 0; j < 6; j++) {
        const f = j / 5,
          dist = r + f * 36 + 4 * Math.sin(a * 13 + f * 6);
        points.push(Math.sin(a) * dist, -2 + f * h, Math.cos(a) * dist);
        color.set(j === 5 && h > 62 ? 0xe1dbcc : layer ? 0x809390 : 0x687968);
        color.multiplyScalar(0.76 + 0.15 * f + 0.09 * Math.sin(a * 16 + j));
        colors.push(color.r, color.g, color.b);
      }
      if (i < segments)
        for (let j = 0; j < 5; j++) {
          const k = i * 6 + j;
          indices.push(k, k + 1, k + 6, k + 1, k + 7, k + 6);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    town.add(
      new T.Mesh(
        g,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
  }

  // Willow windbreaks line cultivated banks. Narrow upright crowns leave the central sightline open.
  for (let i = 0; i < 31; i++) {
    const x = i < 9 ? -51 + i * 4.5 : (i % 2 ? 1 : -1) * (57 + 8 * (i % 5)),
      z = i < 9 ? 22 : 6 * i - 116;
    const h = 3.1 + (i % 4) * 0.42;
    part(town, tube, wood, x, h * 0.44, z, 0.16, h, 0.18);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + i;
      part(
        town,
        orb,
        leaf,
        x + 0.7 * Math.sin(a),
        h + j * 0.23,
        z + 0.7 * Math.cos(a),
        0.65,
        1.2 + (i % 3) * 0.25,
        0.72,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = 20 + i * 6.5;
    for (let j = 0; j < 4; j++) {
      const clothRoll = part(
        town,
        tube,
        cloth[(i + j) % 4],
        x,
        0.38,
        16 + j * 0.33,
        0.19,
        1.55,
        0.19,
      );
      clothRoll.rotation.z = Math.PI / 2;
    }
  }
  const bowl = new T.LatheGeometry(
    [
      new T.Vector2(0.18, 0),
      new T.Vector2(0.22, 0.1),
      new T.Vector2(0.44, 0.45),
      new T.Vector2(0.41, 0.49),
      new T.Vector2(0.34, 0.34),
    ],
    16,
  );
  for (const side of [-1, 1]) {
    for (let z = -49; z >= -61; z -= 4) {
      slab(stone, side * 11, 0.5, z, 0.96, 1, 0.96);
      part(town, bowl, clay, side * 11, 1, z, 1.5, 1.4, 1.5);
    }
  }
  const boats = [];
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1,
      x = s * (10 + (i % 3)),
      z = 32 + i * 9,
      boat = new T.Group();
    scene.add(boat);
    boats.push({ boat, x, z });
    const contour = new T.Shape();
    contour.moveTo(0, -3.4);
    contour.quadraticCurveTo(0.86, -2.2, 0.74, 0.65);
    contour.quadraticCurveTo(0.72, 2.5, 0, 3.4);
    contour.quadraticCurveTo(-0.72, 2.5, -0.74, 0.65);
    contour.quadraticCurveTo(-0.86, -2.2, 0, -3.4);
    const hollow = new T.Path();
    hollow.absellipse(0, 0, 0.49, 2.55, 0, Math.PI * 2, true, 0);
    contour.holes.push(hollow);
    const hull = new T.Mesh(
      new T.ExtrudeGeometry(contour, {
        depth: 0.28,
        bevelEnabled: true,
        bevelSize: 0.06,
        bevelThickness: 0.06,
        bevelSegments: 2,
        steps: 1,
      }),
      wood,
    );
    hull.rotation.x = -Math.PI / 2;
    boat.add(hull);
    part(boat, orb, earth, 0, 0.02, 0, 0.54, 0.085, 2.65);
    for (const k of [-1, 1])
      part(boat, box, wood, 0, 0.29, k * 0.9, 1, 0.1, 0.28);
    const oar = part(boat, tube, wood, 0.69, 0.72, 0, 0.034, 2.6, 0.034);
    oar.rotation.z = 0.47;
  }
  batch(town);
  // Lake water: layered waves give a moving normal; the surface reflects the sky by angle (Fresnel), catches a hot sun glint
  // (picked up by bloom on High), shows its own colour when seen from above and fades into the same height fog as the land.
  const water = new T.ShaderMaterial({
    fog: true,
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        time: { value: 0 },
        sunDir: { value: air.sunDir.clone() },
        sunColor: { value: air.sunColor.clone() },
        skyHi: { value: new T.Color(0x5d8fb8) },
        skyLo: { value: air.horizon.clone() },
        deep: { value: new T.Color(0x0d2a2c) },
        shallow: { value: new T.Color(0x2e6b63) },
      },
    ]),
    vertexShader: `varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float time;uniform vec3 sunDir,sunColor,skyHi,skyLo,deep,shallow,fogColor;uniform float fogDensity;varying vec3 vWorld;
${FOG_GLSL}
vec2 wave(vec2 p,vec2 dir,float k,float speed,float amp){float ph=dot(p,dir)*k-time*speed;return dir*cos(ph)*k*amp;}
void main(){
  vec2 p=vWorld.xz; vec2 g=vec2(0.);
  g+=wave(p,normalize(vec2(.8,.6)),.55,1.1,.09);
  g+=wave(p,normalize(vec2(-.5,.9)),1.25,1.9,.04);
  g+=wave(p,normalize(vec2(.95,-.3)),2.6,2.7,.018);
  g+=wave(p,normalize(vec2(-.2,-1.)),5.3,3.6,.008);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 v=normalize(cameraPosition-vWorld);
  float fres=.02+.98*pow(1.-max(dot(n,v),0.),5.);
  vec3 r=reflect(-v,n);
  vec3 sky=mix(skyLo,skyHi,smoothstep(0.,.45,r.y));
  float glint=pow(max(dot(r,sunDir),0.),280.)*24.+pow(max(dot(r,sunDir),0.),24.)*.35;
  vec3 body=mix(shallow,deep,smoothstep(.15,.9,v.y))*(.55+.45*max(sunDir.y,0.));
  vec3 col=mix(body,sky,fres)+sunColor*glint;
  col=mix(col,fogColor,heightFog(vWorld));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const lake = new T.Mesh(new T.PlaneGeometry(850, 850), water);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -0.48;
  scene.add(lake);
  function citizen(x, z, i, range) {
    const actor = person(i);
    scene.add(actor.root);
    actors.push({ actor, x, z, range, i });
  }
  sites.forEach((s, i) => citizen(s.x, s.z, i, 0));
  for (let i = 0; i < [6, 12, 18, 24][quality]; i++)
    citizen((i % 2 ? 1 : -1) * (3 + (i % 5)), -37 + ((i * 7) % 65), i + 5, 2);
  const updateCrowd = batchCrowd(scene, actors),
    smoke = motes(95, new T.Vector3(1.7, 7, 1.7), true);
  smoke.mesh.position.set(-24, 2.8, -35);
  scene.add(smoke.mesh);
  return {
    scene,
    environment: air.environment,
    follow: (x, z) => air.follow(x, z),
    ground(x, z, r) {
      if (
        !floors.some(
          ([a, b, w, d]) =>
            Math.abs(x - a) <= w - r && Math.abs(z - b) <= d - r,
        )
      )
        return null;
      const stair =
        Math.abs(x) > 0.22 && Math.abs(x) < 7.75 && z < -51.8 && z > -71;
      if (stair && r < 1) return Math.min(14, (-51.8 - z) * 0.744);
      if (r < 1 && Math.abs(x) < 11.7 && z <= -70 && z > -85) {
        if (Math.abs(Math.abs(x) - 5) < 3.6 + r && Math.abs(z + 78) < 3.1 + r)
          return null;
        return 14;
      }
      if (
        walls.some(
          ([a, b, w, d]) => Math.abs(x - a) < w + r && Math.abs(z - b) < d + r,
        )
      )
        return null;
      return 0;
    },
    update(t) {
      wind.value = t;
      air.update(t);
      boats.forEach(({ boat, x, z }, i) => {
        boat.position.set(
          x,
          -0.43 + 0.05 * Math.sin(t + i),
          z + 2.5 * Math.sin(t * 0.15 + i),
        );
        boat.rotation.z = 0.035 * Math.sin(t + i);
      });
      water.uniforms.time.value = t;
      for (const { actor, x, z, range, i } of actors) {
        let moving = false;
        if (range) {
          // Travel, stop to trade, then retrace the route along a cross street.
          const lane = i % 3 === 0 ? 11 : -24,
            start = i % 2 ? -36 : -4,
            end = i % 2 ? 5 : 36;
          const cycle = (t + i * 8.3) % 100;
          const fraction =
            cycle < 39
              ? cycle / 39
              : cycle < 50
                ? 1
                : cycle < 89
                  ? 1 - (cycle - 50) / 39
                  : 0;
          moving = cycle < 39 || (cycle >= 50 && cycle < 89);
          actor.root.position.set(
            start + (end - start) * fraction,
            0,
            lane + ((i % 3) - 1) * 0.75,
          );
          actor.root.rotation.y = cycle < 50 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          actor.root.position.set(x, 0, z);
          actor.root.rotation.y = 0.25 * Math.sin(t * 0.5 + i);
        }
        actor.animate(t * (moving ? 5 : 1) + i, moving);
      }
      updateCrowd();
      smoke.update(t);
    },
  };
}
