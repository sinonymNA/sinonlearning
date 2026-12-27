// The path, what goes out with a film, sending it, and what comes back.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseStoryboard, totalFrames } from '../../src/studio/schema.ts'
import { filled, nextUp, onlyPlanned, planFilm, walk } from '../../src/studio/path.ts'
import { chaptersOf, cutOf, cutsOf, postOf, seconds, snagsOf, tagsOf, theShort, underIt, withSent } from '../../src/studio/publish/post.ts'
import { lossesOf, overFilm, worst } from '../../src/studio/publish/leaving.ts'
import { goodClient, upload, whoStayed } from '../../src/studio/publish/youtube.ts'
import { demoStoryboard } from '../../src/studio/demo.ts'
import { opiumStoryboard } from '../../src/studio/opium.ts'
import { tableFilm } from '../../src/studio/table/film.ts'
import * as social from '../../lib/studioSocial.ts'

const again = (sb) => { const r = parseStoryboard(JSON.parse(JSON.stringify(sb))); assert.ok(r.ok, r.ok ? '' : r.errors.join()); return r.storyboard }

test('a topic is a film from the start, and every step is only done when the film shows it', () => {
  const sb = again(planFilm({ topic: 'Why eggs got so expensive', minutes: 3, subject: 'money' }, { shape: '9:16', host: { style: 'print', polo: '#1F4E8C' } }))
  assert.ok(onlyPlanned(sb)); assert.equal(sb.meta.title, 'Why eggs got so expensive'); assert.equal(sb.meta.height, 1920); assert.equal(sb.meta.host.polo, '#1F4E8C')
  assert.equal(walk(sb).at, 'learn'); assert.equal(nextUp(sb), 'Bring the script in'); assert.equal(nextUp({ ...sb, plan: { ...sb.plan, way: 'tell' } }), 'Read up on it')
  const told = { ...sb, plan: { ...sb.plan, at: 'choose', telling: 'So picture this.' } }
  assert.deepEqual([walk(told).at, walk(told).done.tell, walk(told).done.build], ['choose', true, false])
  const film = again(filled(told, { ...demoStoryboard }))
  assert.equal(film.plan.telling, 'So picture this.'); assert.equal(film.meta.host.polo, '#1F4E8C'); assert.equal(film.scenes.length, demoStoryboard.scenes.length)
  const w = walk(film); assert.equal(w.done.build, true); assert.equal(w.at, 'voice'); assert.equal(w.done.publish, false)
  // One recorded scene is not a finished voice.
  const half = { ...film, scenes: film.scenes.map((s, i) => (i === film.scenes.findIndex((x) => x.narrationText.trim()) ? { ...s, voiceUrl: 'media:x' } : s)) }
  assert.equal(walk(half).done.voice, false); assert.match(nextUp(half), /left to voice/)
  assert.equal(walk(opiumStoryboard).done.voice, true); assert.equal(walk(opiumStoryboard).at, 'publish')
  assert.equal(walk(withSent(opiumStoryboard, { to: 'youtube', cut: 'film', id: 'a', url: '', when: 1, cuts: [] })).done.publish, true)
})

test('what goes out is the author’s own words, with the sources, inside every limit', () => {
  const post = postOf(opiumStoryboard), text = underIt(opiumStoryboard, post, 'youtube')
  assert.ok(opiumStoryboard.scenes.some((s) => s.narrationText.startsWith(post.about.slice(0, 60))), 'the words under it are the first words of the film')
  assert.match(text, /Sources and credits\n/); assert.ok(text.length <= 5000); assert.ok(!/[<>]/.test(text))
  const long = underIt(opiumStoryboard, { ...post, about: 'a < b > c '.repeat(600) }, 'youtube'); assert.ok(long.length <= 5000 && !/[<>]/.test(long))
  assert.ok(!/Sources/.test(underIt(opiumStoryboard, { ...post, short: 'Tea.' }, 'tiktok')))
  const ch = chaptersOf(opiumStoryboard); assert.ok(ch.length >= 3); assert.match(ch[0], /^0:00 /)
  const at = ch.map((c) => { const [m, s] = c.split(' ')[0].split(':').map(Number); return m * 60 + s }); at.slice(1).forEach((t, i) => assert.ok(t - at[i] >= 9.5))
  assert.deepEqual(tagsOf('#money history, Money History, rice,\n#osaka #japan'), ['money history', 'rice', 'osaka', 'japan'])
  assert.ok(tagsOf(Array.from({ length: 90 }, (_, i) => `tag number ${i}`).join()).join().length < 500)
})

