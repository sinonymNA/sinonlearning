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
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; navigator.clipboard.readText = async () => window.__copied })
  return { page, close: async () => { assert.deepEqual(errors, []); await browser.close() } }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function make(page, name = '', quiet = true) {
  await page.getByLabel('Topic', { exact: true }).fill('The Canton system'); await page.getByRole('button', { name: 'Start', exact: true }).click()
  // Start has copied the prompt already.
  await page.getByText('Your prompt is copied').waitFor(); if (name) await page.screenshot({ path: join(dir, `${name}-easy.png`), fullPage: true })
  assert.match(await page.evaluate(() => window.__copied), /YOUR FIRST MESSAGE/)
  await page.getByText('More choices').click(); assert.match(await page.evaluate(() => window.__copied), /one strange but true rule/); await button(page, 'You are').click(); await button(page, 'Copy the prompt').click()
  const asked = await page.evaluate(() => window.__copied); assert.match(asked, /The Canton system/); assert.match(asked, /45 seconds/); assert.match(asked, /the viewer is the main character/)
  if (name) await page.screenshot({ path: join(dir, `${name}-ask.png`), fullPage: true })
  if (quiet) await page.getByLabel('Have the narrator read it out loud').uncheck()
  // The list of stories is not a script, and nothing is lost by pasting it.
  await page.evaluate(() => { window.__copied = '1. In this town...\n2. You are...\n3. A king...\nWhich number?' }); await button(page, 'Paste and make my film').click(); await page.getByText('That is the list of stories').waitFor()
  await page.evaluate((t) => { window.__copied = t }, answer); await button(page, 'Paste and make my film').click(); await page.getByTestId('stage').waitFor()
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
  // With no voice on the device: one press, and the film is made, the voice fetched and every scene read. (The voice is a stand-in here.)
  async voice() {
    const { page, close } = await open()
    await page.context().route('**/studio-voice/kokoro.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `
      class T { constructor(t, d, dims) { this.data = d; this.dims = dims } }
      export const env = {}
      export const KokoroTTS = { async from_pretrained(id, o) {
        o.progress_callback({ status: 'progress', file: 'onnx', loaded: 9e7, total: 9.2e7 })
        await (await caches.open('transformers-cache')).put('https://huggingface.co/' + id + '/resolve/main/onnx/model_quantized.onnx', new Response('x'))
        return { tokenizer: (s) => ({ input_ids: new T('int64', s, [1, s.length]) }),
          model: async ({ input_ids, style }) => { if (/[{\\[]/.test(input_ids.data)) throw new Error('a mark was left in: ' + input_ids.data); const n = 24000 * (0.4 + input_ids.data.length * 0.06); return { waveform: { data: Float32Array.from({ length: n }, (_, i) => (i < 4000 || i > n - 4000 ? 0 : 0.2 * Math.sin(i / 20))) } } },
          async generate(text, { speed }) { return this.generate_from_ids(this.tokenizer(text).input_ids, { speed }) } }
      } }` }))
    await make(page, '', false); await page.getByText(/\d+ scenes read\./).waitFor({ timeout: 90000 }); assert.equal(await page.getByRole('dialog', { name: 'Narrator' }).count(), 0); await close()
  },
  // Music chosen once is under every film made after that, on this device.
  async music() {
    const { page, close } = await open(); await page.getByLabel('Topic', { exact: true }).fill('Salt'); await page.getByRole('button', { name: 'Start', exact: true }).click(); await page.getByText('More choices').click()
    const n = 44100, b = Buffer.alloc(44 + n * 2); b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(n, 24); b.writeUInt32LE(n * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
    await page.getByLabel('Choose my music').setInputFiles({ name: 'my song.wav', mimeType: 'audio/wav', buffer: b }); await page.getByText('my song.wav plays under every new film').waitFor(); await page.waitForTimeout(500)
    await page.reload(); await page.getByText('Your films').waitFor(); await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; navigator.clipboard.readText = async () => window.__copied }); await make(page); await button(page, 'Code').click(); const sb = JSON.parse(await page.getByLabel('Storyboard JSON').inputValue()); assert.equal(sb.meta.musicName, 'my song.wav'); assert.match(sb.meta.musicUrl, /^media:/); assert.equal(sb.meta.captions, 'bold'); await close()
  },
  // A lesson: asked for in minutes, answered with chapters and questions, wide for the board.
  async lesson() {
    const { page, close } = await open(); await page.getByLabel('What kind of video').selectOption('lesson'); await page.getByLabel('Length of the video, in minutes').fill('6'); await page.getByLabel('Topic', { exact: true }).fill('What the Federal Reserve does'); await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.getByText('Your prompt is copied').waitFor(); await page.getByText('It offers three stories').waitFor(); const asked = await page.evaluate(() => window.__copied); assert.match(asked, /about 6 minutes/); assert.match(asked, /ANSWER:/)
    await page.getByText('More choices').click(); await page.getByLabel('Have the narrator read it out loud').uncheck(); await page.evaluate((t) => { window.__copied = t }, stories.find((x) => x.id === 'fed').text); await button(page, 'Paste and make my film').click()
    await page.getByTestId('stage').waitFor(); await button(page, 'Code').click(); const sb = JSON.parse(await page.getByLabel('Storyboard JSON').inputValue()); assert.equal(sb.meta.aspectRatio, '16:9'); assert.equal(sb.scenes.filter((x) => x.type === 'question').length, 5)
    await page.getByText(/^The bit it keeps ready/).first().click(); await page.locator('[data-board=word]').first().waitFor(); await close()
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
