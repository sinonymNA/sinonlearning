// Stills from Movy at given moments, drawn by the real exporter's
// thumbnail (so they are exactly what a video would show), plus the page.
// node scripts/studio-shot.mjs <url> <outDir> <seconds,seconds,...> [storyboard.json] ['{"theme":"daylight"}']
// Seconds "all" takes one still late in every scene.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const [url = 'http://localhost:3000/studio', out = '.', times = 'all', file, meta] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 400)))
  // Pictures that are looked up come from the app's own shelf, so that this works without Wikimedia.
  const shelf = ['canton', 'den', 'porcelain', 'hong-bowl-photo', 'letter', 'victoria'], origin = new URL(url).origin
  await page.route('https://en.wikipedia.org/**', (r) => r.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } }))
  await page.route('https://commons.wikimedia.org/**', (r) => {
    const words = new URL(r.request().url()).searchParams.get('gsrsearch') ?? '', n = [...words].reduce((a, c) => a + c.charCodeAt(0), 0) % shelf.length, at = `${origin}/studio/china/${shelf[n]}.webp`
    return r.fulfill({ json: { query: { pages: { 1: { pageid: n + 1, index: 1, title: `File:Stand-in for ${words.replace(' filetype:bitmap', '')}.webp`, imageinfo: [{ url: at, thumburl: at, width: 1600, mime: 'image/webp', descriptionurl: at, extmetadata: { LicenseShortName: { value: 'Public domain' } } }] } } } }, headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto(url)
  await page.getByRole('button', { name: /^See a finished one/ }).click()
  await page.getByRole('button', { name: 'Code', exact: true }).click()
  const box = page.getByLabel('Storyboard JSON')
  let sb = file && file !== '-' ? JSON.parse(readFileSync(file, 'utf8')) : JSON.parse(await box.inputValue())
  sb = { ...sb, meta: { ...sb.meta, ...(meta ? JSON.parse(meta) : {}) } }
  if (sb.meta.aspectRatio) { delete sb.meta.width; delete sb.meta.height }
  await box.fill(JSON.stringify(sb))
  await page.waitForTimeout(/Special:MediaSearch/.test(JSON.stringify(sb)) ? 3500 : 1200)
  const wrong = (await page.getByRole('alert').allInnerTexts()).filter((t) => t.trim())
  if (wrong.length) throw new Error('That storyboard was refused:\n' + wrong.join('\n'))
  await page.screenshot({ path: `${out}/page.png` })
  let from = 0
  const all = sb.scenes.map((s) => { const t = from + s.durationInSeconds * 0.82; from += s.durationInSeconds; return t })
  let i = 0
  for (const t of times === 'all' ? all : times.split(',').map(Number)) {
    // A long film is wider than its window: the strip is rolled along first.
    await page.locator('[data-strip]').first().evaluate((el, k) => { let box = el; while (box && box.scrollWidth <= box.clientWidth + 4) box = box.parentElement; if (box) box.scrollLeft = k * box.scrollWidth - box.clientWidth / 2 }, t / from)
    await page.waitForTimeout(60)
    const now = await page.locator('[data-strip] > div').first().boundingBox()
    await page.mouse.click(now.x + (t / from) * (now.width - 40), now.y + 8)
    await page.waitForTimeout(150)
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const wait = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Thumbnail/ }).click()
    await (await wait).saveAs(`${out}/${String(i++).padStart(2, '0')}.png`)
    await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()
  }
  console.log(`${i} stills in ${out}`)
} finally {
  await browser.close()
}
