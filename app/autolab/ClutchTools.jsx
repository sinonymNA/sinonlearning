import { useState } from 'react'
import Ratchet from './Ratchet'
import { clutchTest } from './transaxle.mjs'
import './clutch-tools.css'

// The closed S1 stand carries the load. Fixture dimensions and grouped
// fastener passes are illustrative. Only service.work updates the vehicle.
function Stand({ title, art, children }) {
  return (
    <section className="ct-stand">
      <div className="ct-drawing">{art}</div>
      <div>
        <b>{title}</b>
        {children}
      </div>
    </section>
  )
}
function Rail({ label, value, set, min = 0, max = 100, disabled = false }) {
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}
function Powertrain({ beam, position = 60, height = 100, travel = 0 }) {
  const x = 92 + position,
    y = 165 - height * 0.39
  const onPad = Math.abs(60 - position) <= 4
  return (
    <svg
      role="img"
      aria-label="S1 engine support beam, transaxle and transmission jack"
      viewBox="0 0 284 236"
    >
      <path d="M7 219H278" stroke="#596f88" strokeWidth="5" />
      <path d="M6 12H211M17 8V26M199 8V26" stroke="#859eb4" strokeWidth="10" />
      <path
        d="M40 56V18M91 56V18"
        stroke={beam ? '#ffc55e' : '#64778c'}
        strokeWidth="7"
        strokeDasharray={beam ? undefined : '6 4'}
      />
      <path d="M10 59H104V135H28L10 99Z" fill="#617a94" stroke="#a9bed0" strokeWidth="4" />
      <path d="M16 47H100V65H16Z" fill="#3976ae" />
      <path d="M26 78h50m-50 14h50m-41 14h41" stroke="#3d566f" strokeWidth="6" />
      <rect
        x="86"
        y="71"
        width="15"
        height="49"
        rx="3"
        fill="#152634"
        stroke="#95abc0"
        strokeWidth="3"
      />
      <g transform={'translate(' + travel * 0.68 + ' 0)'}>
        <path d="M90 95H181" stroke="#f7cd85" strokeWidth="8" />
        <path
          d="M108 60Q138 62 143 73L196 80L205 96L185 121H117L108 130Z"
          fill="#8497a9"
          stroke="#c3d4e2"
          strokeWidth="4"
        />
        <path
          d="M115 65V122m10-51 8 39 16-37 13 37 14-31"
          stroke="#4e6277"
          fill="none"
          strokeWidth="5"
        />
        <path d="M143 123H161" stroke="#ffcb68" strokeWidth="6" />
        <g transform={'translate(' + x + ' 0)'}>
          <path d={'M0 204V' + y} stroke="#b4cce0" strokeWidth="12" />
          <rect x="-12" y="176" width="24" height="30" fill="#316da7" />
          <path d={'M-30 ' + y + 'h60'} stroke={onPad ? '#71e4b2' : '#ff9966'} strokeWidth="8" />
          <path d="M-38 204H38" stroke="#7f9ab8" strokeWidth="9" />
          <circle cx="-27" cy="211" r="8" fill="#101b29" />
          <circle cx="27" cy="211" r="8" fill="#101b29" />
          {height === 0 && (
            <path d="M0 142V160" stroke="#c6eaff" strokeWidth="3" strokeDasharray="4 3" />
          )}
        </g>
        {travel > 0 && <path d="M128 131V68H174V131" fill="none" stroke="#e6ae55" strokeWidth="4" />}
      </g>
    </svg>
  )
}
function Cradle({ onComplete }) {
  const [locked, lock] = useState(false)
  const [x, move] = useState(21)
  const [h, raise] = useState(0)
  const centered = Math.abs(x - 60) <= 4
  return (
    <Stand title="Support both assemblies" art={<Powertrain beam={locked} position={x} height={h} />}>
      <p role="status">
        {!locked
          ? 'Secure the engine from above before removing a shared mount.'
          : !centered
            ? 'Move the saddle ' + (x < 60 ? 'right' : 'left') + ' to the gold balance mark.'
            : h < 100
              ? 'Raise the saddle to make contact. Do not lift the car.'
              : 'Secure the gearbox to the jack before separating it.'}
      </p>
      {!locked ? (
        <button onClick={() => lock(true)}>Lock engine beam</button>
      ) : (
        <>
          <Rail label="Jack position" value={x} set={move} disabled={h > 0} />
          <Rail label="Jack height" value={h} set={raise} disabled={!centered} />
          <button disabled={h !== 100} onClick={onComplete}>
            Strap gearbox
          </button>
        </>
      )}
    </Stand>
  )
}
function Bell({ onComplete }) {
  const [released, release] = useState(false)
  const [travel, slide] = useState(0)
  if (!released) return <Ratchet size={17} loosen onComplete={() => release(true)} />
  return (
    <Stand title="Withdraw the input shaft" art={<Powertrain beam travel={travel} />}>
      <p role="status">
        {travel < 50
          ? 'Slide the restrained jack straight back. The shaft must not hang on the disc hub.'
          : 'The splines are clear. Slide to the end stop and lock the trolley.'}
      </p>
      <Rail label="Transaxle travel" value={travel} set={slide} />
      <button disabled={travel !== 100} onClick={onComplete}>
        Park transaxle
      </button>
    </Stand>
  )
}

