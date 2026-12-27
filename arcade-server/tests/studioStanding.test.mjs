import assert from 'node:assert/strict'
import { test } from 'node:test'
import { standAt } from '../../src/studio/standing.ts'

const wide = 16 / 9, body = 0.42, words = (l, t, r, b) => ({ l, t, r, b, words: true }), picture = (l, t, r, b) => ({ l, t, r, b, words: false })
const covers = (s, a) => { const tall = (s.w / body) * wide, l = s.x - s.w * 0.36, r = s.x + s.w * 0.36; return a.l < r && a.r > l && a.t < s.y + tall / 2 && a.b > s.y - tall / 2 }
test('on an empty picture the author stands at the left at full size, looking in', () => { const s = standAt([], 0.2, body, wide); assert.ok(s.x < 0.15 && s.w === 0.2 && !s.flip) })
test('words at the left send the author to the right, turned round', () => {
  const said = [words(0.05, 0.2, 0.45, 0.9)], s = standAt(said, 0.2, body, wide); assert.ok(s.x > 0.8 && s.flip); assert.ok(!covers(s, said[0]))
})
test('two columns leave the gap between them', () => { const said = [words(0.02, 0.3, 0.36, 0.95), words(0.64, 0.3, 0.98, 0.95)], s = standAt(said, 0.2, body, wide); assert.ok(Math.abs(s.x - 0.5) < 0.09, JSON.stringify(s)); assert.ok(said.every((a) => !covers(s, a))) })
test('a crowded picture gets a smaller author, over a picture sooner than over words', () => {
  const said = [words(0, 0.05, 1, 0.6), picture(0, 0.6, 0.5, 1), words(0.5, 0.6, 1, 1)], s = standAt(said, 0.2, body, wide); assert.ok(s.w < 0.2); assert.ok(s.x < 0.5)
})
test('the author always stands inside the picture', () => { for (const [w, f] of [[0.2, wide], [0.42, 9 / 16], [0.3, 1]]) for (const said of [[], [words(0, 0, 0.5, 1)], [words(0, 0, 1, 1)]]) { const s = standAt(said, w, body, f), tall = (s.w / body) * f; assert.ok(s.x - s.w / 2 >= 0 && s.x + s.w / 2 <= 1 && s.y - tall / 2 >= 0 && s.y + tall / 2 <= 1) } })
