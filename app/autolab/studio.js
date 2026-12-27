// Shared studio for learning-path 3D scenes (docs/autolab/VISUALS.md): light
// backdrop, generated environment reflections, three-point lighting, a soft
// contact shadow, an eased camera between named views and overlay labels
// that stack per side without overlapping. Rendering only.
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ease = (t) => 1 - Math.pow(1 - clamp(t), 3)
export const mix = (a, b, t) => a + (b - a) * t

// views: { name: { target: [x,y,z], h, w, yaw, pitch } } in scene units.
export function createStudio(host, { views, reduced = false, shadow = null, near = 10, far = 20000 }) {
  const canvas = document.createElement('canvas')
  canvas.className = 'ls3-canvas'
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'ls3-lines')
  const overlay = document.createElement('div')
  overlay.className = 'ls3-labels'
  host.append(canvas, svg, overlay)
  let renderer
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch {
    canvas.remove()
    svg.remove()
    overlay.remove()
    return null
  }
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  const scene = new T.Scene()
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.5
  scene.add(new T.HemisphereLight('#ffffff', '#7d8a97', 0.6))
  const key = new T.DirectionalLight('#fff6ea', 1.3)
  key.position.set(-3000, 5000, 6000)
  scene.add(key)
  const rim = new T.DirectionalLight('#cfe4ff', 0.7)
  rim.position.set(4000, 3000, -5000)
  scene.add(rim)
  const camera = new T.PerspectiveCamera(25, 1, near, far)

  if (shadow) {
    const sc = document.createElement('canvas')
    sc.width = sc.height = 64
    const cx = sc.getContext('2d')
    const g = cx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(30,40,52,.38)')
    g.addColorStop(1, 'rgba(30,40,52,0)')
    cx.fillStyle = g
    cx.fillRect(0, 0, 64, 64)
    const m = new T.Mesh(
      new T.PlaneGeometry(shadow.w, shadow.d),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    m.position.set(...shadow.at)
    scene.add(m)
  }

  // Camera: eased moves between views, with a slow idle drift.
  let view = Object.keys(views)[0],
    from = null,
    t = 1,
    time = 0
  const cur = () => views[view]
  function place() {
    const v = cur()
    const k = ease(t)
    const lerp = (key) => (from && t < 1 ? mix(from[key], v[key], k) : v[key])
    const target = v.target.map((x, i) => (from && t < 1 ? mix(from.target[i], x, k) : x))
    const h = lerp('h'),
      w = lerp('w'),
      yaw = lerp('yaw') + (reduced ? 0 : Math.sin(time * 0.25) * 0.03),
      pitch = lerp('pitch')
    const tan = Math.tan(((camera.fov / 2) * Math.PI) / 180)
    const d = Math.max(h / (2 * tan), w / (2 * tan * camera.aspect))
    camera.position.set(
      target[0] + d * Math.sin(yaw) * Math.cos(pitch),
      target[1] + d * Math.sin(pitch),
      target[2] + d * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(...target)
  }
  function setView(name) {
    if (!views[name] || name === view) return
    const v = cur()
    // Start the move from wherever the camera is now.
    const k = ease(t)
    from =
      from && t < 1
        ? {
            target: from.target.map((x, i) => mix(x, v.target[i], k)),
            h: mix(from.h, v.h, k),
            w: mix(from.w, v.w, k),
            yaw: mix(from.yaw, v.yaw, k),
            pitch: mix(from.pitch, v.pitch, k),
          }
        : { ...v, target: [...v.target] }
    view = name
    t = 0
  }

  // Labels: { key: [text, side, () => Vector3] } set by the scene.
  let defs = {},
    shown = [],
    insets = { top: 4, bottom: 4 }
  const els = {}
  function setLabels(nextDefs, keys) {
    defs = nextDefs
    shown = keys.filter((k) => defs[k])
    for (const k of Object.keys(els))
      if (!shown.includes(k)) {
        els[k].el.remove()
        els[k].line.remove()
        delete els[k]
      }
    for (const k of shown)
      if (!els[k]) {
        const el = document.createElement('span')
        el.className = 'ls3-label'
        overlay.append(el)
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        svg.append(line)
        els[k] = { el, line }
      }
    for (const k of shown) els[k].el.textContent = defs[k][0]
  }
  const p = new T.Vector3()
  function drawLabels() {
    const w = host.clientWidth,
      h = host.clientHeight
    const items = shown.map((k) => {
      const [, side, anchor] = defs[k]
      p.copy(anchor()).project(camera)
      const { el, line } = els[k]
      return { el, line, side, ax: ((p.x + 1) / 2) * w, ay: ((1 - p.y) / 2) * h, lw: el.offsetWidth, lh: el.offsetHeight }
    })
    for (const side of ['left', 'right']) {
      let next = insets.top
      for (const it of items.filter((x) => x.side === side).sort((a, b) => a.ay - b.ay)) {
        it.ly = Math.min(h - it.lh - insets.bottom, Math.max(next, it.ay - it.lh / 2))
        next = it.ly + it.lh + 4
      }
    }
    svg.querySelectorAll('circle').forEach((c) => c.remove())
    for (const { el, line, side, ax, ay, lw, lh, ly } of items) {
      const lx = side === 'left' ? 8 : w - lw - 8
      el.style.transform = 'translate(' + lx + 'px,' + ly + 'px)'
      const ex = side === 'left' ? lx + lw : lx
      const mx = side === 'left' ? Math.min(ax - 10, ex + 18) : Math.max(ax + 10, ex - 18)
      line.setAttribute('d', 'M' + ex + ' ' + (ly + lh / 2) + ' H' + mx + ' L' + ax + ' ' + ay)
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      c.setAttribute('cx', ax)
      c.setAttribute('cy', ay)
      c.setAttribute('r', '3.5')
      svg.append(c)
    }
  }

  // Adaptive resolution: a slow device renders fewer pixels instead of
  // stuttering. Steps down after two seconds averaging under ~40 fps.
  let scale = 1,
    slow = 0,
    frames = 0
  function adapt(dt) {
    // Screenshot tools pin full resolution (scripts/autolab-lesson-shot.mjs).
    if (window.__autolabFixedRes) return
    frames++
    slow += dt
    if (frames < 60 && slow < 3) return
    const avg = slow / frames
    frames = slow = 0
    if (avg > 0.025 && scale > 0.5) {
      scale = Math.max(0.5, scale * 0.75)
      resize()
    }
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * scale)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  let alive = true,
    last = performance.now(),
    tick = () => {}
  function frame(now) {
    if (!alive) return
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (document.hidden) return
    time += dt
    if (t < 1) t = Math.min(1, t + dt / 0.75)
    adapt(dt)
    tick(dt, time)
    place()
    renderer.render(scene, camera)
    // Cheap budget readout for tests and DevTools (VISUALS.md budget).
    if (!host.dataset.calls || Math.round(time * 60) % 120 === 0) {
      host.dataset.calls = renderer.info.render.calls
      host.dataset.tris = renderer.info.render.triangles
      host.dataset.scale = scale.toFixed(2)
    }
    drawLabels()
  }
  requestAnimationFrame(frame)

  return {
    scene,
    camera,
    renderer,
    canvas,
    setView,
    jumpView() {
      t = 1
      from = null
    },
    setLabels,
    setInsets(next) {
      insets = { top: 4, bottom: 4, ...next }
    },
    onFrame(fn) {
      tick = fn
    },
    get time() {
      return time
    },
    dispose() {
      alive = false
      ro.disconnect()
      scene.traverse((o) => {
        o.geometry?.dispose()
        const m = o.material
        if (Array.isArray(m)) m.forEach((x) => x.dispose())
        else m?.dispose?.()
      })
      scene.environment?.dispose()
      pmrem.dispose()
      renderer.dispose()
      canvas.remove()
      svg.remove()
      overlay.remove()
    },
  }
}

// A see-through shell: a faint fill plus a cool fresnel rim, so the outline
// never disappears (VISUALS.md "ghost"). Deliberately unlit: it covers most
// of the screen, so it must be cheap per pixel. `color` and `opacity` are
// plain properties so callers can animate them like a normal material.
export function ghostMaterial(color = '#b8d4e8', opacity = 0.12) {
  const m = new T.ShaderMaterial({
    uniforms: { uColor: { value: new T.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        vec3 c = mix(uColor, vec3(0.86, 0.93, 1.0), rim * 0.6) * (0.82 + 0.18 * normalize(vN).y);
        gl_FragColor = vec4(c, clamp(uOpacity + rim * 0.45, 0.0, max(0.8, uOpacity)));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    // One pass: three.js would otherwise draw transparent two-sided shells twice.
    forceSinglePass: true,
  })
  Object.defineProperty(m, 'color', { get: () => m.uniforms.uColor.value })
  Object.defineProperty(m, 'opacity', {
    get: () => m.uniforms?.uOpacity.value ?? opacity,
    set: (v) => {
      if (m.uniforms) m.uniforms.uOpacity.value = v
    },
  })
  return m
}
