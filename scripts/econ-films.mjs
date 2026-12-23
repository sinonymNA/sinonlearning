// The example films by name, and a film of everything ready-made, for the picture checks.
import { addObject } from '../src/studio/econ/edit.ts'
import { blankEcon, films } from '../src/studio/econ/films.ts'
import { presetsFor } from '../src/studio/econ/presets.ts'
export { films }
export const presetFilms = Object.keys(presetsFor).map((k) => `presets:${k}`)
// `presets:graph` (people, causes, chart) is one scene for each ready-made thing.
const gallery = (kind) => presetsFor[kind].reduce((sb, p) => { const at = `p-${p.id}`, base = { ...sb, scenes: [...sb.scenes, { ...sb.scenes[0], id: at, headline: p.name, durationInSeconds: 6, ground: 'paper', objects: [] }] }, [next] = addObject(base, at, kind, { preset: p.id }); return next }, blankEcon())
export const made = (id) => { if (!id.startsWith('presets:')) return films.find((f) => f.id === id).make(); const sb = gallery(id.slice(8)); return { ...sb, scenes: sb.scenes.slice(1).map((s) => ({ ...s, transition: 'cut' })) } }
