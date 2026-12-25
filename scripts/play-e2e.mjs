// A story with characters, in a real browser: a topic, the prompt, a chatbot's
// plain answer pasted back, a shot changed by hand, the picture of every shot,
// a phone, and a real MP4.
// node --no-warnings scripts/play-e2e.mjs <server>/studio <outDir> [only,these] [answer.txt]
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { stories } from '../src/studio/play/stories.ts'

const url = process.argv[2] || 'http://localhost:3000/studio', dir = process.argv[3] || '/tmp/play-e2e', only = process.argv[4]?.split(',').filter(Boolean), answer = process.argv[5] ? readFileSync(process.argv[5], 'utf8') : stories[0].text
mkdirSync(dir, { recursive: true })
async function open(more = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...more }), page = await context.newPage(), errors = []
  page.setDefaultTimeout(60000); page.on('pageerror', (e) => errors.push(e.message))
  await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin, (r) => r.fulfill({ json: { success: true, billable: false, classification: 'development' } }))
  await page.goto(url); await page.getByLabel('Topic', { exact: true }).waitFor()
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t } })
  return { page, close: async () => { assert.deepEqual(errors, []); await browser.close() } }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function make(page, name = '') {
  await page.getByLabel('Topic', { exact: true }).fill('The Canton system'); await page.getByRole('button', { name: 'Start', exact: true }).click()
  await button(page, 'In this town').click(); await button(page, 'Copy the prompt').click()
  const asked = await page.evaluate(() => window.__copied); assert.match(asked, /The Canton system/); assert.match(asked, /45 seconds/); assert.match(asked, /one strange but true rule/)
  if (name) await page.screenshot({ path: join(dir, `${name}-ask.png`), fullPage: true })
  await page.getByLabel('Have the narrator read it out loud').uncheck()
  await page.getByLabel('Your script').fill(answer); await button(page, 'Make my film').click(); await page.getByTestId('stage').waitFor()
}
const colours = (page) => page.getByTestId('stage').locator('xpath=..').locator('canvas').first().evaluate((c) => { const t = document.createElement('canvas'); t.width = 64; t.height = 64; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return seen.size })
const drawn = async (page) => { for (let i = 0; i < 80; i++) { if ((await colours(page).catch(() => 0)) > 30) return; await page.waitForTimeout(500) } throw new Error('the picture stayed empty') }

const tests = {
  async flow() {
    const { page, close } = await open()
    await page.screenshot({ path: join(dir, 'home.png') })
    await make(page, 'wide'); await drawn(page); await page.waitForTimeout(1500); await page.screenshot({ path: join(dir, 'editor.png') })
    await page.getByRole('list', { name: 'Scenes' }).getByRole('button').first().click(); await page.getByLabel(/^Shot 1/).fill('Liu dances | wide'); await page.waitForTimeout(1200); await drawn(page)
    await page.screenshot({ path: join(dir, 'shot-changed.png') }); await close()
  },
  async sheet() {
    const { page, close } = await open(); await make(page); await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Script' }).click()
    const t = Date.now(), [file] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), page.getByRole('button', { name: '1. Save the picture of every shot' }).click()])
    await file.saveAs(join(dir, 'every-shot.jpg')); console.log(`  the picture of every shot took ${((Date.now() - t) / 1000).toFixed(0)} s`)
    await button(page, '2. Copy what to ask').click(); const asked = await page.evaluate(() => window.__copied); assert.match(asked, /^TITLE:/m); assert.match(asked, /^SAY:/m); assert.match(asked, /^- /m); await close()
  },
  async phone() {
    const { page, close } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await page.screenshot({ path: join(dir, 'phone-home.png') })
    await make(page, 'phone'); await drawn(page); await page.waitForTimeout(1200); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await page.screenshot({ path: join(dir, 'phone-film.png') }); await close()
  },
  async film() {
    const { page, close } = await open(); await make(page); await page.getByRole('button', { name: /^Export/ }).first().click(); await page.waitForTimeout(800); await page.screenshot({ path: join(dir, 'export.png') })
    const t = Date.now(), [file] = await Promise.all([page.waitForEvent('download', { timeout: 1500000 }), page.getByRole('button', { name: /MP4|Make the video|Export video/ }).first().click()])
    await file.saveAs(join(dir, 'film.mp4')); console.log(`  the film took ${((Date.now() - t) / 1000).toFixed(0)} s`); await close()
  },
}
let bad = 0
for (const [name, run] of Object.entries(tests)) { if (only?.length && !only.includes(name)) continue; try { await run(); console.log('ok  ', name) } catch (e) { bad++; console.log('FAIL', name, e.message.slice(0, 900)) } }
process.exit(bad ? 1 : 0)
