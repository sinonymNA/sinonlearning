// Learning path, Milestones 0–1, from an empty profile. Plays every lesson
// through all five beats, gives one wrong answer and one wrong part per lesson,
// reloads in the middle of a lesson and checks the first repair unlocks.
//   node scripts/autolab-path-e2e.mjs http://127.0.0.1:3160/autolab?diagram=1
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathLessons } from '../app/autolab/path.mjs'

const url = process.argv[2] || 'http://127.0.0.1:3160/autolab?diagram=1'
const shots = process.env.SHOTS || ''
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(15000)
const card = page.locator('.ls')
const coach = page.locator('.ag-coach')
const tap = (scope, name) => scope.getByRole('button', { name, exact: true }).click()
const fill = (label, v) => card.getByLabel(label, { exact: true }).fill(String(v))
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s)
const shot = async (name) => {
  if (shots) await page.screenshot({ path: shots + '/path-' + name + '.png' })
}

const plays = {
  car: async () => {
    for (const n of ['Engine', 'Drivetrain', 'Brakes', 'Steering', 'Battery']) await tap(card, n)
  },
  flow: async () => {
    await fill('Gas pedal', 80)
    await card.getByText('Gas up: the engine spins faster').waitFor()
    await tap(card, 'Press clutch')
  },
  bay: async () => {
    await tap(card, 'Open the radiator cap')
    await card.getByText('Stop! The coolant is still hot').waitFor()
    for (const n of ['Stop the engine', 'Take the key out', 'Wait until it is cool', 'Open the radiator cap'])
      await tap(card, n)
  },
  cylinder: async () => {
    await tap(card, 'Light the fire')
    await card.getByText('Sealed: the pressure').waitFor()
    await card.getByRole('button', { name: 'Light the fire' }).and(page.locator(':enabled')).waitFor()
    await tap(card, 'Top sealed · tap to open')
    await tap(card, 'Light the fire')
  },
  crank: async () => {
    // Drag the piston down by hand: the crank turns forward.
    const box = await card.locator('.ls3').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3 + 50, { steps: 8 })
    await page.mouse.up()
    assert.notEqual(await card.getByLabel('Turn the crankshaft', { exact: true }).inputValue(), '0')
    await fill('Turn the crankshaft', 180)
    await fill('Turn the crankshaft', 360)
  },
  strokes: async () => {
    for (const v of [100, 280, 400, 560, 700]) await fill('Crankshaft angle', v)
  },
  needs: async () => {
    for (const n of ['Air', 'Fuel', 'Spark', 'Compression']) {
      await tap(card, n + ' on')
      await tap(card, 'Start the engine')
      await tap(card, n + ' off')
    }
  },
  filters: async () => {
    await tap(card, 'Clog the engine air filter')
    await tap(card, 'Clog the cabin filter')
  },
}

async function lesson(l, i) {
  console.log('lesson', l.id)
  await card.waitFor()
  await shot(i + '-hook')
  await tap(card, 'Show me')
  for (let k = 0; k < l.see.length - 1; k++) {
    if (k === 0 && l.terms.some((t) => new RegExp('\\b' + t, 'i').test(l.see[0][1]))) {
      const t = l.terms.find((x) => new RegExp('\\b' + x, 'i').test(l.see[0][1]))
      await tap(card, t)
      await card.getByText(t + ':', { exact: false }).first().waitFor()
    }
    await tap(card, 'Next')
  }
  await shot(i + '-see')
  await tap(card, 'Let me try')
  // Every Chapter 1 lesson explains itself with a 3D scene (VISUALS.md).
  await card.locator('.ls3[data-ready]').waitFor({ timeout: 60000 })
  assert(await card.getByRole('button', { name: 'Reach the goal to continue' }).isDisabled())
  await plays[l.scene]()
  await shot(i + '-play')
  await tap(card, 'I’ve got it')
  for (const [n, item] of l.check.entries()) {
    if (n === 0) {
      const wrong = item.choices.findIndex((_, j) => j !== item.answer)
      await tap(card, item.choices[wrong].text)
      await card.getByText(item.choices[wrong].feedback, { exact: true }).waitFor()
      await card.getByText(item.retry, { exact: true }).waitFor()
      await shot(i + '-retry')
      if (l.id === 'bay-rules') {
        await page.reload({ waitUntil: 'networkidle' })
        await page.getByRole('button', { name: 'Career', exact: true }).click()
        await page.getByRole('button', { name: 'Resume lesson', exact: true }).click()
        await card.getByText(item.retry, { exact: true }).waitFor()
        console.log('resumed mid-question after reload')
      }
    }
    await tap(card, item.choices[item.answer].text)
  }
  for (const [n, f] of l.find.entries()) {
    await coach.getByText('Find it ' + (n + 1) + ' / ' + l.find.length, { exact: false }).waitFor()
    if (n === 0) {
      await tap(coach, f.others[0][1])
      await tap(coach, 'Check · ' + f.others[0][1])
      await coach.getByText(f.where.replace(/^It /, ''), { exact: false }).waitFor()
      await shot(i + '-find')
    }
    await tap(coach, f.name)
    await tap(coach, 'Check · ' + f.name)
  }
  await page.getByText(l.title + ' · complete · +50 XP').waitFor()
  await tap(page, 'Continue career')
}

try {
  await page.goto(url, { waitUntil: 'networkidle' })
  await tap(page, 'Career')
  await tap(page, 'Next')
  await tap(page, 'Tell me more')
  await page.getByText('You don’t need to know anything yet.').waitFor()
  await tap(page, 'Start lesson')
  assert.equal(await page.getByRole('dialog', { name: 'Toolbox' }).count(), 0, 'no tool drill before teaching')
  for (const [i, l] of pathLessons.entries()) {
    if (i) await tap(page, 'Start lesson')
    // Play one whole lesson on a small landscape phone (AutoLab is landscape only).
    if (l.id === 'four-needs') await page.setViewportSize({ width: 667, height: 375 })
    await lesson(l, i)
    if (l.id === 'four-needs') await page.setViewportSize({ width: 844, height: 390 })
  }
  const s = await saved()
  assert.deepEqual(s.learning.studied, pathLessons.map((l) => l.id))
  assert.equal(s.learning.study, undefined)
  await page.getByText('400 XP', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Start job', exact: true }).waitFor()
  await shot('job')
  await page.reload({ waitUntil: 'networkidle' })
  await tap(page, 'Career')
  await page.getByText('400 XP', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Learning path Milestones 0–1 passed from an empty profile')
} catch (e) {
  await page.screenshot({ path: (shots || '/tmp') + '/path-failed.png' })
  console.log((await page.locator('body').innerText()).slice(0, 800))
  throw e
} finally {
  await browser.close()
}
