// Screenshot one learning-path lesson beat without playing the earlier ones.
// node scripts/autolab-lesson-shot.mjs <url> <lessonId> <beat> [line] [out.png] [WxH]
//   beat: hook | see | play. line: see line index. Example:
//   node scripts/autolab-lesson-shot.mjs 'http://127.0.0.1:3160/autolab' fire-push see 3 /tmp/a.png 844x390
import { chromium } from 'playwright'
import { pathLessons, beats } from '../app/autolab/path.mjs'

const [url = 'http://127.0.0.1:3160/autolab', id = 'fire-push', beat = 'see', line = '0', out = 'lesson.png', size = '844x390'] =
  process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const index = pathLessons.findIndex((l) => l.id === id)
if (index < 0) throw new Error('Unknown lesson ' + id)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR || 1) })
  // Full resolution for review shots; the fps readout then shows the worst case.
  if (process.env.FIXEDRES !== '0') await page.addInitScript(() => (window.__autolabFixedRes = true))
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Career', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Tell me more', exact: true }).click()
  await page.getByRole('button', { name: 'Start lesson', exact: true }).click()
  await page.getByRole('button', { name: 'Leave lesson' }).click()
  await page.evaluate(
    ([done, study]) => {
      const key = 'sinon.autolab.1.guest'
      const lab = JSON.parse(localStorage.getItem(key))
      lab.s.learning.studied = done
      lab.s.learning.study = study
      localStorage.setItem(key, JSON.stringify(lab))
    },
    [
      pathLessons.slice(0, index).map((l) => l.id),
      { id, beat: beats.indexOf(beat), line: Number(line), q: 0, f: 0, misses: 0, retry: false },
    ],
  )
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Career', exact: true }).click()
  // The first lesson goes back through the mentor's intro before resuming.
  for (let i = 0; i < 6 && !(await page.locator('.ls-scene').isVisible()); i++) {
    const next = page.getByRole('button', { name: /^(Resume lesson|Next|Tell me more)$/ }).first()
    await next.waitFor({ timeout: 10000 }).catch(() => {})
    if (await next.isVisible()) await next.click()
    await page.waitForTimeout(300)
  }
  const ready = page.locator('.ls3[data-ready]')
  await ready.waitFor({ timeout: 60000 }).catch(() => console.log('no 3D view (fallback drawing)'))
  for (const act of (process.env.ACT || '').split(';').filter(Boolean)) {
    const [kind, name, value] = act.split('|')
    if (kind === 'tap') await page.getByRole('button', { name, exact: true }).click()
    if (kind === 'fill') await page.getByLabel(name, { exact: true }).fill(value)
    if (kind === 'wait') await page.waitForTimeout(Number(name))
  }
  await page.waitForTimeout(Number(process.env.WAIT || 1500))
  await page.screenshot({ path: out })
  // Frames per second over two seconds plus the renderer's own counts.
  const perf = await page.evaluate(
    () =>
      new Promise((done) => {
        let n = 0
        const t0 = performance.now()
        const step = () => (performance.now() - t0 < 2000 ? (n++, requestAnimationFrame(step)) : done(n / 2))
        requestAnimationFrame(step)
      }),
  )
  const stage = await page.locator('.ls3-stage').first().evaluate((e) => ({ ...e.dataset })).catch(() => ({}))
  console.log(out, errors.length ? errors : 'no page errors', '· fps', perf, '· draw calls', stage.calls, '· triangles', stage.tris)
} finally {
  await browser.close()
}
