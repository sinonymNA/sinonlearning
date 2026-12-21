import { useState } from 'react'
import { assessInlet, inletTrace, inletCases } from './intake.mjs'
import './accessories.css'

const standard = inletTrace()
export function InletCheck({ order, refresh }) {
  const [hint, show] = useState('')
  const [data] = useState(() => inletTrace(order.job))
  const q = inletCases[order.job]
  function answer(value) {
    if (!assessInlet(order, value)) {
      show(
        'Compare the readings with the healthy meter. Positive trim means the controller is adding fuel.',
      )
    }
    refresh()
  }
  return (
    <section className="ag-coach" aria-label="Inlet readings">
      <div className="ag-wrap">
        <div className="ag-words">
          <div>
            <b>Leo · Warm S1 stand · air in mg per revolution and fuel trim</b>
            <p>
              Idle · {data[0].mgPerRev} mg / +{data[0].trim}% · Half throttle · {data[1].mgPerRev} mg / +
              {data[1].trim}%
            </p>
            <p>
              Healthy · {standard[0].mgPerRev} and {standard[1].mgPerRev} mg · +{standard[0].trim}% trim
            </p>
          </div>
        </div>
        <strong>{q.question}</strong>
        {hint && <small role="status">{hint}</small>}
        <div className="ag-options">
          {(order.job === 'maf' ? [q.wrong, q.answer] : [q.answer, q.wrong]).map((x) => (
            <button key={x} onClick={() => answer(x)}>
              {x}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

const star = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6,
    r = i % 2 ? 32 : 49
  return Math.cos(a) * r + ',' + Math.sin(a) * r
}).join(' ')
export function Driver({ install, onComplete }) {
  const [size, pick] = useState(0)
  const [angle, turn] = useState(0)
  const [wrong, warn] = useState(false)
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 250" role="img" aria-label="Six lobe recess and driver">
        <g transform={'translate(130 126) rotate(' + angle + ')'}>
          <circle r="94" fill="#8394a6" stroke="#bbccdb" strokeWidth="9" />
          <polygon
            points={star}
            fill="#0b1927"
            stroke="#0b1927"
            strokeWidth="12"
            strokeLinejoin="round"
          />
          {size !== 0 && (
            <polygon
              points={star}
              transform={'scale(' + { 15: 0.79, 20: 1, 25: 1.25 }[size] + ')'}
              fill={size === 20 ? '#fbc24d' : '#e47862'}
              strokeLinejoin="round"
              stroke="#efeff4"
              strokeWidth="4"
            />
          )}
          <path d="M0 -65v-25" stroke="#fff" strokeWidth="7" />
        </g>
      </svg>
      <div>
        <b>{install ? 'Seat' : 'Release'} · T20 recess</b>
        <div>
          {[15, 20, 25].map((n) => (
            <button
              key={n}
              aria-pressed={size === n}
              onClick={() => {
                pick(n)
                turn(0)
                warn(false)
              }}
            >
              T{n}
            </button>
          ))}
        </div>
        <p role="status">
          {!size
            ? 'Choose a bit that fills all six lobes.'
            : size !== 20
              ? size < 20
                ? 'Too much play can round the recess.'
                : 'Too large. Never hammer it in.'
              : wrong
                ? 'Wrong direction. Return to center.'
                : install
                  ? 'Turn clockwise to the clutch stop.'
                  : 'Turn counterclockwise to free the captive screw.'}
        </p>
        <input
          aria-label="Driver angle"
          type="range"
          min="-90"
          max="90"
          disabled={size !== 20}
          value={angle}
          onChange={(e) => {
            const a = +e.target.value
            const progress = install ? a : -a
            warn(progress < 0)
            turn(progress < 0 ? 0 : a)
            if (progress === 90) onComplete()
          }}
        />
      </div>
    </section>
  )
}
export function Pliers({ install, onComplete }) {
  const [grip, squeeze] = useState(0)
  const [x, move] = useState(0)
  const [warn, tell] = useState(false)
  const pos = install ? 187 - x : 87 + x
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 280 240" role="img" aria-label="Spring clamp behind a beaded hose fitting">
        <path d="M10 161H117" stroke="#acbdc7" strokeWidth="60" />
        <path d="M50 161H280" stroke="#101a25" strokeWidth="80" />
        <path d="M56 161H266" stroke="#3b4b60" strokeWidth="18" strokeDasharray="6 4" />
        <path d="M110 117v88" stroke="#47596b" strokeWidth="12" />
        <g transform={'translate(' + pos + ' 161)'}>
          <rect
            x="-16"
            y={-41 - grip * 0.05}
            width="32"
            height={82 + grip * 0.1}
            fill="#b2c7d8"
            rx="3"
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <path d={'M' + (19 - grip * 0.11) + ' -42v-32'} stroke="#93adc2" strokeWidth="8" />
              <path
                d={'M' + (28 - grip * 0.11) + ' -66L0 -95L' + (-46 + grip * 0.2) + ' -145'}
                stroke="#a3bbce"
                fill="none"
                strokeWidth="11"
              />
              <path
                d={'M-12 -109L' + (-46 + grip * 0.2) + ' -145'}
                stroke="#337dd9"
                strokeWidth="16"
                strokeLinecap="round"
              />
            </g>
          ))}
          <circle cy="-95" r="9" fill="#d8e2ec" />
        </g>
      </svg>
      <div>
        <b>Spring clamp</b>
        <p role="status">
          {warn
            ? 'Keep the clamp open until it reaches the mark.'
            : x === 100
              ? 'Release the jaws slowly.'
              : grip < 80
                ? 'Squeeze the tabs. The training pliers lock at 80%.'
                : install
                  ? 'Slide the clamp behind the raised bead.'
                  : 'Move the clamp away from the fitting.'}
        </p>
        <label>
          Grip
          <input
            aria-label="Jaw grip"
            type="range"
            value={grip}
            onChange={(e) => {
              const n = +e.target.value
              if (n < 80 && x > 0 && x < 100) {
                tell(true)
                return
              }
              tell(false)
              squeeze(n)
              if (n === 0 && x === 100) onComplete()
            }}
          />
        </label>
        <label>
          Slide
          <input
            aria-label="Clamp position"
            type="range"
            disabled={grip < 80}
            value={x}
            onChange={(e) => {
              tell(false)
              move(+e.target.value)
            }}
          />
        </label>
      </div>
    </section>
  )
}
