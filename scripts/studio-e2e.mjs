// Movy in a real browser: drafting from a script, editing by hand on
// the video and timeline, files, recording, reload, and real MP4 exports
// checked with ffprobe/ffmpeg (both must be installed). Run it against
// `npm run build && npm run start`: some faults only show in production.
// node scripts/studio-e2e.mjs [url] [outDir] [only,these]     KEEP=1 leaves the files.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { onField, restOf, viewAt } from '../src/studio/battle.ts'
import { themeOf } from '../src/studio/look.ts'
import { mountOf } from '../src/studio/mount.ts'

const url = process.argv[2] || 'http://localhost:3000/studio'
const dir = process.argv[3] || mkdtempSync(join(tmpdir(), 'studio-'))
const only = process.argv[4]?.split(',')
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a])
ff('-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=24:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', join(dir, 'clip.mp4'))
ff('-f', 'lavfi', '-i', 'sine=frequency=880:duration=2', join(dir, 'voice.wav'))
ff('-f', 'lavfi', '-i', 'sine=frequency=220:duration=2', join(dir, 'music.wav'))
// Three spoken phrases with silence between them.
ff('-f', 'lavfi', '-i', "sine=frequency=300:duration=8,volume='if(between(t,0.4,2)+between(t,3.6,5)+between(t,5.8,7.6),1,0)':eval=frame", '-ar', '16000', join(dir, 'phrases.wav'))
// A red square on white, for the cut-out.
ff('-f', 'lavfi', '-i', 'color=white:s=400x300,drawbox=x=120:y=70:w=160:h=160:color=red:t=fill', '-frames:v', '1', join(dir, 'square.png'))
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-of', 'json', f])).streams
// Average colour of a rectangle (fractions) at a moment of a video.
const colour = (f, t, x, y, w, h) => [...execFileSync('ffmpeg', ['-loglevel', 'error', '-ss', String(t), '-i', f, '-frames:v', '1', '-vf', `crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])]
const loudness = (f, from, to) => Number(/mean_volume: (-?[\d.]+|-inf)/.exec(execFileSync('bash', ['-c', `ffmpeg -hide_banner -ss ${from} -to ${to} -i "${f}" -af volumedetect -vn -f null - 2>&1`]).toString())?.[1] ?? NaN)

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
// YouTube's player is not fetched in a test: this answers like it, and writes
// down what it was told to do.
const fakeTube = `
window.__tube = [];
window.YT = { Player: function (el, o) {
  const f = document.createElement('div'); f.dataset.fake = o.videoId; f.style.cssText = 'width:100%;height:100%;background:#0a7'; el.replaceWith(f);
  let state = -1, at = o.playerVars.start || 0, last = performance.now(), soon;
  const set = (s) => { state = s; o.events.onStateChange && o.events.onStateChange({ data: s }) };
  const now = () => { const t = performance.now(); if (state === 1) at += (t - last) / 1000; last = t; return at };
  const later = (s, ms) => { clearTimeout(soon); soon = setTimeout(() => { now(); set(s) }, ms) };
  const p = { log: [],
    playVideo() { this.log.push('play'); later(1, 200) },
    pauseVideo() { this.log.push('pause'); clearTimeout(soon); now(); set(2) },
    seekTo(s) { now(); at = s; this.log.push('seek') },
    cueVideoById(w) { at = w.startSeconds; state = 5; this.log.push('cue') },
    loadVideoById(w) { at = w.startSeconds; this.log.push('load ' + w.startSeconds + ' ' + w.endSeconds); later(1, 100) },
    getCurrentTime: now, getDuration: () => 600, getPlayerState: () => state, getVideoData: () => ({ title: 'A test film' }),
    mute() { this.log.push('mute') }, unMute() { this.log.push('unmute') }, setVolume() {},
    destroy() { clearTimeout(soon); f.remove(); window.__tube.splice(window.__tube.indexOf(p), 1) } };
  window.__tube.push(p);
  setTimeout(() => o.events.onReady({ target: p }), 50);
  return p;
} };
window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady();`
// Any request that leaves this server is recorded: only Remotion's usage ping
// and a picture search the user asked for may.
let lastPage = null // for a picture of what went wrong
async function open(viewport = { width: 1440, height: 900 }, more = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, permissions: ['microphone', 'camera'], ...more })
  const page = (lastPage = await context.newPage())
  page.setDefaultTimeout(20000)
  // Settings stay open, as somebody who likes them that way has them. The part `rooms` looks at how it is at first.
  await context.addInitScript(() => localStorage.setItem('studio:settings', 'open'))
  const errors = [], outside = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin, (route) => {
    const u = new URL(route.request().url())
    outside.push({ url: u.href, body: route.request().postData() })
    if (u.hostname === 'www.youtube.com' && u.pathname === '/iframe_api') return route.fulfill({ contentType: 'text/javascript', body: fakeTube })
    if (u.hostname === 'commons.wikimedia.org')
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { query: { pages: {
        1: { pageid: 1, index: 1, title: 'File:Osaka castle.png', imageinfo: [{ url: 'https://upload.wikimedia.org/a.png', thumburl: 'https://upload.wikimedia.org/thumb/a.png/330px-a.png', width: 1000, mime: 'image/png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.png', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: '<a href="x">A Photographer</a>' } } }] },
        2: { pageid: 2, index: 2, title: 'File:Not free.png', imageinfo: [{ url: 'https://upload.wikimedia.org/b.png', thumburl: 'https://upload.wikimedia.org/b.png', width: 1000, mime: 'image/png', descriptionurl: '', extmetadata: { LicenseShortName: { value: 'Fair use' } } }] },
      } } } })
    if (u.hostname === 'upload.wikimedia.org') return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, path: join(dir, 'square.png') })
    if (u.hostname === 'ids.si.edu') return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, path: join(dir, 'square.png') })
    return route.fulfill({ json: { success: true, billable: false, classification: 'development' } })
  })
  await page.goto(url)
  await page.getByText('Start from a shape').first().waitFor()
  return { page, errors, outside, close: () => context.close() }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const tool = async (page, name) => {
  const b = page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name })
  if ((await b.getAttribute('aria-pressed')) === 'false') await b.click()
}
const board = async (page) => {
  await tool(page, 'Code')
  // Read it once it has stopped changing.
  const read = () => page.getByLabel('Storyboard JSON').inputValue()
  let was = ''
  for (let now = await read(); now !== was; now = await read()) {
    was = now
    await page.waitForTimeout(160)
  }
  return JSON.parse(was)
}
const setBoard = async (page, sb) => {
  await tool(page, 'Code')
  await page.getByLabel('Storyboard JSON').fill(JSON.stringify(sb))
}
const drag = async (page, from, to, steps = 6) => {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps })
  await page.mouse.up()
  await page.waitForTimeout(150) // React applies pointer moves a moment later
}
const stageAt = async (page, x, y) => {
  const b = await page.getByTestId('stage').boundingBox()
  return [b.x + b.width * x, b.y + b.height * y]
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected about ${b}`)
const save = async (page, name, file) => {
  const wait = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name }).click()
  const d = await wait
  const path = join(dir, file + d.suggestedFilename().replace(/^[^.]*?(-credits)?(?=\.)/, ''))
  await d.saveAs(path)
  return path
}

async function render(page, name, size = 1) {
  if (!(await page.getByRole('dialog', { name: 'Export' }).isVisible())) await button(page, 'Export').click()
  await page.getByLabel('Export size').selectOption({ index: size })
  const start = Date.now()
  const wait = page.waitForEvent('download', { timeout: 170000 })
  await page.getByRole('button', { name: /^Render (MP4|WebM)$/ }).click()
  const failed = page.getByText('The render stopped').waitFor({ timeout: 170000 }).then(async () => {
    throw new Error(await page.getByText('The render stopped').innerText())
  })
  failed.catch(() => {})
  const file = await Promise.race([wait, failed])
  const path = join(dir, name + file.suggestedFilename().slice(file.suggestedFilename().lastIndexOf('.')))
  await file.saveAs(path)
  return { path, seconds: (Date.now() - start) / 1000 }
}

