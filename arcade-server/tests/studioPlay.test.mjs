// Stories with characters: a chatbot's plain lines become an acted film.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readAnswer } from '../../src/studio/mend.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { camOf, framing, roomOf } from '../../src/studio/play/camera.ts'
import { playNotes } from '../../src/studio/play/check.ts'
import { isStoryList, screenplayOf, storyPrompt, storyShapes, reviewPrompt } from '../../src/studio/play/prompt.ts'
import { builds, deeds, heldIds, places } from '../../src/studio/play/schema.ts'
import { Company, isScreenplay, readScreenplay, readShot } from '../../src/studio/play/script.ts'
import { toned } from '../../src/studio/play/tone.ts'
import { clockOf, gooseAt, gooseIn } from '../../src/studio/play/gags.ts'
import { castAt, cutTimes, endOf, headAt, shotAt, solemn } from '../../src/studio/play/stage.ts'
import { stories } from '../../src/studio/play/stories.ts'
import { deedFor, dressedAs, heldFor, placeFor } from '../../src/studio/play/words.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { cuesFor } from '../../src/studio/sound.ts'
import { seen } from '../../src/studio/table/acts.ts'
import { choppy } from '../../src/studio/text.ts'
import { promptExample, moneyExample, filmPrompt } from '../../src/studio/prompt.ts'

const film = (text) => { const r = readAnswer(text); assert.ok(r.ok, r.error); return r.storyboard }
const plays = (sb) => sb.scenes.filter((s) => s.type === 'play')

test('the stories open, are as long as they should be, and start in the middle of things', () => {
  for (const x of stories) {
    assert.ok(isScreenplay(x.text)); const sb = film(x.text), first = sb.scenes[0]
    assert.equal(first.type, 'play', x.id); assert.ok(first.cuts[0].acts.length, x.id); assert.ok(first.narrationText.split(/\s+/).length <= (x.id === 'fed' ? 18 : 15), x.id)
    assert.ok(!sb.scenes.some((s) => s.type === 'title')); assert.ok(parseStoryboard(JSON.parse(JSON.stringify(sb))).ok)
    const long = sb.scenes.filter((s) => s.audience !== 'class').reduce((n, s) => n + s.durationInSeconds, 0); assert.ok(x.id === 'fed' ? long > 300 && long < 420 : long > 30 && long < 60, `${x.id} ${long}`)
    for (const s of sb.scenes) assert.equal(choppy(s.narrationText), null, s.narrationText)
    // Nothing said is lost, and nothing is held until it is dull.
    const said = [...x.text.matchAll(/^SAY: (.+)$/gm)].map((m) => m[1]); assert.deepEqual(sb.scenes.map((s) => s.narrationText).filter(Boolean), said)
    for (const s of plays(sb)) { const t = cutTimes(s); t.forEach((at, i) => { const d = endOf(s, i) - at; assert.ok(d >= 0.9 && d <= (x.id === 'fed' ? 4.2 : 3.6), `${s.narrationText} shot ${i + 1}: ${d}`) }) }
    assert.equal(notesFor(sb).filter((n) => /Little figures/.test(n.text)).length, 0)
  }
})

test('an answer is read in whatever way a chatbot dresses it up', () => {
  const plain = `TITLE: Salt\nCAST\nAmina = young trader, red dress\nMusa = old king, crown, yellow robe\nPLACE: market in Timbuktu, Mali, 1350, day\nSAY: In this city, you can buy gold with salt.\n- Amina shows Musa a sack of salt | close\n- Musa gives Amina gold | BIG: 1 = 1\nSAY: But nobody here had any salt.\n- Amina shrugs, "None!"`
  const shapes = {
    plain, chatty: `Sure! Here is your story:\n\n${plain}\n\nWant me to change anything?`, fenced: '```text\n' + plain + '\n```',
    bold: plain.replace(/^(TITLE|PLACE|SAY):/gm, '**$1:**').replace('CAST', '### CAST').replace(/^(Amina|Musa) = /gm, '* **$1**: '),
    numbered: plain.replace(/^- /gm, '• ').replace(/^SAY:/gm, 'NARRATOR:').replace('PLACE:', 'SETTING:').replace(/ \| close/, ' [close-up]'),
    curly: plain.replace('"None!"', '“None!”').replace(/^CAST$/m, 'CHARACTERS:').replace(/ = /g, ' – ').replace(/\n/g, '\r\n'),
  }
  for (const [name, text] of Object.entries(shapes)) {
    const sb = film(text), p = plays(sb); assert.equal(p.length, 2, name); assert.equal(sb.meta.title, 'Salt', name)
    assert.equal(p[0].place, 'market', name); assert.equal(p[0].build, 'african', name); assert.deepEqual(p[0].cast.map((c) => c.name).sort(), ['Amina', 'Musa'], name)
    assert.equal(p[0].cuts[0].acts[0].does, 'show', name); assert.equal(p[0].cuts[0].acts[0].thing, 'sack', name)
    const give = p[0].cuts.find((c) => c.big); assert.ok(give, name); assert.equal(give.acts[0].does, 'give', name); assert.equal(give.acts[0].to, 'Amina', name)
    assert.ok(p[1].cuts.some((c) => c.acts.some((a) => a.says === 'None!')), name)
  }
})