test('the short keeps its numbers, its choice, and says what is wrong with it', () => {
  const sb = again(tableFilm('toys')), short = theShort(sb)
  assert.equal(short.meta.height, 1920); assert.ok(seconds(short) <= 51)
  const mine = { ...sb, post: { ...postOf(sb), cut: [sb.scenes[2].id, 'gone'] } }
  assert.deepEqual(cutOf(mine), [sb.scenes[2].id]); assert.equal(theShort(mine).scenes.length, 1)
  assert.deepEqual(cutsOf(mine, 'short'), [[sb.scenes[2].id, sb.scenes[2].durationInSeconds]]); assert.equal(cutsOf(mine, 'film').length, sb.scenes.length)
  assert.ok(snagsOf(sb, { ...postOf(sb), title: ' ' }, ['youtube']).some((s) => s.stop))
  const whole = { ...sb, scenes: Array.from({ length: 30 }, (_, i) => ({ ...sb.scenes[1], id: `s${i}`, durationInSeconds: 9 })) }
  assert.ok(snagsOf({ ...whole, post: { ...postOf(sb), cut: whole.scenes.map((s) => s.id) } }, postOf(sb), ['shorts']).some((s) => s.stop && /180/.test(s.text)))
})

test('the graph falls on the scenes it was about, also after the film has changed', () => {
  const sb = again(tableFilm('toys')), cuts = sb.scenes.map((s) => [s.id, s.durationInSeconds]), whole = cuts.reduce((n, c) => n + c[1], 0)
  const from = cuts.slice(0, 3).reduce((n, c) => n + c[1], 0) / whole, to = from + cuts[3][1] / whole
  const stayed = Array.from({ length: 100 }, (_, i) => { const at = (i + 1) / 100; return { at, share: 0.9 - at * 0.1 - (at > from ? Math.min(1, (at - from) / (to - from)) * 0.4 : 0) } })
  const losses = lossesOf({ cuts }, stayed), bad = worst(losses)
  assert.equal(bad[0].scene, sb.scenes[3].id); assert.ok(bad[0].lost > 0.35 && bad[0].lost < 0.45); assert.equal(bad.length, 1)
  const moved = { ...sb, scenes: [sb.scenes[3], ...sb.scenes.slice(0, 3), ...sb.scenes.slice(5)] }, over = overFilm(moved, { cuts }, stayed)
  assert.ok(!over.some((o) => o.scene === sb.scenes[4].id)); const first = over.find((o) => o.scene === sb.scenes[3].id)
  assert.equal(first.points[0][0], 0); assert.ok(first.points[0][1] - first.points.at(-1)[1] > 0.35)
  assert.deepEqual(worst(lossesOf({ cuts }, stayed.map((s) => ({ ...s, share: 0.6 })))), [])
  assert.ok(totalFrames(moved) > 0)
})

const answer = (status, body, headers = {}) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers })
async function withFetch(f, go) { const was = globalThis.fetch, calls = []; globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), ...init }); return f(String(url), init, calls.length) }; try { return [await go(), calls] } finally { globalThis.fetch = was } }

