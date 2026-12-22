// Bakes the backdrops of Story Studio's worlds, in every video shape: a worn
// journal page, a gallery wall, a war room table, a newsreel title card, a
// comic page and a detective's cork board. Leather, plaster, parquet and the
// table are Poly Haven textures (CC0); everything else is made here.
// node scripts/studio-worlds.mjs [dir for downloads] [world,world: only these]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'

const only = process.argv[3]?.split(',')
const dir = process.argv[2] || '/tmp/studio-worlds', out = new URL('../public/studio/worlds/', import.meta.url).pathname
mkdirSync(dir, { recursive: true })
mkdirSync(out, { recursive: true })
const textures = { leather: 'brown_leather', parquet: 'herringbone_parquet', plaster: 'plastered_wall_04', table: 'wood_table_worn' }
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

const light = (cx, cy, rx, ry, color, dark, edge = 0.78) => `<div style="position:absolute;inset:0;background:radial-gradient(ellipse ${rx}% ${ry}% at ${cx}% ${cy}%,${color} 0%,rgba(0,0,0,0) 70%)"></div><div style="position:absolute;inset:0;background:radial-gradient(ellipse ${rx * 1.35}% ${ry * 1.35}% at ${cx}% ${cy}%,rgba(0,0,0,0) 35%,${dark} 100%);opacity:${edge}"></div>`
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="position:absolute;left:0;top:0">${inner}</svg>`

// The planning table under a hanging lamp, with the corners of other papers.
function warroom(w, h) {
  const k = Math.min(w, h) / 1080
  const sheet = (x, y, W, H, turn, body, bg = '#D9CDA6') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${W * k}px;height:${H * k}px;transform:rotate(${turn}deg);background:${bg};box-shadow:0 ${8 * k}px ${22 * k}px rgba(0,0,0,.65);overflow:hidden">${body}</div>`
  const lines = (n) => `<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">${Array.from({ length: n }, (_, i) => `<path d="M8 ${14 + (i * 80) / n}H${[92, 84, 90, 70][i % 4]}" stroke="#4B452E" stroke-opacity=".55" stroke-width="1"/>`).join('')}</svg>`
  const grid = `<svg width="100%" height="100%">${Array.from({ length: 14 }, (_, i) => `<path d="M0 ${i * 40}H900M${i * 40} 0V900" stroke="#41604F" stroke-opacity=".5" stroke-width="2"/>`).join('')}<path d="M0 300C120 220 200 340 330 250S520 90 700 150" fill="none" stroke="#A33524" stroke-width="7" stroke-dasharray="22 14"/></svg>`
  const pencil = (x, y, turn, color) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${330 * k}px;height:${17 * k}px;transform:rotate(${turn}deg);background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(0,0,0,.35)),${color};box-shadow:0 ${7 * k}px ${9 * k}px rgba(0,0,0,.6);clip-path:none"><div style="position:absolute;right:${-34 * k}px;top:0;border-left:${34 * k}px solid #D9B98A;border-top:${8.5 * k}px solid transparent;border-bottom:${8.5 * k}px solid transparent"></div></div>`
  return `<div style="position:absolute;inset:0;background:${css.table};background-size:${1500 * k}px"></div><div style="position:absolute;inset:0;background:#8A8F68;mix-blend-mode:multiply"></div><div style="position:absolute;inset:0;background:rgba(30,32,16,.12)"></div>
  ${sheet(-250 * k, -230 * k, 560, 480, -11, grid, '#C9D3BC')}${sheet(w - 330 * k, -290 * k, 560, 520, 9, lines(16))}${sheet(-300 * k, h - 200 * k, 520, 620, 8, lines(18), '#E3D9B8')}${sheet(w - 290 * k, h - 180 * k, 620, 520, -7, grid, '#D3CBA2')}
  ${pencil(w * 0.3, h - 60 * k, -4, '#8E2A1C')}
  ${light(50, 44, 58, 66, 'rgba(255,226,160,.3)', '#0A0B05', 0.8)}`
}

// A title card from the silent screen: black, silver rules, a stepped sunburst.
function newsreel(w, h) {
  const k = Math.min(w, h) / 1080, m = 34 * k, cx = w / 2, cy = h * 1.08, R = Math.hypot(w, h) * 1.1
  const rays = Array.from({ length: 40 }, (_, i) => { const a = Math.PI + ((i + 0.0) / 40) * Math.PI, b = Math.PI + ((i + 0.5) / 40) * Math.PI; return `<path d="M${cx} ${cy}L${cx + Math.cos(a) * R} ${cy + Math.sin(a) * R}L${cx + Math.cos(b) * R} ${cy + Math.sin(b) * R}Z" fill="#FFFFFF" fill-opacity=".045"/>` }).join('')
  const rule = (o, t, a) => `<rect x="${o}" y="${o}" width="${w - o * 2}" height="${h - o * 2}" fill="none" stroke="#D8D2C4" stroke-opacity="${a}" stroke-width="${t}"/>`
  const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx * k} ${sy * k})" fill="none" stroke="#D8D2C4" stroke-opacity=".8"><path d="M0 150V96H48V48H96V0H150" stroke-width="7"/><path d="M0 116V76H28V28H76V0" stroke-width="3"/><path d="M0 0L64 64" stroke-width="3"/><circle cx="22" cy="22" r="9" fill="#D8D2C4" stroke="none"/></g>`
  return `<div style="position:absolute;inset:0;background:#191816"></div>${svg(w, h, `${rays}${rule(m, 7 * k, 0.75)}${rule(m + 15 * k, 2.5 * k, 0.6)}${corner(m, m, 1, 1)}${corner(w - m, m, -1, 1)}${corner(m, h - m, 1, -1)}${corner(w - m, h - m, -1, -1)}`)}
  ${light(50, 46, 60, 66, 'rgba(255,250,235,.12)', '#000000', 0.75)}`
}

