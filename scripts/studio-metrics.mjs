// Measures every display face, and the faces of labels and notes at their bold, so that text can be fitted to a box exactly and
// the same way everywhere, before any font has loaded. Writes src/studio/metrics.ts.
// Run after adding a font: node scripts/studio-metrics.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { fontPairs } from '../src/studio/themes.ts'
const css = readFileSync('app/studio/fonts.css', 'utf8')
const chars = [...Array.from({ length: 95 }, (_, i) => 32 + i), ...Array.from({ length: 96 }, (_, i) => 160 + i), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026, 0x20ac]
const faces = [...Object.values(fontPairs), ...[...new Set(Object.values(fontPairs).map((f) => f.text))].map((display) => ({ display, weight: 700 }))].map((f) => {
  const family = /"([^"]+)"/.exec(f.display)[1]
  const [, weight, file] = new RegExp(`font-family:"${family}";font-weight:([^;]+);[^}]*url\\("([^"]+-latin\\.woff2)"\\)`).exec(css)
  return { family, use: f.weight, weight, data: readFileSync('public' + file).toString('base64') }
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
const page = await browser.newPage()
const out = await page.evaluate(async ({ faces, chars }) => {
  const g = document.createElement('canvas').getContext('2d'), out = {}
  for (const { family, use, weight, data } of faces) {
    const face = new FontFace(family, `url(data:font/woff2;base64,${data})`, { weight })
    document.fonts.add(await face.load())
    g.font = `${use} 1000px "${family}"`
    out[family] = chars.map((c) => Math.round(g.measureText(String.fromCodePoint(c)).width))
  }
  return out
}, { faces, chars })
await browser.close()
writeFileSync('src/studio/metrics.ts', `// Made by scripts/studio-metrics.mjs: letter widths in thousandths of the type size.
export const measured = "${String.fromCodePoint(...chars).replace(/["\\]/g, '\\$&').replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.codePointAt(0).toString(16).padStart(4, '0'))}";
export const metrics: Record<string, number[]> = {
${Object.entries(out).map(([k, v]) => `  "${k}": [${v}],`).join('\n')}
};
`)