const tests = {
  // A part of a YouTube video: chosen, played with the film, and honest in the file.
  async youtube() {
    const { page, errors, close } = await open()
    await button(page, 'I have a script').click()
    await page.getByLabel('Your script').fill('# Clip test\n\nWatch this.')
    await button(page, 'Make my storyboard').click()
    await page.getByTestId('stage').waitFor()
    await tool(page, 'Media')
    await button(page, 'Clip from a YouTube link').click()
    const dialog = page.getByRole('dialog', { name: 'Clip from YouTube' }), told = () => page.evaluate(() => window.__tube.at(-1).log)
    await dialog.getByLabel('Video link').fill('https://youtu.be/abcDEF12345?t=62')
    assert.equal(await dialog.getByLabel('Start').inputValue(), '1:02')
    await dialog.locator('[data-fake]').waitFor()
    await page.waitForFunction(() => window.__tube.length === 1)
    await page.evaluate(() => window.__tube[0].seekTo(70))
    await button(dialog, 'End where the video is').click()
    assert.equal(await dialog.getByLabel('End').inputValue(), '1:10')
    await button(dialog, 'Play my clip').click()
    assert.ok((await told()).includes('load 62 70'))
    assert.equal(await dialog.getByLabel('Name on the card').inputValue(), 'A test film')
    await page.screenshot({ path: join(dir, 'tube-dialog.png') })
    await button(dialog, 'Add to my film').click()
    let sb = await board(page)
    const scene = sb.scenes.find((s) => s.tube)
    assert.deepEqual([scene.tube, scene.startFromSeconds, scene.durationInSeconds, scene.muted], [{ id: 'abcDEF12345', title: 'A test film' }, 62, 8, false])

    // In the editor the player lies on the card, can be tapped, and goes with the film.
    await tool(page, 'Media')
    const player = page.getByTestId('tube')
    await player.locator('[data-fake]').waitFor()
    await page.waitForTimeout(600)
    const box = await player.boundingBox()
    assert.ok(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid=tube]'), [box.x + box.width / 2, box.y + box.height / 2]), 'something covers the player')
    assert.ok(await player.evaluate((e) => !!e.closest('.__remotion-player')), 'it would be lost full screen')
    await page.evaluate(() => document.activeElement.blur()) // Space on a button presses the button
    await page.keyboard.press('Home')
    const lead = sb.scenes.slice(0, sb.scenes.indexOf(scene)).reduce((n, s) => n + s.durationInSeconds, 0)
    await page.keyboard.press('Space')
    await page.waitForTimeout((lead + 2.5) * 1000)
    await page.screenshot({ path: join(dir, 'tube-stage.png') })
    const playing = await page.evaluate(() => [window.__tube.length, window.__tube[0].getPlayerState(), window.__tube[0].getCurrentTime()])
    assert.deepEqual(playing.slice(0, 2), [1, 1])
    assert.ok(playing[2] > 63 && playing[2] < 68, `the clip is at ${playing[2]}`)
    await page.keyboard.press('Space')
    await page.waitForTimeout(300)
    assert.equal((await told()).at(-1) === 'play', false)
    assert.equal(await page.evaluate(() => window.__tube[0].getPlayerState()), 2)

    // A link pasted anywhere opens the same window.
    await page.evaluate(() => {
      const data = new DataTransfer()
      data.setData('text/plain', 'https://www.youtube.com/watch?v=zzzZZZ99999')
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    })
    assert.equal(await dialog.getByLabel('Video link').inputValue(), 'https://www.youtube.com/watch?v=zzzZZZ99999')
    await button(dialog, 'Close').click()
    await dialog.waitFor({ state: 'hidden' })

    // The saved file holds a card and says so.
    await button(page, 'Export').click()
    await page.getByText('Your YouTube clip will not move in the file').waitFor()
    const { path } = await render(page, 'tube', 1)
    const video = probe(path).find((s) => s.codec_type === 'video')
    assert.ok(Number(video.nb_read_packets) > 30 * 8)
    await page.reload()
    await page.getByRole('button', { name: 'Open Clip test' }).click()
    await page.getByTestId('stage').waitFor()
    assert.equal((await board(page)).scenes.filter((s) => s.tube).length, 1)
    assert.deepEqual(errors, [])
    await close()
    return 'chosen, played with the film, kept, and named in the file'
  },

  async script() {
    const { page, errors, outside, close } = await open()
    await button(page, 'I have a script').click()
    await page.getByLabel('Your script').fill('# The tulip craze\n\nThe flowers came to Amsterdam from Constantinople.\n\n1634: Traders arrive\n1637: The crash\n\nPrices had risen 1,100% in a month.')
    await button(page, 'Make my storyboard').click()
    await page.getByTestId('stage').waitFor()
    let sb = await board(page)
    assert.deepEqual(sb.scenes.map((s) => s.type), ['title', 'map', 'timeline', 'dataCallout'])
    // A chatbot's fenced JSON goes through the same box, and one undo takes it back.
    await tool(page, 'Script')
    await page.getByRole('textbox', { name: 'Script', exact: true }).fill('Sure!\n```json\n{"meta":{"title":"From a bot"},"scenes":[{"type":"quote","durationInSeconds":3,"quote":"Hello"}]}\n```')
    await button(page, 'Replace episode').click()
    sb = await board(page)
    assert.deepEqual([sb.meta.title, sb.scenes.length], ['From a bot', 1])
    await button(page, 'Undo').click()
    assert.equal((await board(page)).scenes.length, 4)
    // Broken text is explained and never reaches the video.
    await page.getByLabel('Storyboard JSON').fill('{"scenes": [')
    await page.getByRole('alert').getByText('Not valid JSON').waitFor()
    assert.ok(await page.getByTestId('stage').isVisible())
    assert.deepEqual([errors, outside], [[], []])
    await close()
    return 'script and chatbot answer become scenes, undo, bad JSON explained'
  },

  // A chatbot's whole answer, mistakes and all, becomes an episode, and the
  // links in it become pictures with their credits.
  async process() {
    const { page, errors, outside, close } = await open()
    const settings = page.locator('[aria-label="Settings"]'), link = 'https://commons.wikimedia.org/wiki/File:Osaka_castle.png'
    await button(page, 'I have a script').click()
    await page.getByLabel('Your script').fill('Here is your file!\n```json\n' + JSON.stringify({ meta: { title: 'Two castles', score: 'curious' }, scenes: [
      { type: 'title', durationInSeconds: 3, title: 'Two *castles*', narrationText: 'Who builds the same castle twice?' },
      { type: 'framedClip', durationInSeconds: 2, frameStyle: 'gold', mediaUrl: `[the castle](${link})`, mediaName: 'The castle', caption: 'Osaka', narrationText: 'This one burned down, and they put it right back up again.', layers: [{ kind: 'text', font: 'hand', text: 'again!', x: 0.83, y: 0.2, when: 'back up again' }] },
      { type: 'framedClip', durationInSeconds: 4, mediaUrl: 'https://example.com/lost.jpg', mediaName: 'The other one', narrationText: 'The other one is still a ruin.' },
    ] }) + '\n```\nPaste that into the studio.')
    await page.getByText('That is a storyboard file').waitFor()
    await button(page, 'Make my storyboard').click()
    await page.getByTestId('stage').waitFor()
    await page.getByRole('status').or(page.getByRole('alert')).getByText('1 link could not be copied').first().waitFor()
    let sb = await board(page)
    const [, first, second] = sb.scenes
    assert.match(first.mediaUrl, /^media:/)
    assert.deepEqual([first.sourceLabel, first.frameStyle, first.mediaName], ['A Photographer, CC BY-SA 4.0, Wikimedia Commons', 'evidenceCard', 'The castle'])
    assert.ok(first.durationInSeconds >= 5 && first.layers[0].start > 2.5, 'long enough for its words, and the note waits for its own')
    assert.equal(second.mediaUrl, 'https://example.com/lost.jpg')
    // The one that failed says so, and a link that works can be pasted on it.
    await tool(page, 'Coach')
    await page.getByRole('button', { name: /still only a link to example\.com/ }).click()
    await settings.getByText('This picture is still a link').waitFor()
    await tool(page, 'Media')
    await button(page, 'Wikimedia').click()
    await page.getByLabel('Search Wikimedia Commons').fill(link)
    await button(page, 'Search').click()
    await settings.getByText('This picture is still a link').waitFor({ state: 'detached' })
    sb = await board(page)
    assert.equal(sb.scenes[2].mediaUrl, sb.scenes[1].mediaUrl, 'the same picture is kept once')
    // Undo gives back the link, never the first picture's.
    await button(page, 'Undo').click()
    sb = await board(page)
    assert.match(sb.scenes[1].mediaUrl, /^media:/)
    // Copied and pasted, with no field in sight.
    await tool(page, 'Add')
    await button(page, 'Add Clip scene').click()
    await page.evaluate((l) => {
      const data = new DataTransfer()
      data.setData('text/plain', l)
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, link)
    await settings.getByLabel('Source').and(page.locator('input[value*="A Photographer"]')).waitFor()
    assert.ok(outside.every((o) => /^https:\/\/((commons|upload)\.wikimedia\.org|example\.com)\//.test(o.url) || !/castle|Osaka/i.test(o.url + (o.body ?? ''))))
    assert.deepEqual(errors, [])
    await close()
    return 'a chatbot answer with mistakes opens, links become credited pictures, a dead link is named and replaced'
  },

  async editing() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await page.getByTestId('stage').waitFor()
    await button(page, 'Add headline text').click()
    await page.getByTestId('selection').waitFor()
    // Drag, resize, turn: what the mouse does is what the storyboard says.
    await drag(page, await stageAt(page, 0.5, 0.45), await stageAt(page, 0.62, 0.71))
    let l = (await board(page)).scenes[0].layers[0]
    near(l.x, 0.62, 0.012, 'x'); near(l.y, 0.71, 0.012, 'y')
    const corner = async () => { const b = await page.locator('[data-grip=size]').nth(3).boundingBox(); return [b.x + 7, b.y + 7] }
    const c = await corner(), mid = await stageAt(page, l.x, l.y)
    await drag(page, c, [mid[0] + (c[0] - mid[0]) * 0.6, mid[1] + (c[1] - mid[1]) * 0.6])
    const smaller = (await board(page)).scenes[0].layers[0]
    near(smaller.w / l.w, 0.6, 0.03, 'width'); near(smaller.size / l.size, 0.6, 0.03, 'text size')
    const turn = await page.locator('[data-grip=turn]').boundingBox()
    await drag(page, [turn.x + 7, turn.y + 7], [mid[0] + 200, mid[1]], 10)
    near((await board(page)).scenes[0].layers[0].rotation, 90, 1, 'turn')
    // One drag is one undo.
    await button(page, 'Undo').click()
    assert.equal((await board(page)).scenes[0].layers[0].rotation, 0)
    // Keys: nudge, duplicate, delete.
    await page.mouse.click(...(await stageAt(page, 0.62, 0.71)))
    await page.keyboard.press('ArrowRight')
    near((await board(page)).scenes[0].layers[0].x, l.x + 0.005, 0.0011, 'nudged x')
    await page.mouse.click(...(await stageAt(page, 0.62, 0.71)))
    await page.keyboard.press('Control+d')
    assert.equal((await board(page)).scenes[0].layers.length, 2)
    await page.getByTestId('stage').focus()
    await page.keyboard.press('Delete')
    assert.equal((await board(page)).scenes[0].layers.length, 1)

    // Map: add, find a place, drag, zoom, drop a pin.
    await tool(page, 'Add')
    await button(page, 'Add Map scene').click()
    await page.getByLabel('Go to').fill('Osaka')
    await page.getByRole('button', { name: /^Osaka City/ }).click()
    let map = (await board(page)).scenes[1]
    assert.deepEqual(map.pins.map((p) => p.label), ['Osaka'])
    await page.waitForTimeout(400)
    await drag(page, await stageAt(page, 0.25, 0.7), await stageAt(page, 0.35, 0.7))
    let moved = (await board(page)).scenes[1]
    assert.ok(moved.focusCoords[0] < map.focusCoords[0] - 0.3, 'the map follows the hand')
    await page.mouse.move(...(await stageAt(page, 0.3, 0.8)))
    await page.mouse.wheel(0, 400)
    await page.waitForTimeout(200)
    assert.ok((await board(page)).scenes[1].zoom < moved.zoom * 0.8, 'scrolling out zooms out')
    await button(page, 'Drop a pin').click()
    await page.mouse.click(...(await stageAt(page, 0.3, 0.8)))
    map = (await board(page)).scenes[1]
    assert.equal(map.pins.length, 2)
    assert.ok(map.pins[1].coords.every(Number.isFinite))
    // Every other kind of scene, mark, icon, sticker goes in without an error.
    await tool(page, 'Add')
    for (const k of ['Clip', 'Number', 'Quote', 'Timeline', 'Versus', 'Into the TV', 'Credits', 'Photos', 'Collage']) await button(page, `Add ${k} scene`).click()
    for (const k of ['circle', 'underline', 'arrow', 'curved arrow', 'highlight', 'cross', 'box', 'scribble']) await button(page, `Add ${k}`).click()
    await button(page, 'Add crown icon').click()
    await button(page, 'Add Rice bale').click()
    let sb = await board(page)
    assert.deepEqual(sb.scenes.map((s) => s.type), ['title', 'map', 'framedClip', 'dataCallout', 'quote', 'timeline', 'versus', 'dive', 'photos', 'canvas', 'credits'])
    assert.equal(sb.scenes[9].layers.length, 10)
    assert.equal(await page.getByText('This scene could not be drawn').count(), 0)

    // Timeline: longer by its edge, reordered by dragging, split, deleted.
    const scenes = page.getByRole('list', { name: 'Scenes' }).getByRole('button')
    const first = await scenes.nth(0).boundingBox()
    await drag(page, [first.x + first.width + 2, first.y + 20], [first.x + first.width * 2 + 2, first.y + 20])
    near((await board(page)).scenes[0].durationInSeconds, 8, 0.5, 'length')
    const a = await scenes.nth(1).boundingBox(), z = await scenes.nth(3).boundingBox()
    await drag(page, [a.x + 30, a.y + 25], [z.x + z.width - 6, z.y + 25], 12)
    assert.deepEqual((await board(page)).scenes.slice(0, 4).map((s) => s.type), ['title', 'framedClip', 'dataCallout', 'map'])
    await scenes.nth(0).click()
    await button(page, 'Split scene at the playhead').click()
    sb = await board(page)
    assert.deepEqual(sb.scenes.slice(0, 2).map((s) => s.type), ['title', 'title'])
    near(sb.scenes[0].durationInSeconds + sb.scenes[1].durationInSeconds, 8, 0.6, 'split length')
    await button(page, 'Delete scene').click()
    assert.equal((await board(page)).scenes.length, 11)

    // Style.
    await tool(page, 'Style')
    await button(page, 'White and green look').click()
    await button(page, 'Bubble fonts').click()
    await button(page, 'Tall 9:16').click()
    sb = await board(page)
    assert.deepEqual([sb.meta.theme, sb.meta.fonts, sb.meta.width], ['daylight', 'bubble', 1080])
    // It is all still there after a reload.
    await page.getByLabel('Episode title').fill('Kept')
    await page.getByText('Saved').waitFor()
    await page.waitForTimeout(700)
    await page.reload()
    await button(page, 'Open Kept').click()
    assert.deepEqual((await board(page)).scenes, sb.scenes)
    assert.deepEqual([errors, outside], [[], []])
    await close()
    return 'drag, resize, turn, keys, map, all scenes and marks, timeline, style, reload'
  },

  async files() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await tool(page, 'Media')
    // Two files at once make two scenes; the clip keeps its own length.
    await page.getByLabel('Upload pictures and clips').setInputFiles([join(dir, 'clip.mp4'), join(dir, 'square.png')])
    await page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(2).waitFor()
    let sb = await board(page)
    assert.deepEqual(sb.scenes.map((s) => [s.type, s.mediaType, s.durationInSeconds]), [['title', undefined, 4], ['framedClip', 'video', 3], ['framedClip', 'image', 4]])
    // Dropped on the video it lands where it was dropped; pasted, it is added.
    await page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(0).click()
    const bytes = readFileSync(join(dir, 'square.png')).toString('base64')
    const [x, y] = await stageAt(page, 0.7, 0.3)
    await page.evaluate(([b64, x, y]) => {
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'dropped.png', { type: 'image/png' }))
      const el = document.querySelector('[data-testid=stage]')
      for (const type of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientX: x, clientY: y }))
      setTimeout(() => window.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data })), 900)
    }, [bytes, x, y])
    await page.getByRole('list', { name: 'Layers in this scene' }).getByRole('button').nth(1).waitFor()
    sb = await board(page)
    near(sb.scenes[0].layers[0].x, 0.7, 0.01, 'drop x'); near(sb.scenes[0].layers[0].y, 0.3, 0.01, 'drop y')
    // Cut the red square out of its white page.
    await button(page, 'No edge').click()
    await button(page, 'Undo cut-out').waitFor()
    const cut = (await board(page)).scenes[0].layers[1]
    near(cut.aspect, 1, 0.03, 'cut-out shape')
    // Free pictures: only free ones, with the credit filled in.
    await tool(page, 'Add')
    await button(page, 'Add Clip scene').click()
    await tool(page, 'Media')
    await button(page, 'Wikimedia').click()
    await page.getByLabel('Search Wikimedia Commons').fill('Osaka castle')
    await button(page, 'Search').click()
    await button(page, 'Use Osaka castle').click()
    assert.equal(await button(page, 'Use Not free').count(), 0)
    await page.locator('[aria-label="Settings"]').getByLabel('Source').and(page.locator('input[value*="A Photographer"]')).waitFor()
    sb = await board(page)
    assert.equal(sb.scenes[1].sourceLabel, 'A Photographer, CC BY-SA 4.0, Wikimedia Commons')
    // A project file carries it all to another browser.
    await button(page, 'Export').click()
    const packed = await save(page, /^Project file/, 'project')
    assert.ok(statSync(packed).size > statSync(join(dir, 'clip.mp4')).size)
    const credits = readFileSync(await save(page, /^Credits/, 'credits'), 'utf8')
    assert.match(credits, /A Photographer, CC BY-SA 4\.0/)
    const other = await open()
    await other.page.getByLabel('Open a project file').setInputFiles(packed)
    await other.page.getByTestId('stage').waitFor()
    assert.deepEqual(await board(other.page), sb)
    await tool(other.page, 'Media')
    assert.ok((await other.page.getByRole('button', { name: /^Use / }).count()) >= 4)
    await other.page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(2).click()
    assert.equal(await other.page.getByText('not in this browser').count(), 0)
    assert.deepEqual([errors, other.errors, other.outside], [[], [], []])
    assert.ok(outside.every((o) => /^https:\/\/(commons|upload)\.wikimedia\.org\//.test(o.url) && !/title=|blank/i.test(o.url)))
    await other.close(); await close()
    return 'upload, drop, paste, cut-out, free pictures with credit, project file'
  },

  // Into the television: the clip that was chosen, from the moment that was
  // chosen, plays after the static. Then a photo scene, and every new choice.
  async tv() {
    const { page, errors, outside, close } = await open()
    const settings = page.locator('[aria-label="Settings"]')
    await page.getByRole('button', { name: /^Blank/ }).click()
    await button(page, 'Add Into the TV scene').click()
    // The file it came from is gone a moment later; the studio has its own copy.
    const lent = join(dir, 'lent.mp4'); copyFileSync(join(dir, 'clip.mp4'), lent)
    await settings.getByLabel('Upload clip or picture').setInputFiles(lent)
    await page.getByTestId('trim').waitFor(); await page.waitForTimeout(800); rmSync(lent)
    const bar = page.getByTestId('trim').locator('div.cursor-ew-resize')
    await bar.waitFor()
    await page.getByLabel('Start of the clip').fill('0')
    await bar.scrollIntoViewIfNeeded()
    const b = await bar.boundingBox()
    await drag(page, [b.x + b.width * 0.1, b.y + 20], [b.x + b.width * 0.1 + b.width / 3, b.y + 20])
    let sb = await board(page), dive = sb.scenes[1]
    assert.deepEqual([dive.type, dive.mediaType, dive.muted], ['dive', 'video', true])
    near(dive.startFromSeconds, 1, 0.15, 'the clip starts where the strip was dragged')
    await settings.getByLabel('Mute the clip').uncheck()
    for (const s of ['90s computer', 'Cinema', 'Painting', 'Old TV']) await button(page, s).click()
    dive = (await board(page)).scenes[1]
    assert.deepEqual([dive.screen, dive.label, dive.muted], ['tv', 'CH 3', false])

    // Several files into one photo scene, which grows to hold them.
    await tool(page, 'Add')
    await button(page, 'Add Photos scene').click()
    await settings.getByLabel('Add pictures and clips to this scene').setInputFiles([join(dir, 'square.png'), join(dir, 'clip.mp4'), join(dir, 'square.png')])
    await settings.getByLabel('Caption 3').fill('Third')
    for (const s of ['Evidence board', 'Film strip', 'Thrown on a pile']) await button(page, s).click()
    sb = await board(page)
    assert.deepEqual(sb.scenes[2].items.map((i) => [i.mediaType, i.caption]), [['image', ''], ['video', ''], ['image', 'Third']])

    // Picking an animation shows it at once, then stops by itself.
    await tool(page, 'Add')
    await button(page, 'Add headline text').click()
    await page.getByTestId('selection').waitFor()
    for (const s of ['Bounce', 'Letter by letter', 'Heartbeat', 'Tears in half']) await settings.getByRole('button', { name: s, exact: true }).click()
    await button(page, 'Pause').waitFor()
    await button(page, 'Play').waitFor({ timeout: 6000 })
    await settings.getByLabel('Font').selectOption('western')
    const l = (await board(page)).scenes[2].layers[0]
    assert.deepEqual([l.enter, l.motion, l.exit, l.font], ['letters', 'heartbeat', 'tear', 'western'])
    await page.getByRole('button', { name: /Back to the scene/ }).click()
    await settings.locator('summary', { hasText: 'Atmosphere' }).click()
    for (const s of ['Old film', 'VHS tape', 'Dust', 'Snow', 'Rain', 'Embers', 'Smoke', 'Confetti', 'Raining money', 'Spotlight', 'Shaky camera']) await settings.getByRole('button', { name: s, exact: true }).click()
    sb = await board(page)
    assert.equal(sb.scenes[2].effects.length, 11)
    // The coach's notes lead to their scene.
    await tool(page, 'Coach')
    await page.getByRole('button', { name: /Say where this comes from/ }).click()
    await settings.locator('summary', { hasText: 'What plays inside' }).waitFor()

    // The real thing: a set in the room, then static, then the clip and its sound.
    sb = await board(page)
    sb.meta = { ...sb.meta, grain: false, soundEffects: false, captions: 'off' }
    sb.scenes = [{ ...sb.scenes[1], durationInSeconds: 6, overlay: false, transition: undefined }, { ...sb.scenes[2], durationInSeconds: 4, transition: 'curtain' }]
    await setBoard(page, sb)
    await tool(page, 'Add')
    const { path, seconds } = await render(page, 'tv')
    const grey = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b)
    const wood = colour(path, 1.2, 0.267, 0.35, 0.004, 0.2)
    assert.ok(wood[0] > wood[2] + 40, `the cabinet stands in the room: ${wood}`)
    const snow = [colour(path, 2.95, 0.1, 0.1, 0.3, 0.3), colour(path, 2.95, 0.6, 0.6, 0.3, 0.3)]
    for (const c of snow) assert.ok(grey(c) < 14 && c[0] > 60 && c[0] < 170, `static: ${c}`)
    // testsrc's bars: strong colours from edge to edge.
    const bars = [0.12, 0.3, 0.5, 0.7].map((x) => colour(path, 4.6, x, 0.05, 0.03, 0.05))
    assert.ok(bars.filter((c) => grey(c) > 90).length >= 3, `the clip fills the frame: ${JSON.stringify(bars)}`)
    const quiet = loudness(path, 0.3, 2.6), loud = loudness(path, 4, 5.8)
    assert.ok(!(quiet > -60) && loud > -30, `the clip is heard only once it is on: ${quiet} then ${loud}`)
    assert.ok(outside.every((o) => o.url.startsWith('https://www.remotion.pro/')))
    assert.deepEqual(errors, [])
    await close()
    return `set, static, clip and its sound; trimming; photos; animations play when picked; ${seconds.toFixed(0)} s export`
  },

  // Voice per scene, music, clip sound, layers and effects in one real file.
  async sound() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await tool(page, 'Media')
    await page.getByLabel('Upload pictures and clips').setInputFiles(join(dir, 'clip.mp4'))
    await button(page, 'Use clip.mp4').waitFor()
    await tool(page, 'Sound')
    await page.getByLabel('Upload music').setInputFiles(join(dir, 'music.wav'))
    await page.getByText('music.wav').waitFor()
    const sb = await board(page)
    const media = sb.scenes[0].layers[0]
    sb.scenes[0].layers = []
    sb.scenes[0].durationInSeconds = 2
    sb.meta.grain = false
    sb.scenes.push({ type: 'framedClip', durationInSeconds: 2, frameStyle: 'fullBleed', mediaUrl: media.mediaUrl, mediaType: 'video', muted: false, transition: 'wipe', move: 'still',
      layers: [{ kind: 'text', text: 'Tape', x: 0.8, y: 0.2, w: 0.2, fill: 'tape', fillColor: '#00FF00', enter: 'none', start: 0 }, { kind: 'mark', shape: 'box', x: 0.5, y: 0.5, w: 0.1, aspect: 1, enter: 'none', thickness: 40, start: 0 }, { kind: 'text', text: 'Hi', x: 0.2, y: 0.2, w: 0.2, fill: 'label', fillColor: '#0000FF', enter: 'none', start: 0 }] })
    await setBoard(page, sb)
    // A voice recorded for a scene sets its length.
    await page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(0).click()
    await button(page, 'Record voice').click()
    await page.getByRole('button', { name: /^Stop/ }).waitFor()
    await page.waitForTimeout(1800)
    await page.getByRole('button', { name: /^Stop/ }).click()
    await button(page, 'Record again').waitFor()
    const after = await board(page)
    near(after.scenes[0].durationInSeconds, after.scenes[0].voiceSeconds + 0.35, 0.11, 'scene length')
    const total = after.scenes[0].durationInSeconds + 2
    const { path, seconds } = await render(page, 'sound')
    const [video, audio] = [probe(path).find((s) => s.codec_type === 'video'), probe(path).find((s) => s.codec_type === 'audio')]
    assert.deepEqual([video.width, video.height], [1280, 720])
    near(Number(video.nb_read_packets), total * 30, 1, 'frames')
    assert.ok(audio, 'the file has sound')
    near(Number(audio.duration), total, 0.2, 'sound length')
    assert.ok(loudness(path, 0.5, total - 0.3) > -45, 'the sound is not silent')
    // The label's blue is where the storyboard put it.
    const [r, g, b] = colour(path, total - 0.4, 0.165, 0.18, 0.012, 0.03)
    assert.ok(b > 140 && r < 110 && g < 110, `label colour ${[r, g, b]}`)
    const tape = colour(path, total - 0.4, 0.765, 0.17, 0.008, 0.02)
    // The tape is see-through and the clip behind it moves, so the green varies a little.
    assert.ok(tape[1] - tape[0] > 70 && tape[1] - tape[2] > 70, `tape colour ${tape}`)
    assert.deepEqual(errors, [])
    await close()
    return `recorded voice, music, clip and layers: ${video.codec_name} + ${audio.codec_name} in ${seconds.toFixed(0)} s`
  },

  // The author's way in: questions, a look, a versus that suits the point, a name on it.
  async author() {
    const { page, errors, outside, close } = await open()
    assert.equal(await page.locator('meta[name="darkreader-lock"]').count(), 1)
    await button(page, 'Museum walk look').click()
    await button(page, 'Build it step by step').click()
    const ask = page.locator('#beat')
    await ask.fill('Who had more railroads in the Civil War?')
    await page.getByRole('button', { name: /^Next: the/ }).click()
    await ask.fill('In Philadelphia, everyone expected a short war.')
    await button(page, 'Make my storyboard').click()
    await page.getByTestId('stage').waitFor()
    let sb = await board(page)
    assert.deepEqual([sb.meta.theme, sb.meta.fonts], ['museum', 'gallery'])
    const said = sb.scenes.map((s) => s.narrationText).join(' ')
    for (const w of ['railroads', 'short war']) assert.ok(said.includes(w), w)

    await tool(page, 'Add')
    await button(page, 'Add Versus scene').click()
    const pick = page.getByRole('group', { name: 'Arrangement' })
    await pick.waitFor()
    assert.equal(await pick.getByRole('button').count(), 8)
    await page.getByLabel('Name', { exact: true }).nth(0).fill('Union')
    await page.getByLabel('Number', { exact: true }).nth(0).fill('22,000 miles')
    await page.getByLabel('Name', { exact: true }).nth(1).fill('Confederacy')
    await page.getByLabel('Number', { exact: true }).nth(1).fill('$9,000')
    await pick.getByRole('button', { name: 'To scale' }).click()
    // Miles against dollars cannot be drawn to scale, and it says so.
    const refuse = page.getByText('To draw these to scale')
    await refuse.waitFor()
    await page.getByLabel('Number', { exact: true }).nth(1).fill('9,000 miles')
    await refuse.waitFor({ state: 'detached' })
    await pick.getByRole('button', { name: 'Tale of the tape' }).click()
    await button(page, 'Add a row').click()
    await page.getByLabel('Compare 1').fill('Miles of track')
    await page.getByLabel('Left', { exact: true }).last().fill('22,000')
    await page.getByLabel('Right', { exact: true }).last().fill('9,000')
    await page.getByTestId('stage').locator('..').getByText('Miles of track').first().waitFor()
    sb = await board(page)
    const v = sb.scenes.find((s) => s.type === 'versus')
    assert.deepEqual([v.layout, v.left.label, v.right.value, v.rows], ['tape', 'Union', '9,000 miles', [{ label: 'Miles of track', left: '22,000', right: '9,000' }]])

    // A name on it, always last.
    await tool(page, 'Add')
    await button(page, 'Add Credits scene').click()
    await page.getByLabel('Name', { exact: true }).fill('Jordan Example')
    sb = await board(page)
    const c = sb.scenes.at(-1)
    assert.equal(c.type, 'credits')
    assert.equal(c.people[0].name, 'Jordan Example')
    assert.ok(c.sources.some((s) => s.includes('Natural Earth')))
    // Every arrangement exports, and no two look alike.
    const all = ['split', 'pair', 'scale', 'bars', 'tape', 'myth', 'reveal']
    await setBoard(page, { ...sb, meta: { ...sb.meta, soundEffects: false, transition: 'cut', captions: 'off' }, scenes: all.map((layout) => ({ ...v, id: layout, layout, durationInSeconds: 4, narrationText: '' })) })
    const { path, seconds } = await render(page, 'versus', 0)
    const looks = all.map((_, i) => [0.3, 0.7].flatMap((x) => [0.3, 0.5, 0.7].flatMap((y) => colour(path, i * 4 + 3.6, x - 0.1, y - 0.1, 0.2, 0.2))))
    looks.forEach((a, i) => looks.slice(i + 1).forEach((b, j) => assert.ok(a.some((n, k) => Math.abs(n - b[k]) > 4), `${all[i]} looks like ${all[i + 1 + j]}`)))
    assert.deepEqual(errors, [])
    assert.deepEqual(outside.filter((o) => !o.url.includes('remotion')), [])
    await close()
    return `built from questions, eight versus arrangements exported in ${seconds.toFixed(0)} s, signed`
  },

  // Things land when they are named, on a tap, or where the camera is sent.
  // From one line on the home page to a film: every step is there, keeps what
  // was typed through a reload, and the film room opens the way it should.
  async rooms() {
    const { page, errors, outside, close } = await open()
    await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t } })
    await page.context().addInitScript(() => localStorage.removeItem('studio:settings'))
    await page.getByLabel('Topic', { exact: true }).fill('Paper money')
    await page.getByLabel('What kind of video').selectOption('history')
    await page.getByLabel('Length of the video, in minutes').fill('5')
    await button(page, 'Start').click()
    await button(page, 'I want to tell the story myself').click()
    await page.getByText('For 5 minutes you tell about 780 words').waitFor()
    await page.getByLabel('What I know').fill('Jackson hated the bank and is on the twenty.')
    await button(page, 'Copy the chatbot prompt').click()
    const brief = await page.evaluate(() => window.__copied)
    for (const w of ['Paper money', '5 minutes long', 'about 780 words', 'four main ideas', 'STEP 3. I TELL THE STORY', 'Jackson hated the bank']) assert.ok(brief.includes(w), w)
    await button(page, 'I have read it').click()
    await page.getByLabel('My telling').fill('So picture this. It is 1832 and the most powerful bank in America sits in Philadelphia.\n\nThe president wants it gone, and he says so to everybody who will listen to him.')
    await page.getByText('Saved on this device').waitFor()
    await page.waitForTimeout(700)
    await page.reload()
    await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t } })
    await page.getByRole('button', { name: 'Open Paper money' }).click()
    await button(page, 'Copy it for the chatbot').click()
    assert.ok((await page.evaluate(() => window.__copied)).includes('the most powerful bank in America'))
    await button(page, 'It has my story').click()
    await button(page, 'I have my file').click()
    await button(page, 'Use my telling as it is').click()
    await page.getByTestId('stage').waitFor()
    // The film is what you see. Settings come with a click on something, and go away again.
    const settings = page.locator('#inspector')
    assert.equal(await settings.isVisible(), false)
    const big = await page.getByTestId('stage').boundingBox()
    await page.mouse.click(...(await stageAt(page, 0.5, 0.06)))
    await settings.waitFor()
    await button(page, 'Put the settings away').click()
    await settings.waitFor({ state: 'hidden' })
    assert.ok(big.width > 900, `the film is ${big.width} wide at first`)
    const sb = await board(page)
    assert.equal(sb.meta.title, 'Paper money')
    assert.ok(sb.scenes.map((s) => s.narrationText).join(' ').includes('the most powerful bank in America'))
    assert.deepEqual([sb.plan.minutes, sb.plan.know], [5, 'Jackson hated the bank and is on the twenty.'])
    // You, in the film: on by the Style panel, and as a layer in any scene.
    await tool(page, 'Style')
    await page.getByText('You in the film').first().waitFor()
    // The path is still there above it.
    await page.getByRole('button', { name: /^Learn/ }).first().click()
    assert.equal(await page.getByLabel('What I know').inputValue(), 'Jackson hated the bank and is on the twenty.')
    assert.deepEqual([errors, outside.filter((o) => !/remotion/.test(o.url)).map((o) => o.url)], [[], []])
    await close()
    return 'topic to telling to film, kept through a reload, settings only when asked for'
  },

  // One prompt out, one answer back: maps, a voyage, an empire, a battle and
  // a picture, all given as names, from a chatbot that stops half way first.
  async quick() {
    const { page, errors, outside, close } = await open()
    await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; navigator.clipboard.readText = async () => window.__copied })
    await page.getByLabel('What kind of video').selectOption('history')
    await page.getByLabel('Topic', { exact: true }).fill('How the Ottomans took Constantinople')
    await page.keyboard.press('Enter')
    await page.getByText('Tell it what you already know').click()
    await page.getByLabel('What I know').fill('They dragged ships over a hill.')
    await button(page, 'Copy the prompt').click()
    const brief = await page.evaluate(() => window.__copied)
    for (const w of ['How the Ottomans took Constantinople', 'They dragged ships over a hill.', '"empires"', '"find"']) assert.ok(brief.includes(w), w)
    // Pressed too early: the prompt itself is not an answer.
    await button(page, 'Paste and make my film').click()
    await page.getByText('There was no answer to read').waitFor()
    const answer = 'Here is your film!\n```json\n' + JSON.stringify({ meta: { title: 'The wall that could not fall' }, scenes: [
      { type: 'title', title: 'The wall that *could not fall*', narrationText: 'For a thousand years nobody got through.' },
      { type: 'map', headline: 'A new way to Asia', routes: [{ from: 'Lisbon', to: 'Calicut', by: 'ship', label: 'Vasco da Gama' }], narrationText: 'So the Portuguese sailed from Lisbon to Calicut.' },
      { type: 'map', headline: 'It grows', empires: [{ name: 'Ottoman Empire', years: [1300, 1400, 1481] }], narrationText: 'The Ottomans grew for two hundred years.' },
      { type: 'battle', headline: 'The siege', year: 1453, field: 'wall', defends: 'City', sides: [{ name: 'City' }, { name: 'Ottomans' }], units: [{ id: 'g', side: 'City', kind: 'foot', name: 'Defenders', where: 'on the wall' }, { id: 'c', side: 'Ottomans', kind: 'guns', name: 'Cannons', where: 'back' }], phases: [{ title: 'The cannons open fire on the wall', moves: [{ unit: 'c', does: 'fire', target: 'g' }] }], narrationText: 'Then the cannons opened fire.' },
      { type: 'framedClip', find: 'Mehmed II portrait', narrationText: 'He was twenty-one.' },
    ] }) + '\n```'
    await page.evaluate((t) => { window.__copied = t }, answer.slice(0, 900))
    await button(page, 'Paste and make my film').click()
    await button(page, 'Paste the rest').waitFor()
    await button(page, 'Copy “go on”').click()
    assert.match(await page.evaluate(() => window.__copied), /^Go on/)
    await page.getByLabel('Your script').fill('')
    await page.evaluate((t) => { window.__copied = t }, answer)
    await button(page, 'Paste and make my film').click()
    await page.getByTestId('stage').waitFor()
    // The stand-in for Wikimedia has only a castle: not close enough to be put in by itself.
    await page.getByText('1 place is waiting for you to choose').waitFor()
    assert.equal((await board(page)).scenes[4].mediaUrl, '')
    await button(page, 'Check them').click()
    const look = page.getByRole('dialog', { name: 'Check the pictures' })
    await look.getByText('1 place is still empty').waitFor()
    await look.getByRole('button', { name: 'Use Osaka castle' }).click()
    await look.getByAltText('Osaka castle').first().waitFor()
    await look.getByText('still empty').waitFor({ state: 'detached' })
    await look.getByRole('button', { name: 'Done' }).click()
    const sb = await board(page), [, sea, land, fight, pic] = sb.scenes
    assert.deepEqual(sb.scenes.slice(0, 5).map((s) => s.type), ['title', 'map', 'map', 'battle', 'framedClip'])
    assert.ok(sea.routes[0].via.length >= 3, 'the ship goes round')
    assert.ok(sea.routes[0].from[0] < -8 && sea.routes[0].to[0] > 70)
    assert.ok(land.areas[0].lands.length > 0 && land.areas[0].steps.length === 2)
    assert.equal(fight.units.length, 2); assert.ok(fight.ground.length > 0)
    assert.match(pic.mediaUrl, /^media:/)
    assert.equal(sb.meta.theme, 'journal')
    assert.deepEqual([errors, outside.filter((o) => !/remotion|wikimedia|wikipedia/.test(o.url)).map((o) => o.url)], [[], []])
    await close()
    return 'prompt out, half an answer refused kindly, whole answer in: voyage, empire, siege and picture'
  },

  // Sending it: a stand-in for Google takes a real MP4 in pieces, and the
  // graph of who stayed comes back over the scenes.
  async publish() {
    const { page, errors, close } = await open(), id = 'stand-in.apps.googleusercontent.com', sent = [], thumbs = []
    const open_ = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*, Location, Range' }
    await page.route(/accounts\.google\.com\/gsi/, (r) => r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{oauth2:{initTokenClient:(o)=>({requestAccessToken:()=>{window.__asked=o;setTimeout(()=>o.callback({access_token:'t0',expires_in:3600,scope:o.scope}),50)}}),revoke(){}}}}` }))
    await page.route(/googleapis\.com/, async (r) => {
      const q = r.request(), u = q.url()
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: open_ })
      if (/channels\?/.test(u)) return r.fulfill({ headers: open_, json: { items: [{ snippet: { title: 'My channel' } }] } })
      if (/thumbnails/.test(u)) { thumbs.push(q.postDataBuffer()); return r.fulfill({ headers: open_, json: {} }) }
      if (/uploadType=resumable/.test(u)) { sent.push({ about: q.postDataJSON(), size: 0 }); return r.fulfill({ headers: { ...open_, Location: 'https://www.googleapis.com/upload/here' }, json: {} }) }
      if (/upload\/here/.test(u)) { const n = Number(/\/(\d+)$/.exec(await q.headerValue('content-range'))[1]), to = Number(/-(\d+)\//.exec(await q.headerValue('content-range'))[1]) + 1; sent.at(-1).size = n; return to === n ? r.fulfill({ headers: open_, json: { id: `vid${sent.length}`, status: { privacyStatus: 'public' } } }) : r.fulfill({ status: 308, headers: { ...open_, Range: `bytes=0-${to - 1}` } }) }
      if (/audienceWatchRatio/.test(u)) return r.fulfill({ headers: open_, json: { rows: Array.from({ length: 100 }, (_, i) => [(i + 1) / 100, i < 50 ? 1 - i * 0.001 : Math.max(0.4, 0.95 - (i - 50) * 0.02)]) } })
      return r.fulfill({ headers: open_, json: { rows: [[1234, 5]] } })
    })
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Two tiny scenes', host: {} }, scenes: [{ id: 'a', type: 'title', durationInSeconds: 1.5, title: 'One', narrationText: 'This is the first thing I say.' }, { id: 'b', type: 'title', durationInSeconds: 1.5, title: 'Two' }, { id: 'c', type: 'title', durationInSeconds: 1.5, title: 'Three' }] })
    await button(page, 'Publish').last().click()
    await page.getByText('Ready to go out?').waitFor()
    const go = page.getByRole('button', { name: /^Send to|^Pick a place/ })
    assert.equal(await go.isDisabled(), true, 'it cannot be sent before YouTube is set up')
    assert.equal(await page.getByLabel('Under the video', { exact: true }).inputValue(), 'This is the first thing I say.')
    await button(page, 'Set up YouTube').click()
    await page.getByLabel('Client ID').fill('GOCSPX-not-this-one')
    await page.getByText('This looks like something else').waitFor()
    await page.getByLabel('Client ID').fill(id)
    await button(page, 'Save and sign in').click()
    await page.getByText('Connected.').waitFor()
    await button(page, 'Back').click()
    await page.getByLabel(/^YouTube Shorts/).check()
    await page.getByRole('button', { name: 'Three' }).click() // out of the tall cut
    await page.getByLabel('Under the tall cut').fill('Two scenes. #tiny')
    await page.getByLabel('A few big words').fill('So tiny')
    await page.getByText('More choices').click()
    await page.getByLabel('Size').selectOption({ index: 1 })
    await go.click()
    await page.getByText('You made that.').waitFor({ timeout: 120000 })
    assert.equal(sent.length, 2); assert.ok(sent.every((s) => s.size > 10000))
    assert.equal((await page.evaluate(() => window.__asked.client_id)), id)
    assert.deepEqual([sent[0].about.snippet.title, sent[0].about.status.privacyStatus, sent[0].about.status.selfDeclaredMadeForKids], ['Two tiny scenes', 'public', false])
    assert.ok(sent[0].about.snippet.description.startsWith('This is the first thing I say.')); assert.ok(sent[1].about.snippet.description.startsWith('Two scenes. #tiny'))
    assert.equal(thumbs.length, 1); assert.deepEqual([...thumbs[0].subarray(0, 2)], [0xff, 0xd8])
    await button(page, 'Done').click()
    // What came of it.
    await button(page, 'See who stayed').click()
    await page.getByText('1,234').waitFor()
    await page.getByText(/% gone/).first().waitFor()
    // The short lost a different share of people, but both belong to the same film.
    assert.equal(await page.getByLabel('Which one').locator('option').count(), 2)
    await page.getByLabel('Which one').selectOption({ index: 1 })
    await button(page, 'See who stayed').click()
    await page.getByText(/% gone/).first().waitFor()
    await button(page, 'Back to the film').click()
    await page.getByTestId('leaving').waitFor()
    await button(page, 'Who kept watching').click()
    await page.getByTestId('leaving').waitFor({ state: 'detached' })
    const sb = await board(page)
    assert.deepEqual(sb.sent.map((s) => [s.to, s.cut, s.id, s.cuts.map((c) => c[0]).join('')]), [['youtube', 'film', 'vid1', 'abc'], ['youtube', 'short', 'vid2', 'ab']])
    assert.deepEqual(errors, [])
    await close()
    return 'film and tall cut sent, thumbnail set, the graph is over the timeline'
  },

  async timing() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Timing' }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 5, headline: 'Two ports', focusCoords: [-40, 45], zoom: 1.6, projection: 'mercator',
      narrationText: 'Everything came through Boston first. A week later the news had reached Paris.', pins: [{ label: 'Paris', coords: [2.35, 48.86] }, { label: 'Boston', coords: [-71.06, 42.36] }] }] })
    await page.waitForTimeout(300)
    const scene = async () => (await board(page)).scenes[0]
    await button(page, 'When I say it').click()
    await page.getByText(/now appear as you say them/).waitFor()
    const said = await scene()
    assert.ok(said.pins[1].at < 1.8 && said.pins[0].at > 3.2, `Boston ${said.pins[1].at}, Paris ${said.pins[0].at}`)
    await button(page, 'Undo').first().click()
    assert.equal((await scene()).pins[0].at, undefined)
    // A tap puts the next thing there and then; what is not tapped goes back.
    await button(page, 'Tap along').click()
    const big = page.getByRole('button', { name: /^Tap when it should appear/ })
    await page.waitForTimeout(1500)
    await big.dispatchEvent('pointerdown')
    await page.waitForTimeout(500)
    const during = await scene()
    assert.equal(during.pins.filter((p) => p.at === 120).length, 1, 'the other waits its turn')
    await button(page, 'Tap along').waitFor()
    const tapped = (await scene()).pins.filter((p) => p.at !== undefined)
    assert.equal(tapped.length, 1)
    assert.ok(tapped[0].at > 0.4 && tapped[0].at < 3.5, `tapped at ${tapped[0].at}`)
    await button(page, 'Undo').first().click()
    assert.equal((await scene()).pins.filter((p) => p.at !== undefined).length, 0, 'one step back')
    // The camera goes where it is pointed, and a click then means the same spot.
    await page.locator('summary', { hasText: /^Camera/ }).click()
    await button(page, 'Close in on something').click()
    await page.mouse.click(...(await stageAt(page, 0.75, 0.3)))
    await page.getByText(/The camera closes in at/).waitFor()
    const [shot] = (await scene()).shots
    near(shot.x, 0.75, 0.01, 'x'); near(shot.y, 0.3, 0.01, 'y')
    await page.waitForTimeout(3000)
    assert.deepEqual(errors, [])
    await close()
    return `named, tapped (${tapped[0].at} s) and aimed`
  },

  // The studio's music changes with the scenes and is silent for the big line.
  async score() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    const quiet = { type: 'canvas', transition: 'cut' }
    await setBoard(page, { meta: { title: 'Score', soundEffects: false, musicVolume: 0.8 }, scenes: [{ ...quiet, id: 'a', durationInSeconds: 6, hushAt: 3.5 }, { ...quiet, id: 'b', durationInSeconds: 3, score: 'none' }] })
    await tool(page, 'Sound')
    await page.getByRole('list', { name: 'Soundtracks' }).getByRole('button', { name: /^Tense/ }).click()
    assert.equal((await board(page)).meta.score, 'tense')
    const { path, seconds } = await render(page, 'score')
    const [on, hush, back, none] = [loudness(path, 1, 2.4), loudness(path, 3, 4.6), loudness(path, 5.2, 5.6), loudness(path, 6.8, 8.8)]
    assert.ok(on > -40, `music plays: ${on}`)
    assert.ok(hush < on - 25 && back > hush + 15, `silent for the line: ${on}, ${hush}, ${back}`)
    assert.ok(none < -70, `no music where it is off: ${none}`)
    assert.deepEqual(errors, [])
    await close()
    return `${on} dB, ${hush} dB at the line, ${back} dB after, in ${seconds.toFixed(0)} s`
  },

  // Filmed through the camera, hung on the wall, with the voice kept apart.
  async film() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Me', theme: 'museum', grain: false }, scenes: [{ id: 'a', type: 'canvas', durationInSeconds: 3, narrationText: 'Here is what I found.' }] })
    await button(page, 'Film yourself').click()
    const box = page.getByRole('dialog', { name: 'Film yourself' })
    await box.getByRole('button', { name: 'Start' }).click()
    await box.getByRole('button', { name: 'Stop' }).waitFor()
    await page.waitForTimeout(2600)
    await box.getByRole('button', { name: 'Stop' }).click()
    await box.getByRole('button', { name: 'Use it' }).click()
    await box.waitFor({ state: 'hidden' })
    const [s] = (await board(page)).scenes, [me] = s.layers
    assert.deepEqual([me.kind, me.style, me.mediaType, me.muted], ['image', 'frame', 'video', true])
    assert.ok(s.voiceUrl && s.voiceSeconds > 1.5, 'the voice is the voice of the scene')
    near(s.durationInSeconds, s.voiceSeconds + 0.35, 0.11, 'length')
    const { path } = await render(page, 'film')
    // Chrome's pretend camera is green.
    const c = colour(path, 1.2, 0.35, 0.3, 0.08, 0.08), sound = loudness(path, 0.1, s.voiceSeconds)
    assert.ok(c[1] > c[0] + 40 && c[1] > c[2] + 40, `the camera picture is in the frame: ${c}`)
    assert.ok(sound > -50, `the voice is heard: ${sound}`)
    assert.ok(outside.every((o) => !/blob|video|audio/.test(o.body ?? '')), 'nothing filmed leaves')
    assert.deepEqual(errors, [])
    await close()
    return `${s.voiceSeconds} s filmed, framed and rendered`
  },

  // One episode, two versions and a sheet.
  async classroom() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Two versions' }, scenes: [{ id: 'a', type: 'title', durationInSeconds: 2, title: 'One', narrationText: 'Who pays for this?' }, { id: 'q', type: 'question', durationInSeconds: 6, question: 'Who paid?', choices: ['The king', 'The town'], answer: 'The town' }, { id: 'c', type: 'credits', durationInSeconds: 2, sources: ['City archive, 1832'] }] })
    const all = await render(page, 'everyone')
    near(Number(probe(all.path).find((s) => s.codec_type === 'video').nb_read_packets), 120, 1, 'frames without the question')
    await page.getByRole('button', { name: /^For class/ }).click()
    const cls = await render(page, 'class')
    near(Number(probe(cls.path).find((s) => s.codec_type === 'video').nb_read_packets), 300, 1, 'frames with it')
    await page.getByRole('button', { name: /^Class sheet/ }).click()
    const sheet = page.frameLocator('iframe[title="Source sheet"]')
    await sheet.getByText('City archive, 1832').waitFor()
    assert.equal(await sheet.locator('.right').count(), 0, 'no answers on the students\' page')
    assert.ok(await sheet.locator('.page').evaluate((p) => p.scrollHeight <= 11 * 96 + 1), 'fits one page')
    await page.getByRole('button', { name: 'With answers' }).click()
    await sheet.locator('.right').waitFor()
    await page.getByRole('button', { name: 'Close the sheet' }).click()
    assert.deepEqual(errors, [])
    await close()
    return '4 s for everyone, 10 s for class, and a sheet'
  },

  // Editing by words, the command box, tidying up, earlier versions.
  async words() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await tool(page, 'Sound')
    await page.getByLabel('Upload music').setInputFiles(join(dir, 'phrases.wav'))
    await page.getByText('phrases.wav').waitFor()
    const { musicUrl } = (await board(page)).meta
    await setBoard(page, { meta: { title: 'Cutting', soundEffects: false, grain: false }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 8.4, focusCoords: [135, 35], zoom: 3, voiceUrl: musicUrl, voiceSeconds: 8, speech: [[0.4, 2], [3.6, 5], [5.8, 7.6]],
      narrationText: 'Rice was money. Honestly who knows. Then Osaka changed everything.', pins: [{ label: 'Osaka', coords: [135.5, 34.7], at: 6.4 }] }] })
    await page.waitForTimeout(300)
    await page.locator('summary', { hasText: 'Cut it by the words' }).click()
    const words = page.getByRole('group', { name: 'Words in this scene' })
    await words.getByRole('button', { name: 'Honestly' }).click()
    await words.getByRole('button', { name: 'knows.' }).click()
    await page.getByRole('button', { name: /^Cut these 3 words|^Cut 3 words|^Cut/ }).first().click()
    await page.getByText(/closed up/).waitFor()
    let s = (await board(page)).scenes[0]
    assert.equal(s.narrationText, 'Rice was money. Then Osaka changed everything.')
    assert.ok(s.voiceSeconds > 4.5 && s.voiceSeconds < 6.6, `the voice is ${s.voiceSeconds} s`)
    near(8.4 - s.durationInSeconds, 8 - s.voiceSeconds, 0.1, 'scene and voice shorten alike')
    near(6.4 - s.pins[0].at, 8 - s.voiceSeconds, 0.1, 'the pin came along')
    assert.notEqual(s.voiceUrl, musicUrl)
    await page.getByRole('button', { name: /^Close up \d long pause/ }).click()
    await page.getByText(/of silence gone/).waitFor()
    const tight = (await board(page)).scenes[0]
    assert.ok(tight.durationInSeconds < s.durationInSeconds - 0.3)
    // What is heard: sound to the end, in one stretch.
    const cut = await render(page, 'words')
    assert.ok(loudness(cut.path, 0.6, 1.2) > -40 && loudness(cut.path, tight.voiceSeconds - 1, tight.voiceSeconds - 0.6) > -40)
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    await button(page, 'Undo').first().click()
    await button(page, 'Undo').first().click()
    s = (await board(page)).scenes[0]
    assert.equal(s.voiceUrl, musicUrl, 'undo gives the whole recording back')
    assert.deepEqual(errors, [])
    await close()
    return `8 s of talk became ${tight.voiceSeconds.toFixed(1)} s`
  },

  async commands() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Ask' }, scenes: [{ id: 'a', type: 'title', durationInSeconds: 4, title: 'One' }] })
    const ask = async (words) => {
      await page.getByTestId('stage').click({ position: { x: 5, y: 5 } })
      await page.keyboard.press('Control+k')
      await page.getByRole('combobox', { name: 'What do you want to do?' }).fill(words)
      await page.keyboard.press('Enter')
      await page.getByRole('dialog', { name: 'Do anything' }).waitFor({ state: 'hidden' })
      await page.waitForTimeout(150)
      return board(page)
    }
    let sb = await ask('add a map of Boston')
    assert.equal(sb.scenes.at(-1).type, 'map')
    near(sb.scenes.at(-1).focusCoords[0], -71.06, 0.3, 'Boston')
    const before = sb.scenes.at(-1).durationInSeconds
    sb = await ask('make this slower')
    near(sb.scenes.at(-1).durationInSeconds, before + 1.5, 0.01, 'longer')
    assert.equal((await ask('tense music')).meta.score, 'tense')
    assert.equal((await ask('newsreel')).meta.theme, 'newsreel')
    assert.equal((await ask('tall')).meta.aspectRatio, '9:16')
    sb = await ask('write “Nobody paid”')
    assert.ok(JSON.stringify(sb).includes('Nobody paid'))
    // Tidy moves words that hang off the edge, and says what it did.
    await setBoard(page, { meta: { title: 'Mess' }, scenes: [{ id: 'c', type: 'canvas', durationInSeconds: 5, narrationText: 'Some words.', layers: [{ id: 't', kind: 'text', text: 'Hanging off the edge', x: 0.98, y: 0.95, w: 0.5, size: 0.08 }] }] })
    sb = await ask('tidy')
    const [l] = sb.scenes[0].layers
    assert.ok(l.x + l.w / 2 <= 1.01 && l.y < 0.88, JSON.stringify(l))
    // An earlier version: kept by name, brought back whole, and that can be undone too.
    const history = async () => { await page.getByRole('button', { name: /Earlier versions/ }).first().click(); return page.getByRole('dialog', { name: 'Earlier versions' }) }
    let h = await history()
    await h.getByLabel('Keep how it is now').fill('Tidy one')
    await h.getByRole('button', { name: 'Keep it' }).click()
    await h.getByText('Tidy one').waitFor()
    await h.getByRole('button', { name: 'Close the history' }).click()
    await setBoard(page, { meta: { title: 'Ruined' }, scenes: [{ id: 'z', type: 'title', durationInSeconds: 2, title: 'Oops' }] })
    h = await history()
    await h.getByRole('listitem').filter({ hasText: 'Tidy one' }).getByRole('button', { name: 'Go back to this' }).click()
    await page.waitForTimeout(400)
    if (await h.isVisible()) await h.getByRole('button', { name: 'Close the history' }).click()
    assert.equal((await board(page)).scenes[0].layers[0].text, 'Hanging off the edge')
    await button(page, 'Undo').first().click()
    assert.equal((await board(page)).meta.title, 'Ruined')
    assert.deepEqual(errors, [])
    await close()
    return 'asked for in words, tidied, and brought back'
  },

  // An episode this browser kept from an early version, before most fields existed.
  async older() {
    const { page, errors, close } = await open()
    const scenes = [
      { id: 'm', type: 'map', durationInSeconds: 4, narrationText: '', focusCoords: [10, 45], zoom: 3, projection: 'naturalEarth1', pins: [{ label: 'Venice', coords: [12.3, 45.4] }], routes: [], highlights: [] },
      { id: 't', type: 'title', durationInSeconds: 3, title: 'Long ago' },
    ]
    const old = { meta: { title: 'From before', fps: 30, width: 1920, height: 1080, aspectRatio: '16:9' }, scenes }
    await page.evaluate((storyboard) => new Promise((ok, no) => {
      const put = (name, store, value) => new Promise((yes) => { const r = indexedDB.open(name, 1); r.onsuccess = () => { const t = r.result.transaction(store, 'readwrite'); t.objectStore(store).put(value); t.oncomplete = () => { r.result.close(); yes() }; t.onerror = no } })
      put('storystudio', 'projects', { id: 'old', updated: Date.now(), storyboard }).then(ok, no)
    }), old)
    await page.reload()
    await page.getByRole('button', { name: 'Open From before' }).click()
    await page.getByTestId('stage').waitFor()
    await page.waitForTimeout(800)
    assert.equal(await page.getByText('could not be drawn').count(), 0)
    assert.deepEqual((await board(page)).scenes[0].areas, [])
    assert.deepEqual(errors, [])
    await close()
    return 'opened, drawn and brought up to date'
  },

  // The internet goes away in the middle: the page still opens, edits and exports.
  // Its own context, with no requests answered by Playwright, which would stand in for the worker.
  async offline() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), page = await context.newPage()
    await page.goto(url)
    await page.getByRole('button', { name: /^See a finished one/ }).click()
    await page.locator('html[data-offline=ready]').waitFor({ timeout: 60000 })
    await context.setOffline(true)
    await page.reload()
    await page.getByText('Start from a shape').first().waitFor()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'On a train', theme: 'casefile', fonts: 'typed', score: 'tense' }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 2, camera: 'still', focusCoords: [10, 45], zoom: 3, pins: [{ label: 'Venice', coords: [12.3, 45.4], at: 0 }] }] })
    const { path } = await render(page, 'offline')
    assert.equal(Number(probe(path).find((s) => s.codec_type === 'video').nb_read_packets), 60)
    // The board, not a blank frame.
    const [r, g, b] = colour(path, 1.5, 0.3, 0.3, 0.4, 0.4)
    assert.ok(r > 120 && g > 110 && b > 90, `${r} ${g} ${b}`)
    assert.ok(loudness(path, 0.5, 1.8) > -45, 'with its music')
    await context.close()
    return 'opened, edited and exported with no internet'
  },

  // Territories from real land: picked, drawn round, named, and changing by year.
  async lands() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Borders', soundEffects: false }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 6, projection: 'mercator', focusCoords: [-85, 40], zoom: 5 }] })
    await page.locator('summary', { hasText: /^Territories/ }).click()
    const at = async (x, y) => page.mouse.click(...(await stageAt(page, x, y)))
    // A rough ring means the land inside it.
    await button(page, 'Draw round it').first().click()
    const ring = [[0.3, 0.3], [0.6, 0.25], [0.65, 0.55], [0.35, 0.6]]
    await page.getByText('Click round the edge of the land').waitFor()
    for (const [x, y] of ring) { await at(x, y); await page.waitForTimeout(60) }
    await at(...ring[0])
    await page.getByRole('textbox', { name: 'Territory 1' }).fill('New France')
    let s = (await board(page)).scenes[0]
    assert.equal(s.areas.length, 1)
    assert.equal(s.areas[0].label, 'New France')
    assert.ok(s.areas[0].lands.length > 5 && s.areas[0].lands.every((n) => /United States|Canada/.test(n)), s.areas[0].lands.join())
    assert.deepEqual([s.areas[0].points, s.focusCoords, s.zoom], [[], [-85, 40], 5], 'and the shot is untouched')
    // One click takes a province away, another puts it back. A drag only looks round.
    const lands = s.areas[0].lands
    await at(0.5, 0.45)
    s = (await board(page)).scenes[0]
    assert.equal(s.areas[0].lands.length, lands.length - 1)
    await at(0.5, 0.45)
    s = (await board(page)).scenes[0]
    assert.deepEqual([...s.areas[0].lands].sort(), [...lands].sort())
    await drag(page, await stageAt(page, 0.5, 0.45), await stageAt(page, 0.6, 0.5))
    s = (await board(page)).scenes[0]
    assert.deepEqual([s.areas[0].lands.length, s.focusCoords], [lands.length, [-85, 40]])
    await page.getByTestId('pickbar').getByRole('button', { name: 'Done' }).click()
    // By name, and years with changes.
    await page.getByLabel('Add land by name').fill('iceland')
    await page.getByRole('button', { name: /^Iceland/ }).click()
    await page.getByLabel('In the year').fill('1712')
    await button(page, 'It grows or shrinks').click()
    await page.getByTestId('pickbar').waitFor()
    await page.getByRole('textbox', { name: 'Change 1' }).fill('1763')
    await page.getByTestId('step-0-0').getByLabel('Add land by name').fill('mexico')
    await page.getByRole('button', { name: /^Mexico\s*\d/ }).click()
    s = (await board(page)).scenes[0]
    assert.ok(s.areas[0].lands.includes('Iceland'))
    assert.deepEqual([s.areas[0].year, s.areas[0].steps[0].year, s.areas[0].steps[0].add, s.camera], [1712, 1763, ['Mexico'], 'follow'])
    await page.keyboard.press('Escape')
    assert.equal(await page.getByTestId('pickbar').count(), 0)
    assert.deepEqual(errors, [])
    await close()
    // On a phone, with a finger, by country; and picking nothing leaves nothing.
    const phone = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true })
    await phone.page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(phone.page, { meta: { title: 'Borders', aspectRatio: '9:16' }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 4, projection: 'mercator', focusCoords: [2.5, 46.5], zoom: 9 }] })
    await tool(phone.page, 'Edit')
    await phone.page.locator('summary', { hasText: /^Territories/ }).click()
    await button(phone.page, 'New territory').click()
    await phone.page.getByTestId('pickbar').getByRole('button', { name: 'Done' }).click()
    assert.equal((await board(phone.page)).scenes[0].areas.length, 0)
    await tool(phone.page, 'Edit')
    const open1 = phone.page.locator('summary', { hasText: /^Territories/ })
    if (!(await button(phone.page, 'New territory').isVisible())) await open1.click()
    await button(phone.page, 'New territory').click()
    await button(phone.page, 'Whole countries').click()
    await phone.page.touchscreen.tap(...(await stageAt(phone.page, 0.5, 0.5)))
    assert.deepEqual((await board(phone.page)).scenes[0].areas[0].lands, ['France'])
    const bar = await phone.page.getByTestId('pickbar').boundingBox()
    assert.ok(bar.x >= 0 && bar.x + bar.width <= 390, JSON.stringify(bar))
    assert.deepEqual(phone.errors, [])
    await phone.close()
    return 'drawn round, tapped, named and dated'
  },

  // The map tools: a route, a front and a cut drawn on the map; numbers; the atlas; a border file.
  async mapping() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'War', soundEffects: false }, scenes: [{ id: 'm', type: 'map', durationInSeconds: 8, projection: 'mercator', camera: 'still', focusCoords: [10, 48], zoom: 7, pins: [{ label: 'Berlin', coords: [13.4, 52.5] }] }] })
    const map = async () => (await board(page)).scenes[0]
    const openTo = async (name) => { const d = page.locator('details', { has: page.locator('summary', { hasText: name }) }).last(); if (!(await d.evaluate((e) => e.open))) await d.locator('summary').first().click() }
    const at = async (x, y) => { await page.mouse.click(...(await stageAt(page, x, y))); await page.waitForTimeout(80) }
    const draw = async (first, ...points) => { await page.getByText(first).waitFor(); for (const p of points) await at(...p); await at(...points.at(-1)) }
    // A route with a stop; the last point again ends it.
    await openTo(/^Routes/)
    await button(page, 'Draw a route').click()
    await draw('Click where it starts', [0.3, 0.6], [0.45, 0.5], [0.6, 0.6])
    let s = await map()
    assert.deepEqual([s.routes.length, s.routes[0].via.length], [1, 1])
    assert.ok(s.routes[0].from[0] < s.routes[0].via[0][0] && s.routes[0].via[0][1] > s.routes[0].to[1])
    // A front line that moves, with days for dates.
    await openTo(/^Front lines/)
    await button(page, 'Draw a front line').click()
    await draw('Click one end of the front', [0.4, 0.3], [0.42, 0.5], [0.4, 0.7])
    await openTo(/^Front lines/)
    await page.getByRole('textbox', { name: 'Front line 1' }).fill('West')
    await page.getByTestId('front-0').getByLabel('On this date').fill('6 June 1944')
    await button(page, 'It moves: draw it there').click()
    await draw('Click one end of the front', [0.55, 0.3], [0.56, 0.7])
    s = await map()
    assert.deepEqual([s.fronts[0].label, Math.floor(s.fronts[0].year), s.fronts[0].points.length, s.fronts[0].steps.length], ['West', 1944, 3, 1])
    assert.ok(s.fronts[0].steps[0].year > s.fronts[0].year)
    // A line in the sea divides nothing; one through France does, and either half can be held.
    await openTo(/^Territories/)
    await button(page, 'Divide land along a line').click()
    await draw('Click one side of the land', [0.02, 0.4], [0.03, 0.45])
    assert.equal((await map()).cuts.length, 0)
    await openTo(/^Territories/)
    await button(page, 'Divide land along a line').click()
    await draw('Click one side of the land', [0.05, 0.5], [0.7, 0.55])
    assert.equal((await map()).cuts.length, 1)
    await openTo(/^Territories/)
    await button(page, 'New territory').click()
    await page.getByTestId('pickbar').waitFor()
    await at(0.45, 0.45)
    await page.getByTestId('pickbar').getByRole('button', { name: 'Done' }).click()
    await page.getByRole('textbox', { name: 'Territory 1' }).fill('North')
    await page.getByLabel('Where its borders come from').fill('Test atlas')
    await button(page, 'Keep').click()
    s = await map()
    assert.deepEqual([s.areas.length, s.areas[0].source], [1, 'Test atlas'])
    // Out of the atlas, and into its countries.
    await openTo(/^Territories/)
    await page.getByRole('group', { name: 'My atlas' }).getByRole('button', { name: /^North/ }).click()
    assert.equal((await map()).areas.length, 2)
    // Numbers, with a land that is not there named.
    await openTo(/^Numbers on land/)
    await page.getByLabel(/^Paste a table/).fill('France\t38,000\nGermany\t51,000\nAtlantis\t9')
    await page.getByText(/Not on this map: Atlantis/).waitFor()
    await page.getByLabel('Who counted it').fill('A yearbook')
    s = await map()
    assert.deepEqual([s.figures.items.length, s.figures.source], [3, 'A yearbook'])
    // A border file read on this device.
    const ring = (w, s, e, n) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]], f = (FromYear, ToYear, ...r) => ({ type: 'Feature', properties: { Name: 'Test Empire', FromYear, ToYear }, geometry: { type: 'MultiPolygon', coordinates: r } })
    await openTo(/^Territories/)
    await page.getByLabel('Open a border file').setInputFiles({ name: 'old.geojson', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ type: 'FeatureCollection', features: [f(1500, 1600, ring(-10, 35.8, 3.4, 43.6)), f(1601, 1700, ring(-10, 35.8, 3.4, 43.6), ring(6, 36, 19, 47))] })) })
    await page.getByLabel('Find a state').fill('test')
    await page.getByTestId('border-file').getByRole('button', { name: /^Test Empire/ }).click()
    s = await map()
    assert.deepEqual([s.areas[2].label, s.areas[2].year, s.areas[2].steps.length, s.areas[2].source], ['Test Empire', 1500, 1, 'old'])
    // All of it at once, with mountains, still draws, and comes out as a video.
    await setBoard(page, { ...(await board(page)), scenes: [{ ...s, relief: true, water: true, durationInSeconds: 3 }] })
    const { path } = await render(page, 'mapping')
    assert.ok(Number(probe(path)[0].nb_read_packets) >= 80)
    assert.equal(await page.getByText('could not be drawn').count(), 0)
    assert.ok(outside.every((x) => /remotion/.test(x.url)), JSON.stringify(outside))
    assert.deepEqual(errors, [])
    await close()
    return 'route, front, cut, numbers, atlas and border file'
  },

  // A phone that has closed the browser's storage behind the page's back.
  async storage() {
    const { page, errors, close } = await open()
    await page.evaluate(() => {
      const real = IDBDatabase.prototype.transaction, lost = new WeakSet()
      window.__storage = 'fine'
      IDBDatabase.prototype.transaction = function (...a) {
        // "nap": the connections open now are lost, new ones work. "gone": nothing works.
        if (window.__storage === 'nap') { lost.add(this); window.__storage = 'awake' }
        if (window.__storage === 'gone' || lost.has(this)) throw new DOMException('The connection was lost', 'InvalidStateError')
        return real.apply(this, a)
      }
    })
    await page.getByRole('button', { name: /^Blank/ }).click()
    const name = (title) => setBoard(page, { meta: { title }, scenes: [{ id: 't', type: 'title', durationInSeconds: 3, title }] })
    await name('Before the nap'); await page.waitForTimeout(1200)
    await page.evaluate(() => { window.__storage = 'nap' })
    await name('After the nap'); await page.waitForTimeout(1500)
    assert.equal(await page.getByText(/not saving|not working right now/).count(), 0, 'nobody notices a nap')
    // Storage that stays away: a spare copy, and an honest word.
    await page.evaluate(() => { window.__storage = 'gone' })
    await name('Written in the dark')
    await page.getByText(/in a spare copy/).waitFor()
    await page.reload()
    await page.getByRole('button', { name: 'Open Written in the dark' }).click()
    assert.equal((await board(page)).scenes[0].title, 'Written in the dark')
    // And it catches up by itself once storage is back.
    await page.evaluate(() => { const real = IDBDatabase.prototype.transaction; window.__dead = true; IDBDatabase.prototype.transaction = function (...a) { if (window.__dead) throw new DOMException('The connection was lost', 'InvalidStateError'); return real.apply(this, a) } })
    await name('Back again')
    await page.getByText(/in a spare copy/).waitFor()
    await page.evaluate(() => { window.__dead = false })
    await page.getByText('Saved again. Nothing was lost.').waitFor()
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.getByRole('button', { name: 'Open Back again' }).waitFor()
    assert.deepEqual(errors, [])
    await close()
    return 'a nap nobody noticed, a spare copy, and caught up again'
  },
  // A battle: a plan pulled about by hand, one phase at a time.
  async battle() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await setBoard(page, { meta: { title: 'Battle', soundEffects: false }, scenes: [{ id: 'b', type: 'battle', durationInSeconds: 9 }] })
    const it = async () => (await board(page)).scenes[0], unit = async (id) => (await it()).units.find((u) => u.id === id)
    const openTo = async (name) => { const d = page.locator('details', { has: page.locator('summary', { hasText: name }) }).last(); if (!(await d.evaluate((e) => e.open))) await d.locator('summary').first().click() }
    await button(page, 'Round the flank').click()
    let s = await it()
    assert.deepEqual([s.units.length, s.phases.length], [6, 3])
    // At the start, dragging a unit places it; a tap only picks it.
    const phases = page.getByRole('group', { name: 'Phases' }), mount = mountOf(themeOf((await board(page)).meta).world, 1920, 1080)
    // Where a place on the field is, with the camera as it stands in this phase.
    let on = -1
    const spot = async (x, y) => { const b = await it(), [p, q] = onField(viewAt(b, restOf(b, on), mount, 1920, 1080), [x, y]); return stageAt(page, p / 1920, q / 1080) }
    await phases.getByRole('button', { name: 'Start' }).click(); await page.waitForTimeout(150)
    await page.mouse.click(...(await spot(0.38, 0.68)))
    assert.deepEqual([(await unit('u1')).x, (await unit('u1')).y], [0.38, 0.68], 'a tap moves nothing')
    await page.getByTestId('unit').getByRole('textbox', { name: 'Name' }).fill('Old Guard')
    await page.getByLabel('How many').fill('6,500')
    await drag(page, await spot(0.38, 0.68), await spot(0.3, 0.6))
    let u = await unit('u1')
    near(u.x, 0.3, 0.01, 'x'); near(u.y, 0.6, 0.01, 'y')
    assert.deepEqual([u.name, u.men], ['Old Guard', 6500])
    // In the second phase it is a move, and the start stays put.
    await phases.getByRole('button', { name: '2', exact: true }).click(); on = 1; await page.waitForTimeout(150)
    await drag(page, await spot(0.38, 0.5), await spot(0.45, 0.55))
    s = await it(); const m = s.phases[1].moves.find((x) => x.unit === 'u1')
    near(m.x, 0.45, 0.01, 'moved'); assert.equal(m.status, 'fights'); near(s.units[0].x, 0.3, 0.01, 'start kept')
    await page.getByRole('group', { name: 'How it fares' }).getByRole('button', { name: 'Breaks' }).click()
    assert.equal((await it()).phases[1].moves.find((x) => x.unit === 'u1').status, 'breaks')
    // Turned with the grip.
    const grip = await page.getByTestId('turn-unit').boundingBox(), middle = await spot(0.45, 0.55)
    await drag(page, [grip.x + grip.width / 2, grip.y + grip.height / 2], [middle[0] + 90, middle[1]])
    near((await it()).phases[1].moves.find((x) => x.unit === 'u1').angle, 90, 4, 'faces right')
    await button(page, 'All eyes on Old Guard').click()
    assert.ok((await it()).phases[1].focus.includes('u1'))
    // The ground is drawn on the field.
    await openTo(/^The ground/)
    await button(page, 'River').click()
    await page.getByText('Click where it begins').waitFor()
    for (const p of [[0.15, 0.9], [0.18, 0.5], [0.15, 0.3], [0.15, 0.3]]) { await page.mouse.click(...(await spot(...p))); await page.waitForTimeout(80) }
    s = await it()
    assert.deepEqual([s.ground.length, s.ground[0].kind, s.ground[0].points.length], [1, 'river', 3])
    near(s.ground[0].points[1][0], 0.18, 0.01, 'river')
    // The model: its ground and its light, and the plain drawing instead of it.
    await openTo(/^The battle/)
    await page.getByLabel('The ground', { exact: true }).selectOption({ label: 'Snow' })
    await page.getByLabel('The light', { exact: true }).first().selectOption({ label: 'Early morning' })
    await openTo(/^What happens/)
    await page.getByLabel('The light', { exact: true }).last().selectOption({ label: 'Night' })
    s = await it()
    assert.deepEqual([s.look, s.soil, s.light, s.phases[1].light], ['model', 'snow', 'dawn', 'night'])
    await page.getByRole('button', { name: 'Drawing', exact: true }).click()
    assert.equal((await it()).look, 'flat')
    await page.getByRole('button', { name: 'Scale model', exact: true }).click()
    assert.equal((await it()).look, 'model')
    // Added in a phase, a unit arrives in it. A place brings the camera down to it.
    await page.locator('details', { has: page.locator('summary', { hasText: /^Units/ }) }).getByRole('button', { name: 'Guns' }).click()
    assert.ok((await it()).units.at(-1).enters >= 1)
    await openTo(/^Down from the map/)
    await page.getByLabel('Where it was fought').fill('Brussels')
    await page.getByRole('button', { name: /^Brussels/ }).first().click()
    s = await it(); near(s.coords[1], 50.8, 0.3, 'Brussels')
    await page.keyboard.press('Control+z'); assert.equal((await it()).coords, undefined); await page.keyboard.press('Control+Shift+z')
    // The model is slow to draw without a graphics chip: a short piece of it, then all of the drawing.
    const whole = await board(page)
    await setBoard(page, { ...whole, meta: { ...whole.meta, width: 640, height: 360 }, scenes: [{ ...whole.scenes[0], coords: undefined, durationInSeconds: 1, phases: [] }] })
    const model = await render(page, 'model')
    assert.ok(Number(probe(model.path)[0].nb_read_packets) >= 29)
    const snow = colour(model.path, 0.9, 0.45, 0.8, 0.2, 0.06)
    assert.ok(Math.min(...snow) > 110 && Math.max(...snow) - Math.min(...snow) < 70, `snow in the early morning: ${snow}`)
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    await setBoard(page, { ...whole, scenes: whole.scenes.map((x) => ({ ...x, look: 'flat' })) })
    const { path } = await render(page, 'battle')
    assert.ok(Number(probe(path)[0].nb_read_packets) >= 200)
    assert.equal(await page.getByText('could not be drawn').count(), 0)
    assert.ok(outside.every((x) => /remotion/.test(x.url)), JSON.stringify(outside))
    assert.deepEqual(errors, [])
    // The finished ones on the first screen open, say who won and play.
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: 'All episodes' }).click()
    await page.getByRole('button', { name: /^Cannae, 216 BCE/ }).click()
    const b = await it()
    assert.deepEqual([b.type, b.outcome, (await board(page)).scenes.at(-1).type], ['battle', 'Hannibal wins', 'credits'])
    await openTo(/^How it ended/)
    await page.getByLabel('Who won').fill('Carthage wins')
    assert.equal((await it()).outcome, 'Carthage wins')
    assert.deepEqual(errors, [])
    await close()
    return 'placed, moved, turned, broken, a river, down from the map, an example opened'
  },

  // The narrator, with a stand-in for the voice model (a hum as long as the
  // words), which is 90 MB: everything round it is the real thing.
  async narrator() {
    const { page, errors, outside, close } = await open()
    await page.context().route('**/studio-voice/kokoro.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `
      class T { constructor(t, d, dims) { this.data = d; this.dims = dims } }
      export const env = {}
      export const KokoroTTS = { async from_pretrained(id, o) {
        o.progress_callback({ status: 'progress', file: 'onnx', loaded: 9e7, total: 9.2e7 })
        await (await caches.open('transformers-cache')).put('https://huggingface.co/' + id + '/resolve/main/onnx/model_quantized.onnx', new Response('x'))
        return { tokenizer: (s) => ({ input_ids: new T('int64', s, [1, s.length]) }),
          model: async ({ input_ids, style }) => { if (/[{\\[]/.test(input_ids.data)) throw new Error('a mark was left in: ' + input_ids.data); const n = 24000 * (0.4 + input_ids.data.length * 0.06); return { waveform: { data: Float32Array.from({ length: n }, (_, i) => (i < 4000 || i > n - 4000 ? 0 : 0.2 * Math.sin(i / 20))) } } },
          async generate(text, { speed }) { return this.generate_from_ids(this.tokenizer(text).input_ids, { speed }) } }
      } }` }))
    await page.getByRole('button', { name: /^Blank/ }).click()
    const text = ['In 216 BCE, Hannibal met the Romans at Cannae. It was a trap.', 'I say this one myself.', 'Louis XIV built Versailles.']
    await setBoard(page, { meta: { title: 'Read', soundEffects: false }, scenes: text.map((narrationText, i) => ({ id: 's' + i, type: 'title', title: 'One', durationInSeconds: 3, narrationText })) })
    const it = async () => (await board(page)).scenes, all = async () => (await board(page))
    // One is recorded by a person.
    await tool(page, 'Script')
    await page.getByLabel('2. One').focus()
    await page.getByLabel('Upload voice for this scene').setInputFiles(join(dir, 'voice.wav'))
    await page.waitForFunction(() => document.querySelectorAll('#inspector audio').length === 1)
    // Without the voice, asking for it shows how to get it.
    await page.getByLabel('1. One').focus()
    await button(page, 'Read it for me').click()
    const desk = page.getByRole('dialog', { name: 'Narrator' })
    await desk.getByRole('button', { name: 'Hear George' }).click()
    await desk.getByRole('button', { name: 'Stop' }).click()
    await desk.getByRole('radio', { name: /^Michael/ }).click()
    await desk.getByLabel('Mix in a second voice').selectOption('heart')
    await desk.getByText('KAN-ee').waitFor(); await desk.getByText('ver-SIGH').waitFor()
    await desk.getByLabel('Name', { exact: true }).fill('Hannibal'); await desk.getByLabel('Said', { exact: true }).fill('HAN-ih-bul')
    await desk.getByRole('button', { name: 'Add', exact: true }).click()
    await desk.getByRole('button', { name: 'Get the voice' }).click()
    await desk.getByRole('button', { name: 'Hear my script' }).click()
    await desk.getByRole('button', { name: 'Stop' }).waitFor()
    await desk.getByText('1 with your own voice stays as it is').waitFor()
    await desk.getByRole('button', { name: 'Read 2 scenes' }).click()
    await desk.getByRole('button', { name: 'Everything is read' }).waitFor({ timeout: 40000 })
    await desk.getByRole('button', { name: 'Close the narrator' }).click()
    let s = await it()
    const { meta } = await all()
    assert.deepEqual([meta.narrator.voice, meta.narrator.blend, meta.sayAs], ['michael', 'heart', [{ word: 'Hannibal', say: 'HAN-ih-bul' }]])
    assert.deepEqual(s.map((x) => !!x.voiceBy), [true, false, true]); assert.ok(s.every((x) => x.voiceUrl))
    assert.ok(Math.abs(s[0].durationInSeconds - s[0].voiceSeconds) < 0.5 && s[0].speech.length === 2, JSON.stringify(s[0]))
    // Changed words are noticed, and read again on their own.
    await tool(page, 'Script')
    await page.getByLabel('3. One').fill('Louis XIV built Versailles for himself.')
    await page.getByText('have changed since this was read').waitFor()
    const was = s[2].voiceUrl
    await page.getByRole('button', { name: 'Read it again' }).click()
    await page.getByText('have changed since this was read').waitFor({ state: 'detached', timeout: 20000 })
    s = await it(); assert.notEqual(s[2].voiceUrl, was)
    const { path } = await render(page, 'narrator')
    assert.ok(loudness(path, 0.3, 2) > -32, `${loudness(path, 0.3, 2)} dB`)
    assert.ok(outside.every((x) => /remotion/.test(x.url)), JSON.stringify(outside))
    assert.deepEqual(errors, [])
    await close()
    return 'chosen, mixed, taught a name, read two of three, noticed a change, exported'
  },

  // A document read line by line, a look from a picture.
  async tools() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    // The document: a picture, then a box dragged round a line.
    await setBoard(page, { meta: { title: 'Doc', soundEffects: false }, scenes: [{ id: 'd', type: 'document', durationInSeconds: 4, caption: 'The deed' }] })
    await page.getByLabel('Upload clip or picture').setInputFiles(join(dir, 'square.png'))
    await button(page, 'Mark a line').click()
    const paper = await page.getByTestId('page').boundingBox()
    near(paper.width / paper.height, 4 / 3, 0.02, 'the page keeps its shape')
    await drag(page, [paper.x + paper.width * 0.2, paper.y + paper.height * 0.3], [paper.x + paper.width * 0.8, paper.y + paper.height * 0.4])
    await button(page, 'Mark it').click()
    await page.getByLabel('Line 1, as written').fill('all goods *shall pay*')
    await page.getByLabel('In plain English').fill('You owe tax.')
    let s = (await board(page)).scenes[0]
    near(s.spots[0].x, 0.2, 0.01, 'x'); near(s.spots[0].w, 0.6, 0.01, 'w'); near(s.spots[0].h, 0.1, 0.01, 'h')
    assert.equal(s.spots[0].plain, 'You owe tax.')
    assert.ok(s.durationInSeconds >= 5)
    // Its colours become the look of the whole video.
    await tool(page, 'Style')
    await page.getByRole('group', { name: 'Pictures in this episode' }).getByRole('button').first().click()
    await page.getByText(/wears this picture/).waitFor()
    const { own } = (await board(page)).meta
    const [r, g] = [1, 3].map((i) => parseInt(own.accent.slice(i, i + 2), 16))
    assert.ok(r > g + 80, `the red of the picture leads: ${own.accent}`)
    // The author steps in where the words are not, and faces the middle.
    await setBoard(page, { meta: { title: 'Me', soundEffects: false, transition: 'cut' }, scenes: [{ id: 't', type: 'title', durationInSeconds: 4, title: 'They traded rice that didn’t exist' }] })
    await page.waitForTimeout(600); await tool(page, 'Add')
    const me = button(page, 'Add yourself: pointing'); if (!(await me.isVisible())) await page.locator('summary', { hasText: /^You$/ }).click()
    await me.click(); s = (await board(page)).scenes[0]
    const [host] = s.layers; assert.equal(host.kind, 'host'); assert.equal(host.pose, 'point'); assert.ok(host.x - host.w / 2 >= 0 && host.x + host.w / 2 <= 1)
    const hidden = await page.evaluate(([l, r]) => { const f = document.querySelector('[data-testid=stage]').parentElement.querySelector('.__remotion-player'), all = f.getBoundingClientRect(), walk = document.createTreeWalker(f, NodeFilter.SHOW_TEXT), range = document.createRange(); let over = 0; for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/traded|rice|exist/i.test(n.textContent)) { range.selectNodeContents(n); for (const b of range.getClientRects()) if ((b.right - all.left) / all.width > l && (b.left - all.left) / all.width < r && (b.bottom - all.top) / all.height > 0.62) over++ } return over }, [host.x - host.w * 0.3, host.x + host.w * 0.3])
    assert.equal(hidden, 0, 'the title can be read'); assert.equal(host.flip, host.x > 0.5)
    assert.deepEqual(errors, [])
    await close()
    return `a marked line, a look led by ${own.accent}, and the author standing clear of the title`
  },

  // One story: a poster, slides with notes, and a vertical short.
  async formats() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^See a finished one/ }).click()
    const long = await board(page)
    await button(page, 'Export').click()
    const poster = await save(page, /^Poster/, 'poster')
    const [img] = probe(poster)
    assert.deepEqual([img.width, img.height], [1600, 2400])
    const deck = await save(page, /^Slides/, 'slides')
    const files = execFileSync('unzip', ['-Z1', deck]).toString().split('\n')
    assert.equal(files.filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length, long.scenes.length)
    assert.equal(files.filter((f) => /^ppt\/media\/.*\.jpe?g$/.test(f)).length, long.scenes.length)
    const said = long.scenes.findIndex((s) => s.narrationText.length > 20)
    const notes = execFileSync('unzip', ['-p', deck, `ppt/notesSlides/notesSlide${said + 1}.xml`]).toString()
    assert.ok(notes.includes(long.scenes[said].narrationText.split(/[^A-Za-z ]/)[0]), 'the script is in the notes')
    await page.getByRole('button', { name: /^Vertical short/ }).click()
    const cut = page.getByRole('dialog', { name: 'Vertical short' })
    const on = await cut.locator('[aria-pressed=true]').count()
    assert.ok(on >= 2 && on < long.scenes.length)
    await cut.locator('[aria-pressed=true]').last().click()
    await cut.getByRole('button', { name: 'Make the short' }).click()
    await page.getByRole('dialog', { name: 'Export' }).waitFor({ state: 'hidden' })
    const short = await board(page)
    assert.equal(short.meta.aspectRatio, '9:16')
    assert.equal(short.scenes.length, on - 1)
    await page.getByRole('button', { name: /All episodes|Home|Your episodes/ }).first().click()
    await page.getByRole('button', { name: `Open ${long.meta.title}`, exact: true }).waitFor()
    await page.getByRole('button', { name: `Open ${long.meta.title} (short)`, exact: true }).waitFor()
    assert.deepEqual(errors, [])
    await close()
    return `a poster, ${long.scenes.length} slides with notes, a ${on - 1}-scene short`
  },

  // The four-minute example: opened from Home with its voice, ready to be cut and changed.
  async opium() {
    const { page, errors, close } = await open()
    await page.getByRole('button', { name: /^The Opium Wars/ }).click()
    const sb = await board(page), long = sb.scenes.filter((s) => s.audience !== 'class').reduce((n, s) => n + s.durationInSeconds, 0)
    assert.ok(long > 230 && long < 255 && sb.scenes.length === 22, `${long} s, ${sb.scenes.length} scenes`)
    for (const s of sb.scenes.filter((x) => x.voiceUrl)) assert.equal((await page.request.get(new URL(s.voiceUrl, page.url()).href)).status(), 200, s.voiceUrl)
    sb.scenes = [sb.scenes[0], sb.scenes.at(-1)]
    await setBoard(page, sb)
    const { path } = await render(page, 'opium')
    assert.ok(loudness(path, 0.2, 2.8) > loudness(path, 6, 9) + 3, 'the narrator is heard over the music')
    assert.deepEqual(errors, [])
    await close()
    return `${Math.round(long)} s, read aloud`
  },

  async demo() {
    const { page, errors, outside, close } = await open({ width: 1280, height: 800 })
    await page.getByRole('button', { name: /^See a finished one/ }).click()
    const sb = await board(page)
    for (const s of sb.scenes) s.durationInSeconds = 1.5
    Object.assign(sb.meta, { aspectRatio: '9:16', width: 1080, height: 1920, soundEffects: false, score: 'none' })
    await setBoard(page, sb)
    const { path, seconds } = await render(page, 'portrait')
    const [video, ...rest] = probe(path)
    assert.deepEqual([video.width, video.height, video.r_frame_rate, Number(video.nb_read_packets)], [720, 1280, '30/1', sb.scenes.length * 45])
    assert.equal(rest.length, 0) // no sound was wanted, so there is no silent track
    const png = readFileSync(await save(page, /^Thumbnail/, 'thumb'))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920])
    const subs = readFileSync(await save(page, /^Subtitles SRT/, 'subs'), 'utf8')
    assert.match(subs, /00:00:01,500 --> /)
    await page.waitForTimeout(800)
    // Only the documented usage ping may leave, and it carries no episode content.
    for (const o of outside) {
      assert.match(o.url, /^https:\/\/www\.remotion\.pro\/api\/track\//)
      assert.ok(!/rice|osaka/i.test(o.body ?? ''))
    }
    assert.deepEqual(errors, [])
    await close()
    return `portrait demo: ${video.codec_name}, ${video.nb_read_packets} frames in ${seconds.toFixed(0)} s, thumbnail, subtitles, ${outside.length} usage ping`
  },

  // An unsupported browser is told so; small screens still work.
  async cutouts() {
    const { page, errors, outside, close } = await open()
    await page.getByRole('button', { name: /^Blank/ }).click()
    await page.getByTestId('stage').waitFor()
    // Two ready-made cut-outs: the second is popped, and asked again it changes colour.
    await button(page, 'Add Andrew Jackson').first().click()
    await button(page, 'Money').click()
    await page.getByRole('button', { name: /^Add / }).filter({ has: page.locator('img[src*="/pack/t/"]') }).first().click()
    await button(page, 'Pop it').first().click()
    let layers = (await board(page)).scenes[0].layers
    assert.deepEqual(layers.map((l) => [l.kind, l.halo, l.sparks]), [['image', 'none', false], ['image', 'gold', true]])
    assert.equal(layers[1].enter, 'pop')
    await button(page, 'Another colour').click()
    assert.equal((await board(page)).scenes[0].layers[1].halo, 'red')
    await button(page, 'No circle').click()
    assert.deepEqual((await board(page)).scenes[0].layers.map((l) => l.halo), ['none', 'none'])
    // The museum search happens here; only pictures are asked for, never the words.
    await tool(page, 'Media')
    await page.getByLabel('Search the Smithsonian').fill('nicholas biddle')
    await button(page, 'Search').click()
    await page.getByRole('button', { name: /^Use Nicholas Biddle/ }).first().waitFor()
    assert.ok(outside.every((o) => /^https:\/\/ids\.si\.edu\/ids\/deliveryService\?id=[\w.-]+&max=\d+$/.test(o.url)), JSON.stringify(outside[0]))
    await page.getByRole('button', { name: /^Use Nicholas Biddle/ }).first().click()
    await button(page, 'Cut someone out').waitFor()
    await page.waitForFunction(() => document.querySelector('#inspector')?.textContent.includes('Cut someone out'))
    await page.waitForTimeout(400)
    const before = (await board(page)).scenes[0].layers.at(-1)
    // A loose loop round the red square, with the mouse. It tightens by itself.
    await button(page, 'Cut someone out').click()
    const box = await page.getByTestId('scissors').boundingBox()
    const at = (x, y) => [box.x + box.width * x, box.y + box.height * y]
    const corners = [[0.24, 0.14], [0.76, 0.16], [0.75, 0.86], [0.25, 0.85], [0.24, 0.15]]
    await page.mouse.move(...at(...corners[0]))
    await page.mouse.down()
    for (const c of corners.slice(1)) await page.mouse.move(...at(...c), { steps: 8 })
    await page.mouse.up()
    await page.getByText('Missed a bit?').waitFor()
    // Take away a corner, and undo that.
    await button(page, 'Take away').click()
    await drag(page, at(0.32, 0.26), at(0.4, 0.3))
    await button(page, 'Step back').click()
    await page.getByText('Missed a bit?').waitFor()
    await button(page, 'Cut it out').click()
    await page.getByText('Cut out. Now press Pop it.').waitFor()
    const after = (await board(page)).scenes[0].layers.at(-1)
    assert.ok(after.originalUrl === before.mediaUrl && after.mediaUrl !== before.mediaUrl)
    near(after.aspect, 1, 0.05, 'the square came out square')
    near(after.w / before.w, 0.41, 0.03, 'and the size it was')
    near(after.x, before.x, 0.01, 'where it was')
    // Undone in one step.
    await button(page, 'Undo').click()
    assert.equal((await board(page)).scenes[0].layers.at(-1).mediaUrl, before.mediaUrl)
    await button(page, 'Redo').click()
    // Everything used is credited by itself.
    await button(page, 'Export').click()
    const credits = readFileSync(await save(page, /^Credits/, 'cut-credits'), 'utf8')
    assert.match(credits, /Andrew Jackson/)
    assert.match(credits, /Nicholas Biddle.*Smithsonian, CC0/)
    const { path } = await render(page, 'cutouts')
    assert.equal(probe(path)[0].codec_type, 'video')
    assert.deepEqual(errors, [])
    await close()
    return 'pack, Pop it, museum search, scissors with touch-up, credits'
  },

  async phone() {
    const { page, errors, close } = await open({ width: 390, height: 664 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
    const fits = async (where) => {
      const by = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])
      assert.ok(by[0] <= 0 && (where === 'home' || by[1] <= 0), `${where} scrolls: ${by}`)
    }
    const small = () => page.evaluate(() => [...document.querySelectorAll('header button, nav button, aside button, [data-strip] ~ button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 36 }).map((e) => e.getAttribute('aria-label') ?? e.textContent))
    await fits('home')
    await button(page, 'I have a script').click()
    await page.getByLabel('Your script').fill('Why is the president who hated paper money on the twenty-dollar bill?\n\nIn 1832, the most powerful bank in America sat in Philadelphia.\n\nThe boss of the bank fought back by handing out loans to powerful friends.')
    await button(page, 'Make my storyboard').tap()
    await page.getByTestId('stage').waitFor()
    // The video and the timeline are both on the screen, and nothing scrolls.
    await fits('the editor')
    const stage = await page.getByTestId('stage').boundingBox()
    assert.ok(stage.height > 280 && stage.height > stage.width * 1.7, `a tall video, large: ${JSON.stringify(stage)}`)
    const tap = (name) => page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name }).tap()
    for (const name of ['Edit', 'Add', 'Script', 'Media', 'Style', 'Sound', 'Coach']) {
      await tap(name)
      await fits(name)
      const panel = await page.getByRole('complementary').boundingBox(), video = await page.getByTestId('stage').boundingBox()
      assert.ok(video.y + video.height <= panel.y + 1, `${name} covers the video`)
      assert.deepEqual(await small(), [], `${name} has buttons too small for a thumb`)
      await button(page, 'Done').tap()
    }
    // Adding something puts the panel away, and its actions are under the video.
    await tap('Add')
    await button(page, 'Add Andrew Jackson').first().tap()
    await page.getByRole('complementary').waitFor({ state: 'detached' })
    await button(page, 'Pop it').tap()
    await page.waitForTimeout(300)
    let l = (await board(page)).scenes[0].layers[0]
    assert.deepEqual([l.halo, l.sparks], ['gold', true])
    assert.ok(l.y > 0.5, 'clear of the title')
    await button(page, 'Done').tap()
    await button(page, 'Pause').tap().catch(() => {})
    // Two fingers make it larger.
    const cdp = await page.context().newCDPSession(page)
    const s = await page.getByTestId('stage').boundingBox()
    const fingers = (type, gap) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: gap ? [{ x: s.x + s.width * l.x - gap, y: s.y + s.height * l.y, id: 1 }, { x: s.x + s.width * l.x + gap, y: s.y + s.height * l.y, id: 2 }] : [] })
    await fingers('touchStart', 20)
    for (let g = 22; g <= 26; g++) await fingers('touchMove', g)
    await fingers('touchEnd')
    await page.waitForTimeout(200)
    const big = (await board(page)).scenes[0].layers[0]
    near(big.w / l.w, 1.3, 0.05, 'pinched larger')
    near(big.x, l.x, 0.02, 'still in place')
    await button(page, 'Done').tap()
    // Publishing is one tap away, plays there, and its button never leaves the screen.
    await button(page, 'Publish').tap(); await page.getByRole('heading', { name: 'Ready to go out?' }).waitFor()
    await page.getByRole('button', { name: /^Play the/ }).last().tap(); await page.waitForTimeout(700); await page.getByRole('button', { name: /^Pause the/ }).tap()
    await page.getByRole('heading', { name: 'Ready to go out?' }).evaluate((x) => x.scrollIntoView({ block: 'start' })); await page.waitForTimeout(300)
    const go = await page.getByRole('button', { name: /^(Send to|Pick a place)/ }).boundingBox(); assert.ok(go.y > 0 && go.y + go.height <= page.viewportSize().height, JSON.stringify(go))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'publishing fits across'); await button(page, 'Back to the film').tap(); await page.getByTestId('stage').waitFor()
    // Turned on its side, everything still fits.
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForTimeout(300)
    await fits('sideways')
    assert.ok((await page.getByTestId('stage').boundingBox()).height > 90)
    assert.deepEqual(errors, [])
    await close()
    return 'video always in view, thumb-sized controls, panel steps aside, pinch, publishing, sideways'
  },

  async limits() {
    const { page, errors, close } = await open({ width: 390, height: 800 })
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok((await over()) <= 0, 'home scrolls sideways')
    await page.evaluate(() => { delete window.VideoEncoder })
    await page.getByRole('button', { name: /^See a finished one/ }).click()
    await page.getByTestId('stage').waitFor()
    for (const [width, height] of [[390, 800], [820, 1100], [1024, 700], [1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(250)
      assert.ok((await over()) <= 0, `scrolls sideways at ${width}`)
      if (width >= 1024) assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `the page scrolls at ${width}x${height}`)
    }
    await button(page, 'Export').click()
    await page.getByText('This browser cannot export video.').waitFor()
    assert.ok(await page.getByRole('button', { name: /^Render/ }).isDisabled())
    assert.deepEqual(errors, [])
    await close()
    return 'fits five sizes; says so when the browser cannot export'
  },
}

const names = Object.keys(tests).filter((n) => !only || only.includes(n))
let failed = 0
// Two at a time: exports are heavy, and starving them only makes them slower.
const queue = [...names]
await Promise.all([0, 1].map(async () => {
  for (let n = queue.shift(); n; n = queue.shift()) {
    try {
      console.log(`ok   ${n}: ${await tests[n]()}`)
    } catch (e) {
      failed++
      await lastPage?.screenshot({ path: join(dir, `fail-${n}.png`) }).catch(() => {})
      console.log(`FAIL ${n}: ${String(e.stack ?? e).slice(0, 900)}`)
    }
  }
}))
await browser.close()
if (!process.env.KEEP && !process.argv[3]) rmSync(dir, { recursive: true, force: true })
console.log(`${names.length - failed}/${names.length} passed`)
process.exit(failed ? 1 : 0)
