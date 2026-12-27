// Tabletop scenes as the studio's own player draws them, on one sheet.
// node scripts/table-shots.mjs <dev>/studio <out.png> [--ids burger,gas] [--looks toys,comic|all] [--shape 16:9|9:16|1:1] [--at 0.3,0.6,1] [--fonts chunky] [--width 480] [--cols 3] [--host '{"style":"print"}']
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { blankScene, parseStoryboard, withAspect } from '../src/studio/schema.ts'
import { tableExamples } from '../src/studio/table/examples.ts'
import { lookIds } from '../src/studio/table/schema.ts'
const args = process.argv.slice(2), take = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1] }
const ids = take('ids', '').split(',').filter(Boolean), looks = take('looks', 'toys').replace('all', lookIds.join()).split(','), shape = take('shape', '16:9'), ats = take('at', '0.97').split(',').map(Number), fonts = take('fonts', 'chunky'), width = Number(take('width', shape === '16:9' ? 620 : 380)), cols = take('cols', '3'), host = take('host', ''), [url, out] = args
const picked = tableExamples.filter((e) => !ids.length || ids.includes(e.id)), scenes = looks.flatMap((look) => picked.map((e) => blankScene('tabletop', { parts: [], invented: true, ...e.scene, look, transition: 'cut' })))
const read = parseStoryboard({ meta: { title: 'Table', ...(host ? { host: JSON.parse(host) } : {}), fonts, soundEffects: false, transition: 'cut' }, scenes }); if (!read.ok) throw new Error(read.errors.join('\n'))
const sb = withAspect(read.storyboard, shape)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }), page = await browser.newPage({ viewport: { width: 1500, height: shape === '16:9' ? 1000 : 1250 } })
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log('console', m.text().slice(0, 300)))
await page.goto(url); await page.getByRole('button', { name: /^See a finished one/ }).click(); await page.getByRole('button', { name: 'Code', exact: true }).click(); await page.getByLabel('Storyboard JSON').fill(JSON.stringify(sb)); await page.waitForTimeout(1500)
const dir = mkdtempSync(join(tmpdir(), 'table-')), shots = []; let from = 0
for (const s of sb.scenes) {
  for (const k of ats) {
    await page.evaluate((f) => window.__studioPlayer.current.seekTo(f), Math.round((from + s.durationInSeconds * k) * sb.meta.fps))
    await page.waitForTimeout(500); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))))
    const path = join(dir, `${shots.length}.png`); await page.getByTestId('stage').screenshot({ path }); shots.push(path)
  }
  from += s.durationInSeconds
}
await browser.close()
execFileSync('montage', [...shots, '-tile', `${cols}x`, '-geometry', `${width}x+6+6`, '-type', 'TrueColor', out]); rmSync(dir, { recursive: true })
