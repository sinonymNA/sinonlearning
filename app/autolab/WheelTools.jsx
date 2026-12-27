'use client'
import { useId, useState } from 'react'
import './wheel-tools.css'

const star = [1, 3, 5, 2, 4]
const bolts = [1, 2, 3, 4, 5]
const torque = 110 // S1 stand setting only
const position = (n) => [
  50 + 29 * Math.sin(((n - 1) * 2 * Math.PI) / 5),
  50 - 29 * Math.cos(((n - 1) * 2 * Math.PI) / 5),
]

function Wheel({ sweep, children }) {
  const id = useId()
  const steel = 'url(#' + id + ')'
  const inspect = sweep !== undefined
  return (
    <div className="aw-wheel">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#71889f" />
            <stop offset=".33" stopColor="#e2edf7" />
            <stop offset=".61" stopColor="#788b9c" />
            <stop offset=".9" stopColor="#bdcddc" />
          </linearGradient>
        </defs>
        <g transform={'rotate(' + (sweep || 0) + ' 50 50)'}>
          <circle cx="50" cy="50" r="49" fill="#101822" stroke="#303e4f" />
          <circle
            cx="50"
            cy="50"
            r="47"
            stroke="#263643"
            strokeWidth="2"
            strokeDasharray="2 .55"
            fill="none"
          />
          <circle cx="50" cy="50" r="42" fill="#1d2937" stroke={steel} strokeWidth="3" />
          <circle cx="50" cy="50" r="38" fill="#3f4f5f" stroke="#091422" strokeWidth="2" />
          <circle cx="50" cy="50" r="32" stroke="#67778a" strokeWidth="4" fill="none" />
          {bolts.map((n) => (
            <g key={n} transform={'rotate(' + (n - 1) * 72 + ' 50 50)'}>
              <path
                d="M45 40L35 12L40 10L50 24L60 10L65 12L55 40Z"
                fill={steel}
                stroke="#293946"
                strokeWidth=".6"
              />
              <path d="M50 21L42 10H58Z" fill="#263443" />
              <circle cx="50" cy="21" r="5" fill="#071522" stroke="#758695" />
            </g>
          ))}
          <circle cx="50" cy="50" r="15" fill={steel} stroke="#344859" />
          <circle cx="50" cy="50" r="10" fill="#182737" stroke="#627587" />
          <circle cx="50" cy="50" r="8" fill="#304557" stroke="#0c1723" />
          <path d="M46 50h8m-4-4v8" stroke="#91a6b6" />
          <path d="M47 7h6" stroke="#ffc759" strokeWidth="2" />
        </g>
        {inspect && (
          <>
            <circle
              cx="50"
              cy="50"
              r="44.5"
              transform="rotate(-90 50 50)"
              stroke="#71ecb0"
              strokeWidth="2"
              fill="none"
              pathLength="360"
              strokeDasharray={sweep + ' 361'}
            />
            <path d="M38 7L62 7L56 22H44Z" fill="#fff3b8" opacity=".4" />
            <path d="M44 2H56L50 8Z" fill="#ffe19b" />
          </>
        )}
      </svg>
      {children}
    </div>
  )
}

