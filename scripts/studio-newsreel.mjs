// Draws public/studio/rice-news.mp4, the short original cartoon that plays on
// the television in Story Studio's example. Needs ffmpeg.
// node scripts/studio-newsreel.mjs
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const W = 960, H = 540, FPS = 24, N = FPS * 6
const uri = (f) => 'data:image/svg+xml;base64,' + readFileSync(`public/studio/stickers/${f}.svg`).toString('base64')
const wave = (y, amp, by, fill) => { let d = `M-40 ${H}V${y}`; for (let x = -40; x <= W + 40; x += 20) d += `L${x} ${(y + Math.sin(x / 74 + by) * amp + Math.sin(x / 31 + by * 1.7) * amp * 0.3).toFixed(1)}`; return `<path d="${d}V${H}Z" fill="${fill}"/>` }
const frame = (i) => {
  const t = i / FPS, x = -170 + t * 150, bob = Math.sin(t * 2.6) * 9
  const cloud = (cx, cy, s) => `<g transform="translate(${(((cx - t * 16) % 1160) + 1160) % 1160 - 100} ${cy}) scale(${s})" fill="#fff"><circle r="34"/><circle cx="38" cy="10" r="26"/><circle cx="-38" cy="12" r="24"/><rect x="-60" y="10" width="124" height="26" rx="13"/></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#bfd9d2"/><circle cx="690" cy="${150 + t * 3}" r="70" fill="#f6efd8"/>
    ${cloud(180, 96, 1)}${cloud(620, 60, 0.7)}${cloud(980, 130, 1.15)}
    <path d="M430 372L640 150L700 205L742 172L960 372Z" fill="#6f978a"/><path d="M640 150L586 207L618 200L640 224L668 196L700 205Z" fill="#fff"/>
    ${wave(352, 7, t * 1.1, '#3f7d6b')}
    <image href="${uri('kura-warehouse')}" x="700" y="222" width="190" height="160"/>
    <image href="${uri('rice-bale')}" x="640" y="330" width="76" height="47"/><image href="${uri('rice-bale')}" x="660" y="296" width="76" height="47"/>
    ${wave(382, 9, -t * 1.6, '#2c6353')}
    <g transform="translate(${x} ${196 + bob}) rotate(${(Math.sin(t * 2.6 + 0.8) * 3).toFixed(2)} 130 180)"><image href="${uri('trading-ship')}" width="280" height="236"/></g>
    ${wave(424, 12, t * 2.3, '#1c4a3c')}
    <rect y="446" width="${W}" height="94" fill="#0b2e21"/><rect y="446" width="${W}" height="7" fill="#fff"/><rect x="0" y="453" width="190" height="87" fill="#e8efe9"/>
    <text x="95" y="508" text-anchor="middle" font-family="A" font-size="34" fill="#0b2e21">1730</text>
    <text x="218" y="512" font-family="A" font-size="40" fill="#fff">RICE NOT YET GROWN: SOLD</text></svg>`
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: W, height: H } })
await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${readFileSync('public/fonts/studio/anton-latin.woff2').toString('base64')})}body{margin:0}svg{display:block}</style><div id="a"></div>`)
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27', '-g', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'public/studio/rice-news.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] })
for (let i = 0; i < N; i++) {
  await page.evaluate(async (svg) => { document.querySelector('#a').innerHTML = svg; await Promise.all([...document.querySelectorAll('image')].map((x) => x.decode?.())); await document.fonts.ready }, frame(i))
  ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 94 }))
}
ff.stdin.end()
await new Promise((done) => ff.on('close', done))
await browser.close()