// Answers a very small model really gave: rules copied back, strangers told apart only by a hat, a face and then a deed.
test('a weak chatbot’s habits do no harm', () => {
  const sb = film(`TITLE: The Tulip Mania in Holland\n\nCAST\nHans = ordinary merchant, gray suit, short beard\nRikke = young girl, green blouse\nPLACE: market in Amsterdam, 1634, morning\nSAY: In Holland, tulips became the most expensive flowers in the world.\n- Hans grins, takes a tulip | close\n- a man in a black hat | close\n- a man in a red hat | close\n- Hans points to a man in a black hat | wide\nSAY: That's when the tulip market collapsed.\n- Hans holds a tulip, looks panicked | close\n\nSOURCES: tulip records from 1634\n\nHOW THE LINES WORK\n- PLACE: market in Amsterdam, year 1634, time of day morning.\n- SAY: what the narrator says. One sentence, two at most.\n- Use names and simple verbs people can act out: teaches, whispers.`)
  const p = plays(sb); assert.equal(p.length, 2); assert.deepEqual([p[0].cuts[0].acts[0].does, p[0].cuts[0].acts[0].thing], ['take', 'flower'])
  assert.notEqual(p[0].cuts[1].acts[0].who, p[0].cuts[2].acts[0].who); assert.equal(p[0].cuts[3].acts[0].to, p[0].cuts[1].acts[0].who)
  assert.deepEqual(p[1].cuts[0].acts.map((a) => [a.who, a.does, a.thing]), [['Hans', 'carry', 'flower']])
})

test('a story without cast, places or shots is still a film', () => {
  const sb = film('SAY: A merchant sells a slice of moon to a farmer.\nSAY: The farmer is shocked.'), p = plays(sb)
  assert.equal(p.length, 2); assert.ok(p.every((s) => s.cuts.length && s.cast.length))
})

test('who does what to whom', () => {
  const who = new Company(); who.place = 'street in London, 1890'; who.add('Ann', 'girl'); who.add('Bob', 'baker')
  const acts = (line, last = []) => readShot(line, who, last).shot.acts.map(({ who: w, does, to, thing }) => [w, does, to, thing].filter(Boolean).join(' '))
  assert.deepEqual(acts('Ann gives Bob a letter'), ['Ann give Bob letter', 'Bob stand']); assert.deepEqual(acts('Ann runs in and Bob is shocked'), ['Ann enter', 'Bob gasp'])
  assert.deepEqual(acts('Two guards grab Bob'), ['Guard grab Bob', 'Guard 2 grab Bob', 'Bob stand']); assert.deepEqual(acts('He counts money', ['Bob']), ['Bob count note'])
  assert.deepEqual(acts('Ann pushes a giant stone', ['Bob']), ['Ann push stone']); assert.deepEqual(acts('The crowd cheers', ['Ann']), [])
  who.place = 'bank in New York, 1929'; assert.deepEqual(acts('Bob counts cash'), ['Bob count bill'])
})

