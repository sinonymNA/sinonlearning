import { capture, circuitCases, reference, respond } from './electrical.mjs'
import { useState } from 'react'
const label = {
  rest: 'Engine off',
  crank: 'Posts under load',
  starter: 'Starter supply',
  running: 'Running',
}
const snapshots = circuitCases.map((c) => capture(c.fault))
export default function CircuitCases({ saved, record, complete }) {
  const [state, update] = useState(saved || { stage: 0, misses: 0 })
  const [feedback, explain] = useState('')
  const q = circuitCases[state.stage]
  const answers = q ? [q.answer, q.wrong] : []
  if (state.stage % 2 === 0) answers.reverse()
  function answer(choice) {
    const result = respond(state, choice)
    record(result)
    update(result)
    explain(q.reason)
  }
  return (
    <section className="kit-case">
      <h2>
        {q
          ? 'File ' + (state.stage + 1) + ' / ' + circuitCases.length + ' · ' + q.title
          : 'Electrical checks complete'}
      </h2>
      {feedback ? (
        <>
          <p>{feedback}</p>
          <button className="kit-confirm" onClick={() => (q ? explain('') : complete())}>
            {state.retry ? 'Try again' : q ? 'Next file' : 'Collect multimeter'}
          </button>
        </>
      ) : q ? (
        <>
          <p>{q.clue}</p>
          <div className="kit-readings">
            {q.fields.map((field) => (
              <span key={field}>
                {label[field]}
                <strong>{snapshots[state.stage][field].toFixed(2)} V</strong>Healthy S1 ·{' '}
                {reference[field].toFixed(2)} V
              </span>
            ))}
          </div>
          <small>Which test or action should come next?</small>
          {answers.map((choice) => (
            <button key={choice} onClick={() => answer(choice)}>
              {choice}
            </button>
          ))}
        </>
      ) : (
        <button onClick={complete}>Collect multimeter</button>
      )}
    </section>
  )
}
