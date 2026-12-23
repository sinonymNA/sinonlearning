// Real films made in a real browser, then taken apart: every economics film,
// in full or two scenes of it, wide and tall, with and without sound. Each file
// is decoded, sought in, and compared with what the editor shows.
// node scripts/econ-exports.mjs <server>/studio <outDir> [name,name]     (needs ffmpeg and ImageMagick)
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { films } from '../src/studio/econ/films.ts'

const url = process.argv[2] || 'http://localhost:3000/studio', dir = process.argv[3] || '/tmp/econ-exports', only = process.argv[4]?.split(',')
mkdirSync(dir, { recursive: true })
const sh = (cmd, ...args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
const jobs = [
  { name: 'burger-wide', id: 'burger' }, { name: 'car-wide', id: 'car' }, { name: 'burger-tall', id: 'burger', tall: true }, { name: 'payday-sound', id: 'payday', keep: 2, sound: true },
  ...['sneaker', 'basket', 'income', 'saving', 'product', 'history'].map((id) => ({ name: `${id}-part`, id, keep: id === 'product' ? 4 : 3 })),
]
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }), log = []
let failed = 0
for (const job of jobs) {
  if (only && !only.includes(job.name)) continue
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage()
  page.setDefaultTimeout(20000)
  try {
    await page.addInitScript(() => localStorage.setItem('studio:economics', '1'))
    await page.goto(url + '/economics')
    await page.getByRole('button', { name: `New film from ${films.find((f) => f.id === job.id).name}` }).click()
    await page.getByTestId('stage').waitFor()
    const nav = page.getByRole('navigation', { name: 'Tools' }), scenes = page.getByRole('list', { name: 'Scenes' })
    if (job.tall) { await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Style' }).click(); await page.getByRole('button', { name: 'Tall 9:16', exact: true }).click() }
    if (job.keep) for (let n = await scenes.getByRole('listitem').count(); n > job.keep; n--) { await scenes.getByRole('button').nth(n - 1).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150); await page.keyboard.press('Delete'); await page.waitForTimeout(150) }
    if (job.sound) {
      sh('ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', join(dir, 'tone.wav'))
      await nav.getByRole('button', { name: 'Sound' }).click()
      await page.locator('summary', { hasText: 'Your own sounds' }).click()
      await page.getByLabel('Add a sound here').setInputFiles(join(dir, 'tone.wav'))
      await page.getByRole('button', { name: /^Sound: tone/ }).waitFor()
    }
    await nav.getByRole('button', { name: 'Code' }).click(); await page.waitForTimeout(600)
    const sb = JSON.parse(await page.getByLabel('Storyboard JSON').inputValue()), { width, height, fps } = sb.meta, frames = sb.scenes.reduce((n, s) => n + Math.max(1, Math.round(s.durationInSeconds * fps)), 0)
    // What the editor shows at three moments, one of them on the way between two scenes.
    const cut = Math.round((sb.scenes[0].durationInSeconds + 0.4) * fps), at = [Math.round(frames * 0.31), cut, frames - 2]
    await page.keyboard.press('Escape'); await page.getByTestId('stage').focus()
    const shown = []
    for (const f of at) {
      await page.evaluate(async (f) => { const press = (key, shiftKey) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true })); press('Home'); const rest = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await rest(); for (let i = 0; i < Math.floor(f / 30); i++) { press('ArrowRight', true); await rest() } for (let i = 0; i < f % 30; i++) { press('ArrowRight'); await rest() } }, f)
      await page.waitForTimeout(400)
      const path = join(dir, `${job.name}-${f}-editor.png`); await page.getByTestId('stage').screenshot({ path, scale: 'css' }); shown.push(path)
    }
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const start = Date.now(), wait = page.waitForEvent('download', { timeout: 900000 })
    await page.getByRole('button', { name: 'Render MP4' }).click()
    const path = join(dir, `${job.name}.mp4`); await (await wait).saveAs(path)
    const took = (Date.now() - start) / 1000
    // ---- Taken apart
    const p = JSON.parse(sh('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', path)), v = p.streams.find((s) => s.codec_type === 'video'), a = p.streams.find((s) => s.codec_type === 'audio')
    assert.deepEqual([v.width, v.height, v.codec_name, Number(v.nb_read_frames)], [width, height, 'h264', frames])
    assert.ok(Math.abs(Number(p.format.duration) - frames / fps) < 0.2, `lasts ${p.format.duration}`)
    if (job.sound) { assert.ok(a, 'has sound'); const loud = /max_volume: (-?[\d.]+)/.exec(sh('sh', '-c', `ffmpeg -hide_banner -ss 1 -t 2 -i '${path}' -af volumedetect -vn -f null - 2>&1`).toString()); assert.ok(Number(loud[1]) > -20, `heard at ${loud[1]} dB`) }
    const far = []
    for (const [i, f] of at.entries()) {
      const got = join(dir, `${job.name}-${f}-file.png`), size = sh('identify', '-format', '%wx%h!', shown[i]).toString()
      sh('ffmpeg', '-y', '-loglevel', 'error', '-ss', String((f - 0.25) / fps), '-i', path, '-frames:v', '1', got)
      let out = ''; try { sh('sh', '-c', `convert '${got}' -resize '${size}' -blur 0x2 '${got}.a.png'; convert '${shown[i]}' -alpha off -blur 0x2 '${got}.b.png'`); execFileSync('compare', ['-metric', 'RMSE', `${got}.a.png`, `${got}.b.png`, 'null:'], { stdio: 'pipe' }); out = '(0)' } catch (e) { out = String(e.stderr) }
      sh('rm', '-f', `${got}.a.png`, `${got}.b.png`)
      far.push(Number(/\(([\d.e-]+)\)/.exec(out)?.[1] ?? 1))
    }
    assert.ok(Math.max(...far) < 0.025, `the file and the editor differ (a frame two seconds off is 0.04 or more): ${far.map((x) => x.toFixed(3))}`)
    log.push({ name: job.name, path, width, height, seconds: frames / fps, sound: !!a, bytes: Number(p.format.size), took, differs: far })
    console.log(`ok   ${job.name}: ${width}x${height}, ${(frames / fps).toFixed(1)} s, ${a ? 'sound' : 'silent'}, ${(p.format.size / 1e6).toFixed(1)} MB, made in ${took.toFixed(0)} s; three frames match the editor (${far.map((x) => x.toFixed(3)).join(', ')})`)
  } catch (e) { failed++; console.log(`FAIL ${job.name}: ${e.message.slice(0, 500)}`) }
  await page.context().close()
}
await browser.close()
writeFileSync(join(dir, 'exports.json'), JSON.stringify(log, null, 1))
process.exit(failed ? 1 : 0)