test('people are dressed by their words, and look like where they are from', () => {
  const liu = dressedAs('Liu', 'old man, Chinese teacher, gray beard, dark blue robe', 'Canton, China, 1759'); assert.ok(liu.robe && liu.beard && liu.cut === 'queue')
  assert.ok(dressedAs('Greta', 'worker’s wife, blond bun, red dress', 'Berlin, Germany, 1923').skin <= 1); assert.ok(dressedAs('Falu', 'old chief', 'Yap island').skin >= 3)
  assert.equal(dressedAs('Tom', 'boy, blue shirt').size, 0.74); assert.deepEqual(dressedAs('Tom', 'boy'), dressedAs('Tom', 'boy'))
})

test('every line of the prompt’s promises is understood', () => {
  const ask = storyPrompt('Salt', 0.75), kinds = /Kinds: ([^.]+)\./.exec(ask)[1].split(', '), verbs = /act out: ([^.]+)\./.exec(ask)[1].split(', ')
  assert.deepEqual(new Set(kinds.map(placeFor)), new Set(places)); for (const v of verbs) assert.ok(deedFor(v) && deedFor(v).deed !== 'stand', v)
  assert.ok(!/title (scene|card)/i.test(ask)); assert.match(ask, /45 seconds/); assert.match(ask, /slavery, massacres, genocide or famine/)
  for (const id of Object.keys(storyShapes)) if (id !== 'auto') assert.ok(storyPrompt('x', 1, id).includes(storyShapes[id].ask))
  const again = storyPrompt('x', 1, 'auto', 'my joke', [{ title: 'Old one', first: 'In this town', places: ['Canton'] }]); assert.match(again, /Old one/); assert.match(again, /my joke/)
  assert.ok(ask.split(/\s+/).length < 1600)
  const held = /looked at: ([^.]+)\./.exec(ask)[1].split(', '), got = held.map(heldFor); assert.ok(got.every((x) => heldIds.includes(x)), held.filter((_, i) => !got[i]).join()); assert.ok(new Set(got).size > held.length - 3, 'two words draw the same thing')
})

test('faces stay in the picture, tall and wide, in every shot', () => {
  for (const x of stories) for (const s of plays(film(x.text))) for (const aspect of [9 / 16, 16 / 9]) s.cuts.forEach((c, i) => {
    const from = cutTimes(s)[i], t = from + (endOf(s, i) - from) * 0.5, f = framing(s)[i], cam = camOf(s, t, aspect), room = roomOf(aspect)
    for (const a of castAt(s, t).actors) { if (!f.on.includes(a.name) || a.does === 'fly') continue; const [u, v, deep] = seen(cam, headAt(a)); assert.ok(deep > 0 && u > 0 && u < 1 && v > 0.02 && v < room.b + 0.06, `${x.id} “${c.line}” ${a.name} ${u.toFixed(2)} ${v.toFixed(2)} at ${aspect.toFixed(2)}`) }
    // Whoever speaks can be seen speaking.
    const by = c.acts.find((a) => a.says); if (by) assert.ok(f.on.includes(by.who), c.line)
  })
})

test('the same moment is always the same picture', () => {
  const s = plays(film(stories[0].text))[2]; for (const t of [0, 1.3, 2.9]) assert.deepEqual(castAt(s, t), castAt(structuredClone(s), t))
})

