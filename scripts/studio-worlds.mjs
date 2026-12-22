// Bakes the backdrops of Story Studio's two "worlds": a worn journal page on a
// leather cover, and a gallery wall over a parquet floor, in every video shape.
// Leather, plaster and parquet are Poly Haven textures (CC0); the paper, its
// stains and its torn edge are made here.
// node scripts/studio-worlds.mjs [dir for downloads]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'

const dir = process.argv[2] || '/tmp/studio-worlds', out = new URL('../public/studio/worlds/', import.meta.url).pathname
mkdirSync(dir, { recursive: true })
mkdirSync(out, { recursive: true })
const textures = { leather: 'brown_leather', parquet: 'herringbone_parquet', plaster: 'plastered_wall_04' }
const css = {}
for (const [name, id] of Object.entries(textures)) {
  const file = join(dir, id + '.jpg')
  if (!existsSync(file)) {
    const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()
    const diffuse = files[Object.keys(files).find((k) => /^diff/i.test(k))]
    writeFileSync(file, Buffer.from(await (await fetch(diffuse['2k'].jpg.url)).arrayBuffer()))
  }
  css[name] = `url(data:image/jpeg;base64,${(await sharp(file).resize(1400).jpeg({ quality: 88 }).toBuffer()).toString('base64')})`
}

// Numbers that repeat, for stains that stay where they are.
const dice = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

