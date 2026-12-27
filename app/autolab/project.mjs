import { paths } from './paths.mjs'
import { fresh } from './sim.mjs'
import { cases, orders } from './service.mjs'
import { lessons } from './curriculum.mjs'
import { validStudy } from './path.mjs'
import { clampOrder } from './deck.mjs'

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const strings = (value) => Array.isArray(value) && value.every((id) => typeof id === 'string')
const camera = (value) =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite))
function validService(s) {
  const w = s.service
  if (w === undefined) return true
  if (!object(w) || (!w.job && !w.caseId)) return false
  if (w.job && !Object.hasOwn(orders, w.job)) return false
  if (w.caseId && !Object.hasOwn(cases, w.caseId)) return false
  if (!['removedOnce', 'observed', 'replaced', 'checked'].every((key) => strings(w[key]))) return false
  if (!Array.isArray(w.history) || !w.history.every(object) || (w.done && !w.history.length))
    return false
  if (
    w.job === 'rotation' &&
    (!Array.isArray(s.tires) || s.tires.length !== 4 || s.tires.some((t) => !Number.isFinite(t?.tread)))
  )
    return false
  if (w.job === 'compressionTest' && !object(w.samples)) return false
  if (
    w.evidence !== undefined &&
    (!Array.isArray(w.evidence) ||
      w.evidence.length > 30 ||
      !w.evidence.every(
        (e) => object(e) && Number.isFinite(e.rpm) && strings([e.tool, e.point, e.message]),
      ))
  )
    return false
  if (
    w.layout &&
    (!object(w.layout) ||
      ![w.layout.intake, w.layout.exhaust].every((n) => Number.isInteger(n) && Math.abs(n) <= 3))
  )
    return false
  if (
    w.sweep !== undefined &&
    (!Number.isInteger(w.sweep) || w.sweep < 0 || w.sweep > 720 || w.sweep % 90)
  )
    return false
  if (w.deck) {
    for (const key of ['release', 'tighten']) {
      const list = w.deck[key]
      if (
        !strings(list) ||
        list.length > 20 ||
        list.some((bolt, i) => bolt !== clampOrder[key === 'release' ? 9 - (i % 10) : i % 10])
      )
        return false
    }
  }
  return true
}
function validLearning(p) {
  if (p === undefined) return true
  if (!object(p) || !Number.isInteger(p.index) || !lessons[p.index]) return false
  if (
    !object(p.results) ||
    !strings(p.identified) ||
    !Array.isArray(p.history) ||
    !p.history.every(object)
  )
    return false
  if (!['beginner', 'intermediate', 'advanced'].includes(p.level)) return false
  if (!validStudy(p)) return false
  return (
    !p.active ||
    (Number.isInteger(p.active.step) &&
      p.active.step >= 0 &&
      p.active.step <= lessons[p.index].ids.length)
  )
}
function validLayout(p) {
  return (
    object(p) &&
    typeof p.selected === 'string' &&
    strings(p.hidden) &&
    [p.opacity, p.explode].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
    Number.isFinite(p.cut) &&
    Math.abs(p.cut) <= 1 &&
    (!p.path || Object.hasOwn(paths, p.path))
  )
}
function validSave(p) {
  if (!object(p) || p.version !== 1 || !object(p.s) || !validLayout(p)) return false
  const { s } = p
  if (
    !['off', 'running', 'cranking', 'stalled'].includes(s.status) ||
    !Number.isFinite(s.angle) ||
    !strings(s.codes) ||
    !strings(s.removed)
  )
    return false
  if (
    !Number.isInteger(p.cylinder) ||
    p.cylinder < 1 ||
    p.cylinder > 4 ||
    ![0, 1, 2, 3].includes(p.quality) ||
    ![1, 0.25, 0.05, 0.01].includes(p.speed)
  )
    return false
  if (p.bookmark && !camera(p.bookmark)) return false
  if (
    p.captured &&
    (!validLayout(p.captured.layout) || (p.captured.camera && !camera(p.captured.camera)))
  )
    return false
  if (
    s.circuits !== undefined &&
    (!object(s.circuits) ||
      !Number.isInteger(s.circuits.stage) ||
      s.circuits.stage < 0 ||
      s.circuits.stage > 3 ||
      !Number.isSafeInteger(s.circuits.misses) ||
      s.circuits.misses < 0)
  )
    return false
  if (
    s.toolSkills !== undefined &&
    (!object(s.toolSkills) || !Object.values(s.toolSkills).every((v) => typeof v === 'boolean'))
  )
    return false
  if (!validService(s) || !validLearning(s.learning)) return false
  for (const [key, value] of Object.entries(fresh())) {
    if (!Object.hasOwn(s, key)) continue
    if (typeof value === 'number' && !Number.isFinite(s[key])) return false
    if (
      Array.isArray(value) &&
      value.length &&
      (!Array.isArray(s[key]) ||
        s[key].length !== value.length ||
        !s[key].every((x) =>
          typeof value[0] === 'number' ? Number.isFinite(x) : typeof x === typeof value[0],
        ))
    )
      return false
  }
  return true
}

