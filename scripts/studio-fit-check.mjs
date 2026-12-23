// No words may leave the frame. Loads one board holding every kind of scene
// with awkward text (long words, big numbers, long labels) and measures each
// line of type in every font, look and shape.
// node scripts/studio-fit-check.mjs [http://localhost:3161/studio]   (a development server)
// Add 1:1 (or any shapes, with commas) to check only those, and the word table
// to check the tabletop scenes instead (their words only, so with 3D switched off).
import { chromium } from 'playwright'
import { blankScene } from '../src/studio/schema.ts'
import { planned } from '../src/studio/battle.ts'
import { fontPairIds, themes } from '../src/studio/themes.ts'
const table = process.argv.includes('table'), shapesAsked = process.argv.slice(3).find((a) => a.includes(':'))
const url = process.argv[2] ?? 'http://localhost:3161/studio'
const pic = (n) => ({ mediaUrl: `/studio/pack/${n}.webp`, mediaType: 'image' })
const long = 'Industrialization transformed Constantinople and Massachusetts forever'
const vs = (layout, more) => ({ type: 'versus', layout, durationInSeconds: 4, headline: 'Constantinople against Massachusetts', left: { label: 'Constantinople and the empire', value: '1,250,000 soldiers', note: 'Counted by the government in 1914' }, right: { label: 'Massachusetts', value: '$9,875,000,000', note: 'A long note about where this comes from' }, ...more })
const onTable = (act, more) => ({ type: 'tabletop', act, headline: 'Industrialization *transformed* Constantinople', source: 'Bureau of Labor Statistics of the Commonwealth of Massachusetts, 1912', parts: [{ label: 'Transportation and industrialization', amount: 1250000 }, { label: 'Massachusetts', amount: 990000.5 }, { label: 'Labor', amount: 400000 }, { label: 'Constantinople', amount: 1900000, keep: true }], ...more })
const scenes = (table ? [...['show', 'split', 'stacks', 'price', 'pass', 'crowd', 'scale'].map((a) => onTable(a, { thing: 'burger', from: 1250000, to: 7300000.25, goods: 3, goodsThen: 12, buyers: 5, buyersThen: 20, number: '$7,300,000 million' })), onTable('split', { thing: 'paycheck' }), onTable('split', { thing: 'bill', parts: Array.from({ length: 8 }, (_, i) => ({ label: `Department ${i + 1} of Massachusetts`, amount: 10 + i * 7 })) }), onTable('scale', { headline: '', parts: [{ label: 'Four years of university in Massachusetts', amount: 250000, thing: 'book' }, { label: 'Four years of wages', amount: 160000, thing: 'coin' }] })] : [
  { type: 'title', kicker: 'Constantinople, 1453', title: long, subtitle: 'What everybody gets wrong about the Industrial Revolution', backdrop: 'map' },
  { type: 'title', title: 'Antidisestablishmentarianism', align: 'center' },
  { type: 'map', focusCoords: [29, 41], zoom: 5, headline: 'Constantinople, the Ottoman Empire', subtitle: 'After the conquest', pins: [{ label: 'Constantinople', coords: [29, 41] }] },
  { type: 'dataCallout', headline: 'How much did industrialization cost?', metric: '7,300,000 kilograms', sublabel: 'Of coal burned every single day in the city' },
  { type: 'dataCallout', headline: 'The price of a tulip', metric: '1,100%', chartPoints: [1, 3, 9, 2], chartNames: ['1634', '1635', '1636', '1637'], chartLabel: 'Guilders for one bulb, by year' },
  { type: 'dataCallout', headline: 'Three reasons', bulletPoints: ['The harvest failed two years in a row', 'Bread cost more than a day of work', 'Nobody trusted the government'] },
  { type: 'quote', quote: 'The industrialization of Massachusetts *transformed everything* that we thought we understood about work.', speaker: 'A factory superintendent', role: 'Lowell, Massachusetts', ...pic('barnum') },
  { type: 'timeline', headline: 'From Constantinople to Massachusetts', events: [{ date: '1453 CE', label: 'Constantinople falls to the Ottomans' }, { date: 'September 1620', label: 'A ship leaves for Massachusetts' }, { date: '1865', label: 'The war ends' }] },
  { type: 'framedClip', ...pic('jacksonbust'), aspect: 0.9, caption: 'Andrew Jackson at the height of his power', sourceLabel: 'National Portrait Gallery, Smithsonian, CC0', highlightQuote: 'Unconstitutional, he said.' },
  { type: 'photos', headline: 'Industrialists of Massachusetts', items: [{ ...pic('morgan'), aspect: 0.56, caption: 'Morgan' }] },
  { type: 'credits', people: [{ role: 'Researched, written and told by', name: 'Alexandria Featherstonehaugh' }], sources: ['Andrew Jackson, Nathaniel Currier, c. 1840, National Portrait Gallery, Smithsonian, CC0'] },
  vs('split'), vs('pair'), vs('pair', { left: { label: 'Andrew Jackson', ...pic('jacksonbust') } }), vs('scale'), vs('bars', { left: { label: 'Constantinople', value: '1,250,000 people' }, right: { label: 'Massachusetts', value: '90,000 people' } }),
  vs('tape', { rows: [{ label: 'Population', left: '1,250,000', right: '90,000' }, { label: 'Form of government', left: 'Constitutional monarchy', right: 'Commonwealth' }] }), vs('myth', { left: { label: 'Industrialization happened overnight' }, right: { label: 'It took Massachusetts about eighty years', note: 'And it never reached every town.' } }), vs('reveal', { left: { label: 'Constantinople', value: '1453' }, right: { label: 'Istanbul today', value: '2024' } }),
  ...['fullBleed', 'torn', 'polaroid', 'vintageTV', 'newspaper'].map((frameStyle) => ({ type: 'framedClip', frameStyle, ...pic('biddle'), aspect: 0.8, caption: 'Nicholas Biddle, president of the bank in Philadelphia', sourceLabel: 'National Portrait Gallery, Smithsonian, CC0', highlightQuote: 'Unconstitutional, he said, and everybody believed him.' })),
  ...['tv', 'computer', 'cinema', 'painting'].map((screen) => ({ type: 'dive', screen, ...pic('biddle'), label: 'Philadelphia 1832', caption: 'The most powerful bank in America, Constantinople included' })),
  ...['board', 'reel'].map((layout) => ({ type: 'photos', layout, headline: 'Industrialists of Massachusetts', items: ['morgan', 'carnegie', 'sage'].map((n) => ({ ...pic(n), caption: 'Industrialist of Massachusetts' })) })),
  vs('accounts', { left: { label: 'Captain Thomas Preston', note: 'I never gave the order to fire upon the inhabitants of Massachusetts, and nobody heard me say so.', ...pic('jacksonbust') }, right: { label: 'The Constantinople Gazette', note: 'The soldiers fired without any warning whatsoever.' }, verdict: 'Both agree that five people were killed in Massachusetts' }),
  { type: 'document', ...pic('biddle'), aspect: 0.8, caption: 'The Industrialization Act of Massachusetts, 1765', sourceLabel: 'National Archives, Washington', spots: [{ x: 0.1, y: 0.3, w: 0.8, h: 0.05, words: 'all industrialization *shall pay* unto His Majesty', plain: 'Every business in Massachusetts now owes a tax to a king across the ocean.', at: 0.5 }] },
  { type: 'map', camera: 'still', focusCoords: [-85, 40], zoom: 5, areas: [{ label: 'Massachusetts and Constantinople', points: [[-95, 35], [-80, 35], [-80, 45], [-95, 45]] }], routes: [{ from: [-90, 35], to: [-75, 42], style: 'army', label: 'The industrialization army' }] },
  { type: 'map', camera: 'follow', focusCoords: [-75, 40], zoom: 5, water: true, headline: 'Massachusetts and the industrialization of America', areas: [{ label: 'Commonwealth of Massachusetts', year: -1200, lands: ['Massachusetts, United States of America'], steps: [{ year: 1629, at: 1.4, add: ['Maine, United States of America', 'New York, United States of America'] }] }, { label: 'Lower Constantinople', style: 'occupied', lands: ['Quebec, Canada', 'Québec, Canada'] }, { label: 'Hawaiian Kingdom', style: 'claimed', lands: ['Hawaii, United States of America'] }] },
  // Dated land, a front with a long name, numbers on land with a long unit.
  { type: 'map', camera: 'still', projection: 'mercator', focusCoords: [10, 50], zoom: 6, water: true, relief: true, headline: 'Industrialization', areas: [{ label: 'The Austro-Hungarian Monarchy', home: true, year: 1900, lands: ['Austria', 'Hungary'], steps: [{ year: 1914.5, add: ['Poland'] }] }], fronts: [{ label: 'The Constantinople front line', year: 1914, points: [[4, 51], [6, 49], [7, 47.6]], steps: [{ year: 1915, points: [[8, 52], [9, 48]] }] }], figures: { label: 'Kilograms of industrial coal burned in 1914', unit: ' tonnes', as: 'circles', items: [{ land: 'Germany', value: 987654321 }, { land: 'France', value: 1250000 }] } },
  ...['ring', 'landing'].map((id, i) => { const b = planned(blankScene('battle'), id); return { ...b, id: undefined, headline: ['The battle of Constantinople and Massachusetts', 'Constantinople'][i], opens: 'Before sunrise, 29 September 1453', source: 'The Constantinople Gazette', intro: 'The Commonwealth of Massachusetts has invaded Constantinople. Nobody expected the industrial infantry to come by sea in September.', outcome: 'The Commonwealth of Massachusetts wins', outcomeNote: 'Constantinople becomes the capital of Massachusetts, and stays so for a hundred years.', dress: ['muskets', 'modern'][i], sides: [{ name: 'The Commonwealth of Massachusetts', note: 'More than 1,250,000 soldiers' }, { name: 'Constantinople', note: 'Nobody knows how many defenders' }], units: b.units.map((u) => ({ ...u, name: 'Massachusetts industrial infantry', commander: 'General Featherstonehaugh', men: 1250000 })), phases: b.phases.map((p) => ({ ...p, time: 'The following afternoon', title: 'The industrial infantry of Massachusetts gives way' })), ground: [...b.ground, { kind: 'river', label: 'The river of Constantinople', points: [[0.05, 0.1], [0.1, 0.9]] }] } }),
]).map((s, i) => ({ durationInSeconds: 4, ...s, id: `s${i}` }))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: table ? ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] : [] })
const looks = fontPairIds.map((fonts, i) => ({ fonts, theme: ['journal', 'museum', 'atlas'][i % 3] })).concat([['letterpress', 'journal'], ['gallery', 'museum'], ...['warroom', 'newsreel', 'comic', 'casefile'].map((w) => [themes[w].fonts ?? 'letterpress', w])].map(([fonts, theme]) => ({ fonts, theme })))
if (table) looks.push(...['toys', 'clay', 'studio', 'banknote', 'collage', 'comic'].map((t) => ({ table: t })))
let bad = 0, seen = 0
await Promise.all((shapesAsked ?? '9:16,16:9,1:1').split(',').map(async (aspectRatio) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await page.goto(url)
  await page.getByRole('button', { name: /^See a finished one/ }).click()
  await page.getByRole('button', { name: 'Code', exact: true }).click()
  for (const look of looks) {
    await page.getByLabel('Storyboard JSON').fill(JSON.stringify({ meta: { title: 'Fit', aspectRatio, captions: 'off', grain: false, transition: 'cut', ...look }, scenes }))
    await page.waitForTimeout(500)
    const out = await page.evaluate(async ({ n }) => {
      const p = window.__studioPlayer.current, view = p.getContainerNode(), out = []
      await document.fonts.ready
      for (let i = 0; i < n; i++) {
        p.seekTo(i * 120 + 112)
        await new Promise((r) => setTimeout(r, 30)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const box = view.getBoundingClientRect(), k = box.width
        const walk = document.createTreeWalker(view, NodeFilter.SHOW_TEXT)
        for (let t; (t = walk.nextNode()); ) {
          if (!t.data.trim()) continue
          const r = document.createRange(); r.selectNodeContents(t)
          // Tall glyph boxes overhang their letters, so only the sides are held to the pixel.
          for (const q of r.getClientRects()) if (q.left < box.left - k * 0.001 || q.right > box.right + k * 0.001 || q.top + q.height * 0.25 < box.top || q.bottom - q.height * 0.25 > box.bottom) { out.push([i, t.data.slice(0, 40), Math.round(((q.left - box.left) / k) * 1000), Math.round(((q.right - box.left) / k) * 1000), Math.round(((q.top - box.top) / box.height) * 1000), Math.round(((q.bottom - box.top) / box.height) * 1000)]); break }
        }
      }
      return out
    }, { n: scenes.length })
    seen += scenes.length
    for (const [i, text, ...at] of out) { bad++; console.log(aspectRatio, look.theme, look.fonts, scenes[i].type, scenes[i].layout ?? '', JSON.stringify(text), 'left right top bottom in thousandths:', at.join(' ')) }
  }
}))
await browser.close()
console.log(bad ? `${bad} pieces of text leave the frame` : `All text stays in the frame in ${seen} scenes`)
process.exitCode = bad ? 1 : 0
