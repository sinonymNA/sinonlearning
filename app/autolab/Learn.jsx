import { useState, useEffect, useEffectEvent, useRef } from 'react'
import {
  mastered,
  recommendations,
  reviews,
  currentRound,
  score,
  reviewTargets,
  startRound,
  playRound,
} from './review.mjs'
import { assess, enroll, glossary, lessons, startPractice } from './curriculum.mjs'
import { cycle } from './sim.mjs'

const topics = [...new Set(lessons.map((l) => l.topic))]
const row = { display: 'grid', gap: 9, overflowWrap: 'anywhere', minWidth: 0 }
const muted = { fontSize: 12, color: '#a4b9d0' }
function Countdown({ until, expire }) {
  const [left, setLeft] = useState(null)
  const tick = useEffectEvent(() => {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    setLeft(seconds)
    if (!seconds) expire()
  })
  useEffect(() => {
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [until])
  return <small role="timer">{left == null ? 'Timed round' : left + ' s remaining'}</small>
}

function ComponentReview({ p, change, parts, selected, select }) {
  const round = currentRound(p, parts)
  const records = reviews(p, parts)
  const latest = records[0]
  const name = (id) => parts.find((part) => part.id === id)?.name
  const text = (id) => parts.find((part) => part.id === id)?.description
  const count = reviewTargets(p).length
  const heading = useRef(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (refocus.current) heading.current?.focus()
    refocus.current = false
  })
  if (!count || !parts.length) return null
  function start(timed) {
    refocus.current = true
    change(() => {
      startRound(p, parts, timed, Date.now())
    })
  }
  function play(action, value) {
    refocus.current = action !== 'timeout'
    change(() => {
      playRound(p, parts, action, value, Date.now())
    })
  }
  if (round) {
    const index = round.items.findIndex((item) => item.answered === undefined)
    const item = round.items[index]
    return (
      <section style={row}>
        <h3 ref={heading} tabIndex={-1}>
          Component review · {index + 1} / {round.items.length}
        </h3>
        {round.until !== null ? (
          <Countdown until={round.until} expire={() => play('timeout')} />
        ) : (
          <small>Untimed</small>
        )}
        {item.located === undefined ? (
          <>
            <strong role="status">Locate {name(item.id)}</strong>
            <small>
              Select the part in the model or component tree. Each selection gets one attempt.
            </small>
            <button disabled={!name(selected)} onClick={() => play('locate', selected)}>
              Submit · {name(selected) || 'Select a part'}
            </button>
          </>
        ) : (
          <>
            <strong role="status">
              {item.located ? 'Correct location.' : 'Location missed.'} Which function matches{' '}
              {name(item.id)}?
            </strong>
            {item.choices.map((id) => (
              <button key={id} onClick={() => play('function', id)}>
                {text(id)}
              </button>
            ))}
          </>
        )}
        <button onClick={() => play('finish')}>End round and score</button>
      </section>
    )
  }
  return (
    <section style={row}>
      <h3 ref={heading} tabIndex={-1}>
        Component review
      </h3>
      {latest && (
        <>
          <strong role="status">
            {latest.expired ? 'Time expired · ' : 'Last round · '}
            {score(latest.items)} / {2 * latest.items.length} points ·{' '}
            {Math.round(latest.elapsed / 1000)} s
          </strong>
          {latest.items.map((item) => (
            <details key={item.id}>
              <summary>
                {name(item.id)} · {score([item])}/2
              </summary>
              <small>
                Location {item.located ? 'correct' : item.located === false ? 'missed' : 'skipped'} ·
                function {item.answered ? 'correct' : item.answered === false ? 'missed' : 'skipped'}
              </small>
              <p>{text(item.id)}</p>
              <button onClick={() => select(item.id)}>Inspect {name(item.id)}</button>
            </details>
          ))}
        </>
      )}
      <small>
        Earn one point for finding each part and one for its function. Missed parts return first. Timed
        rounds keep counting when you leave this panel.
      </small>
      <div className="al-row">
        <button onClick={() => start(false)}>Untimed review</button>
        <button onClick={() => start(true)}>Timed · {count * 30} s</button>
      </div>
      {records.length > 1 && (
        <details>
          <summary>Review history · {records.length}</summary>
          {records.map((r, i) => (
            <div style={muted} key={i}>
              {r.timed ? 'Timed' : 'Untimed'} · {score(r.items)}/{2 * r.items.length} ·{' '}
              {Math.round(r.elapsed / 1000)} s
            </div>
          ))}
        </details>
      )}
    </section>
  )
}

