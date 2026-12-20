import { paths } from './paths.mjs'
import { fresh } from './sim.mjs'
export const cutaway = ['block', 'head', 'cover', 'headGasket']
export function project(data) {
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
  try {
    const p = JSON.parse(data)
    if (
      p.version !== 1 ||
      !Array.isArray(p.s.removed) ||
      !Array.isArray(p.hidden) ||
      !Number.isFinite(p.s.angle) ||
      !Array.isArray(p.s.codes)
    )
      return defaults
    if (
      !Number.isInteger(p.cylinder) ||
      p.cylinder < 1 ||
      p.cylinder > 4 ||
      ![0, 1, 2, 3].includes(p.quality)
    )
      return defaults
    if (p.path && !Object.hasOwn(paths, p.path)) return defaults
    for (const [key, value] of Object.entries(fresh())) {
      if (!(key in p.s)) continue
      if (Array.isArray(value) && (!Array.isArray(p.s[key]) || p.s[key].length < value.length))
        return defaults
      if (typeof value === 'number' && !Number.isFinite(p.s[key])) return defaults
    }
    return { ...defaults, ...p, s: { ...fresh(), ...p.s }, paused: true }
  } catch {
    return defaults
  }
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
      if (car) lab.car = true
      if (lab.selected !== id) lab.isolate = false
      if (lab.path && !paths[lab.path]?.ids.includes(id)) lab.path = null
      lab.selected = id
      lab.hidden = lab.hidden.filter((x) => x !== id)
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
