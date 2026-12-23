// The example films by name, and a film of everything ready-made, for the picture checks.
import { addObject } from '../src/studio/econ/edit.ts'
import { blankEcon, films } from '../src/studio/econ/films.ts'
import { parseStoryboard } from '../src/studio/schema.ts'
import { presetsFor } from '../src/studio/econ/presets.ts'
export { films }
export const presetFilms = [...Object.keys(presetsFor).map((k) => `presets:${k}`), 'odd']
// `presets:graph` (people, causes, chart) is one scene for each ready-made thing.
const gallery = (kind) => presetsFor[kind].reduce((sb, p) => { const at = `p-${p.id}`, base = { ...sb, scenes: [...sb.scenes, { ...sb.scenes[0], id: at, headline: p.name, durationInSeconds: 6, ground: 'paper', objects: [] }] }, [next] = addObject(base, at, kind, { preset: p.id }); return next }, blankEcon())
// Settings that no ready-made thing uses, so that they are looked at too.
const odd = () => {
  const jobs = films.find((f) => f.id === 'history').make(), base = (id, objects, more = {}) => ({ id, type: 'econ', headline: id, durationInSeconds: 6, transition: 'cut', objects, ...more })
  const places = [{ id: 'work', name: 'Builder', is: 'employer', px: 1, py: 0, gauge: { name: 'Building jobs', value: 'look(jobs, construction, now)', max: 8000, how: 'measured' } }, { id: 'home', name: 'Household', is: 'home', px: 0, py: 1, cash: 500 }, { id: 'shop', name: 'Corner store', is: 'shop', px: 1, py: 1, shutAt: 2, shutWords: 'Moved away', gauge: { name: 'Customers a day', value: 40, max: 100, how: 'supposed', says: 'Fewer when fewer have work' } }, { id: 'bank', name: 'Bank', is: 'bank', px: 0, py: 0, cash: 9000 }]
  const moves = [{ id: 'a', name: 'Loan', from: 'bank', to: 'home', what: 'loan', amount: 2000 }, { id: 'b', name: 'Paid back', from: 'home', to: 'bank', what: 'repay', amount: 425, day: 9 }, { id: 'c', name: 'Food', from: 'home', to: 'shop', what: 'pay', amount: 300, day: 3 }]
  const map = (more) => ({ id: 'map', kind: 'world', projection: 'naturalEarth1', stops: [{ id: 'x', name: 'Cairo', lon: 31, lat: 30 }, { id: 'y', name: 'Lagos', lon: 3.4, lat: 6.5 }], legs: [{ id: 'l', from: 'x', to: 'y', name: 'Known road', by: 'land', known: true, amount: 40, units: 'tonnes' }], ...more })
  const res = parseStoryboard({ meta: jobs.meta, econ: jobs.econ, scenes: [
    base('gauges', [{ id: 'town', kind: 'flow', places, moves, x: 0.5, y: 0.52, w: 0.94, h: 0.92, tall: { x: 0.5, y: 0.51, w: 0.94, h: 0.74 } }], { dates: [{ id: 'd', to: '2011-01' }] }),
    base('gross', [{ id: 'web', kind: 'flow', view: 'web', places, moves, x: 0.5, y: 0.54, w: 0.94, h: 0.84 }]),
    base('net', [{ id: 'web', kind: 'flow', view: 'web', net: true, places, moves, x: 0.5, y: 0.54, w: 0.94, h: 0.84 }]),
    base('inset', [{ ...jobs.scenes[0].objects[0], id: 'c2', x: 0.5, y: 0.54, w: 0.94, h: 0.84, at: 0 }, map({ frame: true, lon: 15, lat: 15, zoom: 3.4, x: 0.8, y: 0.7, w: 0.32, h: 0.36, title: 'Inset' })], { dates: [{ id: 'd', to: '2011-01' }] }),
    base('globe', [map({ projection: 'orthographic', lon: 15, lat: 15, zoom: 1, x: 0.5, y: 0.5, w: 0.94, h: 0.94 })]),
  ] })
  if (!res.ok) throw new Error(res.errors.join('; '))
  return res.storyboard
}
export const made = (id) => { if (id === 'odd') return odd();  if (!id.startsWith('presets:')) return films.find((f) => f.id === id).make(); const sb = gallery(id.slice(8)); return { ...sb, scenes: sb.scenes.slice(1).map((s) => ({ ...s, transition: 'cut' })) } }
