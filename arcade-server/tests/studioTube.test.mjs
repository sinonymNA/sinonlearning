// Clips from YouTube: reading links and times, and what the storyboard keeps.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitScene } from '../../src/studio/actions.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { clip, clockOf, embedUrl, MOST, readTime, startIn, tubeBox, tubeId, watchUrl } from '../../src/studio/tube.ts'

const ID = 'abcDEF_-123'

test('the video is found in the links people copy, and nothing else is', () => {
  for (const link of [`https://www.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}?si=xyz&t=90`, `youtube.com/shorts/${ID}`, `https://m.youtube.com/watch?app=desktop&v=${ID}&list=PL1`, `https://www.youtube.com/live/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}`])
    assert.equal(tubeId(link), ID, link)
  for (const link of ['', 'the war of 1812', 'https://www.youtube.com/@somebody', 'https://www.youtube.com/playlist?list=PL1', `https://youtube.com.example.org/watch?v=${ID}`, 'https://youtu.be/short', `https://vimeo.com/${ID}`])
    assert.equal(tubeId(link), null, link)
})

test('times are read as they are typed and written back', () => {
  assert.deepEqual(['80', '1:20', '1:02:05', '1m20s', '90s', '0:07.5'].map(readTime), [80, 80, 3725, 80, 90, 7.5])
  assert.deepEqual(['', 'soon', '1:', '-5'].map(readTime), [null, null, null, null])
  assert.deepEqual([clockOf(80), clockOf(3725), clockOf(7.9)], ['1:20', '1:02:05', '0:07'])
  assert.deepEqual([startIn(`https://youtu.be/${ID}?t=1m30s`), startIn(`https://youtube.com/watch?v=${ID}&start=12`), startIn(`https://youtu.be/${ID}`)], [90, 12, 0])
})

test('a clip fits in a scene', () => {
  assert.deepEqual(clip(62, 80), { start: 62, seconds: 18 })
  assert.deepEqual(clip(10, 10.2), { start: 10, seconds: 1 })
  assert.equal(clip(0, 500).seconds, MOST)
  assert.equal(watchUrl(ID, 62.4), `https://youtu.be/${ID}?t=62`)
  assert.ok(embedUrl(ID, 62, 'https://a.test').startsWith('https://www.youtube-nocookie.com/embed/'))
  for (const [w, h] of [[1920, 1080], [1080, 1920], [1080, 1080]]) {
    const b = tubeBox(w, h)
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 && b.y + b.h <= 0.75, `${w}x${h}`)
    assert.ok(Math.abs((b.w * w) / (b.h * h) - 16 / 9) < 0.01)
  }
})

test('the storyboard keeps the id and times, and they survive a split and reach the credits', () => {
  const scene = blankScene('framedClip', { tube: { id: ID, title: 'A test film' }, startFromSeconds: 62, durationInSeconds: 18, muted: false })
  const { storyboard: sb } = parseStoryboard({ meta: { title: 't' }, scenes: [scene] })
  assert.deepEqual(sb.scenes[0].tube, { id: ID, title: 'A test film' })
  const two = splitScene(sb, sb.scenes[0].id, 6)
  assert.deepEqual(two.scenes.map((s) => [s.tube.id, s.startFromSeconds, s.durationInSeconds]), [[ID, 62, 6], [ID, 68, 12]])
  assert.ok(creditsOf(sb).includes(`“A test film”, YouTube, youtu.be/${ID}`))
  assert.ok(!notesFor(sb).some((n) => n.kind === 'Missing'), 'a YouTube clip is not an empty frame')
  assert.throws(() => blankScene('framedClip', { tube: { id: '../x' } }))
})