// Five interactive fasteners commit as one lug group to the service graph.
// The fixture supports the wheel, holds the hub and applies the torque limiter.
export function LugSet({ install = false, onComplete }) {
  const [socket, pick] = useState(0)
  const [setting, set] = useState('')
  const [step, progress] = useState(0)
  const [active, seat] = useState(false)
  const [travel, turn] = useState(0)
  const [wrong, warn] = useState(false)
  const ready = install ? Number(setting) === torque : socket === 19
  const target = star[step]
  const limit = install ? torque : 100
  function engage(n) {
    if (n !== target) {
      warn(true)
      return
    }
    warn(false)
    seat(true)
  }
  function swing(e) {
    const v = +e.target.value
    if (v < limit) {
      turn(v)
      return
    }
    if (step === 4) {
      onComplete()
      return
    }
    progress(step + 1)
    seat(false)
    turn(0)
  }
  const status = !ready
    ? install
      ? setting
        ? 'Match the S1 training value. Never use game settings on a real car.'
        : 'The fixture holds the hub. Bolts are hand-started and snug. Set the S1 training wrench.'
      : socket
        ? socket < 19
          ? 'Too small to seat on this bolt.'
          : 'Loose fit can round the head. Try a smaller socket.'
        : 'Wheel supported on a locked training lift. Fit the 19 mm bolt head.'
    : wrong
      ? 'Cross the hub to spread the load. Choose bolt ' + target + '.'
      : active
        ? install
          ? 'Pull clockwise until the training wrench clicks and stops.'
          : 'Turn counterclockwise until the bolt clears the hub.'
        : (step ? (install ? 'Click. ' : 'Bolt removed. ') : '') +
          'Select bolt ' +
          target +
          ' in the star pattern.'
  return (
    <section className="aw-station">
      <Wheel>
        {bolts.map((n) => {
          const [left, top] = position(n)
          const done = star.indexOf(n) < step
          const selected = n === target && active
          return (
            <button
              key={n}
              type="button"
              className={
                'aw-bolt ' +
                (done ? 'aw-done' : selected ? 'aw-seated' : ready && n === target ? 'aw-next' : '')
              }
              aria-label={'Wheel bolt ' + n}
              aria-pressed={selected}
              disabled={done || !ready || active}
              style={{ left: left + '%', top: top + '%' }}
              onClick={() => engage(n)}
            >
              <i
                style={{
                  transform: 'rotate(' + (selected ? (install ? 1 : -1) * travel * 3 : 0) + 'deg)',
                }}
              />
              {done ? '✓' : n}
            </button>
          )
        })}
      </Wheel>
      <div>
        <b>
          {install ? 'Torque · S1 ' + torque + ' N·m' : 'Remove · 19 mm'} · {step}/5
        </b>
        <div className="aw-row">
          {install ? (
            <label>
              <input
                type="number"
                inputMode="numeric"
                disabled={active || step > 0}
                aria-label="Wheel torque"
                min="0"
                value={setting}
                onChange={(e) => set(e.target.value)}
              />{' '}
              N·m
            </label>
          ) : (
            [17, 19, 21].map((n) => (
              <button
                key={n}
                disabled={active || step > 0}
                aria-pressed={socket === n}
                onClick={() => pick(n)}
              >
                {n} mm
              </button>
            ))
          )}
        </div>
        <p role="status">{status}</p>
        <label>
          {install ? 'Tighten' : 'Loosen'} · {travel}
          {install ? ' N·m' : '%'}
          <input
            aria-label="Socket travel"
            type="range"
            max={limit}
            value={travel}
            disabled={!active}
            onChange={swing}
          />
        </label>
      </div>
    </section>
  )
}

export function RimCheck({ onComplete }) {
  const [angle, rotate] = useState(0)
  const [wrong, warn] = useState(false)
  return (
    <section className="aw-station">
      <Wheel sweep={angle} />
      <div>
        <b>Inner rim · {angle}°</b>
        <p role="status">
          {wrong
            ? 'There is no visible split or deformation on this sample. A suspect wheel needs professional inspection.'
            : angle === 360
              ? 'Inspect the entire lip for a split or bend. What did you see?'
              : 'Turn the wheel on the inspection stand until the yellow mark returns to the light. Watch the inner lip.'}
        </p>
        <input
          type="range"
          aria-label="Rim sweep"
          max="360"
          value={angle}
          onChange={(e) => {
            warn(false)
            rotate(+e.target.value)
          }}
        />
        {angle === 360 && (
          <div className="aw-row">
            <button onClick={() => warn(true)}>Crack</button>
            <button onClick={onComplete}>No visible damage</button>
          </div>
        )}
      </div>
    </section>
  )
}

