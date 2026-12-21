import test from 'node:test'
import assert from 'node:assert/strict'
import { driveTarget, limit, fit, setupRatchet, swing, sockets } from '../app/autolab/ratchet.mjs'

test('A loose, undersized or reversed socket cannot drive the fastener', () => {
  for (const size of [10, 13, 14, 19]) {
    const state = setupRatchet(true)
    const [small, exact, large] = sockets(size)
    assert.equal(exact, size)
    for (const [socket, direction, expected] of [
      [null, null, 'empty'],
      [small, true, 'small'],
      [large, true, 'large'],
      [exact, null, 'unset'],
      [exact, false, 'reversed'],
    ]) {
      const attempt = { ...state, socket, direction }
      assert.equal(fit(attempt, size, true), expected)
      assert.equal(swing(attempt, size, true, limit), attempt)
    }
  }
})
test('A right hand thread needs three drives with returns in either direction', () => {
  for (const loosen of [true, false]) {
    const end = loosen ? limit : -limit
    let state = { ...setupRatchet(loosen), socket: 10, direction: loosen }
    const turn = (angle) => swing(state, 10, loosen, angle)
    assert.equal(turn(NaN), state)
    for (let n = 0; n < 3; n++) {
      state = turn(-end)
      assert.equal(state.driven, 2 * n * limit)
      state = turn(0)
      assert.equal(state.driven, (2 * n + 1) * limit)
      state = turn(end * 4)
      assert.equal(state.angle, end)
      assert.equal(turn(end).driven, state.driven)
    }
    assert.equal(state.driven, driveTarget)
    assert.equal(fit(state, 10, loosen), 'done')
    assert.equal(turn(0), state)
  }
})
