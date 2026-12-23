// A contact sheet of an economics film, taken from the studio's own player.
// node scripts/econ-shots.mjs <dev>/studio <film> <out.png> [--tall] [--at 1,2.5] [--theme paper] [--set price=12] [--width 480] [--cols 4] [--keep]
// Without --at: three moments of every scene, the middle one in mid-change. Needs ImageMagick.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { made } from './econ-films.mjs'
import { setNumber } from '../src/studio/econ/model.ts'
import { withAspect } from '../src/studio/schema.ts'
import { withLook } from '../src/studio/actions.ts'
const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(`--${k}`); return i < 0 ? undefined : args.splice(i, 2)[1] }, flag = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 && !!args.splice(i, 1) }
const times = take('at'), theme = take('theme'), set = take('set'), width = Number(take('width') ?? 0), cols = take('cols'), tall = flag('tall'), [url, id, out] = args
const sb = withAspect(made(id), tall ? '9:16' : '16:9')
if (theme) Object.assign(sb, withLook(sb, theme))
for (const s of set?.split(',') ?? []) { const [k, v] = s.split('='); sb.econ = setNumber(sb.econ, k, v === '-' ? null : Number(v)) }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 1600, height: tall ? 1250 : 1100 } })
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log('console', m.text().slice(0, 300)))
await page.goto(url)
await page.getByRole('button', { name: /^See a finished one/ }).click()
await page.getByRole('button', { name: 'Code', exact: true }).click()
await page.getByLabel('Storyboard JSON').fill(JSON.stringify(sb))
await page.waitForTimeout(1200)
let from = 0
const list = times ? times.split(',').map(Number) : sb.scenes.flatMap((s) => { const l = (id.startsWith('presets:') ? [0.97] : [0.22, 0.55, 0.97]).map((k) => from + s.durationInSeconds * k); from += s.durationInSeconds; return l })
const dir = mkdtempSync(join(tmpdir(), 'econ-')), shots = []
for (const t of list) {
  await page.evaluate((f) => window.__studioPlayer.current.seekTo(f), Math.round(t * sb.meta.fps))
  await page.waitForTimeout(220)
  const path = join(dir, `${shots.length}.png`)
  await page.getByTestId('stage').screenshot({ path }); shots.push('-label', t.toFixed(1), path)
}
await browser.close()
execFileSync('montage', [...shots, '-tile', `${cols ?? (tall ? 6 : 3)}x`, '-geometry', `${width || (tall ? 300 : 620)}x+6+4`, '-type', 'TrueColor', out])
rmSync(dir, { recursive: true })