// Simulation snapshots are persisted by Lab.refresh on commands.
function applyLearning(state, progress, action) {
  state.learning = progress
  return action()
}

function Tutor({ s, part }) {
  const [question, ask] = useState('Operation')
  if (!part) return <small>Select a part to consult the tutor.</small>
  const n = Number(part.id.match(/([1-4])B?$/)?.[1] || 1)
  const c = cycle(s.angle, n)
  const related = lessons.filter((l) => l.ids.includes(part.id.replace(/B$/, '')))
  const [first, second] = related
  const values = [
    [
      /battery|terminal|belt|starter|alternator|fuse/,
      s.voltage.toFixed(1) + ' V on the supply. Compare stopped and running values to check charging.',
    ],
    [
      /oil|sump|drain|dipstick/,
      s.oil.toFixed(1) +
        ' L stored · ' +
        Math.round(s.oilPressure) +
        ' kPa oil pressure. Expect pressure only with pump rotation.',
    ],
    [
      /radiator|thermostat|hose|fan/,
      Math.round(s.temp) +
        ' °C coolant · fan ' +
        (s.fan ? 'active' : 'inactive') +
        '. Heat loss depends on both circulation and airflow.',
    ],
    [
      /fuel|tank|maf|airFilter/,
      Math.round(s.fuelPressure) +
        ' kPa fuel · ' +
        s.airflow.toFixed(1) +
        ' g/s air. Fuel metering depends on air mass.',
    ],
    [
      /cam|^crank$|gear$|chain/i,
      c.camAngle.toFixed(1) +
        '° cam at ' +
        s.angle.toFixed(1) +
        '° crank. Each valve sequence repeats every two crank revolutions.',
    ],
    [
      /coil|plug|rod|rings|piston|Valve|liner|pin|Spring|connector/,
      'Cylinder ' +
        n +
        ' · ' +
        c.stroke +
        ' phase · ' +
        s.misses[n - 1] +
        ' misfires. Valve lift in mm, intake ' +
        c.intake.toFixed(2) +
        ' and exhaust ' +
        c.exhaust.toFixed(2) +
        '.',
    ],
  ]
  const reading = values.find(([pattern]) => pattern.test(part.id))?.[1]
  return (
    <details>
      <summary>Local tutor · {part.name}</summary>
      <select aria-label="Tutor question" value={question} onChange={(e) => ask(e.target.value)}>
        <option>Operation</option>
        <option>Connections</option>
        <option>Observation</option>
      </select>
      <p>
        {question === 'Operation'
          ? part.description
          : question === 'Connections'
            ? (second || first)?.intermediate || part.system + ' · ' + part.description
            : (s.removed.includes(part.id) ? 'Removed. ' : '') +
              (reading || 'Engine ' + s.status + '. No live sensor channel for this part.')}
      </p>
    </details>
  )
}

