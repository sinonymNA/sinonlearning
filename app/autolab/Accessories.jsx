import { useState } from 'react'
import './accessories.css'

const colors = { 10: '#d64240', 15: '#2182c9', 20: '#fbbd36' }
function Blade({ rating, open = false, y = 80 }) {
  return (
    <g transform={'translate(126 ' + y + ')'}>
      <path d="M-23 22v42h13V22 M10 22v42h13V22" fill="#bfc9cf" stroke="#63768a" strokeWidth="2" />
      <rect
        x="-35"
        y="-19"
        width="70"
        height="59"
        rx="5"
        fill={colors[rating]}
        stroke="#132639"
        strokeWidth="3"
      />
      <path d="M-15 33v-12h9v5h6 M15 33v-12h-9v5h-6" stroke="#f9eeee" strokeWidth="3" fill="none" />
      {open && <rect x="-5" y="22" width="10" height="8" fill={colors[rating]} />}
      <rect x="-40" y="-15" width="80" height="26" rx="4" fill="#0004" />
      <text y="5" textAnchor="middle" fontWeight="900" fontSize="19" fill="white">
        {rating} A
      </text>
    </g>
  )
}
export function Fuse({ reuse, install, onComplete }) {
  const [rating, choose] = useState(install ? null : 15)
  const [grip, hold] = useState(false)
  const [travel, move] = useState(0)
  const correct = rating === 15
  function slide(e) {
    const v = +e.target.value
    move(v)
    if (v === 100) onComplete()
  }
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 255 224" aria-label="Fuel pump fuse slot" role="img">
        <rect
          x="12"
          y="147"
          width="231"
          height="64"
          rx="9"
          fill="#192632"
          stroke="#697e94"
          strokeWidth="4"
        />
        <path d="M97 148h60v21H97z" fill="#0b1015" />
        <text x="127" y="194" fontWeight="700" textAnchor="middle" fill="white">
          F7 · PUMP · 15 A
        </text>
        <g transform={'translate(0 ' + (install ? travel * 0.33 - 33 : -travel * 0.33) + ')'}>
          {rating && <Blade rating={rating} open={!install && !reuse} y={103} />}
          <path
            d={
              grip
                ? 'M89 111H76V60L115 40H137L176 60V111H163'
                : 'M80 111H65V60L115 40H137L187 60V111H172'
            }
            stroke="#fed474"
            strokeWidth="11"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      </svg>
      <div>
        <b>F7 · {install ? (reuse ? 'Refit original' : 'Fit replacement') : 'Remove fuse'}</b>
        {install && (
          <div>
            {[10, 15, 20].map((n) => (
              <button key={n} disabled={grip} aria-pressed={rating === n} onClick={() => choose(n)}>
                {n} A
              </button>
            ))}
          </div>
        )}
        <p role="status">
          {!rating
            ? reuse
              ? 'Select the original pump fuse for this isolated circuit.'
              : 'The isolated circuit passed its short check. Match the specified rating.'
            : !correct
              ? rating > 15
                ? 'Too high. The wiring may overheat before this fuse opens.'
                : 'Too low. Normal demand may open it.'
              : !grip
                ? 'Grip the plastic shoulders with the puller.'
                : 'Slide to the right to ' +
                  (install ? 'seat the blades.' : 'pull the fuse straight out.')}
        </p>
        <button disabled={!correct || grip} onClick={() => hold(true)}>
          Grip fuse
        </button>
        <input
          aria-label="Fuse travel"
          type="range"
          min="0"
          max="100"
          value={travel}
          disabled={!grip}
          onChange={slide}
        />
      </div>
    </section>
  )
}