function Flywheel({ dx = 0, dy = 0, plate = false, depth = 0, release = 0 }) {
  return (
    <svg
      viewBox="-140 -140 280 280"
      role="img"
      aria-label={plate ? 'Six bolt clutch cover and diaphragm spring' : 'Disc hub and crank centerline'}
    >
      <circle r="127" stroke="#6b8199" strokeWidth="11" fill="#3d566d" strokeDasharray="6 3" />
      <circle r="110" stroke="#9dafbf" strokeWidth="11" fill="#162a40" />
      <g transform={'translate(' + dx + ' ' + dy + ')'}>
        <circle r="85" fill="#8795a4" stroke="#8b7054" strokeWidth="25" strokeDasharray="31 3" />
        <circle r="62" stroke="#405164" fill="#243143" strokeWidth="13" />
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={'rotate(' + a + ')'}>
            <path d="M-20 -44H20" stroke="#ffd485" strokeWidth="14" />
            <path d="M-20 -44H20" stroke="#8d5d2b" strokeDasharray="2 3" strokeWidth="14" />
          </g>
        ))}
        <circle r="24" stroke="#adbaca" strokeWidth="10" strokeDasharray="4 3" fill="#0c1726" />
      </g>
      {plate ? (
        <g>
          <circle r="83" fill="#192536" stroke="#9bafc4" strokeWidth="23" />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d={'M-12 -74H12L4 ' + (-26 - release * 0.12) + 'H-4Z'}
              fill="#74889f"
              transform={'rotate(' + i * 22.5 + ')'}
            />
          ))}
          <circle r="23" stroke="#ffcf6d" strokeWidth="6" fill="#203349" />
        </g>
      ) : (
        <>
          <path d="M-127 0H127M0-127V127" stroke="#99d3ff" strokeDasharray="7 4" strokeWidth="2" />
          <circle r="18" fill="none" stroke="#70efbf" strokeWidth="3" />
          <circle r={depth * 0.17} fill="#67e6b7" />
        </>
      )}
    </svg>
  )
}
const order = [1, 4, 2, 5, 3, 6]
function Diaphragm({ onComplete }) {
  const [locked, clamp] = useState(false)
  const [step, advance] = useState(0)
  const [warn, tell] = useState(false)
  const [release, ease] = useState(0)
  const open = step === 12
  const next = order[step % 6]
  const face = (
    <div className="ct-face">
      <Flywheel plate release={release} />
      {order.map((n, i) => {
        const a = ((n - 1) * Math.PI) / 3
        const done = i < step % 6 || open
        return (
          <button
            key={n}
            aria-label={'Cover bolt ' + n}
            disabled={!locked || done}
            className={n === next && !open && locked ? 'ct-pick' : ''}
            style={{ left: 50 + 37 * Math.sin(a) + '%', top: 50 - 37 * Math.cos(a) + '%' }}
            onClick={() => {
              tell(n !== next)
              if (n === next) advance(step + 1)
            }}
          >
            {n}
          </button>
        )
      })}
    </div>
  )
  return (
    <Stand title="Unload the diaphragm" art={face}>
      <p role="status">
        {!locked
          ? 'Restrain the cover. Its spring stores force even with the engine stopped.'
          : warn
            ? 'Move across the cover to avoid bending it. Choose bolt ' + next + '.'
            : !open
              ? 'Pass ' +
                (step < 6 ? 1 : 2) +
                ' of 2 · Back each bolt off evenly. Next bolt ' +
                next +
                '.'
              : release === 100
                ? 'The spring load is off. Lift the supported cover clear.'
                : 'Back off the fixture gradually to release the captured spring.'}
      </p>
      {!locked ? (
        <button onClick={() => clamp(true)}>Capture cover</button>
      ) : open ? (
        <>
          <Rail label="Spring release" value={release} set={ease} />
          <button disabled={release < 100} onClick={onComplete}>
            Lift cover
          </button>
        </>
      ) : (
        <output>{step} / 12 · 1 → 4 → 2 → 5 → 3 → 6</output>
      )}
    </Stand>
  )
}
function Arbor({ onComplete }) {
  const [x, move] = useState(-12)
  const [y, lift] = useState(10)
  const [depth, insert] = useState(0)
  const centered = x === 0 && y === 0
  return (
    <Stand title="Align disc and crank" art={<Flywheel dx={x * 1.6} dy={-y * 1.6} depth={depth} />}>
      <p role="status">
        {!centered
          ? 'Center the splines on the green target. Offset ' + x + ', ' + y + '.'
          : depth < 100
            ? 'Insert the arbor through the centered hub.'
            : 'Hold alignment until the cover is secure. Never draw the gearbox in with bolts.'}
      </p>
      <Rail label="Horizontal offset" value={x} set={move} min={-15} max={15} disabled={depth > 0} />
      <Rail label="Vertical offset" value={y} set={lift} min={-15} max={15} disabled={depth > 0} />
      <Rail label="Arbor depth" value={depth} set={insert} disabled={!centered} />
      <button disabled={depth !== 100} onClick={onComplete}>
        Hold centered
      </button>
    </Stand>
  )
}

export default function ClutchTools({ mode, onComplete }) {
  const Component = { cradle: Cradle, bell: Bell, diaphragm: Diaphragm, arbor: Arbor }[mode]
  return <Component onComplete={onComplete} />
}

// Preview the existing guarded drive-and-release check. The final service
// verification runs its own independent check against the current state.
export function RollerCheck({ s, onComplete }) {
  const [secured, lock] = useState(false)
  const [result, show] = useState(null)
  function run() {
    const stand = structuredClone(s)
    const error = clutchTest(stand)
    show({ error, speed: stand.service.rollerKmh })
  }
  return (
    <div className="ct-roller">
      <span role="status">
        {!secured
          ? 'Restrain the stationary S1. Keep the roller area clear.'
          : !result
            ? 'First gear · 30% throttle · engage then release.'
            : result.error || result.speed.toFixed(1) + ' km/h · drive transmitted and torque released.'}
      </span>
      {!secured ? (
        <button onClick={() => lock(true)}>Secure rollers</button>
      ) : result && !result.error ? (
        <button onClick={onComplete}>Verify repair</button>
      ) : (
        <button onClick={run}>Run drive cycle</button>
      )}
    </div>
  )
}
