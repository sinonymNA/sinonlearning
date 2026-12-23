import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { actingAt, armsAt, hostSchema, ME, poses, styles } from '../../src/studio/host.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { stageAt } from '../../src/studio/table/acts.ts'
import { standing } from '../../src/studio/table/standing.ts'

test('the hands stay in the picture on the way from any pose to any other', () => {
  for (const from of poses) for (const to of poses) for (let u = 0; u <= 1.051; u += 0.07) {
    const { left, right } = armsAt({ from, to, u, mouth: 0, up: 0, lean: 0, breath: 0, blink: false })
    for (const a of [left, right]) {
      assert.ok(a.wrist[0] > 62 && a.wrist[0] < ME.w - 62, `${from} to ${to}: a hand is cut off`) // 62: the longest finger
      assert.ok(a.wrist[1] > 200 && a.wrist[1] < 500)
      const [upper, lower] = [Math.hypot(a.elbow[0] - a.shoulder[0], a.elbow[1] - a.shoulder[1]), Math.hypot(a.wrist[0] - a.elbow[0], a.wrist[1] - a.elbow[1])]
      assert.ok(upper > 84 && upper < 118 && lower > 72 && lower < 115, `${from} to ${to}: an arm that is not an arm, ${Math.round(upper)} and ${Math.round(lower)}`)
    }
  }
})
test('the same moment gives the same figure, the mouth follows the words and rests between them', () => {
  const words = [[0.5, 1], [1.4, 1.9]], beats = [{ at: 0, pose: 'rest' }, { at: 2, pose: 'point' }]
  for (const t of [0, 0.7, 1.2, 1.65, 2.1, 9]) assert.deepEqual(actingAt(t, beats, words), actingAt(t, beats, words))
  assert.equal(actingAt(0.75, beats, words).mouth, 2); assert.equal(actingAt(1.2, beats, words).mouth, 0); assert.equal(actingAt(5, beats, words).to, 'point'); assert.equal(actingAt(2, beats).u, 0); assert.equal(actingAt(5, beats).u, 1)
})
test('an author dressed in an earlier version still opens, in the polo', () => {
  assert.deepEqual(hostSchema.parse({ wear: 'camo', coat: '#E8553A', hat: 'cap' }), { style: 'paper', polo: '#2F7D5C' })
  assert.deepEqual(hostSchema.parse({ style: 'charcoal', polo: 'red' }), { style: 'paper', polo: '#2F7D5C' })
  const read = parseStoryboard({ meta: { title: 'Old', host: { coat: '#2E9E78', hat: 'crown' } }, scenes: [blankScene('title', { title: 'Hi' })] })
  assert.ok(read.ok); assert.ok(styles.includes(read.storyboard.meta.host.style))
})
test('the author stands beside the table on the side they were given, and only when they are in the film', () => {
  const s = blankScene('tabletop', { act: 'stacks', parts: [{ label: 'One', amount: 1 }] }), host = hostSchema.parse({})
  assert.equal(stageAt(standing(s, undefined), 1, 16 / 9).me, undefined)
  for (const aspect of [16 / 9, 9 / 16, 1]) {
    const left = stageAt(standing({ ...s, you: 'left' }, host), 1, aspect).me, right = stageAt(standing({ ...s, you: 'right' }, host), 1, aspect).me
    assert.ok(left.x < 0.3 && right.x > 0.7 && right.flip && !left.flip)
    const half = (left.tall * (245 / ME.tall)) / aspect; assert.ok(left.x - half > -0.002, 'a hand leaves the picture'); assert.ok(left.foot < 0.93)
  }
  assert.equal(stageAt(standing({ ...s, you: 'off' }, host), 1, 16 / 9).me, undefined)
})
test('the author is drawn, and no picture of anybody is in the project', () => {
  assert.ok(!existsSync(new URL('../../public/studio/host', import.meta.url)))
  assert.ok(!/<image|data:image|https?:/.test(readFileSync(new URL('../../src/studio/scenes/Me.tsx', import.meta.url), 'utf8')))
})