test('a story is told loudly, except where somebody dies', () => {
  const fun = film(stories[1].text), sb = toned(fun, 'wild'), s = plays(sb); assert.equal(sb.meta.captions, 'loud'); assert.equal(sb.meta.score, 'bonkers'); assert.ok(s.every((x) => x.wild)); assert.ok(s.some((x) => gooseIn(x)))
  const one = (line, last = ['Ada', 'Tom']) => { const c = new Company(); c.add('Ada', 'old queen'); c.add('Tom', 'boy'); return readShot(line, c, last).shot }
  assert.equal(one('A giant letter falls on Tom').giant, 'letter'); assert.equal(one('A giant letter falls on Tom').acts[0].who, 'Tom'); assert.equal(one('a giant stone falls from the sky on Ada').giant, 'stone'); assert.equal(one('it rains fish').rain, 'fish'); assert.equal(one('coins rain from the sky').rain, 'coin'); assert.equal(one('Tom laughs | RAIN: fish').rain, 'fish'); assert.equal(one('Tom falls').giant, undefined); assert.equal(one('Tom pushes a giant stone').giant, undefined)
  for (const [w, d] of [['Tom is launched into the sky', 'fly'], ['Ada grows huge', 'grow'], ['Tom shrinks', 'shrink'], ['Tom spins around', 'spin'], ['Tom is squashed', 'flat'], ['Ada spins thread', 'weave']]) assert.equal(one(w).acts[0].does, d, w)
  // Nobody jokes about a death: no goose, no popping eyes, no joke on a card, nothing out of true.
  const sad = film(stories[0].text).scenes.filter((x) => x.type === 'play' && solemn(x)); assert.ok(sad.length); for (const x of sad) { assert.equal(gooseIn({ ...x, goose: true }), null); x.cuts.forEach((c, i) => { assert.equal(c.tag, undefined); const t = cutTimes(x)[i] + 0.6; assert.ok(!camOf(x, t, 9 / 16).roll); for (const a of castAt(x, t).actors) assert.ok(!a.fun.eyes && !a.fun.steam && a.fun.head === 1) }) }
  // Everybody is introduced once, with the joke of the cast list, and the picture stops for it without losing time.
  const cards = s.flatMap((x) => x.cuts.flatMap((c) => (c.tag ? [c.tag] : []))); assert.deepEqual(cards.map((c) => c.who).sort(), ['Falu', 'Tamag']); assert.equal(cards.find((c) => c.who === 'Falu').text, 'owns one (1) rock')
  for (const x of s) for (let t = 0, was = 0; t < x.durationInSeconds; t += 0.05) { const i = shotAt(x, t), now = clockOf(x, t, i); assert.ok(now <= t + 1e-9 && now >= was - 1e-9 && shotAt(x, now) === i); was = now }
  // The goose stands where it can be seen, and never in front of a face on its own.
  for (const x of stories) for (const p of plays(film(x.text))) { const g = gooseIn(p); if (g && g.mode !== 'dash') { const [u, , deep] = seen(camOf(p, cutTimes(p)[g.shot] + 0.7, 9 / 16), gooseAt(p, cutTimes(p)[g.shot] + 0.7, g.shot).at); assert.ok(deep > 0 && u > 0 && u < 1, `${x.id} ${u}`) } }
  // In between is how it comes: the same jokes, half as far, longer looks and a goose that comes once.
  assert.equal(fun.meta.captions, 'bold'); for (const x of stories) { const f = film(x.text), w = toned(f, 'wild'); assert.deepEqual(toned(f, 'fun'), f); assert.ok(plays(f).every((p) => p.wild && p.mild)); if (x.id !== 'fed') assert.equal(plays(f).filter((p) => p.goose).length, 1, x.id); assert.ok(plays(w).filter((p) => p.goose).length > 1); assert.ok(plays(f).reduce((n, p) => n + p.cuts.length, 0) < plays(w).reduce((n, p) => n + p.cuts.length, 0)) }
  const jolt = (p) => { let far = 0; p.cuts.forEach((c, i) => { for (const a of castAt(p, cutTimes(p)[i] + 0.7).actors) far = Math.max(far, a.fun.eyes) }); return far }; assert.ok(jolt(plays(fun)[0]) > 0.3 && jolt(plays(fun)[0]) < 0.7 * jolt(s[0]))
  assert.notEqual(storyPrompt('x', 1, 'rule', '', [], 'wild'), storyPrompt('x', 1, 'rule', '', [], 'fun'))
  const quiet = toned(sb, 'calm'); assert.ok(plays(quiet).every((x) => !x.wild && !gooseIn(x) && !camOf(x, 1, 1).roll)); assert.equal(quiet.meta.captions, 'pop')
  assert.ok(playNotes(blankScene('play', { narrationText: 'What the f*** , shit.' })).some((n) => /classroom/.test(n.text)))
})

