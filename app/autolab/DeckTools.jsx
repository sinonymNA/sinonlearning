'use client'

import { useId, useState } from 'react'
import { boltState, deckLayout, deckStep } from './deck.mjs'
import './deck-tools.css'

// View from above. The centerline of each plug bore is halfway between
// adjacent fastener columns. A through E run from flywheel to timing end.
function HeadFace() {
  const id = useId()
  const finish = 'url(#' + id + ')'
  return (
    <svg className="ad-head" viewBox="0 0 500 200" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#d3dfed" />
          <stop offset=".17" stopColor="#8198ad" />
          <stop offset=".5" stopColor="#bdcada" />
          <stop offset=".9" stopColor="#687d92" />
          <stop offset="1" stopColor="#435769" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="6"
        width="492"
        height="188"
        rx="20"
        fill={finish}
        stroke="#2d3d4e"
        strokeWidth="5"
      />
      <rect
        x="16"
        y="17"
        width="468"
        height="166"
        rx="14"
        fill="#384c61"
        stroke="#63798d"
        strokeWidth="4"
      />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={'translate(' + (100 + i * 100) + ' 100)'}>
          <rect
            x="-25"
            y="-76"
            width="50"
            height="152"
            rx="10"
            fill="#192d41"
            stroke="#607589"
            strokeWidth="3"
          />
          <circle r="26" fill={finish} stroke="#0e1d31" strokeWidth="2" />
          <circle r="17" fill="#0b192a" stroke="#536980" strokeWidth="4" />
          <circle r="6" fill="#101f2b" stroke="#526578" strokeWidth="2" />
          {[-1, 1].map((sign) => (
            <g key={sign} transform={'translate(0 ' + sign * 52 + ')'}>
              <circle r="14" fill="#475868" stroke="#8697a9" strokeWidth="3" />
              <circle r="7" fill="#142333" stroke="#24364b" strokeWidth="3" />
            </g>
          ))}
        </g>
      ))}
      {deckLayout.map((bolt, i) => (
        <g key={bolt} transform={'translate(' + (50 + (i % 5) * 100) + ' ' + (i < 5 ? 50 : 150) + ')'}>
          <circle r="32" fill={finish} stroke="#1b2b3b" strokeWidth="2" />
          <circle r="23" fill="#0e1c2b" stroke="#51687e" strokeWidth="6" />
        </g>
      ))}
    </svg>
  )
}

function DeckOperation({ step, w, onComplete }) {
  const [selected, pick] = useState('')
  const [stroke, turn] = useState(0)
  const remove = step.action === 'remove'
  const operation = remove ? 'release' : step.operation
  const release = operation === 'release'
  const log = w.deck?.[operation] || []
  const expected = deckStep(w, operation)
  const completed = log.slice((expected?.pass ?? 1) * 10)
  const valid = remove
    ? expected === null && step.tool === 'Reverse-sequence socket'
    : expected &&
      step.bolt === expected.bolt &&
      step.tool === expected.tool &&
      step.pass === expected.pass
  const ready = valid && (remove || selected === expected.bolt)
  const wrong = !!selected && !ready
  const title = remove ? 'Lift bolt rack' : step.program + ' · ' + step.bolt
  const guidance = !valid
    ? 'The saved pass has changed. Close the tool and reopen the current step.'
    : remove
      ? 'All ten bolts are unloaded. Lift the old set straight into the tray for replacement.'
      : wrong
        ? 'Out of order. Uneven clamp force can distort the head. Select ' + expected.bolt + '.'
        : !ready
          ? release
            ? 'Release in reverse order, working inward. Fit the socket to ' + expected.bolt + '.'
            : 'Tighten from the center outward to spread clamp load. Select ' + expected.bolt + '.'
          : release
            ? 'Slide to turn counterclockwise. Stop at the end of this pass.'
            : expected.pass
              ? 'Advance clockwise through the angle fixture’s marked stroke.'
              : 'Apply clockwise force until the simulated torque limiter stops.'
  function apply(e) {
    if (!ready) return
    const value = +e.target.value
    turn(value)
    if (value === 100) onComplete()
  }
  return (
    <section className="ad-fixture" aria-label="Cylinder head fixture">
      <div className="ad-summary">
        <strong>{title}</strong>
        <span>
          {remove
            ? 'Both passes complete'
            : 'Pass ' + (expected?.pass + 1) + ' / 2 · ' + completed.length + ' / 10 done'}
        </span>
      </div>
      <div className="ad-center">
        <div className="ad-ends">
          <span>Flywheel</span>
          <span>Timing</span>
        </div>
        <div className="ad-deck">
          <HeadFace />
          {deckLayout.map((id) => {
            const target = expected?.bolt === id
            const active = id === selected
            const done = completed.includes(id)
            const state = boltState(w, id)
            // Match the symbolic 22.5° rotation per load state in engine.js.
            const angle =
              (state - 2) * 22.5 + (active && ready ? (release ? -1 : 1) * stroke * 0.225 : 0)
            return (
              <button
                key={id}
                type="button"
                disabled={remove || !valid}
                aria-pressed={active}
                aria-label={'Head bolt ' + id}
                data-state={
                  active && wrong
                    ? 'wrong'
                    : active
                      ? 'fitted'
                      : target
                        ? 'target'
                        : done
                          ? 'done'
                          : 'waiting'
                }
                onClick={() => {
                  turn(0)
                  pick(id)
                }}
                style={
                  remove
                    ? { transform: 'translateY(' + -stroke * 0.28 + '%)', opacity: 1 - stroke * 0.005 }
                    : undefined
                }
              >
                <i aria-hidden="true" style={{ transform: 'rotate(' + angle + 'deg)' }} />
                <span>{id}</span>
              </button>
            )
          })}
        </div>
        <div className="ad-ends ad-front">Row 2 · Radiator</div>
      </div>
      <div className="ad-action">
        <p role="status">{guidance}</p>
        <label>
          {remove ? 'Rack lift' : 'Bolt stroke'} · {stroke}%
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={stroke}
            onChange={apply}
            disabled={!ready}
            aria-label={remove ? 'Bolt rack lift' : 'Bolt stroke'}
          />
        </label>
      </div>
    </section>
  )
}

export default function DeckTools({ step, w, onComplete }) {
  // The service graph owns completed passes. A new target always starts
  // with a clear tool, including when the drawer stays open between turns.
  return (
    <DeckOperation
      key={[step.action, step.operation, step.pass, step.bolt].join('-')}
      step={step}
      w={w}
      onComplete={onComplete}
    />
  )
}
