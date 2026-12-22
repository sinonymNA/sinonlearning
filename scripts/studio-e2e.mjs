// Story Studio in a real browser: editing, JSON sync, uploads, reload, playback
// speed and real MP4 exports checked with ffprobe/ffmpeg (both must be installed).
// node scripts/studio-e2e.mjs [url] [outDir]     KEEP=1 leaves the exported files.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] || 'http://localhost:3000/studio'
const dir = process.argv[3] || mkdtempSync(join(tmpdir(), 'studio-'))
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a])
ff('-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=24:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', join(dir, 'clip.mp4'))
ff('-f', 'lavfi', '-i', 'sine=frequency=880:duration=3', join(dir, 'voice.wav'))
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-of', 'json', f])).streams

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
// Any request that leaves this server is recorded: nothing but Remotion's usage ping may.
async function open(viewport) {
  const context = await browser.newContext({ viewport, acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = [], outside = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin, (route) => {
    outside.push({ url: route.request().url(), body: route.request().postData() })
    return route.fulfill({ json: { success: true, billable: false, classification: 'development' } })
  })
  await page.goto(url)
  await page.locator('.__remotion-player').waitFor()
  return { page, errors, outside, close: () => context.close() }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })

async function render(page, name) {
  await page.getByLabel('Export size').selectOption({ index: 1 }) // the faster size
  const start = Date.now()
  const wait = page.waitForEvent('download', { timeout: 170000 })
  await page.getByRole('button', { name: /^Render (MP4|WebM)$/ }).click()
  await page.getByRole('progressbar', { name: 'Render progress' }).waitFor()
  const failed = page.getByText('The render stopped').waitFor({ timeout: 170000 }).then(async () => {
    throw new Error(await page.getByText('The render stopped').innerText())
  })
  failed.catch(() => {})
  const file = await Promise.race([wait, failed])
  const path = join(dir, name + file.suggestedFilename().slice(file.suggestedFilename().lastIndexOf('.')))
  await file.saveAs(path)
  return { path, seconds: (Date.now() - start) / 1000 }
}

async function editing() {
  const { page, errors, outside, close } = await open({ width: 1440, height: 810 })
  const json = page.getByLabel('Storyboard JSON')
  const read = async () => JSON.parse(await json.inputValue())

  // Scene form → JSON.
  await page.getByRole('list', { name: 'Scenes' }).getByRole('button', { name: 'Osaka, 1730' }).click()
  await page.getByLabel('Headline').fill('Dojima')
  await page.getByLabel('Zoom').fill('')      // half-typed numbers never reach the storyboard
  await page.getByRole('tab', { name: 'JSON' }).click()
  let sb = await read()
  assert.equal(sb.scenes[0].headline, 'Dojima')
  assert.equal(sb.scenes[0].zoom, 14)
  await page.locator('.__remotion-player').getByText('Dojima', { exact: true }).waitFor()

  // JSON → preview, with errors kept away from the preview.
  sb.scenes[0].headline = 'From JSON'
  await json.fill('Sure!\n```json\n' + JSON.stringify(sb) + '\n```')
  await page.locator('.__remotion-player').getByText('From JSON').waitFor()
  await json.fill('{"scenes": [')
  await page.getByRole('alert').getByText('Not valid JSON').waitFor()
  await page.locator('.__remotion-player').getByText('From JSON').waitFor()
  await json.fill(JSON.stringify(sb))

  // Add, move, delete, undo.
  await page.getByRole('tab', { name: 'Scenes' }).click()
  await button(page, 'Data callout').click()
  await page.getByLabel('Chart points').fill('1, 5, 3,')
  await button(page, 'Move scene 4 up').click()
  await button(page, 'Delete scene 1').click()
  await page.getByRole('tab', { name: 'JSON' }).click()
  sb = await read()
  assert.deepEqual(sb.scenes.map((s) => s.type), ['framedClip', 'dataCallout', 'dataCallout'])
  assert.deepEqual(sb.scenes[1].chartPoints, [1, 5, 3])
  await button(page, 'Undo').click()
  assert.equal((await read()).scenes.length, 4)

  // Export and import the file; the saved copy survives a reload.
  const wait = page.waitForEvent('download')
  await button(page, 'Export JSON').click()
  const saved = join(dir, 'episode.json')
  await (await wait).saveAs(saved)
  assert.equal(JSON.parse(readFileSync(saved, 'utf8')).scenes.length, 4)
  await page.getByRole('tab', { name: 'Scenes' }).click()
  await button(page, 'Load the demo episode').click()
  await page.getByLabel('Import JSON').setInputFiles(saved)
  await page.getByText('Imported episode.json.').waitFor()
  await page.waitForTimeout(500)
  await page.reload()
  await page.getByRole('list', { name: 'Scenes' }).getByRole('button', { name: 'From JSON' }).waitFor()

  // The page itself never scrolls sideways, at laptop and phone width.
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(200)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(over <= 0, `scrolls sideways by ${over}px at ${width}`)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  await close()
  return 'editing, JSON sync, undo, import/export and reload'
}

