// From a topic to a film about money, in a real browser: the chatbot's brief,
// its answer pasted back, changes by hand, reopening, a phone, a browser that
// cannot draw in 3D, and a real MP4 compared with the editor.
// node --no-warnings scripts/table-e2e.mjs <server>/studio <outDir> [only,these]   (needs ffmpeg and ImageMagick; a production build for `offline`)
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { moneyExample } from '../src/studio/prompt.ts'

const url = process.argv[2] || 'http://localhost:3000/studio', dir = process.argv[3] || '/tmp/table-e2e', only = process.argv[4]?.split(',')
mkdirSync(dir, { recursive: true })
const sh = (cmd, ...a) => execFileSync(cmd, a, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
async function open({ viewport = { width: 1440, height: 900 }, args = [], ...more } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args }), context = await browser.newContext({ viewport, acceptDownloads: true, ...more }), page = await context.newPage(), errors = []
  await context.addInitScript(() => localStorage.setItem('studio:settings', 'open')); page.setDefaultTimeout(40000); page.on('pageerror', (e) => errors.push(e.message))
  await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin, (r) => r.fulfill({ json: { success: true, billable: false, classification: 'development' } }))
  await page.goto(url + '/economics'); await page.getByRole('heading', { name: 'Money on the table' }).waitFor()
  return { page, context, close: async () => { assert.deepEqual(errors, []); await browser.close() } }
}
const tool = (page, name) => page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name }).click()
const board = async (page) => { const code = page.getByLabel('Storyboard JSON'); if (!(await code.isVisible())) await tool(page, 'Code'); let was = ''; for (;;) { const now = await code.inputValue(); if (now === was) return JSON.parse(now); was = now; await page.waitForTimeout(150) } }
const scene = async (page, n) => { const b = page.getByRole('list', { name: 'Scenes' }).getByRole('button').nth(n - 1); await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400) }
const stage = (page) => page.getByTestId('stage').locator('xpath=..').locator('.__remotion-player')
// How many different colours the 3D picture holds: a blank one has almost none.
const colours = (page) => stage(page).locator('canvas').first().evaluate((c) => { const t = document.createElement('canvas'); t.width = 64; t.height = 36; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); return seen.size })
const drawn = async (page, least = 25) => { for (let i = 0; i < 60; i++) { const n = await colours(page).catch(() => 0); if (n >= least) return n; await page.waitForTimeout(500) } throw new Error('the 3D picture stayed empty') }
const paste = async (page, text) => { await page.getByRole('button', { name: 'I have a script' }).click(); await page.locator('textarea').first().fill(text); await page.getByRole('button', { name: 'Make my storyboard' }).click(); await page.getByTestId('stage').waitFor() }
// What a chatbot really sends: chat around it, a fence, small mistakes.
const answer = (table = 'toys', keep = () => true) => {
  const film = structuredClone(moneyExample); film.meta.table = table; film.scenes = film.scenes.filter((s) => s.type !== 'framedClip').filter(keep)
  const split = film.scenes.find((s) => s.act === 'split'); if (split) { split.act = 'slice'; split.parts[0].amount = `$${split.parts[0].amount.toFixed(2)}`; split.thing = 'hamburger' }
  return `Great choices! Here is your file:\n\n\`\`\`json\n${JSON.stringify(film, null, 2)}\n\`\`\`\n\nLet me know if you want changes.`
}
const words = moneyExample.scenes.filter((s) => s.type !== 'framedClip').map((s) => s.narrationText).join(' ')

