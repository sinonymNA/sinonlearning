import test from 'node:test'
import assert from 'node:assert/strict'
import { clickMs, releaseWindowMs, torqueResult } from '../app/autolab/torque.mjs'

test('A wrench requires an exact preset, a full pull and a timely release', () => {
  for (const setting of ['', 0, 5, 7, 'invalid'])
    assert.equal(torqueResult(setting, 6, clickMs), 'setting')
  assert.equal(torqueResult('6', 6, clickMs - 1), 'pull')
  assert.equal(torqueResult(6, 6, clickMs), 'click')
  assert.equal(torqueResult(6, 6, clickMs + releaseWindowMs), 'click')
  assert.equal(torqueResult(6, 6, clickMs + releaseWindowMs + 1), 'over')
  assert.equal(torqueResult(6, 6, NaN), 'cancel')
})
