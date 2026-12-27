// The six pictures of the example film on the first screen, in three shapes,
// taken from the studio's own player. Run it again after a change to how the
// table looks. node --no-warnings scripts/table-stills.mjs <dev>/studio
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { withAspect } from '../src/studio/schema.ts'
import { tableFilm } from '../src/studio/table/film.ts'
import { lookIds } from '../src/studio/table/schema.ts'
const url = process.argv[2] ?? 'http://localhost:3161/studio', to = join(import.meta.dirname, '../public/studio/table'); mkdirSync(to, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
await Promise.all([['16:9', 720], ['9:16', 320], ['1:1', 480]].map(async ([shape, wide]) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } }); page.setDefaultTimeout(60000)
  await page.goto(url); await page.getByRole('button', { name: /^See a finished one/ }).click(); await page.getByRole('button', { name: 'Code', exact: true }).click()
  for (const look of lookIds) {
    const film = withAspect(tableFilm(look), shape); await page.getByLabel('Storyboard JSON').fill(JSON.stringify({ ...film, meta: { ...film.meta, captions: 'off' }, scenes: [film.scenes[2]] })); await page.waitForTimeout(900)
    await page.evaluate((f) => window.__studioPlayer.current.seekTo(f), Math.round(film.scenes[2].durationInSeconds * film.meta.fps) - 12)
    await page.waitForTimeout(700); for (let i = 0; i < 2; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 500))))
    const png = await page.getByTestId('stage').screenshot(); execFileSync('convert', ['png:-', '-resize', `${wide}x`, '-quality', '84', join(to, `${look}-${shape.replace(':', 'x')}.webp`)], { input: png })
  }
}))
await browser.close()
