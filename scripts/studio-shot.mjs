// Screenshots the Story Studio preview at given moments (development server only).
// node scripts/studio-shot.mjs <url> <outDir> <seconds,seconds,...> [16:9|9:16] [storyboard.json]
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const [url = 'http://localhost:3000/studio', out = '.', times = '1,5', aspect = '16:9', file] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 400)))
  if (file) await page.addInitScript((s) => localStorage.setItem('storystudio:v1', s), readFileSync(file, 'utf8'))
  await page.goto(url)
  await page.getByRole('button', { name: 'Render' }).waitFor({ timeout: 60000 })
  if (aspect === '9:16') await page.getByRole('button', { name: 'Switch to 9:16' }).click()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}/page.png` })
  const player = page.locator('.__remotion-player')
  for (const t of times.split(',')) {
    await page.evaluate((f) => window.__studioPlayer.current.seekTo(f), Math.round(Number(t) * 30))
    await page.waitForTimeout(500)
    await player.screenshot({ path: `${out}/t${t}.png` })
  }
  console.log('done')
} finally {
  await browser.close()
}
