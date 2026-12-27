// The exporter draws every picture again by itself, and what it cannot do is
// simply missing from the film. This looks at a still from the exporter beside
// the editor's own picture, for every film and every ready-made thing.
// node scripts/econ-same.mjs <server>/studio <outDir> [film,presets:graph,demo,opium,cut,cut:opium,host:print,...] [--tall] [--theme=id]   (needs ImageMagick)
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { films } from '../src/studio/econ/films.ts'
import { demoStoryboard } from '../src/studio/demo.ts'
import { opiumStoryboard } from '../src/studio/opium.ts'
import { shortOf } from '../src/studio/formats.ts'
import { withLook } from '../src/studio/actions.ts'
import { parseStoryboard } from '../src/studio/schema.ts'
import { poses, polos, styles } from '../src/studio/host.ts'
import { made, presetFilms } from './econ-films.mjs'

// The tall cut, as Publish makes it (cut, cut:opium).
const whole = (sb) => shortOf(sb, sb.scenes.map((s) => s.id))
// The author standing on ordinary scenes: every pose, in each way of drawing (host:paper, host:print, host:line, host:bold).
function hosted(style, n) {
  const scenes = demoStoryboard.scenes.slice(0, 6).map((s, i) => ({ ...s, durationInSeconds: Math.min(4, s.durationInSeconds), layers: [{ kind: 'host', pose: poses[i], flip: i % 2 === 1, x: i % 2 ? 0.8 : 0.2, y: 0.6, w: 0.17, start: 0, animation: 'none' }] })), read = parseStoryboard({ meta: { ...demoStoryboard.meta, host: { style, polo: polos[n * 2] } }, scenes })
  if (!read.ok) throw new Error(read.errors.join('\n')); return read.storyboard
}
const url = process.argv[2] || 'http://localhost:3000/studio', dir = process.argv[3] || '/tmp/econ-same', rest = process.argv.slice(4), tall = rest.includes('--tall'), theme = rest.find((x) => x.startsWith('--theme='))?.slice(8), stories = { cut: whole(demoStoryboard), 'cut:opium': whole(opiumStoryboard), demo: demoStoryboard, opium: opiumStoryboard, ...Object.fromEntries(styles.map((x, i) => [`host:${x}`, hosted(x, i)])) }, only = rest.find((x) => !x.startsWith('--'))?.split(',')
mkdirSync(dir, { recursive: true })
const sh = (cmd, ...args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
let bad = 0, seen = 0
for (const id of only ?? [...films.map((f) => f.id), ...presetFilms]) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage()
  await page.goto(url)
  await page.getByRole('button', { name: /^See a finished one/ }).click()
  await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Code' }).click()
  const plain = structuredClone(stories[id] ?? made(id)), board = theme ? withLook(plain, theme) : plain; board.meta = { ...board.meta, captions: 'off' }
  await page.getByLabel('Storyboard JSON').fill(JSON.stringify(board)); await page.waitForTimeout(1500)
  if (tall) { await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Style' }).click(); await page.getByRole('button', { name: 'Tall 9:16', exact: true }).click() }
  await page.getByTestId('stage').focus()
  const fps = board.meta.fps, ends = board.scenes.reduce((l, s) => [...l, (l.at(-1) ?? 0) + s.durationInSeconds], []), at = ends.flatMap((e, i) => { const from = e - board.scenes[i].durationInSeconds; return [...(i ? [from + 0.4] : []), e - 0.3] })
  let had = -1
  for (const t of at) {
    const f = Math.round(t * fps)
    await page.evaluate(async ([f, had]) => { const press = (key, shiftKey) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true })), rest = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (had < 0) { press('Home'); await rest(); had = 0 } let by = f - had; while (by > 0) { const far = by >= 30; press('ArrowRight', far); await rest(); by -= far ? 30 : 1 } }, [f, had]); had = f
    await page.waitForTimeout(250)
    const name = join(dir, `${id.replace(':', '-')}${tall ? '-tall' : ''}${theme ? `-${theme}` : ''}-${t.toFixed(1)}`), box = await page.getByTestId('stage').boundingBox()
    await page.getByTestId('stage').screenshot({ path: `${name}-a.png`, scale: 'css' })
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const wait = page.waitForEvent('download', { timeout: 60000 })
    await page.getByRole('button', { name: /^Thumbnail/ }).click(); await (await wait).saveAs(`${name}-b.png`)
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    // Shrunk and softened, then the largest patch that differs: a missing part is one, letters drawn a hair apart are not.
    const size = `${Math.round(box.width)}x${Math.round(box.height)}!`
    sh('convert', '(', `${name}-a.png`, '-alpha', 'off', '-resize', size, '-blur', '0x1.6', ')', '(', `${name}-b.png`, '-alpha', 'off', '-resize', size, '-blur', '0x1.6', ')', '-compose', 'difference', '-composite', '-colorspace', 'Gray', '-shave', '8x8', '-threshold', '16%', '-morphology', 'Open', 'Diamond:1', `${name}-d.png`)
    const spots = Number(sh('convert', `${name}-d.png`, '-format', '%[fx:mean*w*h]', 'info:').toString()); seen++
    if (spots > 25) { bad++; console.log(`DIFFERS ${id}${theme ? ` in ${theme}` : ''} at ${t.toFixed(1)} s: ${Math.round(spots)} points  ${name}-a.png`); sh('convert', '(', `${name}-a.png`, '-alpha', 'off', '-resize', size, ')', '(', `${name}-b.png`, '-alpha', 'off', '-resize', size, ')', `${name}-d.png`, '+append', `${name}-look.png`) } else sh('rm', '-f', `${name}-a.png`, `${name}-b.png`)
    sh('rm', '-f', `${name}-d.png`)
  }
  await page.context().close()
}
await browser.close()
console.log(bad ? `${bad} of ${seen} pictures differ` : `The exporter draws all ${seen} as the editor does`)
process.exit(bad ? 1 : 0)
