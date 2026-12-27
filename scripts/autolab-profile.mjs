import { workshopUrl } from './autolab-workshop-url.mjs'
// Compare the same headless Chromium, viewport and pixel ratio on both builds.
// Measure submissions directly since RAF callbacks can occur without a render.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype
    const stats = (window.autoLabSample = { frames: [], calls: 0, triangles: 0 })
    for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = proto[key]
      proto[key] = function (...args) {
        if (this.canvas.closest('.al-host')) {
          stats.calls++
          if (args[0] === this.TRIANGLES)
            stats.triangles +=
              (args[key.startsWith('drawArrays') ? 2 : 1] / 3) *
              (key.endsWith('Instanced') ? args.at(-1) : 1)
        }
        return original.apply(this, args)
      }
    }
    function record(time) {
      if (stats.calls) stats.frames.push({ time, calls: stats.calls, triangles: stats.triangles })
      stats.calls = stats.triangles = 0
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  await page.waitForFunction(() => window.autoLabSample.frames.length)
  const read = () =>
    page.evaluate(() => {
      const { frames } = window.autoLabSample
      const canvas = document.querySelector('.al-host canvas')
      return {
        last: frames.at(-1),
        pixelSize: [canvas.width, canvas.height],
        heapMiB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2),
        loaded: canvas.dataset.models,
      }
    })
  console.log('First cutaway', JSON.stringify(await read()))
  for (const view of ['Cutaway', 'Vehicle']) {
    if (view === 'Vehicle') await page.getByLabel('Assembly', { exact: true }).selectOption(view)
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.locator('.al-state.running').waitFor()
    await page.evaluate(() => {
      window.autoLabSample.frames.length = 0
    })
    await page.waitForFunction(() => {
      const f = window.autoLabSample.frames
      return f.length >= 7 && f.at(-1).time - f[0].time >= 3000
    })
    const profile = await page.evaluate(() => {
      const frames = window.autoLabSample.frames
      const times = frames
        .slice(1)
        .map((f, i) => f.time - frames[i].time)
        .sort((a, b) => a - b)
      const dt = frames.at(-1).time - frames[0].time
      return {
        frames: frames.length,
        elapsedMs: Math.round(dt),
        fps: +((1000 * times.length) / dt).toFixed(2),
        medianMs: Math.round(times[Math.floor(times.length / 2)]),
        p95Ms: Math.round(times[Math.floor(times.length * 0.95)]),
      }
    })
    const sample = await read()
    assert(sample.last.triangles > 1000)
    console.log(view, JSON.stringify({ ...sample, ...profile }))
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