test('a class lesson has parts, words, steps and questions with answers', () => {
  const text = stories.find((x) => x.id === 'fed').text, sb = film(text), s = plays(sb), asks = sb.scenes.filter((x) => x.type === 'question')
  assert.deepEqual(s.filter((x) => x.chapter).map((x) => x.chapter[0]), ['1', '2', '3', '4']); assert.deepEqual(s.filter((x) => x.word).map((x) => x.word.term), ['reserves', 'bank run', 'Federal Reserve', 'interest']); assert.deepEqual(s.filter((x) => x.steps.length).map((x) => x.steps.length), [4, 4, 4, 4])
  assert.equal(asks.length, 5); for (const q of asks.slice(0, 4)) { assert.equal(q.audience, 'all'); assert.equal(q.choices.length, 3); assert.ok(q.choices.includes(q.answer)) } assert.equal(asks[4].answer, '')
  // Every word is on its card while the narrator says it, and nothing else is written over it.
  for (const x of s) { if (x.word) assert.ok(x.narrationText.toLowerCase().includes(x.word.term.toLowerCase()), x.word.term); if (x.word || x.steps.length) assert.ok(x.cuts.every((c) => !c.big && !c.tag)); assert.ok(x.cuts.every((c) => !(c.big && c.acts.some((a) => a.says)))) }
  // The people are dressed for where they are.
  const all = new Map(s.flatMap((x) => x.cast).map((p) => [p.name, p])); assert.equal(all.get('Rosa').hat, 'none'); assert.equal(all.get('Rosa').top, '#C93A32'); assert.notEqual(all.get('Official').hat, 'official'); assert.equal(all.get('Dana').apron, false)
  const geese = s.filter((x) => x.goose).length; assert.ok(geese >= 2 && geese <= 5)
  assert.deepEqual(plays(film(screenplayOf(sb))).map((x) => [x.chapter, x.word, x.steps]), s.map((x) => [x.chapter, x.word, x.steps]))
  const ask = storyPrompt('The Fed', 5, 'lesson'); for (const w of ['CHAPTER:', 'WORD:', 'STEPS:', 'ANSWER:', 'Which number?', 'go on']) assert.ok(ask.includes(w), w); assert.ok(ask.split(/\s+/).length < 1700); assert.ok(isStoryList('1. A\n2. B\n3. C\nWhich number?'))
})

test('the chatbot offers five stories first, and the list is never taken for a script', () => {
  const ask = storyPrompt('Salt', 0.75); assert.match(ask, /numbered 1 to 5/); assert.match(ask, /Which number\?/); assert.doesNotMatch(ask, /Do not ask me anything/)
  assert.ok(isStoryList('Here are five!\n**1.** In this city...\n2) You are a king...\n3. A letter...\n\nWhich number?')); for (const x of stories) assert.ok(!isStoryList(x.text)); assert.ok(!isStoryList(`Which number? You said 2.\n${stories[0].text}`))
})

test('a film goes back to plain lines and comes out the same', () => {
  for (const x of stories) {
    const sb = film(x.text), again = film(screenplayOf(sb)), shape = (b) => plays(b).map((s) => [s.narrationText, s.place, s.build, s.hour, s.cuts.map((c) => c.acts.map((a) => `${a.who} ${a.does} ${a.to ?? ''}`))])
    assert.deepEqual(shape(again), shape(sb), x.id); assert.ok(reviewPrompt(sb).includes('SAY:'))
  }
})

test('sounds, moments and notes know acted scenes', () => {
  const s = plays(film(stories[0].text))[2]; assert.ok(cuesFor(s, 'cut').length); assert.equal(momentsOf(s).filter((m) => m.key.startsWith('cuts:')).length, s.cuts.length)
  assert.match(playNotes(blankScene('play', { narrationText: 'The massacre began at dawn.' }))[0].text, /make light/)
  assert.ok(playNotes(blankScene('play', { cuts: [] })).length); for (const place of places) for (const build of builds) assert.ok(castAt(blankScene('play', { place, build, crowd: 3 }), 0.5).extras.length === 3)
  for (const does of deeds) { const a = castAt(blankScene('play', { cuts: [{ acts: [{ who: 'Ada', does, to: 'Tom', thing: 'stone' }, { who: 'Tom', does: 'stand' }] }] }), 1).actors[0]; assert.ok(Object.values(a.pose).flat().every(Number.isFinite), does) }
})

test('no film opens on its title any more', () => {
  for (const ex of [promptExample, moneyExample]) assert.notEqual(ex.scenes[0].type, 'title'); assert.match(filmPrompt('x', 4, 'history'), /Never open on a title scene/)
})