// The fuel rail includes the flexible feed. Keep its injector set together
// when showing that assembly, and leave the rear casting halves in place.
const portFuel = ['fuelRail', 'injector1', 'injector2', 'injector3', 'injector4']
export const cutaway = [
  'block',
  'head',
  'cover',
  'headGasket',
  'headBolts',
  'coverBolts',
  'camSeal',
  'coilBolt1',
  'coilBolt2',
  'coilBolt3',
  'coilBolt4',
  'vacuumHose',
  ...portFuel,
]
const isCutawayPreset = (hidden) =>
  hidden.length === cutaway.length && cutaway.every((id) => hidden.includes(id))

export function project(data, onRejected) {
  const defaults = {
    s: { ...fresh(), angle: 65 },
    car: false,
    selected: '',
    hidden: [...cutaway],
    isolate: false,
    opacity: 1,
    section: false,
    cut: 0,
    explode: 0,
    labels: true,
    quality: 1,
    hood: false,
    doors: false,
    trunk: false,
    lift: false,
    cylinder: 1,
    speed: 1,
    paused: false,
  }
  if (data == null) return defaults
  try {
    const p = JSON.parse(data, (key, value) => (key === '__proto__' ? undefined : value))
    if (validSave(p)) return { ...defaults, ...p, s: { ...fresh(), ...p.s }, paused: true }
  } catch {
    // Keep the original for recovery, including malformed JSON.
  }
  onRejected?.(data)
  return defaults
}
export const serialize = (lab) => JSON.stringify({ ...lab, version: 1 })

// Three and the fixed-step integrator share one mutable model per mount.
// React subscribes to published versions, never to intermediate physics ticks.
export function createLab() {
  const lab = project()
  let version = 0
  const listeners = new Set()
  return {
    getModel: () => lab,
    choose({ id, car }) {
      if (car) {
        // A tree jump into the chassis should show an intact power unit.
        // Keep custom visibility choices and removed inventory independent.
        if (!lab.car && isCutawayPreset(lab.hidden)) lab.hidden = []
        lab.car = true
      }
      if (lab.selected !== id) lab.isolate = false
      if (lab.path && !paths[lab.path]?.ids.includes(id)) lab.path = null
      lab.selected = id
      const reveal = portFuel.includes(id) && isCutawayPreset(lab.hidden) ? portFuel : [id]
      lab.hidden = lab.hidden.filter((x) => !reveal.includes(x))
      if (/^piston[1-4]$/.test(id)) lab.cylinder = +id.slice(-1)
    },
    input(key, value) {
      lab.s[key] = value
      if (key === 'brake') lab.s.brakePressure = 8000 * value
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    snapshot: () => version,
    publish() {
      version++
      for (const fn of listeners) fn()
    },
  }
}