export function Tensioner({ install, onComplete }) {
  const [travel, move] = useState(0)
  const [changed, set] = useState(false)
  const [warning, tell] = useState('')
  const fitted = install ? changed : !changed
  const slack = travel >= 70 && travel <= 90
  function adjust(e) {
    const v = +e.target.value
    tell(v > 90 ? 'Past the working range. Ease back to the green band.' : '')
    move(v)
    if (changed && v === 0) onComplete()
  }
  const x = 140 - travel * 0.17,
    y = 89 - travel * 0.23
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 240" role="img" aria-label="Training accessory drive">
        {[
          [58, 147, 40],
          [183, 166, 52],
          [195, 49, 32],
          [x, y, 19],
        ].map(([cx, cy, r], i) => (
          <g key={i} transform={'translate(' + cx + ' ' + cy + ')'}>
            <circle r={r} stroke="#95a9bb" strokeWidth="6" fill="#132639" />
            <circle r={r * 0.62} stroke="#455b70" strokeWidth="9" fill="#19212c" />
            <circle r="8" fill="#b5c5d6" />
          </g>
        ))}
        {fitted && (
          <path
            d={`M27 119 L${x - 12} ${y + 13} Q${x} ${y + 24} ${x + 17} ${y + 5} L165 32 A35 35 0 0 1 230 47 L238 162 A55 55 0 0 1 171 220 L44 189 A44 44 0 0 1 27 119`}
            fill="none"
            stroke="#090f18"
            strokeWidth="9"
          />
        )}
        <path
          d={`M${x} ${y} L${30 + travel * 0.12} 28`}
          stroke="#ced9e7"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d={`M${30 + travel * 0.12} 28 l40 ${20 + travel * 0.08}`}
          stroke="#4598ed"
          strokeWidth="19"
          strokeLinecap="round"
        />
      </svg>
      <div>
        <b>Spring tensioner · {travel}%</b>
        <p role="status">
          {warning ||
            (changed
              ? 'Return the bar to zero under control.'
              : slack
                ? 'Tension relieved. Keep hands clear of the pulley pinch points.'
                : 'Move the bar into the green band. The training fixture holds it while you ' +
                  (install ? 'route' : 'slip off') +
                  ' the belt.')}
        </p>
        <input
          aria-label="Tensioner travel"
          className="aux-band"
          type="range"
          min="0"
          max="100"
          value={travel}
          onChange={adjust}
        />
        <button disabled={changed || !slack} onClick={() => set(true)}>
          {install ? 'Route belt' : 'Slip belt off'}
        </button>
      </div>
    </section>
  )
}

export function Connector({ install, onComplete }) {
  const [released, release] = useState(false)
  const [travel, move] = useState(0)
  const [note, say] = useState('')
  const fitted = install ? travel === 100 : travel === 0
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 270 190" role="img" aria-label="Coil harness connector with flexible latch">
        <path d="M184 48h77v100h-77z" fill="#223047" stroke="#7d92a4" strokeWidth="5" />
        <path d="M160 80h38m-38 32h38" stroke="#f4c777" strokeWidth="9" />
        <g transform={'translate(' + (install ? travel - 100 : -travel) + ' 0)'}>
          <path d="M-5 82H120" stroke="#4982be" strokeWidth="10" />
          <path d="M-5 110H120" stroke="#dc6340" strokeWidth="10" />
          <rect
            x="111"
            y="58"
            width="82"
            height="79"
            rx="9"
            fill="#566378"
            stroke="#172437"
            strokeWidth="5"
          />
          <path
            d="M176 61v-13h-52"
            stroke={released ? '#62e09d' : '#ffc751'}
            strokeWidth="12"
            transform={released ? 'rotate(-10 176 61)' : undefined}
            fill="none"
          />
        </g>
      </svg>
      <div>
        <b>{install ? 'Reconnect' : 'Free the connector'}</b>
        <p role="status">
          {note ||
            (install
              ? fitted
                ? 'Check the latch with a gentle pull on the housing.'
                : 'Align the keyed housing. Slide fully home until the latch seats.'
              : released
                ? 'Slide the plug straight out by the housing.'
                : 'Do not pull the wires. Release the latch first.')}
        </p>
        {!install && (
          <button
            disabled={released}
            onClick={() => {
              release(true)
              say('')
            }}
          >
            Press latch
          </button>
        )}
        <input
          aria-label="Connector travel"
          type="range"
          value={travel}
          min="0"
          max="100"
          onChange={(e) => {
            if (!install && !released) {
              say('The latch is holding the plug. Forcing it can break the retainer.')
              return
            }
            move(+e.target.value)
            if (!install && +e.target.value === 100) onComplete()
          }}
        />
        {install && (
          <button disabled={!fitted} onClick={onComplete}>
            Check latch
          </button>
        )}
      </div>
    </section>
  )
}