// Flat ink, speed lines and halftone, as cheap paper took them.
function comic(w, h) {
  const step = 26, dots = []
  for (let y = 0, r = 0; y < h + step; y += step * 0.866, r++) for (let x = (r % 2) * step * 0.5; x < w + step; x += step) {
    const d = Math.hypot((x - w * 0.5) / w, (y - h * 0.42) / h), size = Math.min(step * 0.56, Math.max(0, (d - 0.2) * step * 1.35))
    if (size > 1) dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size.toFixed(1)}"/>`)
  }
  const cx = w * 0.5, cy = h * 0.42, R = Math.hypot(w, h), n = 26
  const rays = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = ((i + 0.5) / n) * Math.PI * 2; return `<path d="M${cx} ${cy}L${cx + Math.cos(a) * R} ${cy + Math.sin(a) * R}L${cx + Math.cos(b) * R} ${cy + Math.sin(b) * R}Z"/>` }).join('')
  return `<div style="position:absolute;inset:0;background:#1E66BC"></div>${svg(w, h, `<g fill="#17549F">${rays}</g><g fill="#0E3E80">${dots.join('')}</g>`)}`
}

// Cork, a warm lamp, old photographs and red string at the edges.
function casefile(w, h) {
  const k = Math.min(w, h) / 1080, roll = dice(19)
  const bits = Array.from({ length: Math.round((w * h) / 900) }, () => `<ellipse cx="${(roll() * w).toFixed(0)}" cy="${(roll() * h).toFixed(0)}" rx="${(1.5 + roll() * 6).toFixed(1)}" ry="${(1 + roll() * 3.5).toFixed(1)}" transform="rotate(${(roll() * 180).toFixed(0)} ${(roll() * w).toFixed(0)} 0)" fill="${['#4A2E14', '#C79A62', '#8A5E30', '#2E1B0B'][Math.floor(roll() * 4)]}" fill-opacity="${(0.2 + roll() * 0.45).toFixed(2)}"/>`).join('')
  const cork = svg(w, h, `<defs><filter id="ck" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="4" seed="4"/><feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.11  0 0 0 0 0.04  1.5 0 0 0 -0.55"/></filter></defs><rect width="${w}" height="${h}" fill="#A87843"/>${bits}<rect width="${w}" height="${h}" filter="url(#ck)" opacity=".75"/>`)
  const note = (x, y, W, H, turn, bg, n) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${W * k}px;height:${H * k}px;transform:rotate(${turn}deg);background:${bg};box-shadow:0 ${7 * k}px ${14 * k}px rgba(0,0,0,.55)"><svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">${Array.from({ length: n }, (_, i) => `<path d="M10 ${20 + (i * 70) / n}H${[88, 80, 86, 60][i % 4]}" stroke="#3A332A" stroke-opacity=".5" stroke-width="1.4"/>`).join('')}</svg></div>`
  const pin = (x, y) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="7" cy="11" rx="13" ry="8" fill="#000" fill-opacity=".4"/><circle r="13" fill="#A81E1E"/><circle cx="-4" cy="-4" r="5" fill="#F08A80"/></g>`
  const pts = [[w * 0.035, h * 0.2], [w * 0.3, h * 0.025], [w * 0.72, h * 0.035], [w * 0.97, h * 0.24], [w * 0.95, h * 0.8]]
  const string = pts.slice(1).map((p, i) => { const q = pts[i]; return `<path d="M${q}Q${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2 + 26 * k} ${p}" fill="none" stroke="#5E0F0F" stroke-width="${7 * k}"/><path d="M${q}Q${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2 + 26 * k} ${p}" fill="none" stroke="#C22A25" stroke-width="${4.5 * k}"/>` }).join('')
  return `${cork}<div style="position:absolute;inset:0;background:rgba(38,19,6,.46)"></div>
  ${note(-140 * k, h * 0.1, 210, 270, -8, '#E9DDA6', 9)}${note(w - 120 * k, h * 0.16, 230, 180, 7, '#EFE9D8', 6)}${note(w - 130 * k, h * 0.76, 240, 300, -6, '#E4DCC4', 10)}${note(-160 * k, h * 0.76, 230, 190, 6, '#D9E0DC', 6)}
  ${svg(w, h, string + pts.map((p) => pin(...p)).join(''))}
  ${light(50, 42, 58, 66, 'rgba(255,214,140,.32)', '#120803', 0.9)}`
}
const worlds = { journal, museum, warroom, newsreel, comic, casefile }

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
await Promise.all([['wide', 1920, 1080], ['tall', 1080, 1920], ['square', 1080, 1080]].flatMap(([shape, w, h]) => Object.entries(worlds).filter(([k]) => !only || only.includes(k)).map(([k, draw]) => shot(`${k}-${shape}`, w, h, draw(w, h)))))
if (!only) await shot('paper', 1000, 1000, `<div style="position:absolute;inset:0;background:#E8D7B2"></div><div style="position:absolute;left:-90px;top:-90px">${paper(1180, 1180, { seed: 91, ring: false, creases: false, torn: 0 })}</div>`)
await browser.close()
writeFileSync(join(out, 'CREDITS.md'), `# Backdrops\n\nMade by scripts/studio-worlds.mjs.\n\n${Object.values(textures).map((id) => `- ${id.replace(/_/g, ' ')}: Poly Haven, CC0, https://polyhaven.com/a/${id}`).join('\n')}\n- Paper, stains and torn edges: original to this project.\n`)
