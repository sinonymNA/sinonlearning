// Effects: tyre smoke and dust (soft sprites), sparks (additive streaks), skid marks (ring-buffer decal ribbon on the road)
// and boost flames. Everything is pooled; nothing is allocated per frame.
import * as T from "three";

function softTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c);
  return t;
}

// Particles with per-particle size, alpha and colour, drawn as camera-facing points with fog.
function particles(max, additive, map) {
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(max * 3),
    col = new Float32Array(max * 3),
    size = new Float32Array(max),
    alpha = new Float32Array(max);
  geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute("color", new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute("size", new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
  geo.setAttribute("alpha", new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({
    uniforms: { map: { value: map }, scale: { value: 600 }, fogColor: { value: new T.Color() }, fogDensity: { value: 0 } },
    vertexShader: `attribute float size; attribute float alpha; varying float vA; varying vec3 vC; varying float vFog;
      uniform float scale; uniform float fogDensity;
      void main(){ vA=alpha; vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=size*scale/max(1.,-mv.z); float d=-mv.z; vFog=1.-exp(-fogDensity*fogDensity*d*d); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; varying float vA; varying vec3 vC; varying float vFog;
      void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(mix(vC,fogColor,vFog),t.a*vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  const live = [];
  for (let i = 0; i < max; i++) live.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, a0: 1, g: 0, drag: 0 });
  let next = 0;
  return {
    pts,
    spawn(x, y, z, vx, vy, vz, life, s0, s1, a0, r, g, b, grav = 0, drag = 1) {
      const i = next;
      next = (next + 1) % max;
      const p = live[i];
      Object.assign(p, { life, max: life, vx, vy, vz, s0, s1, a0, g: grav, drag });
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      col[i * 3] = r;
      col[i * 3 + 1] = g;
      col[i * 3 + 2] = b;
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = live[i];
        if (p.life <= 0) {
          alpha[i] = 0;
          continue;
        }
        p.life -= dt;
        const k = Math.max(0, p.life / p.max),
          f = Math.exp(-p.drag * dt);
        p.vx *= f;
        p.vz *= f;
        p.vy = p.vy * f - p.g * dt;
        pos[i * 3] += p.vx * dt;
        pos[i * 3 + 1] += p.vy * dt;
        pos[i * 3 + 2] += p.vz * dt;
        size[i] = p.s1 + (p.s0 - p.s1) * k;
        alpha[i] = p.a0 * k * Math.min(1, (1 - k) * 8);
      }
      geo.attributes.position.needsUpdate = geo.attributes.size.needsUpdate = geo.attributes.alpha.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
    fog(color, density) {
      mat.uniforms.fogColor.value.copy(color);
      mat.uniforms.fogDensity.value = density;
    },
    setScale(h) {
      mat.uniforms.scale.value = h * 0.9;
    },
  };
}

// Skid marks: a ring buffer of quads laid on the road, faded by age in the vertex colour alpha.
function skids(max) {
  const pos = new Float32Array(max * 4 * 3),
    a = new Float32Array(max * 4);
  const idx = [];
  for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute("alpha", new T.BufferAttribute(a, 1).setUsage(T.DynamicDrawUsage));
  geo.setIndex(idx);
  const mat = new T.ShaderMaterial({
    vertexShader: "attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying float vA; void main(){ gl_FragColor=vec4(0.03,0.03,0.03,vA); }",
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  let next = 0;
  return {
    mesh,
    add(ax, ay, az, bx, by, bz, w, alpha) {
      const dx = bx - ax,
        dz = bz - az,
        l = Math.hypot(dx, dz) || 1,
        nx = (-dz / l) * w,
        nz = (dx / l) * w;
      const i = next;
      next = (next + 1) % max;
      const P = [ax + nx, ay, az + nz, ax - nx, ay, az - nz, bx + nx, by, bz + nz, bx - nx, by, bz - nz];
      pos.set(P, i * 12);
      a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = a[i * 4 + 3] = alpha;
      geo.attributes.position.needsUpdate = geo.attributes.alpha.needsUpdate = true;
    },
    clear() {
      a.fill(0);
      geo.attributes.alpha.needsUpdate = true;
    },
  };
}

export function makeFx(scene, tier) {
  const soft = softTexture();
  const smoke = particles(tier >= 2 ? 420 : 160, false, soft);
  const sparks = particles(tier >= 2 ? 260 : 100, true, soft);
  const marks = skids(tier >= 2 ? 2400 : 900);
  scene.add(smoke.pts, sparks.pts, marks.mesh);
  // Boost flames: two additive cones per exhaust pair, parented to the player car's body.
  const flameMat = new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.7, 0.25), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const coreMat = new T.MeshBasicMaterial({ color: new T.Color(1.2, 1.4, 3.2), transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flameGeo = new T.ConeGeometry(0.07, 0.7, 10, 1, true);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.35);
  function flames(parent) {
    const g = new T.Group();
    for (const x of [-0.38, -0.26, 0.26, 0.38]) {
      const outer = new T.Mesh(flameGeo, flameMat);
      const inner = new T.Mesh(flameGeo, coreMat);
      inner.scale.set(0.5, 0.5, 0.6);
      outer.position.set(x, 0.33, -2.25);
      inner.position.copy(outer.position);
      g.add(outer, inner);
    }
    g.visible = false;
    parent.add(g);
    return g;
  }
  const last = new Map(); // per car+wheel: last skid point
  let clock = 0;
  return {
    flames,
    /** Per car per frame. wheels: world positions of the 4 contact points [fl, fr, rl, rr]. */
    car(id, car, wheels, dt, near) {
      const slipR = car.slipR,
        slipF = car.slipF;
      const dirt = car.surface === "dirt";
      const speed = Math.hypot(car.u, car.v);
      wheels.forEach((w, i) => {
        const rear = i >= 2,
          slip = rear ? slipR : slipF;
        const key = id * 4 + i;
        const lp = last.get(key);
        const marking = slip > 0.45 && !dirt && speed > 3;
        if (marking && lp && Math.hypot(w.x - lp.x, w.z - lp.z) > 0.35) {
          marks.add(lp.x, lp.y + 0.03, lp.z, w.x, w.y + 0.03, w.z, 0.12, Math.min(0.65, slip * 0.6));
          last.set(key, { x: w.x, y: w.y, z: w.z });
        } else if (!marking || !lp) last.set(key, marking ? { x: w.x, y: w.y, z: w.z } : null);
        if (!near) return;
        // Smoke from sliding rear tyres; dust off the asphalt.
        const rate = dirt ? Math.min(1, speed / 25) * 0.8 : rear ? Math.max(0, slip - 0.3) * 1.6 : 0;
        if (rate > 0 && Math.random() < rate * dt * 45) {
          const k = dirt ? [0.62, 0.44, 0.3] : [0.78, 0.76, 0.74];
          smoke.spawn(w.x, w.y + 0.25, w.z, -car.vx * 0.15 + (Math.random() - 0.5) * 1.5, 0.7 + Math.random() * 0.8, -car.vz * 0.15 + (Math.random() - 0.5) * 1.5, dirt ? 1.2 : 2.2, 0.8, dirt ? 3.2 : 4.6, dirt ? 0.5 : 0.42, ...k, -0.15, 0.9);
        }
      });
    },
    sparks(x, y, z, power, vx = 0, vz = 0) {
      const n = Math.min(26, 4 + power * 1.2);
      for (let i = 0; i < n; i++)
        sparks.spawn(x, y + 0.35, z, vx * 0.6 + (Math.random() - 0.5) * 9, 1 + Math.random() * 4, vz * 0.6 + (Math.random() - 0.5) * 9, 0.35 + Math.random() * 0.4, 0.22, 0.05, 1, 3, 1.4, 0.45, 12, 1.5);
    },
    update(dt, fog) {
      clock += dt;
      smoke.update(dt);
      sparks.update(dt);
      if (fog) {
        smoke.fog(fog.color, fog.density);
        sparks.fog(fog.color, fog.density);
      }
    },
    resize(h) {
      smoke.setScale(h);
      sparks.setScale(h);
    },
    clear() {
      marks.clear();
      last.clear();
    },
  };
}