// Aged paper: fibres, cloudy browning, foxing, a tide line, creases, and an edge that is darker than its middle.
function paper(w, h, { seed = 7, torn = 11, ring = true, creases = true, id = 'p' } = {}) {
  const roll = dice(seed)
  const spots = Array.from({ length: Math.round((w * h) / 26000) }, () => `<circle cx="${(roll() * w).toFixed(0)}" cy="${(roll() * h).toFixed(0)}" r="${(1 + roll() ** 4 * 11).toFixed(1)}" fill="#7A4A1C" fill-opacity="${(0.05 + roll() * 0.16).toFixed(2)}"/>`).join('')
  const R = Math.min(w, h) * 0.15, [cx, cy] = [w * 0.86, h * 0.13]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible">
  <defs>
    <filter id="${id}tear" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="5" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${torn * 3.4}" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="${id}cloud" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0032" numOctaves="4" seed="${seed + 2}"/><feColorMatrix values="0 0 0 0 0.50  0 0 0 0 0.30  0 0 0 0 0.10  1.7 0 0 0 -0.72"/></filter>
    <filter id="${id}fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.35 0.55" numOctaves="3" seed="${seed + 4}"/><feColorMatrix values="0 0 0 0 0.28  0 0 0 0 0.17  0 0 0 0 0.06  0.55 0 0 0 -0.2"/></filter>
    <filter id="${id}wob" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="${seed + 6}"/><feDisplacementMap in="SourceGraphic" scale="16"/></filter>
    <filter id="${id}soft"><feGaussianBlur stdDeviation="${Math.min(w, h) * 0.05}"/></filter>
    <clipPath id="${id}clip"><rect width="${w}" height="${h}"/></clipPath>
    <mask id="${id}shape"><rect x="${torn}" y="${torn}" width="${w - torn * 2}" height="${h - torn * 2}" fill="#fff" filter="url(#${id}tear)"/></mask>
  </defs>
  <g mask="url(#${id}shape)"><g clip-path="url(#${id}clip)">
    <rect width="${w}" height="${h}" fill="#E8D7B2"/>
    <rect width="${w}" height="${h}" filter="url(#${id}cloud)" opacity="0.6"/>
    ${spots}
    ${ring ? `<g filter="url(#${id}wob)" fill="none" stroke="#6B3F16"><circle cx="${cx}" cy="${cy}" r="${R}" stroke-width="9" stroke-opacity="0.2"/><circle cx="${cx + 2}" cy="${cy + 3}" r="${R * 0.94}" stroke-width="3" stroke-opacity="0.26"/><circle cx="${cx}" cy="${cy}" r="${R * 0.95}" fill="#6B3F16" fill-opacity="0.045" stroke="none"/></g>` : ''}
    ${creases ? `<g stroke-width="2"><path d="M0 ${h * 0.5}H${w}" stroke="#6B4A22" stroke-opacity="0.3"/><path d="M0 ${h * 0.5 + 2.5}H${w}" stroke="#FFF6DC" stroke-opacity="0.55"/><path d="M${w * 0.5} 0V${h}" stroke="#6B4A22" stroke-opacity="0.2"/><path d="M${w * 0.5 + 2.5} 0V${h}" stroke="#FFF6DC" stroke-opacity="0.45"/></g>` : ''}
    <rect width="${w}" height="${h}" filter="url(#${id}fibre)" opacity="0.55"/>
    <rect x="${-w * 0.03}" y="${-h * 0.03}" width="${w * 1.06}" height="${h * 1.06}" fill="none" stroke="#5A3411" stroke-opacity="0.62" stroke-width="${Math.min(w, h) * 0.12}" filter="url(#${id}soft)"/>
  </g></g></svg>`
}

function journal(w, h) {
  const m = Math.min(w, h) * 0.03
  const sheet = (x, y, turn, opts) => `<div style="position:absolute;left:${m + x}px;top:${m + y}px;width:${w - m * 2}px;height:${h - m * 2}px;transform:rotate(${turn}deg);filter:drop-shadow(0 6px 12px rgba(20,8,0,.6))">${paper(Math.round(w - m * 2), Math.round(h - m * 2), opts)}</div>`
  return `<div style="position:absolute;inset:0;background:${css.leather};background-size:900px"></div><div style="position:absolute;inset:0;background:rgba(24,10,2,.34)"></div>
  ${sheet(5, 7, 0.9, { seed: 31, ring: false, creases: false, id: 'b' })}${sheet(-3, 3, -0.5, { seed: 57, ring: false, creases: false, id: 'c' })}${sheet(0, 0, 0, { seed: 7, id: 'a' })}`
}

// The wall is dark at both sides, so that two of them join when the camera walks along.
function museum(w, h) {
  const tall = h > w * 1.2, floor = Math.round(h * (tall ? 0.125 : 0.135)), skirt = Math.round(Math.min(w, h) * 0.052), rail = Math.round(h * (tall ? 0.045 : 0.05))
  const wood = (dir = 180) => `linear-gradient(${dir}deg,#5B4632 0%,#2E2116 18%,#4A3725 40%,#3A2A1B 70%,#160E08 100%)`
  return `<div style="position:absolute;inset:0;background:${css.plaster};background-size:1100px"></div>
  <div style="position:absolute;inset:0;background:#2B5260;mix-blend-mode:multiply"></div><div style="position:absolute;inset:0;background:#1D4654;opacity:.42"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse ${tall ? '88% 56%' : '56% 82%'} at 50% ${tall ? 36 : 38}%,rgba(255,222,160,.3) 0%,rgba(255,206,140,.17) 42%,rgba(0,0,0,0) 72%)"></div>
  <div style="position:absolute;inset:0;background:radial-gradient(ellipse ${tall ? '120% 74%' : '78% 108%'} at 50% 40%,rgba(3,12,16,0) 42%,rgba(3,12,16,.72) 100%)"></div>
  <div style="position:absolute;left:0;right:0;top:${rail}px;height:${skirt * 0.3}px;background:linear-gradient(180deg,#D9B46A,#7A5A24 45%,#3B2A0F);box-shadow:0 8px 16px rgba(0,0,0,.45)"></div>
  <div style="position:absolute;left:0;right:0;top:0;height:${rail}px;background:rgba(2,9,12,.5)"></div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:${floor}px;overflow:hidden;perspective:${Math.round(h * 0.42)}px;perspective-origin:50% -60%;background:#1a100a">
    <div style="position:absolute;left:-60%;width:220%;bottom:0;height:${floor * 5}px;transform-origin:50% 100%;transform:rotateX(66deg);background:${css.parquet};background-size:${Math.round(Math.min(w, h) * 0.62)}px;"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,4,2,.72) 0%,rgba(8,4,2,.2) 42%,rgba(8,4,2,.34) 100%)"></div>
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 46% 90% at 50% 42%,rgba(255,214,150,.34),rgba(0,0,0,0) 80%)"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,2,1,.7),rgba(4,2,1,0) 28%,rgba(4,2,1,0) 72%,rgba(4,2,1,.7))"></div>
  </div>
  <div style="position:absolute;left:0;right:0;bottom:${floor}px;height:${skirt}px;background:${wood()};box-shadow:0 10px 18px rgba(0,0,0,.6)"></div>
  <div style="position:absolute;left:0;right:0;bottom:${floor}px;height:${skirt}px;background:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,0) 30%,rgba(0,0,0,0) 70%,rgba(0,0,0,.6))"></div>`
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
const shot = async (name, w, h, html, transparent) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(`<body style="margin:0;position:relative;width:${w}px;height:${h}px;overflow:hidden">${html}</body>`)
  await page.waitForTimeout(400)
  const png = await page.screenshot({ omitBackground: transparent })
  const info = await sharp(png).webp({ quality: 90, alphaQuality: 90 }).toFile(join(out, name + '.webp'))
  console.log(name, Math.round(info.size / 1024) + ' KB')
  await page.close()
}
await Promise.all([['wide', 1920, 1080], ['tall', 1080, 1920], ['square', 1080, 1080]].flatMap(([shape, w, h]) => [shot(`journal-${shape}`, w, h, journal(w, h)), shot(`museum-${shape}`, w, h, museum(w, h))]))
await shot('paper', 1000, 1000, `<div style="position:absolute;inset:0;background:#E8D7B2"></div><div style="position:absolute;left:-90px;top:-90px">${paper(1180, 1180, { seed: 91, ring: false, creases: false, torn: 0 })}</div>`)
await browser.close()
writeFileSync(join(out, 'CREDITS.md'), `# Backdrops\n\nMade by scripts/studio-worlds.mjs.\n\n${Object.values(textures).map((id) => `- ${id.replace(/_/g, ' ')}: Poly Haven, CC0, https://polyhaven.com/a/${id}`).join('\n')}\n- Paper, stains and torn edges: original to this project.\n`)