// The first real script of the author that came out as strangers in helmets on a street of the old west.
const watergate = `TITLE: The Tape That Took Down a President

CAST
Frank Wills = 24, security guard, blue uniform, black hair, “takes doors very seriously”
James McCord = 48, burglar, gray suit, brown hair, “should have brought a key”
Richard Nixon = 61, president, black suit, dark brown hair, “having a difficult week”

PLACE: street outside the Watergate building in Washington DC, United States, 1972, night
SAY: In this city, a piece of tape helped bring down a president.

* Frank pulls tape from a door
* Frank investigates the door | close
* a giant roll of tape falls on Richard

SAY: He figured a worker had left it there, so he removed it.

* Frank points at the latch
* Frank pulls the door open
* James tapes the latch

PLACE: office inside the Watergate building in Washington DC, United States, 1972, night
SAY: So Frank called the police, who caught five burglars inside the headquarters.

* Frank grabs a phone
* Police officers run in
* James raises his hands | BIG: 5 BURGLARS
* Wills points at a microphone`

test('a cast with full names acts when the shots use one of them', () => {
  const sb = film(watergate), p = plays(sb), cuts = p.flatMap((s) => s.cuts.filter((c) => !c.carry)), did = (line) => cuts.find((c) => c.line.startsWith(line)).acts[0]
  assert.deepEqual(readScreenplay(watergate).missed, []); assert.ok(cuts.every((c) => c.acts.length))
  assert.deepEqual(new Set(p.flatMap((s) => s.cast.map((x) => x.name))), new Set(['Frank Wills', 'James McCord', 'Richard Nixon', 'Police Officer', 'Police Officer 2']))
  assert.equal(did('Frank pulls tape').does, 'peel'); assert.equal(did('James tapes').does, 'tape'); assert.equal(did('Frank pulls the door').does, 'open'); assert.equal(did('James raises').does, 'surrender')
  assert.equal(did('Frank grabs').thing, 'telephone'); assert.equal(did('Wills points').near, 'microphone'); assert.equal(did('Wills points').thing, undefined)
  // Dressed for 1972, on a street of 1972.
  const who = (n) => p.flatMap((s) => s.cast).find((x) => x.name === n); assert.equal(who('Frank Wills').hat, 'police'); assert.equal(who('Police Officer').hat, 'police'); assert.ok(who('James McCord').suit && who('Richard Nixon').suit); assert.equal(who('Richard Nixon').hat, 'none'); assert.ok(who('Frank Wills').skin > 4 && who('Richard Nixon').skin < 2)
  assert.ok(p.every((s) => s.build === 'modern')); assert.equal(p[0].sign, 'Watergate building, Washington DC, 1972'); assert.equal(sb.meta.grain, false)
  // The tape is on the latch once it has been put there, and the door stays where it is.
  const s = p[1], last = s.cuts.findIndex((c) => c.line.startsWith('James tapes')), door = (t) => castAt(s, t).bits.find((b) => b.kind === 'door'); assert.equal(door(cutTimes(s)[last] + 0.8).taped, true); assert.equal(door(0.1).at[0], door(cutTimes(s)[last] + 0.8).at[0])
})

test('part of a name is enough only when it can be one person, and strangers with a name come in', () => {
  const who = new Company(); who.place = 'home in Boston, 1950'; who.add('Will Hays', 'lawyer'); who.add('Mary Hays', 'teacher')
  const names = (line) => readShot(line, who, []).shot.acts.map((a) => a.who)
  assert.deepEqual(names('Will laughs'), ['Will Hays']); assert.deepEqual(names('Mary cries'), ['Mary Hays']); assert.deepEqual(names('Martha runs in'), ['Martha'])
  assert.deepEqual(names('Smoke rises'), []); assert.deepEqual(readScreenplay('SAY: One.\n- blorp the zib').missed, ['blorp the zib'])
})

test('a story about injustice has no goose and no steam in it, whatever was picked', () => {
  const sb = film('TITLE: The Bus Seat\nCAST\nRosa Parks = 42, seamstress, gray coat, "not moving"\nPLACE: street in Montgomery, Alabama, 1955\nSAY: In this city, the color of your skin decided which seat was yours.\n- Rosa refuses\nSAY: So two officers took her away.\n- Rosa leaves\nSAY: And the whole city stopped riding the bus.\n- Rosa walks')
  for (const t of ['fun', 'wild']) for (const s of plays(toned(sb, t))) { assert.ok(!s.wild && !s.goose); assert.ok(s.cuts.every((c) => !c.tag)) }
  assert.ok(plays(sb).every((s) => !s.wild && !s.goose))
})
