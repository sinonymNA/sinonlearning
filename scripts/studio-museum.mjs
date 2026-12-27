// Builds the Studio's own index of Smithsonian pictures anyone may use (CC0),
// so a search happens in the browser and sends no words anywhere.
// Source: the Smithsonian Open Access data on AWS, which lists every record and
// holds every picture. A record is kept only when it says CC0 and its picture
// is really there. Output: public/studio/museum.json
//   node scripts/studio-museum.mjs [unit,unit]     (about 3 GB is read; nothing but the index is kept)
import { writeFileSync, mkdirSync } from 'node:fs'

const B = 'https://smithsonian-open-access.s3-us-west-2.amazonaws.com'
export const units = { npg: 'National Portrait Gallery', nmah: 'National Museum of American History', saam: 'Smithsonian American Art Museum', nmaahc: 'National Museum of African American History and Culture', npm: 'National Postal Museum', nasm: 'National Air and Space Museum' }
const wanted = process.argv[2]?.split(',') ?? Object.keys(units)
const get = async (url, tries = 4) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url)
      if (!r.ok) throw new Error(`${r.status} ${url}`)
      return await r.text()
    } catch (e) {
      if (i >= tries) throw e
      await new Promise((ok) => setTimeout(ok, 800 * 2 ** i))
    }
  }
}
const pool = async (list, n, f) => {
  const left = [...list]
  await Promise.all(Array.from({ length: n }, async () => { while (left.length) await f(left.shift()) }))
}
// Every JPEG a museum has there, with its size. Keys are listed in order, so
// each first letter pair can be read on its own.
async function pictures(unit) {
  const found = new Map()
  let token = ''
  do {
    const x = await get(`${B}/?list-type=2&prefix=media/${unit}/${token ? `&continuation-token=${encodeURIComponent(token)}` : ''}`)
    for (const m of x.matchAll(/<Key>media\/[a-z]+\/([^<]+)\.jpg<\/Key>.*?<Size>(\d+)/g)) found.set(m[1], Number(m[2]))
    token = /<NextContinuationToken>([^<]+)/.exec(x)?.[1] ?? ''
  } while (token)
  return found
}
const clean = (s = '') => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
const rows = []
for (const unit of wanted) {
  const began = Date.now()
  const have = await pictures(unit)
  const files = (await get(`${B}/metadata/edan/${unit}/index.txt`)).split('\n').map((l) => l.trim()).filter(Boolean)
  let seen = 0
  const mine = []
  await pool(files, 14, async (f) => {
    const text = await get(f).catch(() => '')
    for (const line of text.split('\n')) {
      if (!line.includes('CC0')) continue
      let d
      try { d = JSON.parse(line) } catch { continue }
      const dn = d.content?.descriptiveNonRepeating ?? {}, ft = d.content?.freetext ?? {}, ix = d.content?.indexedStructured ?? {}
      const m = (dn.online_media?.media ?? []).find((x) => x.usage?.access === 'CC0' && x.type === 'Images' && have.has(x.idsId))
      if (!m) continue
      seen++
      mine.push([
        clean(d.title).slice(0, 110),
        clean((ft.name ?? []).find((n) => /artist|maker|printer|engraver|photograph|designer|issu/i.test(n.label))?.content ?? '').replace(/, (born|active|\d).*$/, '').slice(0, 50),
        clean(ft.date?.[0]?.content ?? ix.date?.[0]).slice(0, 24),
        unit,
        m.idsId,
        dn.record_link ?? dn.guid ?? '',
        [...new Set([...(ix.object_type ?? []), ...(ix.topic ?? []), ...(ix.place ?? []).slice(0, 2)].map(clean))].join(' ').slice(0, 160),
        Math.round(have.get(m.idsId) / 1e5) / 10, // MB
      ])
    }
  })
  rows.push(...mine)
  console.log(unit, `${have.size} pictures, ${seen} CC0 records, ${((Date.now() - began) / 1000).toFixed(0)} s`)
}
// Smaller: no unnamed sitters, at most four of the same thing by the same hand,
// and nothing said twice. The app puts the addresses back together (museum.ts).
export const links = { npg: 'https://npg.si.edu/object/npg_', nmah: 'https://n2t.net/ark:/65665/ng49ca746', saam: 'https://americanart.si.edu/collections/search/artwork/?id=', nmaahc: 'https://nmaahc.si.edu/object/nmaahc_', npm: 'https://postalmuseum.si.edu/object/npm_', nasm: 'https://n2t.net/ark:/65665/nv9' }
const times = new Map(), names = Object.keys(units)
rows.sort((a, b) => (a[4] < b[4] ? -1 : 1)) // the files arrive in any order
const small = rows.flatMap(([title, maker, date, unit, id, link, words]) => {
  if (!title || /^(unidentified|untitled|unknown)\b/i.test(title) || /\bnude\b/i.test(title + words)) return []
  const key = title + '|' + maker, n = (times.get(key) ?? 0) + 1
  times.set(key, n)
  if (n > 4) return []
  const known = new Set(`${title} ${maker}`.toLowerCase().split(/\W+/))
  const extra = [...new Set(words.split(' '))].filter((w) => w.length > 2 && !known.has(w.toLowerCase()) && !/^(and|the|Person|with)$/.test(w)).join(' ').slice(0, 90)
  const page = link.replace('http://', 'https://')
  return [[title, /^unidentified/i.test(maker) ? '' : maker.replace(/,? (c\. )?\d{4}.*$/, ''), date, names.indexOf(unit), id.slice(unit.length + 1), page.startsWith(links[unit]) ? page.slice(links[unit].length) : page, extra]]
})
mkdirSync('public/studio', { recursive: true })
writeFileSync(process.env.OUT || 'public/studio/museum.json', JSON.stringify(small))
console.log(small.length, 'pictures')
