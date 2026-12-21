import test from 'node:test'
import assert from 'node:assert/strict'
import { readMeter } from '../app/autolab/meter.mjs'
import { fresh, start, advance, stop } from '../app/autolab/sim.mjs'
test('Meter requires DC and valid polarity, rejects open leads, shared post and cranking voltage', () => {
  for (const [mode, r, b, v] of [
    ['off', 'positive', 'negative', 12.7],
    ['ac', 'positive', 'negative', 12.7],
    ['dc', null, 'negative', 12.7],
    ['dc', 'positive', 'positive', 12.7],
    ['dc', 'positive', 'negative', 0],
    ['dc', 'positive', 'negative', 10.7],
    ['dc', 'negative', 'positive', 12.7],
  ]) {
    assert.equal(readMeter(mode, r, b, v).answer, undefined)
  }
  assert.equal(readMeter('dc', 'negative', 'positive', 12.7).face, '-12.70')
  assert.equal(readMeter('dc', 'negative', 'negative', 12.7).face, '0.00')
})
test('Meter follows simulated battery and alternator', () => {
  const s = fresh()
  const measure = () => readMeter('dc', 'positive', 'negative', s.voltage)
  assert.equal(measure().answer, 'Battery alone')
  start(s)
  advance(s, 2)
  assert.equal(measure().answer, 'Charging voltage')
  assert.equal(measure().face, '14.15')
  stop(s)
  assert.equal(measure().answer, 'Battery alone')
})
