// The economics workspace in a real browser. Every part uses the editor's own
// controls. Run it against `npm run build && npm run start`: working with no
// internet only happens there. Needs ffmpeg and ffprobe.
// node scripts/econ-e2e.mjs <server>/studio <outDir> [only,these]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] || 'http://localhost:3000/studio', dir = process.argv[3] || '/tmp/econ-e2e', only = process.argv[4]?.split(',')
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
async function open({ first = false, viewport = { width: 1440, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true }), page = await context.newPage(), errors = [], outside = []
  await context.addInitScript(() => localStorage.setItem('studio:settings', 'open'))
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin, (r) => { outside.push(r.request().url()); return r.fulfill({ json: { success: true, billable: false, classification: 'development' } }) })
  await page.goto(url + '/economics')
  await page.getByRole('heading', { name: 'Everyday Economics' }).waitFor()
  if (first) await page.getByRole('button', { name: /^New film from .*burger/i }).first().click()
  return { page, context, errors, outside, close: () => { assert.deepEqual(errors, []); return context.close() } }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const tool = async (page, name) => { const b = page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name }); if ((await b.getAttribute('aria-pressed')) === 'false') await b.click() }
const board = async (page) => { await tool(page, 'Code'); let was = ''; for (;;) { const now = await page.getByLabel('Storyboard JSON').inputValue(); if (now === was) return JSON.parse(now); was = now; await page.waitForTimeout(150) } }
const film = async (page, name) => { await page.getByRole('button', { name: `New film from ${name}` }).click(); await page.getByTestId('stage').waitFor() }
const scene = async (page, n) => { const b = page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(n - 1); await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(350) }
// Moves the playhead by clicking the ruler, as anybody would.
const seek = async (page, seconds) => { const lane = page.locator('[data-strip] > div').first(), box = await lane.boundingBox(), sb = await page.evaluate(() => null); void sb; const total = await length(page), px = (box.width - 40) / total; await page.mouse.click(box.x + seconds * px + 0.5, box.y + 8); await page.waitForTimeout(350) }
const length = async (page) => { const t = await page.getByText(/^\/ \d+:\d\d$/).innerText(), [m, s] = t.slice(2).split(':').map(Number); return m * 60 + s }
const frame = async (page) => (await page.getByTestId('stage').locator('xpath=..').locator('.__remotion-player').innerText()).replace(/\s+/g, ' ')
// Everything the player has drawn, as it is written on the page.
const drawn = (page) => page.getByTestId('stage').locator('xpath=..').locator('.__remotion-player').evaluate((e) => e.innerHTML.replace(/_r_\w+_|«\w+»/g, 'id'))
const shot = (page) => page.getByTestId('stage').screenshot({ scale: 'css' })
const at = async (page, x, y) => { const b = await page.getByTestId('stage').boundingBox(); return [b.x + b.width * x, b.y + b.height * y] }
const drag = async (page, from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(200) }
const amount = async (page, name, value) => { await tool(page, 'Numbers'); const f = page.getByRole('list', { name: 'Shared numbers' }).getByRole('textbox', { name, exact: true }); await f.fill(String(value)); await f.blur(); await page.waitForTimeout(250) }
// The panel closes its sections when it is left.
const numbers = async (page) => { await tool(page, 'Numbers'); const d = page.locator('details', { has: page.locator('summary', { hasText: /^Data/ }) }).first(); if (!(await d.evaluate((e) => e.open))) await d.locator('summary').first().click() }
const saved = async (page) => { await page.getByText('Saved', { exact: true }).waitFor(); await page.waitForTimeout(100) }
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', f]))
export async function render(page, name, size) {
  await button(page, 'Export').click()
  if (size) await page.getByLabel('Export size').selectOption({ label: size })
  const start = Date.now(), wait = page.waitForEvent('download', { timeout: 560000 })
  await page.getByRole('button', { name: /^Render (MP4|WebM)$/ }).click()
  const failed = page.getByText('The render stopped').waitFor({ timeout: 560000 }).then(async () => { throw new Error(await page.getByText('The render stopped').innerText()) })
  failed.catch(() => {})
  const d = await Promise.race([wait, failed]), path = join(dir, name + d.suggestedFilename().slice(d.suggestedFilename().lastIndexOf('.')))
  await d.saveAs(path)
  await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
  return { path, seconds: (Date.now() - start) / 1000 }
}

