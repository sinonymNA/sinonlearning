import { workshopUrl } from './autolab-workshop-url.mjs'
// Seed only earlier credits in a disposable browser. Play the last exam through the UI.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { project, serialize } from '../app/autolab/project.mjs'
import { cases, orders, begin, guide } from '../app/autolab/service.mjs'
import { lessons, enroll } from '../app/autolab/curriculum.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const lab = project(null)
  const s = lab.s
  begin(s, 'air')
  s.service.done = true
  s.learning = enroll()
  s.learning.credits = lessons.map((l) => l.title)
  const credit = { safety: 0, score: 100, unnecessary: 0, incorrect: 0 }
  s.service.history = Object.keys(orders).map((job) => ({ ...credit, job }))
  for (const caseId of Object.keys(cases))
    if (caseId !== 'airFilter')
      s.service.history.push({ ...credit, caseId, job: cases[caseId][6], exam: true, diagnosis: true })
  const key = 'sinon.autolab.1.guest'
  await page.addInitScript(
    ([k, p]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, p)
    },
    [key, serialize(lab)],
  )
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const pick = (name, id) => page.getByLabel(name, { exact: true }).selectOption(id)
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3122/autolab?diagram=1'))
  for (const wrong of [true, false]) {
    await click('Meet customer')
    for (const id of ['battery', 'airFilter']) {
      const [, , , tool, point] = cases[id]
      await pick('Hypothesis', id)
      assert.equal(await page.getByText('Locate ' + point).count(), 0)
      await page.getByLabel('Search components').fill(point)
      await page.locator('[data-id="' + point + '"]').click()
      await pick('Tool', tool)
      await click('Measure at ' + point)
      if (wrong || id === 'airFilter') await click('Submit diagnosis')
    }
    await page.reload()
    await click('Diagnose')
    await page.getByText('Test log · 2 readings').click()
    await page
      .getByText(/Packed pleats/)
      .first()
      .waitFor()
    const support = page.getByLabel('Support level')
    assert.equal(await support.inputValue(), 'Expert')
    assert(await support.isDisabled())
    assert.equal(await page.getByText('Select part and tool').count(), 0)
    await click('Secure vehicle')
    if (!(await read()).hood) await click('Open hood')
    for (const cmd of [
      'Remove',
      'Remove',
      'Remove',
      'Inspect in tray',
      'Fit new part',
      'Refit original',
      'Refit original',
    ]) {
      const current = await read()
      const step = guide(current.s, current)
      await pick('Service part', step.id)
      await pick('Tool', step.tool)
      await click(cmd)
    }
    await click('Release lockout')
    await click('Start')
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.runTime >= 1, key)
    await click('Verify repair')
    await click('Stop')
    assert((await read()).s.service.done)
    await page.reload()
    if (wrong) {
      await page.getByText('10,150 XP', { exact: true }).waitFor()
      assert.equal((await read()).s.service.history.at(-1).incorrect, 1)
      console.log('Incorrect diagnosis denied final credit despite verified repair')
    }
  }
  await page.getByText('S1 master mechanic', { exact: true }).waitFor()
  await page.getByText('10,300 XP', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Final customer, Expert controls, repair, graduation and saved XP passed')
} finally {
  await browser.close()
}
