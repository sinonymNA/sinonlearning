import test from 'node:test'
import assert from 'node:assert/strict'
import { project, serialize } from '../app/autolab/project.mjs'
test('save restores disassembly, inspection, progress and pauses simulation', () => {
  const lab = project()
  lab.s.removed.push('plug3')
  lab.s.learning = { score: 12 }
  lab.s.status = 'running'
  lab.explode = 0.4
  const loaded = project(serialize(lab))
  assert.deepEqual(loaded, { ...lab, version: 1, paused: true })
})
test('broken or unknown save falls back to safe defaults', () => {
  for (const data of ['null', '{', '{}', '{"version":4}', '{"version":1,"s":{}}'])
    assert.deepEqual(project(data), project())
})