const tests = {
  async flow() {
    const { page, close } = await open()
    await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t } })
    await page.getByLabel('What kind of video').selectOption('money')
    await page.getByPlaceholder('Why eggs got so expensive').fill('Why concert tickets cost so much'); await page.getByLabel(/Length of the video/).fill('3')
    await page.getByRole('button', { name: 'Start', exact: true }).click(); await page.getByRole('button', { name: 'I want to tell the story myself' }).click(); await page.getByRole('button', { name: 'Copy the chatbot prompt' }).click()
    const brief = await page.evaluate(() => window.__copied)
    for (const w of ['Why concert tickets cost so much', '3 minutes', 'STEP 1. WHAT I KNOW', 'STEP 5. MY SCRIPT AND THE FILE', '"tabletop"']) assert.ok(brief.includes(w), w)
    for (const next of ['I have read it', 'I told the chatbot instead', 'I have my file']) await page.getByRole('button', { name: next }).click()
    await page.getByLabel('Your script').fill(answer()); await page.getByRole('button', { name: 'Make my storyboard' }).click(); await page.getByTestId('stage').waitFor()
    let sb = await board(page)
    assert.equal(sb.scenes.map((s) => s.narrationText).join(' '), words, 'every word of the telling is kept')
    assert.equal(sb.meta.theme, 'everyday'); const at = sb.scenes.findIndex((s) => s.act === 'split'); assert.equal(sb.scenes[at].thing, 'burger'); assert.equal(sb.scenes[at].parts[0].amount, 4.5)
    await scene(page, at + 1); await drawn(page)
    // Changed by hand: a number, the thing, the act, the look of the film.
    await page.getByLabel('Amount').first().fill('9'); await page.keyboard.press('Tab'); await page.getByLabel('The thing', { exact: true }).selectOption('pizza')
    await page.getByRole('group', { name: 'How it is made' }).getByRole('button', { name: 'Comic book' }).click(); await page.waitForTimeout(400)
    sb = await board(page); assert.deepEqual([sb.scenes[at].parts[0].amount, sb.scenes[at].thing, sb.meta.table], [9, 'pizza', 'comic'])
    await scene(page, at + 1); await page.getByRole('group', { name: 'What happens' }).getByRole('button', { name: /^Stack it/ }).click(); await page.waitForTimeout(300)
    assert.equal((await board(page)).scenes[at].act, 'stacks'); await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(300); assert.equal((await board(page)).scenes[at].act, 'split')
    // A scene of the author's own.
    await tool(page, 'Add'); await page.getByRole('button', { name: 'Add Tabletop scene' }).click(); await page.waitForTimeout(500); assert.equal((await board(page)).scenes.length, sb.scenes.length + 1)
    const kept = await board(page); await page.getByText('Saved', { exact: true }).waitFor(); await page.waitForTimeout(1500)
    await page.reload(); await page.getByRole('button', { name: `Open ${kept.meta.title}` }).first().click(); await page.getByTestId('stage').waitFor()
    assert.deepEqual(await board(page), kept, 'reopened exactly as it was')
    await close(); return 'brief copied, a careless answer became a film word for word, changed by hand, undone, reopened the same'
  },
  async phone() {
    const { page, close } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
    await paste(page, answer('clay')); await page.waitForTimeout(1500)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing sticks out sideways')
    await drawn(page, 15); await page.screenshot({ path: join(dir, 'phone.png') })
    await close(); return 'opens and draws on a phone, nothing sideways'
  },
  async without() {
    const { page, close } = await open({ args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] })
    await paste(page, answer()); await scene(page, 3); await page.waitForTimeout(800)
    assert.match(await stage(page).innerText(), /\$4\.50/); await page.screenshot({ path: join(dir, 'no-3d.png') })
    await close(); return 'where 3D is not possible the words and numbers still show, and nothing breaks'
  },
  async offline() {
    const { page, context, close } = await open()
    await page.waitForFunction(() => document.documentElement.dataset.offline === 'ready', null, { timeout: 60000 })
    await context.setOffline(true); await page.reload(); await paste(page, answer('banknote')); await scene(page, 3); await drawn(page, 12)
    await context.setOffline(false); await close(); return 'pasted and drawn with no internet'
  },
  // A photo becomes a thing: outlined, named, changed, taken back, used again, and there after a reload.
  async photo() {
    const { page, close } = await open(); await alone(page, { act: 'show', thing: 'burger', headline: 'My cup', number: '$8' }, { act: 'scale', thing: 'coin', parts: [{ label: 'My cup', amount: 8 }, { label: 'Coffee', amount: 2, thing: 'coffee' }] })
    await scene(page, 1); await makeCup(page); let sb = await board(page); const [cup] = sb.scenes[0].own
    assert.equal(sb.scenes[0].thing, cup.id); assert.equal(cup.name, 'My cup'); assert.equal(cup.holes.length, 1, 'the handle is open'); assert.match(cup.mediaUrl, /^media:/); await drawn(page)
    await scene(page, 1); const mine = page.getByTestId('own-thing'); await mine.getByLabel('How round it is').fill('0'); await mine.getByLabel('On a small wooden base').click(); await page.waitForTimeout(500)
    sb = await board(page); assert.deepEqual([sb.scenes[0].own[0].round, sb.scenes[0].own[0].stand], [0, !cup.stand]); await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(400); assert.equal((await board(page)).scenes[0].own[0].stand, cup.stand)
    // In another scene it is there to choose, and what is changed is changed in both.
    await scene(page, 2); await page.getByLabel('Thing', { exact: true }).first().selectOption({ label: 'My cup (yours)' }); await page.waitForTimeout(400); await mine.getByLabel('How round it is').fill('0.9'); await page.waitForTimeout(500)
    sb = await board(page); assert.deepEqual(sb.scenes.map((s) => s.own[0].round), [0.9, 0.9]); assert.equal(sb.scenes[1].parts[0].thing, cup.id)
    await page.getByText('Saved', { exact: true }).waitFor(); await page.waitForTimeout(1500); await page.reload(); await page.getByRole('button', { name: `Open ${sb.meta.title}` }).first().click(); await page.getByTestId('stage').waitFor(); assert.deepEqual(await board(page), sb, 'reopened exactly as it was'); await drawn(page)
    // The next film knows it too, and it is not lost when it is taken off the list.
    await alone(page, { act: 'show', thing: 'coin' }); await scene(page, 1); const list = page.getByLabel('The thing', { exact: true }); await list.selectOption({ label: 'My cup (yours)' }); await page.waitForTimeout(500); assert.equal((await board(page)).scenes[0].own.length, 1)
    await scene(page, 1); await page.getByRole('button', { name: 'Take it off my list' }).click(); await page.waitForTimeout(400); assert.equal((await board(page)).scenes[0].thing, cup.id); await list.selectOption('coin'); await page.waitForTimeout(400); assert.equal((await board(page)).scenes[0].own.length, 0); assert.equal(await list.locator('option', { hasText: '(yours)' }).count(), 0)
    await close(); return 'a photo was outlined, handle and all, became a thing, was changed, undone, used in a second scene and a second film, and reopened the same'
  },
  // A picture that comes without a background needs no outline, and a phone can do it all.
  async 'photo-phone'() {
    const { page, close } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); await paste(page, JSON.stringify({ meta: { title: 'Cup' }, scenes: [{ type: 'tabletop', act: 'show', durationInSeconds: 6, thing: 'coin', headline: 'My cup' }] }))
    await page.waitForTimeout(800); const list = page.getByLabel('The thing', { exact: true }); if (!(await list.isVisible())) await page.getByRole('button', { name: /^(Edit|This scene|Scene)/ }).first().click(); await list.selectOption('make'); await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'cup.png', mimeType: 'image/png', buffer: await cupPicture(page, false) })
    await page.getByText('the edge is already there').waitFor(); await page.getByLabel('What it is called').fill('Red cup'); await page.screenshot({ path: join(dir, 'photo-phone.png') }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await page.getByRole('button', { name: 'Make it a thing' }).click(); await page.getByTestId('own-thing').waitFor(); await drawn(page, 15); await close(); return 'a picture with no background became a thing on a phone without drawing anything'
  },
  // A journey and two sides, by hand.
  async history() {
    const { page, close } = await open(); await alone(page, { act: 'show', thing: 'coin', narrationText: 'My own words stay.' }); await scene(page, 1)
    const what = page.getByRole('group', { name: 'What happens' }); await what.getByRole('button', { name: /^Sail or travel/ }).click(); await page.waitForTimeout(600); let sb = await board(page); assert.equal(sb.scenes[0].act, 'voyage'); assert.ok(sb.scenes[0].parts.length > 1); assert.equal(sb.scenes[0].narrationText, 'My own words stay.'); await drawn(page)
    await scene(page, 1); const stops = sb.scenes[0].parts.length; await page.getByRole('button', { name: 'Add a stop' }).click(); await page.getByRole('textbox', { name: `Stop ${stops + 1}` }).fill('Grandpa’s island'); await page.getByText('is not on my list of places').waitFor()
    await page.getByLabel('It is near').fill('Honolulu'); await page.getByRole('button', { name: /^Honolulu/ }).click(); await page.waitForTimeout(500)
    sb = await board(page); const last = sb.scenes[0].parts.at(-1); assert.equal(last.label, 'Grandpa’s island'); assert.ok(Math.abs(last.coords[0] + 157.8) < 2, JSON.stringify(last)); await drawn(page)
    await scene(page, 1); await what.getByRole('button', { name: /^Two sides meet/ }).click(); await page.waitForTimeout(600); await page.getByLabel('Where they meet').selectOption('sea'); await page.getByLabel('How many').first().fill('30'); await page.keyboard.press('Tab'); await page.getByLabel('Ships').first().selectOption('junk'); await page.waitForTimeout(500)
    sb = await board(page); assert.deepEqual([sb.scenes[0].act, sb.scenes[0].ground, sb.scenes[0].parts[0].amount, sb.scenes[0].parts[0].thing], ['clash', 'sea', 30, 'junk']); await drawn(page); await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(400); assert.notEqual((await board(page)).scenes[0].parts[0].thing, 'junk')
    sb = await board(page); await page.getByText('Saved', { exact: true }).waitFor(); await page.waitForTimeout(1500); await page.reload(); await page.getByRole('button', { name: `Open ${sb.meta.title}` }).first().click(); await page.getByTestId('stage').waitFor(); assert.deepEqual(await board(page), sb, 'reopened exactly as it was'); await close(); return 'a journey with a place of my own and a sea battle, made by hand, undone and reopened the same'
  },
}
// A film of nothing but these scenes.
const alone = async (page, ...scenes) => { if (await page.getByRole('button', { name: 'I have a script' }).isVisible().catch(() => false)) await paste(page, JSON.stringify({ meta: { title: 'By hand' }, scenes: scenes.map((s) => ({ type: 'tabletop', durationInSeconds: 6, ...s })) })); else { await board(page); await page.getByLabel('Storyboard JSON').fill(JSON.stringify({ meta: { title: 'By hand' }, scenes: scenes.map((s) => ({ type: 'tabletop', durationInSeconds: 6, ...s })) })) } await page.waitForTimeout(900) }
// A red cup on a plain table, drawn here so that nobody's photo is needed.
const cupPicture = async (page, table = true) => Buffer.from(await page.evaluate((table) => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 900; c.height = 700; let seed = 7; const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (table) { const back = g.createLinearGradient(0, 0, 900, 700); back.addColorStop(0, '#CFC8BC'); back.addColorStop(1, '#E4DED2'); g.fillStyle = back; g.fillRect(0, 0, 900, 700) }
  g.lineWidth = 46; g.strokeStyle = '#A8301F'; g.beginPath(); g.ellipse(560, 350, 120, 130, 0, 0, 7); g.stroke(); const side = g.createLinearGradient(250, 0, 560, 0); side.addColorStop(0, '#7E2015'); side.addColorStop(0.35, '#E4573F'); side.addColorStop(1, '#8E2619'); g.fillStyle = side; g.beginPath(); g.roundRect(250, 130, 310, 440, 40); g.fill()
  g.fillStyle = '#F6E9D0'; g.beginPath(); g.arc(405, 350, 80, 0, 7); g.fill(); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${any() > 0.5 ? '255,255,255' : '0,0,0'},0.05)`; if (table) g.fillRect(any() * 900, any() * 700, 2, 2) }
  return c.toDataURL('image/png').split(',')[1]
}, table), 'base64')
async function makeCup(page) {
  await page.getByLabel('The thing', { exact: true }).selectOption('make'); await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'IMG_2041.png', mimeType: 'image/png', buffer: await cupPicture(page) })
  const paper = page.getByTestId('scissors'); await paper.waitFor(); await page.waitForTimeout(400); const r = await paper.boundingBox(), at = ([x, y]) => [r.x + x * r.width, r.y + y * r.height], loop = [[0.23, 0.13], [0.65, 0.13], [0.8, 0.28], [0.8, 0.74], [0.64, 0.88], [0.24, 0.88], [0.22, 0.5], [0.23, 0.15]]
  await page.mouse.move(...at(loop[0])); await page.mouse.down(); for (const p of loop.slice(1)) await page.mouse.move(...at(p), { steps: 10 }); await page.mouse.up(); await page.getByText('Missed a bit?').waitFor(); await page.screenshot({ path: join(dir, 'photo.png') })
  const called = page.getByLabel('What it is called'); assert.equal(await called.inputValue(), '', 'a camera’s own file name is not a name'); await called.fill('My cup'); await page.getByRole('button', { name: 'Make it a thing' }).click(); await page.getByTestId('own-thing').waitFor(); await page.waitForTimeout(600)
}
const story = { voyage: { act: 'voyage', headline: 'The road to *Canton*', parts: [{ label: 'London' }, { label: 'Calcutta' }, { label: 'Canton', keep: true }] }, clash: { act: 'clash', ground: 'field', tips: 'right', headline: 'Hastings', parts: [{ label: 'Saxons', who: 'soldier' }, { label: 'Normans', who: 'knight', thing: 'horse' }] } }
// One short film in each look, made into a file and held against the editor. The last three are a journey, a battle and a thing from a photo.
for (const [name, table] of [...['toys', 'clay', 'studio', 'banknote', 'collage', 'comic'].map((x) => [x, x]), ['voyage', 'toys'], ['clash', 'comic'], ['own', 'studio']]) tests[`export-${name}`] = async () => {
  const { page, close } = await open()
  if (story[name]) await alone(page, story[name]); else if (name === 'own') { await alone(page, { act: 'show', thing: 'coin', headline: 'My cup' }); await scene(page, 1); await makeCup(page) } else await paste(page, answer(table, (s) => s.act === 'split')); if (table === 'collage') { await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Style' }).click(); await page.getByRole('button', { name: 'Tall 9:16', exact: true }).click() }
  // Two seconds at twelve pictures a second: a test machine draws them without a graphics card.
  const sb = await board(page); sb.scenes[0].durationInSeconds = 2; sb.meta.fps = 12; sb.meta.table = table; sb.scenes[0].turnAt = story[name] ? 1 : undefined; sb.scenes[0].parts.forEach((p, i) => { p.at = 0.2 + i * 0.2 }); await page.getByLabel('Storyboard JSON').fill(JSON.stringify(sb)); await page.waitForTimeout(900)
  const fps = sb.meta.fps, frames = 2 * fps, f = frames - 6, shown = join(dir, `${name}-editor.png`)
  await page.keyboard.press('Escape'); await page.evaluate((t) => window.__studioPlayer?.current?.seekTo(t), f); await page.getByTestId('stage').focus(); await page.keyboard.press('End'); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(500); await drawn(page, 12); await page.waitForTimeout(6000); await page.getByTestId('stage').screenshot({ path: shown, scale: 'css' })
  await page.getByRole('button', { name: 'Export', exact: true }).click(); await page.getByLabel('Export size').selectOption({ index: 1 })
  const start = Date.now(), wait = page.waitForEvent('download', { timeout: 900000 }); await page.getByRole('button', { name: 'Render MP4' }).click()
  const path = join(dir, `${name}.mp4`); await (await wait).saveAs(path); const took = Math.round((Date.now() - start) / 1000)
  const v = JSON.parse(sh('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-of', 'json', path)).streams.find((s) => s.codec_type === 'video'); assert.equal(Number(v.nb_read_frames), frames)
  const size = sh('identify', '-format', '%wx%h!', shown).toString(), a = join(dir, `${name}-file.png`), far = []
  for (const n of [frames - 6, 5]) { sh('ffmpeg', '-y', '-loglevel', 'error', '-ss', String((n - 0.25) / fps), '-i', path, '-frames:v', '1', a); let out = '(0)'; sh('convert', shown, '-alpha', 'off', '-blur', '0x2', `${a}.b.png`); sh('convert', a, '-resize', size, '-blur', '0x2', `${a}.a.png`); try { sh('compare', '-metric', 'RMSE', `${a}.a.png`, `${a}.b.png`, 'null:') } catch (e) { out = String(e.stderr) } far.push(Number(/\(([\d.e-]+)\)/.exec(out)?.[1] ?? 1)); sh('rm', '-f', `${a}.a.png`, `${a}.b.png`) }
  sh('ffmpeg', '-y', '-loglevel', 'error', '-ss', String((frames - 6.25) / fps), '-i', path, '-frames:v', '1', a)
  assert.ok(far[0] < 0.045 && far[0] < far[1] * 0.6, `file against editor ${far[0].toFixed(3)}, an early frame ${far[1].toFixed(3)}`)
  await close(); return `${v.width}x${v.height}, ${frames} frames in ${took} s; the file matches the editor (${far[0].toFixed(3)}; an early frame is ${far[1].toFixed(3)} away)`
}
let failed = 0
for (const [name, run] of Object.entries(tests)) {
  if (only && !only.includes(name)) continue
  try { console.log(`ok   ${name}: ${await run()}`) } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e.message).slice(0, 700)}`) }
}
process.exit(failed ? 1 : 0)
