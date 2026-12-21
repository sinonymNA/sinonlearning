import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  const click = async (name) => {
    console.log('click', name)
    await page
      .getByRole('button', { name, exact: true })
      .click({ timeout: 70000 })
      .catch(async (e) => {
        console.log((await page.locator('main').innerText()).slice(-600))
        throw e
      })
  }
  const shot = async (n) => {
    await page.waitForTimeout(420)
    await page.screenshot({ path: '/tmp/ag-' + n + '.png' })
    console.log(n)
  }
  await page.goto(process.argv[2] || 'http://127.0.0.1:3035/autolab?diagram=1')
  await page.waitForLoadState('load')
  await shot('mobile')
  assert.equal(await page.locator('canvas').count(), 0)
  await page.setViewportSize({ width: 1366, height: 768 })
  await shot('desktop')
  await click('Career')
  await shot('welcome')
  await page.setViewportSize({ width: 820, height: 1180 })
  await shot('tablet')
  await page.setViewportSize({ width: 320, height: 568 })
  await shot('compact')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  await click('Career map')
  assert.equal(await page.locator('dialog details').count(), 11)
  await click('Close map')
  await click('Next')
  await click('Tell me more')
  await click('Start lesson')
  await click('How does it work?')
  await click('Try it on the car')
  await click('12 V battery')
  await shot('battery')
  if (await page.locator('canvas[data-loaded]').count()) {
    await click('Show in vehicle')
    await shot('context')
    await click('Inspect part')
  }
  await click('Check · 12 V battery')
  await click('Starter motor')
  await click('Check · Starter motor')
  await shot('quiz')
  await click('An electric fan')
  await click('Continue career')
  await page.getByText('50 XP', { exact: true }).waitFor()
  await shot('passed')
  if (process.env.CHAPTER) {
    await click('Start lesson')
    await click('How does it work?')
    await click('Try it on the car')
    await click('Hint')
    await click('Check · Radiator')
    await click('Main menu')
    await click('Career')
    await click('Resume lesson')
    await click('Upper radiator hose')
    await click('Check · Upper radiator hose')
    await click('The pressure drops')
    await click('Retry lesson')
    for (const [parts, answer] of [
      [['Radiator', 'Upper radiator hose'], 'The pressure drops'],
      [['Cabin air filter', 'Engine air filter'], 'Cabin element'],
    ]) {
      if (answer === 'Cabin element') {
        await click('Start lesson')
        await click('How does it work?')
        await click('Try it on the car')
      }
      for (const part of parts) {
        await click(part)
        await click('Check · ' + part)
      }
      await click(answer)
      await click('Continue career')
    }
    await page.getByText('150 XP', { exact: true }).waitFor()
    await click('Start job')
    await page.getByLabel('Guided service').waitFor()
    await click('Secure vehicle')
    await click('Open hood')
    await click('Select part and tool')
    await click('Remove')
    await shot('service')
    await click('Main menu')
    await click('Career')
    await click('Resume job')
    await page.getByLabel('Guided service').waitFor()
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.removed.length,
      ),
      1,
    )
    for (const cmd of [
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
    await click('Verify repair')
    await click('View career')
    await page.getByText('250 XP', { exact: true }).waitFor()
    await click('Start job')
    await click('Secure vehicle')
    for (const cmd of ['Remove', 'Remove', 'Inspect in tray', 'Fit new part', 'Refit original']) {
      await click('Select part and tool')
      await click(cmd)
    }
    await click('Release lockout')
    await click('Start')
    await click('Verify repair')
    await click('View career')
    await page.getByRole('heading', { name: 'Tools and starting' }).waitFor()
    await shot('chapter2')
  }
  await click('Main menu')
  await page.reload()
  await click('Career')
  await page.getByText(process.env.CHAPTER ? '350 XP' : '50 XP', { exact: true }).waitFor()
  await click('Main menu')
  await click('Free Lab')
  await page.locator('.al-diagram,canvas[data-loaded]').waitFor()
  assert.equal(
    await page.getByRole('button', { name: 'Explore', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await click('Main menu')
  await page.getByRole('button', { name: 'Free Lab' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Menu, guidance, mission, XP, reload and free lab passed')
} finally {
  await browser.close()
}
