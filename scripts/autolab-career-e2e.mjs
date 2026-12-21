import { workshopUrl } from './autolab-workshop-url.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { lessons } from '../app/autolab/curriculum.mjs'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, deviceScaleFactor: 0.8 })
page.setDefaultTimeout(150000)
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s)
try {
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3022/autolab?diagram=1'))
  await page.locator('.al-diagram, canvas[data-loaded]').waitFor()
  await page.getByText('First day in the bay', { exact: true }).waitFor()
  await page.screenshot({ path: '/tmp/firstday.png' })
  for (const index of [0, 1, 40]) {
    const lesson = lessons[index]
    await click('Open lesson')
    assert.equal(await page.getByLabel('Lesson', { exact: true }).inputValue(), String(index))
    await click('Start practice')
    for (const id of lesson.ids) {
      await page.getByLabel('Search components').fill(id)
      await page.locator('[data-id="' + id + '"]').click()
      await click(/^Check ·/)
    }
    await click(lesson.answer)
    await click('View career')
    console.log('Passed', lesson.title)
  }
  await page.reload()
  await page.locator('.al-diagram, canvas[data-loaded]').waitFor()
  await page.getByText('150 XP', { exact: true }).waitFor()
  await click('Take work order')
  await click('Secure vehicle')
  await click('Open hood')
  for (const cmd of [
    'Remove',
    'Remove',
    'Remove',
    'Inspect in tray',
    'Fit new part',
    'Refit original',
    'Refit original',
  ]) {
    await click('Select part and tool')
    await click(cmd)
  }
  await click('Release lockout')
  await click('Start')
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.runTime >= 1,
  )
  await click('Verify repair')
  await click('Stop')
  assert((await saved()).service.done)
  await click('View career')
  await page.getByText('250 XP', { exact: true }).waitFor()
  await click('Take work order')
  assert.equal((await saved()).service.job, 'cabin')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Career')
  await page.getByText('Resume current job').waitFor()
  assert(await page.evaluate(() => document.querySelector('.al nav').scrollWidth <= innerWidth))
  await page.screenshot({ path: '/tmp/career-mobile.png' })
  await click('Resume current job')
  assert.equal((await saved()).service.job, 'cabin')
  assert.deepEqual(errors, [])
  console.log('Career lesson sequence, XP, working service handoff and mobile resume passed')
} finally {
  console.log(errors)
  await browser.close()
}
