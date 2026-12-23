// How quickly the economics films move: a jump in time, stepping one frame, and
// playing. Run against a production build. Says what it ran on, because a
// computer without a graphics card is slower than a real laptop.
// node scripts/econ-perf.mjs <server>/studio [film,film] [--tall]
import { cpus } from 'node:os'
import { chromium } from 'playwright'
import { films } from '../src/studio/econ/films.ts'

const url = process.argv[2] || 'http://localhost:3000/studio', only = process.argv[3]?.startsWith('--') ? null : process.argv[3]?.split(','), tall = process.argv.includes('--tall')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
console.log(`${cpus().length} x ${cpus()[0].model}, Chromium ${browser.version()}, headless`)
const middle = (l, p = 0.5) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))]
let slow = 0
for (const f of films) {
  if (only && !only.includes(f.id)) continue
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await page.addInitScript(() => localStorage.setItem('studio:economics', '1'))
  await page.goto(url + '/economics')
  await page.getByRole('button', { name: `New film from ${f.name}` }).click()
  await page.getByTestId('stage').waitFor()
  if (tall) await page.getByLabel('Shape of the video').selectOption('9:16')
  await page.waitForTimeout(1500)
  const stage = await page.getByTestId('stage').boundingBox()
  const got = await page.evaluate(async () => {
    const drawn = () => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(() => go())))
    const press = async (key, more = {}) => { const t = performance.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...more })); await drawn(); return performance.now() - t }
    const seconds = [], frames = []
    await press('Home')
    for (let i = 0; i < 25; i++) seconds.push(await press('ArrowRight', { shiftKey: true }))
    for (let i = 0; i < 20; i++) frames.push(await press('ArrowRight'))
    await press('Home')
    // Played from the start for twelve seconds: how often the screen could be drawn, second by second.
    const rate = []; let n = 0, live = true
    const count = () => { n++; if (live) requestAnimationFrame(count) }
    requestAnimationFrame(count)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    for (let i = 0; i < 12; i++) { const a = n, t = performance.now(); await new Promise((r) => setTimeout(r, 1000)); rate.push((n - a) / ((performance.now() - t) / 1000)) }
    live = false
    return { seconds, frames, rate }
  })
  const jump = middle(got.seconds); slow = Math.max(slow, jump)
  console.log(`${f.id.padEnd(9)} shown at ${Math.round(stage.width)}x${Math.round(stage.height)}  jump ${jump.toFixed(0)} ms (slowest tenth ${middle(got.seconds, 0.9).toFixed(0)})  one frame ${middle(got.frames).toFixed(0)} ms  playing ${middle(got.rate).toFixed(0)} a second (worst second ${Math.min(...got.rate).toFixed(0)})`)
  await page.context().close()
}
await browser.close()
process.exit(slow > 150 ? 1 : 0)
