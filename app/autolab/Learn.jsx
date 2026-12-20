import { useState } from 'react'
import { assess, enroll, glossary, lessons, startPractice } from './curriculum.mjs'
import { cycle } from './sim.mjs'

const topics = [...new Set(lessons.map((l) => l.topic))]
const row = { display: 'grid', gap: 9, overflowWrap: 'anywhere', minWidth: 0 }
const muted = { fontSize: 12, color: '#a4b9d0' }
const mastered = (r) => r?.pass && !r.hints && !r.misses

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

export default function Learn({ s, selected, select, refresh, parts, mode }) {
  const [feedback, tell] = useState('')
  const [term, lookup] = useState('TDC')
  const p = s.learning || enroll(),
    l = lessons[p.index],
    a = p.active
  const found = (id) => parts.find((part) => part.id === id)
  const total = Object.values(p.results).filter(mastered).length
  const review = lessons.filter((v) => p.results[v.title] && !mastered(p.results[v.title]))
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
        <h3>Recommended practice</h3>
        <small>Choose a lesson here, then open Learn.</small>
        {(review.length ? review : lessons.filter((v) => !p.results[v.title]).slice(0, 2)).map((v) => (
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
          <small>
            Preparation · {lessons[p.index - 1]?.title || 'Use the tree or model to select a part'}
          </small>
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
