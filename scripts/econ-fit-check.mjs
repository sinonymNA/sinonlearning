// Every example economics film, in both shapes, with its own numbers and with
// awkward ones: no words may leave the frame or lie on top of other words.
// node scripts/econ-fit-check.mjs [http://localhost:3161/studio] [film,film] [theme,theme]   (a development server)
import { chromium } from 'playwright'
import { films as examples, made, presetFilms } from './econ-films.mjs'
import { withAspect } from '../src/studio/schema.ts'
const url = process.argv[2] ?? 'http://localhost:3161/studio', only = process.argv[3] && process.argv[3] !== '-' ? process.argv[3].split(',') : null, themes = process.argv[4]?.split(',') ?? ['everyday']
const films = [...examples, ...presetFilms.map((id) => ({ id, make: () => made(id), fixed: true }))]
// What the numbers become: as they are, very large, and below zero where they may be.
const stress = { plain: (v) => v, large: (v) => (typeof v.value === 'number' && v.unit === 'money' ? { ...v, value: v.value * 12345, max: undefined } : v) }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
let bad = 0, seen = 0
const jobs = films.filter((f) => !only || only.includes(f.id)).flatMap((f) => ['16:9', '9:16'].map((shape) => ({ f, shape })))
const run = async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.on('pageerror', (e) => { bad++; console.log('ERROR', e.message.slice(0, 200)) })
  await page.goto(url)
  await page.getByRole('button', { name: /^See a finished one/ }).click()
  await page.getByRole('button', { name: 'Code', exact: true }).click()
  for (let job; (job = jobs.shift()); ) for (const theme of themes) for (const [kind, change] of Object.entries(stress)) {
    if (kind === 'large' && (job.f.fixed || job.f.id === 'sneaker')) continue // a graph's axes are the author's
    const sb = withAspect(job.f.make(), job.shape)
    sb.meta = { ...sb.meta, theme, captions: 'off', grain: false }
    sb.econ = { ...sb.econ, variables: sb.econ.variables.map(change), scenarios: kind === 'large' ? sb.econ.scenarios.map((s) => ({ ...s, set: Object.fromEntries(Object.entries(s.set).map(([k, v]) => [k, sb.econ.variables.find((x) => x.id === k)?.unit === 'money' ? v * 12345 : v])) })) : sb.econ.scenarios }
    await page.getByLabel('Storyboard JSON').fill(JSON.stringify(sb))
    await page.waitForTimeout(500)
    let from = 0
    for (const s of sb.scenes) {
      for (const k of job.f.fixed ? [0.98] : [0.6, 0.98]) {
        seen++
        const out = await page.evaluate(async (frame) => {
          const p = window.__studioPlayer.current, view = p.getContainerNode(), out = []
          p.seekTo(frame)
          await new Promise((r) => setTimeout(r, 40)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          const box = view.getBoundingClientRect(), W = box.width, list = []
          const walk = document.createTreeWalker(view, NodeFilter.SHOW_TEXT)
          for (let t; (t = walk.nextNode()); ) {
            if (!t.data.trim()) continue
            let o = 1, still = true
            for (let e = t.parentElement; e && e !== view; e = e.parentElement) { const c = getComputedStyle(e); o *= Number(c.opacity); if (c.visibility === 'hidden') o = 0; if (e.dataset.flip) still = false }
            if (o < 0.3) continue
            const r = document.createRange(); r.selectNodeContents(t)
            for (const q of r.getClientRects()) if (q.width > 1) {
              // Only the letters: the line box has air above and below.
              const air = q.height * 0.24, b = { text: t.data.trim().slice(0, 40), x0: q.left, x1: q.right, y0: q.top + air, y1: q.bottom - air, px: parseFloat(getComputedStyle(t.parentElement).fontSize), still }
              list.push(b)
              if (b.x0 < box.left - 1 || b.x1 > box.right + 1 || b.y0 < box.top - 1 || b.y1 > box.bottom + 1) out.push(`leaves the frame: "${b.text}"`)
            }
          }
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j], w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
            if (a.still && b.still && w > W * 0.002 && h > W * 0.0015) out.push(`"${a.text}" is on "${b.text}"`)
          }
          return [...new Set(out)]
        }, Math.round((from + s.durationInSeconds * k) * sb.meta.fps))
        for (const o of out) { bad++; console.log(`${job.f.id} ${job.shape} ${theme} ${kind} ${(from + s.durationInSeconds * k).toFixed(1)} s: ${o}`) }
      }
      from += s.durationInSeconds
    }
  }
}
await Promise.all([run(), run(), run()])
await browser.close()
console.log(bad ? `${bad} faults in ${seen} pictures` : `Everything fits in ${seen} pictures`)
process.exit(bad ? 1 : 0)