test('a film goes to YouTube in pieces, and picks up where the connection broke', async () => {
  const size = 20 * 1024 * 1024 + 5, file = new Blob([new Uint8Array(size)], { type: 'video/mp4' }), got = []; let broke = false
  const [v, calls] = await withFetch(async (url, init) => {
    if (init.method === 'POST') return answer(200, {}, { Location: 'https://www.googleapis.com/upload/session' })
    const range = init.headers['Content-Range']
    if (range.startsWith('bytes */')) return new Response(null, { status: 308, headers: { Range: `bytes=0-${got.at(-1) - 1}` } })
    const [, a, b] = /bytes (\d+)-(\d+)\//.exec(range).map(Number)
    if (a > 0 && !broke) { broke = true; throw new TypeError('Failed to fetch') }
    assert.equal(a, got.at(-1) ?? 0); assert.equal(init.body.size, b - a + 1); got.push(b + 1)
    return b + 1 === size ? answer(200, { id: 'abc123', status: { privacyStatus: 'public' } }) : new Response(null, { status: 308, headers: { Range: `bytes=0-${b}` } })
  }, () => upload({ token: 't', file, post: { title: 'A <b> title', who: 'public', kids: false }, about: 'words', tags: ['x'], pause: 1 }))
  assert.deepEqual(v, { id: 'abc123', url: 'https://youtu.be/abc123', who: 'public' }); assert.equal(got.at(-1), size)
  const first = JSON.parse(calls[0].body); assert.equal(first.status.privacyStatus, 'public'); assert.equal(first.status.selfDeclaredMadeForKids, false); assert.equal(first.snippet.title, 'A b title'); assert.equal(calls[0].headers['X-Upload-Content-Length'], String(size))
  await assert.rejects(withFetch(() => answer(403, { error: { message: 'x', errors: [{ reason: 'quotaExceeded' }] } }), () => upload({ token: 't', file, post: { title: 'A', who: 'public', kids: false }, about: '', tags: [] })), /daily limit/)
  const [w] = await withFetch((url) => answer(200, url.includes('audienceWatchRatio') ? { rows: [[0.01, 1], [0.5, 0.4]] } : { rows: [[120, 61]] }), () => whoStayed('abc123'))
  assert.deepEqual(w, { stayed: [{ at: 0.01, share: 1 }, { at: 0.5, share: 0.4 }], views: 120, average: 61 })
  assert.ok(goodClient('123-abc_d.apps.googleusercontent.com') && !goodClient('GOCSPX-secret'))
})

test('keys are sealed, films only go where they were meant to, and TikTok gets a draft', async () => {
  const keys = { id: 'app', secret: 'shh' }, sealed = social.seal({ a: 1 }, keys)
  assert.deepEqual(social.unseal(sealed, keys), { a: 1 }); assert.equal(social.unseal(sealed, { id: 'app', secret: 'other' }), null); assert.equal(social.unseal(sealed.slice(0, -3) + 'AAA', keys), null)
  assert.equal(social.keysFor('tiktok', {}), null)
  assert.ok(social.goodAddress('tiktok', 'https://open-upload.tiktokapis.com/video/?x=1') && !social.goodAddress('tiktok', 'https://tiktokapis.com.evil.example/') && !social.goodAddress('instagram', 'http://rupload.facebook.com/x') && !social.goodAddress('instagram', 'https://169.254.169.254/'))
  const MB = 1024 * 1024
  for (const size of [3 * MB, 14 * MB, 16 * MB, 47 * MB, 200 * MB]) { const p = social.piecesOf(size), last = size - p.size * (p.count - 1); assert.ok(last >= p.size || p.count === 1); assert.ok(last <= 64 * MB, `${size}`); if (p.count > 1) assert.equal(p.count, Math.floor(size / p.size)) }
  const pass = { access: 'k', until: Date.now() + 1e9, user: '9' }
  const [t, calls] = await withFetch(() => answer(200, { data: { publish_id: 'p', upload_url: 'https://open-upload.tiktokapis.com/u' }, error: { code: 'ok' } }), () => social.begin('tiktok', pass, 47 * MB, 'words'))
  assert.match(calls[0].url, /inbox\/video\/init/); assert.deepEqual([t.id, t.count], ['p', 4])
  await assert.rejects(withFetch(() => answer(200, { error: { code: 'spam_risk', message: 'Too many drafts' } }), () => social.begin('tiktok', pass, MB, '')), /Too many drafts/)
  const [ig, igCalls] = await withFetch((url) => answer(200, url.includes('media_publish') ? { id: 'm1' } : url.includes('permalink') ? { permalink: 'https://www.instagram.com/reel/x' } : { status_code: 'FINISHED' }), () => social.finish('instagram', pass, 'c1'))
  assert.deepEqual(ig, { state: 'done', url: 'https://www.instagram.com/reel/x' }); assert.equal(igCalls.length, 3)
  const [wait] = await withFetch(() => answer(200, { status_code: 'IN_PROGRESS' }), () => social.finish('instagram', pass, 'c1')); assert.equal(wait.state, 'waiting')
})
