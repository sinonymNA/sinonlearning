// The author's toy in its six poses, cut out, for the pages of the studio.
// Run it again after a change to src/studio/table/person.js.
// node scripts/host-stills.mjs <dev>/studio
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
const url = process.argv[2] ?? 'http://localhost:3161/studio', to = join(import.meta.dirname, '../public/studio/host'); mkdirSync(to, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }), page = await browser.newPage(); page.setDefaultTimeout(60000)
await page.goto(url); await page.waitForFunction(() => window.__hostPicture)
for (const pose of ['rest', 'point', 'think', 'thumb', 'wow', 'explain']) {
  const png = await page.evaluate(async (p) => { const b = await (await fetch(await window.__hostPicture({ coat: '#E8553A', hat: 'none' }, p, 'toys', 560))).arrayBuffer(); return btoa([...new Uint8Array(b)].map((c) => String.fromCharCode(c)).join('')) }, pose)
  execFileSync('convert', ['png:-', '-quality', '86', '-define', 'webp:alpha-quality=95', join(to, `${pose}.webp`)], { input: Buffer.from(png, 'base64') })
}
await browser.close()
