import { workshop } from './workshop'
import { onStand } from './overhaul.mjs'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createAssemblies, exteriorView, enclosed } from './assemblies.mjs'
import { paths } from './paths.mjs'
import { advance } from './sim.mjs'

const V = T.Vector3
export function mount(host, lab, refresh, select, progress, onLost) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: lab.quality > 0, alpha: true })
  if (!gl) throw Error('WebGL 2 unavailable. Enable hardware acceleration or try another browser.')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!debug &&
    /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  lab.software = software
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true })
  renderer.localClippingEnabled = true
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  canvas.tabIndex = 0
  canvas.setAttribute(
    'aria-label',
    '3D workshop. Drag to orbit, scroll to zoom. Focus to fly using W A S D and Q E.',
  )
  host.append(canvas)
  const scene = new T.Scene(),
    world = new T.Group(),
    camera = new T.PerspectiveCamera(34, 1, 1, 40000)
  scene.add(world)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = false
  controls.minDistance = 24
  controls.maxDistance = 14000
  let env
  if (!software) {
    const room = new RoomEnvironment(),
      generator = new T.PMREMGenerator(renderer)
    env = generator.fromScene(room, 0, 0.1, 100, { size: 32 })
    scene.environment = env.texture
    scene.environmentIntensity = 0.85
    generator.dispose()
    room.dispose()
  }
  scene.add(new T.HemisphereLight(0xeef6ff, 0xbacbea, 0.85))
  function light(x, y, z, c, p) {
    const l = new T.DirectionalLight(c, p)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(-4, 6, 3, 0xfff1dd, 2.2)
  light(4, 2, -4, 0x9ccfff, 3)
  light(1, -1, 4, 0xcee4ff, 0.65)
  let studio
  const floor = new T.GridHelper(16000, 160, 0x859ab1, 0x859ab1)
  floor.material.transparent = true
  floor.material.opacity = 0.125
  floor.material.depthWrite = false
  scene.add(floor)
  const tex = document.createElement('canvas')
  tex.width = tex.height = 256
  const ctx = tex.getContext('2d'),
    grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, '#000b')
  grad.addColorStop(1, '#0000')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const shade = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(tex),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  scene.add(shade)
  progress('Machining engine')
  const clip = new T.Plane(new V(0, 0, -1), 0)
  const {
    index,
    parts: list,
    catalog,
    engine,
    updateInstances,
    ensureVehicle,
    hasVehicle,
  } = createAssemblies(world, software, prepare)
  canvas.dataset.models = 'engine'
  function prepare(part) {
    const mats = new Map()
    part.group.traverse((m) => {
      if (!m.isMesh) return
      m.userData.part = part
      function clone(mat) {
        if (!mats.has(mat)) {
          const copy = software
            ? new T.MeshPhongMaterial({
                color: mat.color,
                emissive: mat.emissive,
                specular: new T.Color().setScalar(0.08 + 0.23 * mat.metalness),
                shininess: Math.round(80 * (1 - mat.roughness)),
                side: mat.side,
                transparent: mat.transparent,
                depthWrite: mat.depthWrite,
                opacity: mat.opacity,
              })
            : mat.clone()
          copy.forceSinglePass = true
          mats.set(mat, copy)
        }
        return mats.get(mat)
      }
      m.material = Array.isArray(m.material) ? m.material.map(clone) : clone(m.material)
    })
    part.mats = mats
  }
  const label = document.createElement('div')
  label.className = 'al-tag'
  host.append(label)
  const ray = new T.Raycaster()
  let aim,
    eye,
    dirty = true,
    down,
    hover,
    styleKey = '',
    last = performance.now(),
    reported = last,
    frames = 0,
    adaptive = 1,
    slowFrames = 0,
    fastFrames = 0,
    since = last
  function invalidate() {
    dirty = true
  }
  function resize() {
    const w = host.clientWidth || 1,
      h = host.clientHeight || 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const pressed = new Set()
  canvas.onkeydown = (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if (
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'KeyE',
        'KeyQ',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
      ].includes(e.code)
    ) {
      e.preventDefault()
      pressed.add(e.code)
      aim = null
    }
  }
  canvas.onkeyup = (e) => pressed.delete(e.code)
  canvas.onblur = () => pressed.clear()
  function fly(dt) {
    if (!pressed.size) return
    const axis = (a, b) => Number(pressed.has(a)) - Number(pressed.has(b))
    const t = Math.min(dt, 0.1),
      scale = t * (lab.car ? 1100 : 300)
    const rot = new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
    rot.y += axis('ArrowLeft', 'ArrowRight') * t
    rot.x = T.MathUtils.clamp(rot.x + axis('ArrowUp', 'ArrowDown') * t, -1.54, 1.54)
    camera.quaternion.setFromEuler(rot)
    const travel = new V(axis('KeyD', 'KeyA'), axis('KeyE', 'KeyQ'), axis('KeyS', 'KeyW')).normalize()
    camera.position.addScaledVector(travel.applyQuaternion(camera.quaternion), scale)
    controls.target
      .copy(camera.position)
      .addScaledVector(camera.getWorldDirection(new V()), lab.car ? 500 : 140)
    invalidate()
  }
  function move(target, dir, d, snap) {
    aim = target
    eye = target.clone().addScaledVector(dir.normalize(), d)
    if (snap) {
      camera.position.copy(eye)
      controls.target.copy(aim)
      aim = null
    }
    invalidate()
  }
  function reset(snap = false) {
    hover = null
    const a = lab.car,
      h = lab.car && lab.lift ? 1200 : 0
    move(
      a ? new V(0, h + 160, -1370) : new V(0, 95, 0),
      a ? new V(0.95, 0.52, 1) : new V(0.57, 0.34, 1),
      (a ? 5800 : 1190) * Math.max(1, (a ? 1.38 : 1.06) / camera.aspect) * (1 + lab.explode * 0.65),
      snap,
    )
  }
  function focus(id) {
    hover = null
    synchronize()
    const p = index.get(id)
    if (!p) return
    world.updateMatrixWorld(true)
    const b = new T.Box3().setFromObject(p.group)
    if (!b.isEmpty())
      move(
        b.getCenter(new V()),
        camera.position.clone().sub(controls.target),
        Math.max(185, b.getSize(new V()).length() * 2.05) * Math.max(1, 1 / camera.aspect),
      )
  }
  function pick(e) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      { x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height },
      camera,
    )
    return ray
      .intersectObjects(
        list.filter((p) => p.frame.visible).map((p) => p.group),
        true,
      )
      .find(
        (x) =>
          (x.object.visible || x.object.userData.instanceProxy) &&
          (inspection || !lab.section || clip.distanceToPoint(x.point) >= 0),
      )?.object.userData.part
  }
  canvas.onpointerdown = (e) => {
    canvas.focus({ preventScroll: true })
    aim = null
    down = [e.clientX, e.clientY]
  }
  canvas.onwheel = () => {
    aim = null
  }
  canvas.onpointermove = (e) => {
    if (e.buttons || e.pointerType === 'touch') return
    const hit = pick(e)
    if (hit === hover) return
    hover = hit
    canvas.style.cursor = hover ? 'pointer' : 'grab'
    invalidate()
  }
  canvas.onpointerleave = () => {
    hover = null
    invalidate()
  }
  canvas.onpointerup = (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
      const p = pick(e)
      if (p) select(p.id, false)
    }
  }
  canvas.ondblclick = (e) => {
    const p = pick(e)
    if (p) focus(p.id)
  }
  controls.addEventListener('change', invalidate)
  // Temporary inspection camera. Leave the saved vehicle and free camera alone.
  let inspection = null
  function synchronize() {
    const {
      s,
      car,
      selected,
      hidden,
      isolate,
      opacity,
      explode,
      section,
      cut,
      quality,
      lift,
      hood,
      doors,
      trunk,
    } = inspection
      ? {
          ...lab,
          car: true,
          hood: true,
          lift: false,
          selected: '',
          hidden: [],
          opacity: 1,
          section: false,
          isolate: false,
          explode: 0,
        }
      : lab
    const path = inspection ? null : paths[lab.path]
    const exterior = !inspection && exteriorView(lab, camera.position)
    if (car && !hasVehicle()) {
      ensureVehicle()
      canvas.dataset.models = 'vehicle'
    }
    const key = JSON.stringify([
      !!inspection,
      lab.path,
      exterior,
      s.service?.mounted,
      car,
      selected,
      hidden,
      isolate,
      opacity,
      explode,
      section,
      cut,
      quality,
      s.removed,
      lift,
      hood,
      doors,
      trunk,
    ])
    world.position.y = car && lift ? 1200 : 0
    if (!exterior) engine(s.angle, s.status === 'running', s.removed, s)
    if (car)
      ensureVehicle()({
        hood,
        doors,
        trunk,
        lift,
        angle: s.angle,
        inputAngle: s.inputAngle,
        clutch: s.clutch,
        wheelAngle: s.wheelAngle,
      })
    if (styleKey === key) return
    styleKey = key
    dirty = true

    if (car && !isolate && !studio) {
      studio = workshop()
      scene.add(studio.room)
    }
    if (studio) studio.room.visible = car && !isolate
    floor.visible = !car || isolate
    floor.position.y = car ? -501 : -196
    floor.scale.setScalar(car ? 4 : 0.5)
    shade.position.set(0, floor.position.y + 1, car ? -1350 : 0)
    shade.scale.set(car ? 2900 : 800, car ? 5300 : 480, 1)
    clip.constant = cut * (car ? 2200 : 170) - (car ? 1400 : 0)
    for (const p of list) {
      const active = p.id === selected
      // A removed part can be examined alone without changing installation state.
      const tray = active && isolate && s.removed.includes(p.id)
      p.frame.visible =
        tray ||
        ((!exterior || !enclosed(p)) &&
          (car || !p.car) &&
          (!isolate || active) &&
          !hidden.includes(p.id) &&
          !s.removed.includes(p.id) &&
          !onStand(s, p.id) &&
          !(s.removed.includes('gearbox') && ['releaseBearing', 'inputShaft', 'diff'].includes(p.id)) &&
          !(p.id === 'coverRear' && s.removed.includes('cover')))
      if (!p.frame.visible) continue
      p.frame.position.copy(p.offset).multiplyScalar(explode)
      for (const [src, m] of p.mats) {
        const tracked = path?.ids.includes(p.id)
        const alpha = active || tracked ? 1 : path ? 0.06 : opacity
        m.opacity = src.opacity * alpha
        m.transparent = src.transparent || alpha < 1
        m.depthWrite = src.depthWrite && alpha === 1
        if (m.emissive) {
          m.emissive.copy(src.emissive)
          if (tracked) m.emissive.add(new T.Color(path.color).multiplyScalar(0.42))
          if (active) m.emissive.add(new T.Color(0x0057bd))
        }
        if (!!m.clippingPlanes !== section) {
          m.clippingPlanes = section ? [clip] : null
          m.needsUpdate = true
        }
      }
    }
  }
  reset(true)
  function frame(now) {
    const dt = Math.max(0, (now - last) / 1000)
    last = now
    if (document.hidden) return
    const s = lab.s,
      live = !lab.paused && (['running', 'cranking'].includes(s.status) || s.speed > 0)
    if (
      !live &&
      !s.service?.mounted &&
      !lab.paused &&
      s.status === 'off' &&
      (s.temp > 21 || s.oilTemp > 21 || s.fuelPressure > 0.05)
    ) {
      advance(s, Math.min(0.5, dt) * lab.speed)
      if (now - reported > 1000) {
        reported = now
        refresh(false)
      }
    }
    if (live) {
      // Lower only the drawing-buffer resolution during sustained slow motion.
      // Restore full inspection resolution immediately on pause.
      slowFrames = dt > 0.045 ? slowFrames + 1 : 0
      fastFrames = dt < 0.02 ? fastFrames + 1 : 0
      if (slowFrames >= 4) {
        adaptive = Math.max(0.65, adaptive - 0.18)
        slowFrames = 0
      } else if (fastFrames >= 90) {
        adaptive = Math.min(1, adaptive + 0.08)
        fastFrames = 0
      }
      advance(s, Math.min(0.5, dt) * lab.speed)
      dirty = true
      if (now - reported > 90 || !['running', 'cranking'].includes(s.status)) {
        reported = now
        refresh(false)
      }
    }
    if (aim) {
      const t =
        software || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 12)
      camera.position.lerp(eye, t)
      controls.target.lerp(aim, t)
      if (camera.position.distanceTo(eye) < 0.1) aim = null
    }
    if (inspection) {
      const d = Math.max(1460, 2400 / camera.aspect)
      camera.position.set(0, 280 + d, 122 + d * 0.06)
      controls.target.set(0, 280, 122)
    } else fly(dt)
    controls.update()
    if (!dirty) return
    synchronize()
    if (studio && lab.car)
      studio.room.visible = !lab.isolate && camera.position.z > -4200 && camera.position.y > -485
    const base = (software ? [0.45, 0.7, 1, 1.5] : [0.6, 1, 1.5, 2])[lab.quality]
    const ratio = Math.min(devicePixelRatio, base) * (live ? adaptive : 1)
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    const batch =
      !inspection && !lab.car && !lab.selected && !lab.path && lab.opacity === 1 && !lab.section
    if (batch) world.updateMatrixWorld(true)
    updateInstances(batch)
    renderer.render(scene, camera)
    if (!canvas.dataset.loaded) {
      canvas.dataset.loaded = 'true'
      progress('')
    }
    const tag = hover || index.get(lab.selected)
    label.hidden = true
    if (!inspection && tag?.frame.visible && lab.labels) {
      const v = new T.Box3().setFromObject(tag.group).getCenter(new V()).project(camera)
      if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) {
        label.hidden = false
        label.textContent = (lab.s.removed.includes(tag.id) ? 'Tray · ' : '') + tag.name
        label.style.left =
          Math.max(85, Math.min(host.clientWidth - 85, ((v.x + 1) * host.clientWidth) / 2)) + 'px'
        label.style.top = Math.max(58, ((1 - v.y) * host.clientHeight) / 2 - 34) + 'px'
      }
    }
    frames++
    if (now - since > 1000) {
      lab.fps = +((frames * 1000) / (now - since)).toFixed(1)
      frames = 0
      since = now
    }
    dirty = false
  }
  function contextLost(event) {
    event.preventDefault()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', contextLost)
  renderer.setAnimationLoop(frame)
  return {
    parts: catalog,
    beam(on) {
      if (on && !inspection) {
        inspection = [camera.position.clone(), controls.target.clone()]
        aim = null
        hover = null
      } else if (!on && inspection) {
        camera.position.copy(inspection[0])
        controls.target.copy(inspection[1])
        inspection = null
      }
      invalidate()
    },
    beamHit(x, y) {
      const rect = canvas.getBoundingClientRect()
      return pick({
        clientX: rect.left + (x * rect.width) / 100,
        clientY: rect.top + (y * rect.height) / 100,
      })?.id
    },
    invalidate,
    reset,
    focus,
    save: () => [camera.position.toArray(), controls.target.toArray()],
    recall: ([e, a]) => {
      aim = new V(...a)
      eye = new V(...e)
      invalidate()
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', contextLost)
      renderer.setAnimationLoop(null)
      controls.dispose()
      observer.disconnect()
      scene.traverse((m) => {
        if (m.isInstancedMesh) m.dispose()
        m.geometry?.dispose()
        if (m.material) for (const mat of [m.material].flat()) mat.dispose()
      })
      const originals = new Set(list.flatMap((p) => Array.from(p.mats.keys())))
      for (const mat of originals) mat.dispose()
      studio?.dispose()
      shade.material.map.dispose()
      env?.dispose()
      renderer.dispose()
      canvas.remove()
      label.remove()
    },
  }
}