export function TreadGauge({ tread = 5.3, onComplete }) {
  const [flat, seat] = useState(false)
  const [depth, move] = useState(0)
  const stop = depth >= tread
  return (
    <section className="aw-station">
      <svg viewBox="0 0 260 242" role="img" aria-label="Tread gauge across tire groove">
        <path
          d="M10 230V128H43L51 186H62L70 128H105L116 205H144L155 128H190L198 186H209L217 128H250V230Z"
          fill="#14202b"
          stroke="#66798e"
          strokeWidth="3"
        />
        <rect x="115" width="30" y={128 + tread * 10} height={90 - tread * 10} fill="#14202b" />
        <path d={'M114 ' + (128 + tread * 10) + 'h32'} stroke="#738ba3" strokeWidth="3" />
        <g transform={'translate(0 ' + (flat ? 0 : -23) + ')'}>
          <path d={'M130 80V' + (128 + depth * 10)} stroke="#ffc353" strokeWidth="7" />
          <path d="M78 120H182" stroke="#a7bbcc" strokeWidth="14" />
          <rect
            x="77"
            y="36"
            width="106"
            height="75"
            rx="9"
            fill="#28588b"
            stroke="#6092ba"
            strokeWidth="4"
          />
          <rect x="86" y="48" width="88" height="43" rx="5" fill="#bde0ca" />
          <text x="130" y="75" fontSize="19" fill="#13271d" textAnchor="middle">
            {depth.toFixed(1)} mm
          </text>
        </g>
      </svg>
      <div>
        <b>Groove depth · {depth.toFixed(1)} mm</b>
        <p role="status">
          {!flat
            ? 'Choose a main groove clear of wear bars. Rest the foot across two tread blocks.'
            : stop
              ? 'Probe at the floor. This fixture samples one groove. Real inspections compare several points across and around the tire.'
              : 'Extend the probe to the bottom of the groove.'}
        </p>
        <button disabled={flat} onClick={() => seat(true)}>
          Seat gauge
        </button>
        <input
          type="range"
          min="0"
          max="10"
          step=".1"
          disabled={!flat}
          value={depth}
          aria-label="Tread probe"
          onChange={(e) => move(Math.min(tread, +e.target.value))}
        />
        <button disabled={!stop} onClick={onComplete}>
          Record depth
        </button>
      </div>
    </section>
  )
}

export function TireDolly({ corner = 1, onComplete }) {
  const [side, pick] = useState(0)
  const [travel, move] = useState(0)
  const right = corner === 2
  const ready = corner === side
  return (
    <section className="aw-station">
      <svg viewBox="0 0 260 250" role="img" aria-label="Directional wheel exchange from above">
        <path d="M130 4l-13 14h26Z" fill="#ffc554" />
        <rect
          x="63"
          y="21"
          width="134"
          height="211"
          rx="36"
          fill="#263a52"
          stroke="#789ab8"
          strokeWidth="4"
        />
        <path d="M80 96L74 53Q130 34 186 53L180 96ZM80 161H180L188 199H72Z" fill="#0c1828" />
        <text x="130" y="131" fill="white" textAnchor="middle" fontSize="15">
          FRONT ↑
        </text>
        {[1, 2].map((i) => (
          <g key={i} transform={'translate(' + (i === 1 ? 50 : 210) + ' 0)'}>
            {[0, 1].map((rear) => (
              <g
                key={rear}
                transform={
                  'translate(' +
                  (i === corner ? (rear ? 1 : -1) * Math.sin((Math.PI * travel) / 100) * 23 : 0) +
                  ' ' +
                  (55 + rear * 138 + (i === corner ? (rear ? -1 : 1) * 1.38 * travel : 0)) +
                  ')'
                }
              >
                <rect
                  x="-18"
                  y="-29"
                  width="36"
                  height="58"
                  rx="6"
                  fill="#141c24"
                  stroke={i === corner ? (rear ? '#74dfb1' : '#ffcc59') : '#637e96'}
                  strokeWidth="4"
                />
                <path
                  d="M-10 -8L0 -18L10 -8M-10 5L0 -5L10 5M-10 18L0 8L10 18"
                  stroke="#89a4c1"
                  strokeWidth="3"
                  fill="none"
                />
              </g>
            ))}
          </g>
        ))}
      </svg>
      <div>
        <b>Front {right ? 'right' : 'left'} tire</b>
        <p role="status">
          {ready
            ? 'Slide the paired dollies to exchange front and rear. Both tread arrows must stay forward.'
            : side
              ? 'Crossing sides would reverse this directional tire. Stay on the same side.'
              : 'Both wheels are on dollies. Choose the rear position that preserves the tire’s rolling direction.'}
        </p>
        <div className="aw-row">
          {[1, 2].map((i) => (
            <button
              key={i}
              aria-pressed={i === side}
              onClick={() => {
                move(0)
                pick(i)
              }}
            >
              Rear {i === 1 ? 'left' : 'right'}
            </button>
          ))}
        </div>
        <input
          aria-label="Dolly travel"
          type="range"
          disabled={!ready}
          value={travel}
          onChange={(e) => {
            move(+e.target.value)
            if (+e.target.value === 100) onComplete()
          }}
        />
      </div>
    </section>
  )
}