async function exportDemo() {
  const { page, errors, outside, close } = await open({ width: 1280, height: 800 })
  await button(page, 'Switch to 9:16').click()
  await page.getByRole('tab', { name: 'JSON' }).click()
  const json = page.getByLabel('Storyboard JSON')
  const sb = JSON.parse(await json.inputValue())
  for (const s of sb.scenes) s.durationInSeconds = 2
  await json.fill(JSON.stringify(sb))
  const { path, seconds } = await render(page, 'portrait')
  const [video, ...rest] = probe(path)
  assert.deepEqual([video.width, video.height, video.r_frame_rate, Number(video.nb_read_packets)], [720, 1280, '30/1', 180])
  assert.equal(rest.length, 0) // no sound was added, so there is no silent track
  await page.waitForTimeout(1500)
  // Only the documented usage ping may leave, and it carries no episode content.
  for (const o of outside) {
    assert.match(o.url, /^https:\/\/www\.remotion\.pro\/api\/track\//)
    assert.ok(!/rice|osaka/i.test(o.body ?? ''))
  }
  assert.deepEqual(errors, [])
  await close()
  return `portrait export: ${video.codec_name}, 180 frames in ${seconds.toFixed(0)} s, ${outside.length} usage ping`
}

async function exportMedia() {
  const { page, errors, close } = await open({ width: 1280, height: 800 })
  const add = async (n) => page.getByRole('list', { name: 'Scenes' }).getByRole('button', { expanded: false }).nth(n).click()
  await page.getByLabel('Upload voiceover').setInputFiles(join(dir, 'voice.wav'))
  await page.getByText('Voiceover 0:03').waitFor()
  await button(page, 'Delete scene 3').click()
  await button(page, 'Delete scene 1').click()
  await add(0)
  await page.getByLabel('Upload clip or image').setInputFiles(join(dir, 'clip.mp4'))
  await page.getByLabel('Frame').selectOption('vintageTV')
  await page.getByLabel('Duration (seconds)').fill('4') // longer than the 3 s clip: it loops
  await page.getByLabel('Mute clip audio').uncheck()
  const { path, seconds } = await render(page, 'landscape')
  const streams = probe(path)
  const video = streams.find((s) => s.codec_type === 'video'), audio = streams.find((s) => s.codec_type === 'audio')
  assert.deepEqual([video.width, video.height, Number(video.nb_read_packets)], [1280, 720, 120])
  assert.ok(audio, 'the voiceover and clip sound are in the file')
  const volume = execFileSync('sh', ['-c', `ffmpeg -i "${path}" -af volumedetect -vn -f null - 2>&1`]).toString()
  assert.ok(Number(/mean_volume: (-?[\d.]+)/.exec(volume)[1]) > -40, 'the sound is audible')
  // The clip moves: two moments of the video differ.
  const grab = (t) => execFileSync('ffmpeg', ['-loglevel', 'error', '-ss', String(t), '-i', path, '-frames:v', '1', '-vf', 'crop=400:300:300:150,scale=40:30', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
  const a = grab(1), b = grab(2)
  assert.ok(a.reduce((n, x, i) => n + Math.abs(x - b[i]), 0) / a.length > 2, 'the clip plays in the export')
  // A saved upload cannot come back after a reload; the page says so.
  await page.waitForTimeout(500)
  page.on('dialog', (d) => d.accept())
  await page.reload()
  await page.getByText('Upload voice.wav again').or(page.getByText('voice.wav again')).first().waitFor()
  await page.getByText('has no clip yet').waitFor()
  assert.deepEqual(errors, [])
  await close()
  return `clip and voiceover export: ${video.codec_name} + ${audio.codec_name}, 120 frames in ${seconds.toFixed(0)} s`
}

async function unsupported() {
  const context = await browser.newContext()
  await context.addInitScript(() => { delete globalThis.VideoEncoder; delete globalThis.AudioEncoder })
  const page = await context.newPage()
  await page.goto(url)
  await page.getByRole('alert').getByText('This browser cannot export video.').waitFor({ timeout: 30000 })
  assert.ok(await page.getByRole('button', { name: /^Render/ }).isDisabled())
  await context.close()
  return 'clear notice without WebCodecs'
}

try {
  const results = await Promise.allSettled([editing(), exportDemo(), exportMedia(), unsupported()])
  for (const r of results) console.log(r.status === 'fulfilled' ? 'ok   ' + r.value : 'FAIL ' + (r.reason?.stack ?? r.reason))
  if (results.some((r) => r.status === 'rejected')) process.exitCode = 1
} finally {
  await browser.close()
  if (process.env.KEEP) console.log('files in', dir)
  else if (!process.argv[3]) rmSync(dir, { recursive: true, force: true })
}