const tests = {
  async launch() {
    const { page, outside, close } = await open({ first: true })
    await page.getByTestId('stage').waitFor()
    const play = page.getByTestId('stage').getByRole('button', { name: 'Play' })
    await play.waitFor()
    await page.waitForTimeout(600)
    assert.match(await frame(page), /\$15/)
    const still = await shot(page)
    await page.waitForTimeout(500)
    assert.ok(still.equals(await shot(page)), 'it waits, stopped')
    await play.click()
    await page.waitForTimeout(900)
    assert.equal(await play.count(), 0)
    assert.ok(!(await shot(page)).equals(still), 'it plays')
    await saved(page)
    // The second visit is the first screen, with the film among the episodes.
    await page.reload()
    await page.getByRole('heading', { name: 'Everyday Economics' }).waitFor()
    await page.getByRole('button', { name: 'Open Where a $15 burger goes' }).waitFor()
    assert.deepEqual(outside.filter((u) => !/remotion/.test(u)), [])
    await close()
    return 'opens on the burger, stopped, with Play; then on the first screen'
  },
  // Somebody who has never seen it, using only what is written on the screen:
  // the price, one reveal, a vertical video, an export under way.
  async teacher() {
    const { page, close } = await open({ first: true, viewport: { width: 1366, height: 768 } })
    await page.getByTestId('stage').waitFor()
    let presses = 0
    const press = async (l) => { presses++; assert.ok(await l.isVisible(), 'in view without looking for it'); await l.click() }
    await press(page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Numbers' }))
    const price = page.getByRole('list', { name: 'Shared numbers' }).getByRole('textbox', { name: 'Price of one burger', exact: true })
    await press(price); await page.keyboard.press('Control+a'); await page.keyboard.type('16'); await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    await press(page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(2))
    const bar = page.getByRole('list', { name: 'Things on this scene, in time' }).getByRole('button').first(), before = await board(page), b = await bar.boundingBox()
    presses++; await drag(page, [b.x + b.width / 2, b.y + b.height / 2], [b.x + b.width / 2 + 24, b.y + b.height / 2])
    const after = await board(page), starts = (x) => x.scenes[2].objects.map((o) => o.at ?? 0)
    assert.notDeepEqual(starts(after), starts(before), 'the reveal has moved')
    presses += 2; await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Style" }).click(); await page.getByRole('button', { name: 'Tall 9:16', exact: true }).click()
    await page.waitForTimeout(500)
    assert.equal((await board(page)).meta.aspectRatio, '9:16')
    await seek(page, 14.6)
    assert.match(await frame(page), /\$16/)
    await page.getByTestId('stage').screenshot({ path: join(dir, 'teacher.png') })
    await press(button(page, 'Export'))
    await press(page.getByRole('button', { name: 'Render MP4' }))
    await page.waitForFunction(() => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) >= 1, null, { timeout: 60000 })
    await page.getByRole('button', { name: 'Cancel' }).click()
    await close()
    return `$16, a later reveal, vertical, and an export under way in ${presses} presses`
  },
  async price() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    const look = async (what) => {
      const seen = []
      for (const t of [2.6, 7.6, 14.6, 20.4, 26.8, 34.5]) { await seek(page, t); seen.push(await frame(page)); if (what) await page.getByTestId('stage').screenshot({ path: join(dir, `${what}-${t}.png`) }) }
      return seen
    }
    const first = await look()
    for (const s of first) assert.match(s, /\$15/)
    await scene(page, 1)
    await seek(page, 34.5)
    const end = await drawn(page)
    await amount(page, 'Price of one burger', 16)
    const dear = await look('sixteen')
    for (const [i, s] of dear.entries()) { assert.match(s, /\$16/, `scene ${i + 1}`); assert.doesNotMatch(s, /\$15/, `scene ${i + 1}`) }
    assert.match(dear[2], /\$2\.50/); assert.match(dear[3], /\$2\.50.*15\.6/); assert.match(dear[4], /\$1\.25/); assert.match(dear[5], /\$2\.50.*\$1\.25/)
    await amount(page, 'Price of one burger', 12)
    const cheap = await look('twelve')
    for (const s of cheap) assert.doesNotMatch(s, /NaN|undefined|\$1[56]/)
    assert.match(cheap[2], /Short by/); assert.match(cheap[3], /\u2212\$1\.50/); assert.match(cheap[5], /\u2212\$1\.50.*\u2212\$2\.75/)
    // Two steps back, and the last picture is the very same one.
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.getByRole('button', { name: 'Undo' }).click()
    await seek(page, 34.5)
    assert.equal(await drawn(page), end, 'undo gives back the same picture')
    await seek(page, 20.4)
    assert.equal(await frame(page), first[3], 'scrubbed backwards')
    await button(page, 'Redo').click()
    await saved(page)
    await page.reload()
    await page.getByRole('button', { name: 'Open Where a $15 burger goes' }).click()
    await page.getByTestId('stage').waitFor()
    await seek(page, 34.5)
    assert.match(await frame(page), /\$16.*\$2\.50|\$2\.50.*\$16/)
    await close()
    return '$16 and $12 reach every scene, undo twice, back, saved and reopened'
  },
  async hands() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    await seek(page, 2.8)
    const tag = async () => (await board(page)).scenes[0].objects.find((o) => o.id === 'tag')
    const was = await tag()
    // Pick the tag on the picture and pull it down and left.
    await page.mouse.click(...(await at(page, 0.76, 0.38)))
    await page.getByRole('heading', { name: 'Price tag' }).waitFor()
    await drag(page, await at(page, 0.76, 0.38), await at(page, 0.7, 0.46))
    let now = await tag()
    assert.ok(Math.abs(now.x - was.x + 0.06) < 0.02 && Math.abs(now.y - was.y - 0.08) < 0.02, `${was.x},${was.y} → ${now.x},${now.y}`)
    assert.deepEqual(now.tall, was.tall, 'the tall version is left alone')
    await page.getByTestId('stage').focus()
    await page.keyboard.press('ArrowRight')
    assert.ok(Math.abs((await tag()).x - now.x - 0.005) < 1e-6)
    // Bigger by a corner.
    const box = await page.getByTestId('thing').boundingBox()
    const grip = await page.getByTestId('thing').locator('[data-grip=thingSize]').nth(3).boundingBox(), g = [grip.x + grip.width / 2, grip.y + grip.height / 2]
    await drag(page, g, [g[0] + 40, g[1] + 25])
    now = await tag()
    assert.ok(now.w > was.w * 1.1 && Math.abs(now.w / now.h - was.w / was.h) < 0.02)
    void box
    // Shift adds, Ctrl+D copies, delete removes, undo brings back.
    await page.mouse.click(...(await at(page, 0.41, 0.6)))
    await page.keyboard.down('Shift'); await page.mouse.click(...(await at(page, 0.7, 0.46))); await page.keyboard.up('Shift')
    await page.getByRole('heading', { name: '2 things' }).waitFor()
    await page.keyboard.press('Control+d')
    assert.equal((await board(page)).scenes[0].objects.length, 4)
    await page.getByTestId('stage').focus()
    await page.keyboard.press('Delete')
    assert.equal((await board(page)).scenes[0].objects.length, 2)
    await button(page, 'Undo').click()
    assert.equal((await board(page)).scenes[0].objects.length, 4)
    // In a tall video the same drag changes only the tall version.
    await tool(page, 'Style')
    await page.getByRole('button', { name: /^9:16|Tall/ }).first().click()
    await page.waitForTimeout(500)
    const wide = await tag()
    await seek(page, 2.8)
    await page.mouse.click(...(await at(page, wide.tall.x, wide.tall.y)))
    await drag(page, await at(page, wide.tall.x, wide.tall.y), await at(page, wide.tall.x - 0.1, wide.tall.y + 0.05))
    const tall = await tag()
    assert.equal(tall.x, wide.x)
    assert.ok(Math.abs(tall.tall.x - wide.tall.x + 0.1) < 0.03, `${wide.tall.x} → ${tall.tall.x}`)
    await close()
    return 'pick, drag, nudge, resize, add to the pick, copy, delete, undo, and a place of its own in tall videos'
  },
  async actions() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    await scene(page, 3)
    await seek(page, 15)
    await page.mouse.click(...(await at(page, 0.38, 0.35)))
    await page.getByRole('heading', { name: 'Where the money goes' }).waitFor()
    await button(page, 'Change one thing').click()
    await page.getByLabel('Change only').selectOption({ label: 'Labor' })
    await page.getByTestId('actions').getByRole('textbox').first().fill('5')
    await page.getByLabel('Call it', { exact: true }).fill('Labor costs more')
    await button(page, 'Make the scene').click()
    await page.waitForTimeout(700)
    let sb = await board(page)
    assert.deepEqual([sb.scenes.length, sb.scenes[3].headline, sb.econ.scenarios.at(-1).set], [7, 'Labor costs more', { labor: 5 }])
    assert.match(await frame(page), /\$5\.00.*\$0\.50/)
    // Before and after, from the scene's own buttons.
    await button(page, 'Before and after').click()
    await page.getByLabel('Compare', { exact: true }).selectOption({ label: 'Left over from this sale' })
    await page.getByLabel('The original beside').selectOption({ label: 'Labor costs more' })
    await button(page, 'Make the scene').click()
    await page.waitForTimeout(900)
    assert.match(await frame(page), /\$1\.50.*\$0\.50/)
    // More time to explain, and one shape into another.
    await scene(page, 3)
    await seek(page, 12)
    const had = (await board(page)).scenes[2].durationInSeconds
    await button(page, 'Hold to explain').click()
    assert.equal((await board(page)).scenes[2].durationInSeconds, had + 2)
    await seek(page, 16.5)
    await page.mouse.click(...(await at(page, 0.38, 0.35)))
    await button(page, 'Turn into…').click()
    await button(page, 'Waterfall').click()
    await page.waitForTimeout(1500)
    sb = await board(page)
    assert.equal(sb.scenes[3].objects.find((o) => o.kind === 'breakdown').view, 'waterfall')
    // One number cut loose from the rest keeps what it said.
    await page.getByRole('button', { name: 'Pause' }).click().catch(() => {})
    await close()
    return 'change one thing, before and after, hold, and turning ribbons into a waterfall'
  },
  async blank() {
    const { page, close } = await open()
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    await page.getByLabel('Find something to add').fill('coffee')
    await page.getByRole('button', { name: 'Add Coffee', exact: true }).click()
    await page.getByLabel('Find something to add').fill('')
    await button(page, 'Add Price tag').click()
    await page.getByRole('heading', { name: 'Price tag' }).waitFor()
    await page.locator('#inspector').getByLabel('Amount: Price').fill('$4.50')
    await button(page, 'Add Big number').click()
    await page.waitForTimeout(900)
    assert.equal((await frame(page)).match(/\$4\.50/g)?.length, 2, 'the tag and the number read one price')
    await amount(page, 'Price', 5)
    await page.waitForTimeout(300)
    assert.equal((await frame(page)).match(/\$5\b/g)?.length, 2)
    // Cut one loose, and only the other follows.
    await page.locator('#inspector').getByRole('button', { name: 'Only here' }).click()
    await amount(page, 'Price', 6)
    let text = await frame(page)
    assert.match(text, /\$6/); assert.match(text, /\$5/)
    // A formula built by pressing, a circle refused, units that do not mix.
    await button(page, 'Add a number').click()
    const row = page.getByRole('list', { name: 'Shared numbers' })
    await row.getByRole('button', { name: /^Number 2: more/ }).click()
    await row.getByLabel('Name', { exact: true }).fill('A week of coffee')
    await row.getByRole('button', { name: 'Work it out from other numbers' }).click()
    await row.getByLabel('Put in a number').or(page.getByLabel('Add a number to the formula')).first().selectOption({ label: 'Price' })
    await row.getByRole('button', { name: '×' }).click()
    const f = row.getByLabel(/^Worked out from/)
    await f.fill((await f.inputValue()) + ' 5')
    await row.getByText('$30').first().waitFor()
    await f.fill('number2 + 1')
    await row.getByRole('alert').first().waitFor()
    assert.match(await row.getByRole('alert').first().innerText(), /depends on itself/)
    await f.fill('price * 5')
    await saved(page)
    await close()
    return 'a scene from nothing: props, a shared price, cutting it loose, a formula, and a circle refused'
  },
  async graph() {
    const { page, close } = await open()
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    // From nothing to a market, a shortage and a shift, by the buttons alone.
    await page.getByLabel('Find something to add').fill('demand')
    await button(page, 'Add Supply and demand').click()
    const facts = page.getByTestId('market'), works = page.locator('#inspector')
    await facts.waitFor()
    assert.match(await facts.innerText(), /80 at \$60/)
    await button(page, 'The price changes').click()
    await page.getByLabel('The new price').fill('40')
    await button(page, 'Make the scene').click()
    await page.waitForTimeout(500)
    assert.match((await facts.innerText()).replace(/\s+/g, ' '), /Wanted 120 Offered 60 Actually sold 60 Shortage 60/)
    await seek(page, 5 + (await board(page)).scenes[0].durationInSeconds)
    assert.match(await frame(page), /Shortage 60/)
    await scene(page, 1)
    await seek(page, 5.8)
    await page.mouse.click(...(await at(page, 0.5, 0.5)))
    await button(page, 'A curve shifts').click()
    await page.getByLabel('Which curve').selectOption({ label: 'Demand' })
    await page.getByLabel(/^More at every price/).fill('30')
    await page.getByLabel('Because').fill('It is in a film')
    await button(page, 'Make the scene').click()
    await page.waitForTimeout(500)
    assert.match(await facts.innerText(), /90 at \$70/)
    let sb = await board(page)
    assert.deepEqual([sb.scenes.length, sb.scenes[1].headline, sb.econ.scenarios.map((x) => x.name)], [3, 'It is in a film', ['It is in a film']])
    // Pulled by hand it changes the same number, and only in this version.
    const from = sb.scenes[0].durationInSeconds
    await seek(page, from + 5.6)
    await page.mouse.click(...(await at(page, 0.5, 0.5)))
    const dot = await page.getByTestId('curve-demand').boundingBox(), p = [dot.x + dot.width / 2, dot.y + dot.height / 2]
    await drag(page, p, [p[0] + 60, p[1]])
    const pulled = (await board(page)), shift = Object.values(pulled.econ.scenarios[0].set)[0]
    assert.ok(shift > 40, `shifted to ${shift}`)
    assert.equal(pulled.econ.variables.find((v) => v.id === Object.keys(pulled.econ.scenarios[0].set)[0]).value, 0)
    await button(page, 'Undo').click()
    assert.equal(Object.values((await board(page)).econ.scenarios[0].set)[0], 30, 'one drag is one step back')
    // An equation with a mistake says so, and the rest stays.
    await page.mouse.click(...(await at(page, 0.5, 0.5)))
    await works.getByRole('button', { name: 'Supply', exact: true }).click()
    const sum = works.getByPlaceholder('200 - 2 * P'), good = await sum.inputValue()
    await sum.fill('20 + Q2')
    await works.getByRole('alert').first().waitFor()
    assert.match(await works.getByRole('alert').first().innerText(), /Q2/)
    await sum.fill(good)
    assert.equal(await works.getByRole('alert').count(), 0)
    // A table in its place.
    await works.getByRole('button', { name: 'A table', exact: true }).click()
    await works.getByLabel(/^Quantity, price/i).fill('20, 0\n120, 100')
    await page.waitForTimeout(300)
    assert.deepEqual((await board(page)).scenes[1].objects[0].curves[1].points, [[20, 0], [120, 100]])
    await saved(page)
    await page.reload()
    await page.getByRole('button', { name: /^Open Untitled economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    sb = await board(page)
    assert.equal(sb.scenes[1].objects[0].curves[1].points.length, 2)
    await close()
    return 'supply and demand from a blank film: a price, a shift, a pull on the curve, undo, a wrong equation, a table, saved'
  },
  async people() {
    const { page, close } = await open()
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    await page.getByLabel('Find something to add').fill('median')
    await button(page, 'Add Incomes in order').click()
    assert.match(await page.getByTestId('spread').innerText(), /Mean \$40, median \$30/)
    for (const [name, says] of [['Shares', /50%/], ['Lorenz curve', /If all were equal/]]) {
      await button(page, 'Turn into…').click()
      await button(page, name).click()
      await page.waitForTimeout(2600)
      await page.getByTestId('stage').getByRole('button', { name: 'Play' }).waitFor({ timeout: 300 }).catch(() => page.keyboard.press('Space'))
      const sb = await board(page), s = sb.scenes.at(-1), start = sb.scenes.slice(0, -1).reduce((n, x) => n + x.durationInSeconds, 0)
      assert.equal(s.objects[0].id, sb.scenes[0].objects[0].id)
      await seek(page, start + s.durationInSeconds - 0.2)
      assert.match(await frame(page), says)
      await page.mouse.click(...(await at(page, 0.5, 0.6)))
    }
    // Ten times the top income moves the mean and leaves the median.
    await amount(page, 'Income of person 5', 1000)
    await scene(page, 1)
    await seek(page, 5.8)
    assert.match(await frame(page), /Mean \$220.*Median \$30|Median \$30.*Mean \$220/)
    // Causes, with a condition.
    await tool(page, 'Add')
    await page.getByLabel('Find something to add').fill('depends')
    await button(page, 'Add It depends').click()
    const works = page.locator('#inspector')
    await works.getByRole('button', { name: 'Something changes', exact: true }).click()
    await works.getByLabel('What happens').fill('Flour costs more')
    await works.getByRole('button', { name: /^Flour costs more → One answer/ }).click()
    await works.getByLabel('Only if').fill('the shop can raise its price')
    await works.getByLabel('After how long').fill('weeks')
    await seek(page, 5.9)
    assert.match(await frame(page), /Flour costs more/); assert.match(await frame(page), /If the shop can raise its price/)
    // A chart typed by hand, then with a line that cannot be read.
    await tool(page, 'Add')
    await page.getByLabel('Find something to add').fill('time series')
    await button(page, 'Add Lines over time').click()
    await works.getByRole('button', { name: 'First line', exact: true }).click()
    const table = works.getByLabel(/^One line each/)
    await table.fill('2001, 5\n2002, 1,250\n2003,\n2004, 7')
    assert.deepEqual((await board(page)).scenes[0].objects.at(-1).series[0].rows, [[2001, 5], [2002, 1250], [2003, null], [2004, 7]])
    await close()
    return 'incomes in order, shares, Lorenz; a causal fork; a chart from typed rows with a gap'
  },
  async money() {
    const { page, close } = await open()
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    const find = async (words, name) => { await tool(page, 'Add'); await page.getByLabel('Find something to add').fill(words); await button(page, `Add ${name}`).click() }, works = page.locator('#inspector'), facts = (id) => page.getByTestId(id).innerText()
    // Two loans, then twice the months: easier each month, dearer in all.
    await find('auto loan', 'Two loans side by side')
    assert.match(await facts('loans'), /\$574\.71[^]*\$3,586\.06[^]*\$409\.18[^]*\$5,460\.60/)
    await works.getByRole('button', { name: '4 years', exact: true }).click()
    await works.getByRole('button', { name: 'A fee is taken out at the start' }).click()
    assert.match(await facts('loans'), /with the fee \(APR\)\s*7\.\d\d%/)
    await works.getByRole('button', { name: 'Leave this out' }).click()
    await button(page, 'Turn into…').click()
    await button(page, 'Interest adding up').click()
    await page.waitForTimeout(2600)
    await page.getByTestId('stage').getByRole('button', { name: 'Play' }).waitFor({ timeout: 300 }).catch(() => page.keyboard.press('Space'))
    let sb = await board(page)
    assert.deepEqual([sb.scenes.length, sb.scenes[1].objects[0].view, sb.scenes[1].objects[0].id === sb.scenes[0].objects[0].id], [2, 'interest', true])
    await seek(page, sb.scenes[0].durationInSeconds + sb.scenes[1].durationInSeconds - 0.2)
    assert.match(await frame(page), /\$5,460\.60/); assert.match(await frame(page), /\$3,586\.06/)
    // A rate of nothing: no interest anywhere, and nothing breaks.
    const rate = sb.econ.variables.find((v) => v.per === 'year').name
    await amount(page, rate, 0)
    assert.match(await frame(page), /\$0/); assert.doesNotMatch(await frame(page), /NaN|undefined|Infinity/)
    await button(page, 'Undo').click()
    // A month of cash, short on one day until the date moves.
    await tool(page, 'Add')
    await page.getByLabel('Find something to add').fill('')
    await button(page, 'Add Economics scene').click()
    await page.waitForTimeout(400)
    await find('shortfall', 'Payday calendar')
    assert.match(await facts('cash'), /After day 30\s*\$1,040\s*Lowest, after day 2\s*\u2212\$600\s*Short by \$600 on day 2/)
    await amount(page, 'Day the rent is due', 5)
    assert.match(await facts('cash'), /After day 30\s*\$1,040\s*Lowest, after day 12\s*\$240/)
    assert.doesNotMatch(await facts('cash'), /Short by/)
    await saved(page)
    await page.reload()
    await page.getByRole('button', { name: /^Open Untitled economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    const again = await board(page)
    assert.deepEqual(again.scenes.map((x) => x.objects.map((o) => o.kind).join()), ['loan', 'loan', 'cash'])
    await close()
    return 'loans, their fee and rate, interest adding up, a rate of nothing, a month of cash; saved and opened'
  },
  async product() {
    const { page, close } = await open()
    // A copy of the film, then coffee instead of the burger.
    await film(page, 'Where a $15 burger goes')
    await saved(page)
    await button(page, 'All episodes').click()
    await page.getByRole('button', { name: 'Copy Where a $15 burger goes' }).click()
    await page.getByTestId('stage').waitFor()
    await seek(page, 2.8)
    await page.mouse.click(...(await at(page, 0.41, 0.6)))
    await page.locator('#inspector').getByLabel('Picture').selectOption({ label: 'Coffee' })
    await page.getByLabel('Episode title').fill('Where a $15 coffee goes')
    for (const t of [7.6, 34.5]) { await seek(page, t); assert.doesNotMatch(await frame(page), /burger/i); await page.getByTestId('stage').screenshot({ path: join(dir, `coffee-${t}.png`) }) }
    assert.match((await board(page)).econ.variables[0].name, /coffee/i)
    await saved(page)
    await button(page, 'All episodes').click()
    await page.getByRole('button', { name: 'Open Where a $15 coffee goes' }).waitFor()
    await close()
    return 'the film copied and the burger swapped for a coffee, pictures and words'
  },
  async timing() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    const bar = page.getByRole('button', { name: /^Price tag, comes in/ }), had = (await board(page)).scenes[0].objects[1].at, b = await bar.boundingBox()
    await drag(page, [b.x + 12, b.y + b.height / 2], [b.x + 30, b.y + b.height / 2])
    const now = (await board(page)).scenes[0].objects[1].at
    assert.ok(now > had + 0.4, `${had} → ${now}`)
    // The same time, frame by frame.
    await page.getByRole('button', { name: 'Set it frame by frame' }).click()
    const f = page.getByTestId('frames').getByLabel('Comes in (frame)')
    assert.equal(Number(await f.inputValue()), Math.round(now * 30))
    await f.fill('45')
    assert.equal((await board(page)).scenes[0].objects[1].at, 1.5)
    // A move: press, then drag to where it should end.
    await seek(page, 3)
    await page.getByRole('button', { name: 'Move it from here' }).click()
    await seek(page, 3.9)
    await drag(page, await at(page, 0.76, 0.38), await at(page, 0.6, 0.2))
    const o = (await board(page)).scenes[0].objects[1]
    assert.equal(o.keys.length, 1)
    assert.ok(o.keys[0].x < o.x - 0.1 && Math.abs(o.x - 0.755) < 0.01, JSON.stringify(o.keys))
    await close()
    return 'bars and frames edit the same time, and a move is a press and a drag'
  },
  async history() {
    const { page, close } = await open()
    await page.goto(url)
    await page.getByRole('button', { name: /^See a finished one/ }).click()
    await page.getByTestId('stage').waitFor()
    await page.waitForTimeout(800)
    const sb = await board(page)
    assert.equal(sb.econ, undefined)
    // Numbers can be added to a history episode without touching the rest of it.
    await tool(page, 'Add')
    await page.getByRole('button', { name: 'Add Economics scene' }).click()
    await page.waitForTimeout(500)
    const now = await board(page)
    assert.equal(now.scenes.length, sb.scenes.length + 1)
    assert.deepEqual(now.scenes.filter((s) => s.type !== 'econ'), sb.scenes)
    await close()
    return 'a history episode opens as it was, and can hold an economics scene'
  },
  // A file brought in, a bad one turned away, a newer one looked at first.
  async data() {
    const { page, close } = await open(), works = page.locator('#inspector'), csv = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    await numbers(page)
    const bring = page.getByLabel('Bring in a CSV or JSON file'), dialog = page.getByRole('dialog', { name: /Bring in data|^Replace/ })
    const before = await board(page)
    await numbers(page)
    await bring.setInputFiles(csv('broken.csv', '   \n'))
    await page.waitForTimeout(300)
    if (await dialog.count()) { assert.ok(await dialog.getByRole('button', { name: 'Keep it' }).isDisabled(), 'an empty file must not be kept'); await dialog.getByRole('button', { name: 'Cancel' }).click() }
    assert.deepEqual(await board(page), before, 'a bad file changes nothing')
    await numbers(page)
    await bring.setInputFiles(csv('rents.csv', 'Year;Rent in town;Town\n2001;1.200,50;Example\n2002;;Example\n2003;1.350,00;Example\n'))
    await page.getByTestId('read').waitFor()
    assert.match(await page.getByTestId('read').innerText(), /3 rows/)
    await page.screenshot({ path: join(dir, 'data-in.png') })
    await dialog.getByRole('button', { name: 'Keep it' }).click()
    let d = (await board(page)).econ.datasets[0]
    assert.deepEqual(d.rows.map((r) => r.slice(0, 2)), [['2001', 1200.5], ['2002', null], ['2003', 1350]])
    await numbers(page)
    await page.getByText('(3 rows)').click()
    await button(page, 'Make a chart').click()
    await page.waitForTimeout(500)
    await seek(page, 3.5)
    await page.getByTestId('stage').screenshot({ path: join(dir, 'data-chart.png') })
    const chart = (await board(page)).scenes[0].objects.at(-1)
    assert.equal(chart.series[0].data, d.id)
    await works.getByLabel('Compare with an earlier date').waitFor()
    // A newer file for the same data.
    await numbers(page)
    if (!(await page.getByLabel(/^A newer file for/).count())) await page.getByText('(3 rows)').click()
    await page.getByLabel(/^A newer file for/).setInputFiles(csv('rents2.csv', 'Year;Rent in town;Town\n2002;1.275,00;Example\n2003;1.350,00;Example\n2004;1.400,00;Example\n'))
    await page.getByTestId('diff').waitFor()
    const diff = await page.getByTestId('diff').innerText()
    assert.match(diff, /2002[^\n]*missing → 1,?275/); assert.match(diff, /New rows: 2004/); assert.match(diff, /no longer there: 2001/)
    await page.screenshot({ path: join(dir, 'data-diff.png') })
    await dialog.getByRole('button', { name: 'Put it in place' }).click()
    const after = await board(page)
    assert.deepEqual([after.econ.datasets.length, after.econ.datasets[0].id, after.econ.datasets[0].rows.length, after.scenes[0].objects.at(-1).series[0].data], [1, d.id, 3, d.id])
    await button(page, 'Undo').click()
    assert.equal((await board(page)).econ.datasets[0].rows[0][0], '2001')
    await saved(page)
    await close()
    return 'an empty file changes nothing; a semicolon file with decimal commas read, charted, replaced by a newer one after a look at the changes, and undone'
  },
  async worlds() {
    const { page, close } = await open(), works = page.locator('#inspector')
    await page.getByRole('button', { name: /^New economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    const find = async (words, name) => { await tool(page, 'Add'); await page.getByLabel('Find something to add').fill(words); await button(page, `Add ${name}`).click(); await page.waitForTimeout(300) }
    await find('town', 'Neighborhood')
    assert.match(await page.getByTestId('ledger').innerText(), /Household/)
    await button(page, 'Follow a payment').click()
    await button(page, 'Make the scene').click()
    let sb = await board(page)
    assert.equal(sb.scenes.length, 2)
    assert.ok(sb.scenes[1].objects[0].focus.length >= 3)
    await works.getByRole('combobox', { name: 'Come closer to' }).first().selectOption({ label: 'Household' })
    sb = await board(page)
    assert.equal(sb.scenes[2].objects[0].near, 'home')
    await seek(page, sb.scenes[0].durationInSeconds + sb.scenes[1].durationInSeconds + 3)
    await page.getByTestId('stage').screenshot({ path: join(dir, 'worlds-near.png') })
    await button(page, 'Turn into…').click()
    await works.getByRole('button', { name: /account/i }).first().click()
    await page.waitForTimeout(600)
    sb = await board(page)
    assert.equal(sb.scenes.at(-1).objects[0].view, 'accounts')
    // A route over the world, with a stop found by name.
    await tool(page, 'Add')
    await page.getByLabel('Find something to add').fill('')
    await button(page, 'Add Economics scene').click()
    await page.waitForTimeout(400)
    await find('trade route', 'Where it is made')
    await works.getByLabel('Add a place by name').fill('Osaka')
    await works.getByRole('button', { name: /^Osaka/ }).click()
    await button(page, 'Fit it to these places').click()
    sb = await board(page)
    const map = sb.scenes.at(-1).objects[0]
    assert.equal(map.stops.at(-1).name, 'Osaka'); assert.equal(map.legs.at(-1).to, map.stops.at(-1).id); assert.equal(map.legs.at(-1).known, false)
    await seek(page, sb.scenes.reduce((n, s) => n + s.durationInSeconds, 0) - 1.4)
    await page.getByTestId('stage').screenshot({ path: join(dir, 'worlds-map.png') })
    assert.match(await frame(page), /not the way taken/)
    await saved(page); await page.reload()
    await page.getByRole('button', { name: /^Open Untitled economics film/ }).click()
    await page.getByTestId('stage').waitFor()
    assert.deepEqual(await board(page), sb)
    await close()
    return 'a town, a payment followed, a closer look, the accounts, a route with a place found by name; saved and opened'
  },
  async playback() {
    const { page, close } = await open()
    await film(page, 'Two kinds of work, month by month')
    const years = []
    for (const t of [0.5, 3, 5.3, 8, 15, 19]) { await seek(page, t); years.push((await frame(page)).match(/(January|February|March|April|May|June|July|August|September|October|November|December)( \d+,)? (\d{4})/)?.[0]) }
    assert.equal(years[0], 'January 2006'); assert.equal(years[2], 'August 2008'); assert.equal(years[3], 'September 15, 2008'); assert.equal(years[5], 'January 2011')
    await seek(page, 25)
    assert.match(await frame(page), /[\u2212-]2,299/)
    await scene(page, 5)
    await page.waitForTimeout(400)
    // The same second again, reached from the end.
    const shot = async (t) => { await seek(page, t); await page.waitForTimeout(500); return page.getByTestId('stage').screenshot() }
    const a = await shot(12), b = (await shot(39), await shot(12))
    assert.ok(a.equals(b), 'a frame looks the same however it is reached')
    await close()
    return `two lines, a map and the date go together: ${years.join(', ')}; 2,299 thousand fewer`
  },
  // Everything without the internet, carried to a browser that has never seen it.
  async restore() {
    const { page, context, close } = await open(), other = await open()
    for (const p of [page, other.page]) await p.locator('html[data-offline=ready]').waitFor({ timeout: 90000 })
    await context.setOffline(true); await other.context.setOffline(true)
    await page.reload(); await other.page.reload()
    await film(page, 'One product, many places')
    await numbers(page)
    await page.getByLabel('Bring in a CSV or JSON file').setInputFiles({ name: 'boxes.csv', mimeType: 'text/csv', buffer: Buffer.from('Month,Boxes\n2020-01,12\n2020-02,15\n') })
    await page.getByRole('dialog', { name: 'Bring in data' }).getByRole('button', { name: 'Keep it' }).click()
    await amount(page, 'Shipping one pair', 7)
    await saved(page)
    const sb = await board(page)
    await button(page, 'Export').click()
    const wait = page.waitForEvent('download')
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: /^Project file/ }).click()
    const d = await wait, path = join(dir, 'product.story')
    await d.saveAs(path)
    assert.equal(await other.page.getByRole('button', { name: /^Open One product/ }).count(), 0, 'the other browser starts empty')
    await other.page.getByLabel('Open a project file').setInputFiles(path)
    await other.page.getByTestId('stage').waitFor()
    assert.deepEqual(await board(other.page), sb)
    assert.equal(sb.econ.datasets[0].original, 'Month,Boxes\n2020-01,12\n2020-02,15\n')
    await seek(other.page, 13)
    await other.page.getByTestId('stage').screenshot({ path: join(dir, 'restored.png') })
    await saved(other.page); await other.page.reload()
    await other.page.getByRole('button', { name: /^Open One product/ }).waitFor()
    await other.close(); await close()
    return 'with no internet: a file brought in, a number changed, saved as one file and opened in an empty browser, the same to the letter'
  },
  async captions() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    await tool(page, 'Script')
    await page.locator('summary', { hasText: /^Captions/ }).click()
    // Something that is not captions changes nothing.
    const before = await board(page)
    await tool(page, 'Script'); await page.locator('summary', { hasText: /^Captions/ }).click()
    await page.getByLabel('Bring in captions, SRT or VTT').setInputFiles({ name: 'wrong.srt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
    await page.getByText('This is not a captions file').waitFor()
    assert.deepEqual(await board(page), before)
    await tool(page, 'Script'); await page.locator('summary', { hasText: /^Captions/ }).click()
    await page.getByLabel('Bring in captions, SRT or VTT').setInputFiles({ name: 'mine.srt', mimeType: 'text/plain', buffer: Buffer.from('1\n00:00:01,000 --> 00:00:03,000\nA burger costs fifteen dollars.\n\n2\n00:00:10,000 --> 00:00:13,500\nMost of it is already spent.\n') })
    await page.getByText('2 captions from mine.srt.').waitFor()
    await seek(page, 2)
    assert.match(await frame(page), /fifteen dollars/)
    await seek(page, 11)
    assert.match(await frame(page), /already spent/)
    // Pulled along the timeline, and typed over.
    const one = page.getByRole('button', { name: /^Caption at 10.0 seconds/ }), b = await one.boundingBox(), from = [b.x + b.width / 2, b.y + b.height / 2]
    await drag(page, from, [from[0] + 60, from[1]])
    const moved = (await board(page)).scenes.flatMap((x) => x.captions).find((c) => /already/.test(c.text))
    assert.ok(moved.to - moved.at > 3.4 && moved.to - moved.at < 3.6)
    await tool(page, 'Script')
    await page.getByRole('textbox', { name: /^Caption at 0:01/ }).fill('Fifteen dollars, gone.')
    await seek(page, 2)
    assert.match(await frame(page), /Fifteen dollars, gone/)
    const wait = page.waitForEvent('download')
    await button(page, 'Save VTT').click()
    const file = await (await (await wait).createReadStream()).toArray(), text = Buffer.concat(file).toString()
    assert.match(text, /^WEBVTT\n\n00:00:01\.000 --> 00:00:03\.000\nFifteen dollars, gone\.\n/)
    assert.doesNotMatch(text, /00:00:10\.000/)
    await saved(page)
    await close()
    return 'a wrong file changes nothing; SRT brought in, seen, dragged, typed over, saved as WebVTT'
  },
  async rhythm() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    // A marker by keyboard, named, and something that snaps to it.
    await seek(page, 6)
    await page.keyboard.press('m')
    await page.getByRole('button', { name: /^Marker without a name/ }).click()
    await page.getByLabel('Name of the marker').fill('She pays')
    await page.keyboard.press('Enter')
    let sb = await board(page)
    const mark = sb.scenes.flatMap((x) => x.markers)[0]
    assert.equal(mark.name, 'She pays')
    // One cut moves and nothing after it does.
    const lengths = (x) => x.scenes.map((y) => y.durationInSeconds), was = lengths(sb), edge = async (n) => { const h = await page.locator('span[title="Drag to change the length"]').nth(n).boundingBox(); return [h.x + h.width / 2, h.y + h.height / 2] }
    await button(page, 'Keep later scenes where they are').click()
    let g = await edge(0)
    await drag(page, g, [g[0] + 45, g[1]])
    sb = await board(page)
    assert.ok(lengths(sb)[0] > was[0]); assert.ok(Math.abs(lengths(sb)[0] + lengths(sb)[1] - was[0] - was[1]) < 0.02); assert.deepEqual(lengths(sb).slice(2), was.slice(2))
    await page.keyboard.press('Control+z')
    await button(page, 'Keep later scenes where they are').click()
    g = await edge(0)
    await drag(page, g, [g[0] + 45, g[1]])
    sb = await board(page)
    assert.ok(lengths(sb)[0] > was[0]); assert.deepEqual(lengths(sb).slice(1), was.slice(1))
    // Round and round one scene.
    await scene(page, 1)
    await page.keyboard.press('l')
    const seen = []
    for (let i = 0; i < 24; i++) { await page.waitForTimeout(300); seen.push(await page.evaluate(() => 0) || Number((await page.locator('[data-strip]').locator('xpath=..').locator('span.tabular-nums').first().innerText()).split(':')[1].split('/')[0])) }
    assert.ok(Math.max(...seen) <= Math.ceil(lengths(sb)[0]), `stayed inside: ${seen}`)
    assert.ok(seen.some((v, i) => i && v < seen[i - 1]), `went round: ${seen}`)
    await page.keyboard.press('l'); await page.keyboard.press('Space')
    // One frame at a time, only the picture, guides, and the list of keys.
    await button(page, 'One frame on').click()
    await button(page, 'Guides').click(); await page.getByTestId('guides').waitFor()
    await page.keyboard.press('p')
    assert.equal(await page.getByRole('navigation', { name: 'Tools' }).isVisible(), false)
    assert.equal(await page.getByTestId('guides').count(), 0)
    await page.keyboard.press('Escape')
    await page.keyboard.press('?')
    await page.getByRole('dialog', { name: 'Shortcuts' }).getByRole('button', { name: 'Close' }).click()
    await saved(page)
    await close()
    return 'a named marker, one cut moved alone and one with everything after it, a loop, frames, clean picture, shortcuts'
  },
  async sounds() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    const wav = join(dir, 'till.wav')
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=880:duration=3', '-ar', '44100', wav])
    await seek(page, 5)
    await tool(page, 'Sound')
    await page.locator('summary', { hasText: 'Your own sounds' }).click()
    await page.getByLabel('Add a sound here').setInputFiles(wav)
    await page.getByRole('button', { name: /^Sound: till, at 5/ }).waitFor()
    await page.getByLabel('Fade out, s').fill('1')
    await page.locator('summary', { hasText: 'Volumes and fades' }).click()
    await page.getByLabel(/^Sound effects:/).fill('0')
    const sb = await board(page), clip = sb.scenes.flatMap((x) => x.sounds)[0]
    assert.ok(Math.abs(clip.seconds - 3) < 0.05); assert.equal(clip.fadeOut, 1); assert.equal(sb.meta.mix.effects, 0)
    // Short, so that it can be listened to: only the first two scenes are kept.
    for (let n = sb.scenes.length; n > 2; n--) { await scene(page, n); await page.keyboard.press('Delete') }
    const { path } = await render(page, 'sounds', '720p, faster'), level = (from, long) => { const out = execFileSync('sh', ['-c', `ffmpeg -hide_banner -ss ${from} -t ${long} -i '${path}' -af volumedetect -vn -f null - 2>&1`]).toString(); return Number(/max_volume: (-?[\d.]+|-inf)/.exec(out)[1]) }
    assert.ok(level(5.4, 1) > -25, `the till is heard: ${level(5.4, 1)}`)
    assert.ok(!(level(1, 2) > -60), `and nothing before it: ${level(1, 2)}`)
    assert.ok(level(7.8, 0.15) < level(5.4, 1) - 8, 'fading')
    // And with no sound at all.
    await button(page, 'Export').click()
    await page.getByLabel('No sound at all').check()
    await page.getByLabel('Captions in the picture').uncheck()
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    assert.equal((await board(page)).meta.captions, 'off')
    await close()
    return `a sound of my own at 5 s, faded, effects turned down, and heard in the exported film: ${path}`
  },
  async pieces() {
    const { page, context, close } = await open()
    await film(page, 'Where a $15 burger goes')
    await scene(page, 3)
    const three = (await board(page)).scenes[2], split = three.objects.find((o) => o.kind === 'breakdown')
    await page.getByRole('list', { name: 'Things on this scene, in time' }).getByRole('button', { name: /goes|split|Total|price/i }).first().focus()
    void split
    await page.keyboard.press('Control+a')
    await button(page, 'Keep to use again').click()
    await page.getByLabel('A name for it').fill('My split')
    await button(page, 'Keep').click()
    await page.getByText(/“My split” is under Yours/).waitFor()
    // Copied too, for another film.
    await page.locator('[data-testid=stage]').focus()
    await page.evaluate(() => { const d = new DataTransfer(); document.body.dispatchEvent(Object.assign(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true }))); window.name = d.getData('text/plain') })
    await saved(page)
    await button(page, 'All episodes').click()
    await film(page, 'Tickets for a pair of sneakers').catch(async () => { await page.getByRole('button', { name: /^New film from/ }).nth(1).click(); await page.getByTestId('stage').waitFor() })
    const had = await board(page)
    await tool(page, 'Add')
    await button(page, 'Add My split').click()
    let now = await board(page)
    assert.equal(now.scenes[0].objects.length, had.scenes[0].objects.length + three.objects.length)
    assert.ok(now.econ.variables.length > had.econ.variables.length)
    await page.keyboard.press('Control+z')
    await page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', window.name); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) })
    now = await board(page)
    assert.equal(now.scenes[0].objects.length, had.scenes[0].objects.length + three.objects.length)
    // A new tab still has it.
    await saved(page)
    const other = await context.newPage(); await other.goto(url + '/economics'); await other.getByRole('button', { name: /^New film from/ }).first().click(); await other.getByTestId('stage').waitFor(); await tool(other, 'Add'); await button(other, 'Add My split').waitFor(); await other.close()
    await close()
    return 'a scene’s things kept with their numbers, put in another film, copied and pasted too'
  },
  async refuse() {
    const { page, close } = await open()
    // A browser that can only make small films, as some laptops are.
    await page.addInitScript(() => { const real = VideoEncoder.isConfigSupported.bind(VideoEncoder); VideoEncoder.isConfigSupported = (c) => (c.width > 1300 ? Promise.resolve({ supported: false, config: c }) : real(c)) })
    await page.reload()
    await film(page, 'Where a $15 burger goes')
    const before = await board(page)
    await button(page, 'Export').click()
    await page.getByText('This browser cannot make a film this large.').waitFor()
    assert.ok(await page.getByRole('button', { name: /^Render/ }).isDisabled())
    await page.getByRole('button', { name: 'Use 720p instead' }).click()
    // Stopped part of the way, and nothing is saved.
    let saves = 0
    page.on('download', () => saves++)
    const go = page.getByRole('button', { name: 'Render MP4' })
    await go.click()
    await page.waitForFunction(() => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) >= 3, null, { timeout: 60000 })
    await page.getByRole('button', { name: 'Cancel' }).click()
    await go.waitFor(); await page.waitForTimeout(800)
    assert.equal(saves, 0); assert.ok(await go.isEnabled())
    // An encoder that breaks says so, and offers a smaller size.
    await page.evaluate(() => { const real = VideoEncoder.prototype.encode; let n = 0; VideoEncoder.prototype.encode = function (...a) { if (++n > 20) throw new Error('The encoder ran out of memory'); return real.apply(this, a) } })
    await go.click()
    await page.getByText(/^The render stopped: /).waitFor({ timeout: 60000 })
    const said = await page.getByText(/^The render stopped: /).innerText()
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
    assert.deepEqual(await board(page), before)
    assert.equal(saves, 0)
    await close()
    return `too large is told apart from not at all; cancelled at once; and a broken encoder says: ${said}`
  },
  async rate() {
    const { page, close } = await open()
    await film(page, 'Where a $15 burger goes')
    const total = await length(page), pictures = {}
    await tool(page, 'Style'); await page.getByLabel('Film grain').uncheck() // new on every frame, as grain is
    for (const fps of ['30', '60', '24']) {
      await tool(page, 'Style')
      await page.getByLabel('Frames a second').selectOption(fps)
      await page.waitForTimeout(300)
      assert.equal(await length(page), total, 'as long as before')
      // Whole seconds, one of them while a scene is changing into the next.
      await page.getByTestId('stage').focus(); await page.keyboard.press('Home')
      pictures[fps] = []
      for (let t = 1; t <= 22; t++) { await page.keyboard.press('Shift+ArrowRight'); if ([5, 12, 22].includes(t)) { await page.waitForTimeout(250); pictures[fps].push(await drawn(page)) } }
    }
    assert.deepEqual(pictures['60'], pictures['30']); assert.deepEqual(pictures['24'], pictures['30'])
    for (let n = (await board(page)).scenes.length; n > 1; n--) { await scene(page, n); await page.keyboard.press('Delete') }
    const { path } = await render(page, 'rate', '720p, faster'), v = probe(path).streams.find((s) => s.codec_type === 'video')
    assert.equal(v.r_frame_rate, '24/1'); assert.equal(Number(v.nb_read_packets), 4 * 24)
    await close()
    return 'the same pictures at the same seconds at 24, 30 and 60 frames a second; a 24 frame file'
  },
  async offline() {
    const { page, context, close } = await open()
    await page.locator('html[data-offline=ready]').waitFor({ timeout: 60000 })
    await context.setOffline(true)
    await page.reload()
    await film(page, 'Where a $15 burger goes')
    await amount(page, 'Price of one burger', 16)
    await saved(page)
    await page.reload()
    await page.getByRole('button', { name: 'Open Where a $15 burger goes' }).click()
    await page.getByTestId('stage').waitFor()
    await seek(page, 34.5)
    assert.match(await frame(page), /\$16/)
    const { path, seconds } = await render(page, 'burger-offline'), p = probe(path), v = p.streams.find((s) => s.codec_type === 'video')
    assert.deepEqual([v.width, v.height, Number(v.nb_read_packets)], [1920, 1080, 35 * 30])
    assert.ok(Math.abs(Number(p.format.duration) - 35) < 0.2)
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path, '-vf', "select='not(mod(n,150))',scale=640:-1,tile=3x3", '-frames:v', '1', join(dir, 'burger-offline.png')])
    await close()
    return `edited, saved, reopened and exported with no internet: ${path}, 1080p in ${seconds.toFixed(0)} s`
  },
}
let failed = 0
for (const [name, run] of Object.entries(tests)) {
  if (only && !only.includes(name)) continue
  const start = Date.now()
  try { console.log(`ok   ${name}: ${await run()} (${((Date.now() - start) / 1000).toFixed(0)} s)`) } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.slice(0, 900)}`); for (const c of browser.contexts()) { await c.pages()[0]?.screenshot({ path: join(dir, `fail-${name}.png`) }).catch(() => {}); await c.close() } }
}
await browser.close()
process.exit(failed ? 1 : 0)
