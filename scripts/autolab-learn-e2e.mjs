import { workshopUrl } from './autolab-workshop-url.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { lessons } from '../app/autolab/curriculum.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ deviceScaleFactor: 0.5, viewport: { width: 1440, height: 930 } })
  const errors = []
  page.setDefaultTimeout(95000)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const ready = () => page.locator('[data-id]').first().waitFor()
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  await ready()
  await click('Learn')
  await click('Start practice')
  for (const id of ['battery', 'starter']) {
    await page.getByLabel('Search components').fill(id)
    await page.locator('[data-id="' + id + '"]').click()
    await click(/^Check ·/)
  }
  await click('An electric fan')
  await page.getByText('Mastered', { exact: true }).waitFor()
  await page.reload()
  await ready()
  await click('Progress')
  await page.getByText('1 / 50 lessons').waitFor()
  await click('Learn')
  await click('Next lesson')
  assert.equal(await page.getByLabel('Lesson', { exact: true }).inputValue(), '1')
  if (process.env.ALL_LESSONS) {
    const angles = {
      bottom: 180,
      intake: 450,
      compression: 650,
      power: 80,
      exhaust: 250,
      overlap: 360,
      spark: 716,
      injection: 405,
    }
    for (let i = 1; i < lessons.length; i++) {
      const lesson = lessons[i]
      const live = ['pressure', 'charging'].includes(lesson.condition)
      await page.getByLabel('Lesson', { exact: true }).selectOption(String(i))
      await click('Start practice')
      if (live) {
        await click('Start')
        await page.locator('.al-state.running').waitFor()
      } else if (lesson.condition in angles) {
        await page.getByLabel('Crank', { exact: true }).fill(String(angles[lesson.condition]))
      }
      for (const id of lesson.ids) {
        await page.getByLabel('Search components').fill(id)
        await page.locator('[data-id="' + id + '"]').click()
        await click(/^Check ·/)
      }
      await click(lesson.answer)
      await page.getByText('Mastered', { exact: true }).waitFor()
      if (live) await click('Stop')
      console.log(i + 1, lesson.title)
    }
    await page.reload()
    await ready()
    await click('Progress')
    await page.getByText('50 / 50 lessons').waitFor()
    const progress = await page.evaluate(
      () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.learning,
    )
    assert.equal(progress.history.length, lessons.length)
    assert(progress.history.every((r) => r.pass && !r.misses && !r.hints))
  }
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  assert.deepEqual(errors, [])
  console.log('AutoLab learning flow and local mastery saved.')
} finally {
  await browser.close()
}