export default function Learn({ changeMode, s, selected, select, refresh, parts, mode }) {
  const [feedback, tell] = useState('')
  const [term, lookup] = useState('TDC')
  const p = s.learning || enroll(),
    l = lessons[p.index],
    a = p.active
  const found = (id) => parts.find((part) => part.id === id)
  const total = lessons.filter((v) => mastered(p.results[v.title])).length
  const result = p.results[l.title]
  function change(fn) {
    tell(applyLearning(s, p, fn) || '')
    refresh()
  }
  function go(index) {
    change(() => {
      p.index = index
      delete p.active
    })
  }
  const check = (type, v) => change(() => assess(s, type, v, Date.now()))
  const target = a && l.ids[a.step]
  const options = [l.answer, l.wrong]
  if ((l.title.charCodeAt(1) + p.index + p.history.length) % 2) options.reverse()
  if (mode === 'Progress')
    return (
      <section style={row}>
        <h3>Independent mastery</h3>
        <strong>
          {total} / {lessons.length} lessons
        </strong>
        <progress value={total} max={lessons.length} />
        <small>
          Complete both checks without hints or mistakes to master a lesson. Latest attempt counts.
        </small>
        <p>
          {p.identified.length} parts identified · {p.history.reduce((n, r) => n + r.hints, 0)} hints in
          recent attempts
        </p>
        {total === lessons.length && (
          <strong>All lessons mastered. Test your recall or revisit your earliest practice.</strong>
        )}
        <ComponentReview {...{ p, change, parts, selected, select }} />
        <h3>Recommended practice</h3>
        <small>Choose a lesson here, then open Learn.</small>
        {recommendations(p).map((v) => (
          <button key={v.title} onClick={() => go(lessons.indexOf(v))}>
            {v === l ? 'Selected · ' : ''}
            {v.title}
          </button>
        ))}
        <h3>Topic mastery</h3>
        {topics.map((t) => {
          const all = lessons.filter((v) => v.topic === t)
          return (
            <div key={t} style={muted}>
              {t} · {all.filter((v) => mastered(p.results[v.title])).length}/{all.length}
            </div>
          )
        })}
        <h3>Last 200 attempts</h3>
        {p.history.map((r, i) => (
          <div key={i} style={muted}>
            {r.title} · {r.pass ? 'Passed' : 'Retry'} · {r.misses} misses · {r.hints} hints ·{' '}
            {Math.round(r.elapsed / 1000)} s
          </div>
        ))}
      </section>
    )
  return (
    <section style={row}>
      <small>
        {p.index + 1} / {lessons.length} · {l.topic}
      </small>
      <select
        aria-label="Lesson"
        style={{ width: '100%' }}
        value={p.index}
        onChange={(e) => go(Number(e.target.value))}
      >
        {topics.map((t) => (
          <optgroup key={t} label={t}>
            {lessons.map(
              (v, i) =>
                v.topic === t && (
                  <option key={v.title} value={i}>
                    {i + 1}. {v.title}
                  </option>
                ),
            )}
          </optgroup>
        ))}
      </select>
      {!a && (
        <>
          <small>{l.topic} · Use the tree or model to select a part</small>
          <select
            aria-label="Explanation depth"
            value={p.level}
            onChange={(e) =>
              change(() => {
                p.level = e.target.value
              })
            }
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <p>{l[p.level]}</p>
          <details>
            <summary>Guided inspection</summary>
            <p>{l.task}</p>
            {l.ids.map((id) => (
              <button key={id} onClick={() => select(id)}>
                {found(id)?.name || id}
              </button>
            ))}
          </details>
          {result && (
            <div role="status">
              <strong>
                {mastered(result) ? 'Mastered' : result.pass ? 'Passed with support' : 'Review needed'}
              </strong>
              <p>
                {l.question} {l.answer}. {l.intermediate} {l.advanced}
              </p>
            </div>
          )}
          <button onClick={() => change(() => startPractice(p, Date.now()))}>
            {result ? 'Retry' : 'Start practice'}
          </button>
          {mastered(result) && <button onClick={() => changeMode('Career')}>View career</button>}
          {result && p.index < lessons.length - 1 && (
            <button onClick={() => go(p.index + 1)}>Next lesson</button>
          )}
        </>
      )}
      {a && target && (
        <>
          <h3>
            Locate · {a.step + 1} / {l.ids.length}
          </h3>
          <p>{l.task}</p>
          <small>Pick each part from the model or tree. Check each selection in order.</small>
          <button disabled={!found(selected)} onClick={() => check('identify', selected)}>
            Check · {found(selected)?.name || 'Select a part'}
          </button>
          <button
            onClick={() => {
              check('hint')
              select(target)
            }}
          >
            Show target
          </button>
        </>
      )}
      {a && !target && (
        <>
          <h3>Knowledge check</h3>
          <p>{l.question}</p>
          {options.map((text) => (
            <button key={text} onClick={() => check('answer', text)}>
              {text}
            </button>
          ))}
        </>
      )}
      {feedback && (
        <div role="status" style={muted}>
          {feedback}
        </div>
      )}
      {a && <button onClick={() => go(p.index)}>Back to explanation</button>}
      <Tutor s={s} part={found(selected)} />
      <details>
        <summary>Glossary</summary>
        <select aria-label="Term" value={term} onChange={(e) => lookup(e.target.value)}>
          {Object.keys(glossary).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <p>{glossary[term]}</p>
      </details>
    </section>
  )
}
