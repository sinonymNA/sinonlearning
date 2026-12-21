import { useId, useState } from 'react'
import Ratchet from './Ratchet'
import './brake-tools.css'

// The bench shows one corner at a time. The axle order and its acceptance
// checks remain in service.mjs. Closing a fixture never changes the car.
function Bench({ title, art, description, children }) {
  return (
    <section className="ab-tool">
      <svg role="img" aria-label={description} viewBox="0 0 280 246">
        {art}
      </svg>
      <div>
        <b>{title}</b>
        {children}
      </div>
    </section>
  )
}

function Disc({ angle = 0 }) {
  const id = useId()
  return (
    <g transform={'rotate(' + angle + ' 123 135)'}>
      <defs>
        <linearGradient id={id} x2="1" y2=".7">
          <stop stopColor="#758798" />
          <stop offset=".42" stopColor="#e3e9ef" />
          <stop offset="1" stopColor="#5c6e81" />
        </linearGradient>
      </defs>
      <circle cx="123" cy="135" r="96" stroke="#536578" strokeWidth="7" fill={'url(#' + id + ')'} />
      {[53, 55, 62, 71, 80, 91, 94].map((r) => (
        <circle key={r} cx="123" cy="135" r={r} stroke="#506071" opacity=".32" fill="none" />
      ))}
      <circle cx="123" cy="135" r="51" fill="#556678" stroke="#ccdae5" strokeWidth="4" />
      <circle cx="123" cy="135" r="23" fill="#192638" stroke="#8398ad" strokeWidth="4" />
      {[0, 1, 2, 3, 4].map((n) => (
        <circle
          key={n}
          cx="123"
          cy="98"
          r="8"
          fill="#162538"
          stroke="#adbccc"
          strokeWidth="2"
          transform={'rotate(' + n * 72 + ' 123 135)'}
        />
      ))}
      <path d="M120 35h6v12h-6Z" fill="#ffbe4a" />
    </g>
  )
}

function Support({ carrier, onComplete }) {
  const [stage, set] = useState(0)
  if (stage === 1)
    return <Ratchet size={carrier ? 17 : 14} loosen onComplete={carrier ? onComplete : () => set(2)} />
  const art = (
    <>
      <Disc />
      {carrier ? (
        <>
          <path
            d="M59 201L75 227H175L190 201M125 227V245"
            stroke="#ffb743"
            strokeWidth="11"
            fill="none"
            strokeLinejoin="round"
          />
          <path
            d="M200 62Q259 130 197 205L180 180Q215 139 180 91Z"
            fill="#475d70"
            stroke="#becbd6"
            strokeWidth="4"
          />
          {[85, 181].map((y) => (
            <circle key={y} cx="201" cy={y} r="10" fill="#a7b7c9" stroke="#203142" strokeWidth="3" />
          ))}
        </>
      ) : (
        <>
          <path d="M265 95C229 20 199 33 214 115" stroke="#101b27" strokeWidth="12" fill="none" />
          <path
            d="M211 69L242 86L259 134L245 184L203 197L174 179V87Z"
            fill="#346b9e"
            stroke="#8cc4ef"
            strokeWidth="4"
          />
          <path d="M187 99V167M197 100V167M207 102V165" stroke="#153a61" strokeWidth="6" />
          <path
            d="M202 9V24C172 37 179 82 215 80Q241 80 231 52"
            stroke="#ffc04b"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M146 8H258" stroke="#81919f" strokeWidth="11" />
        </>
      )}
    </>
  )
  return (
    <Bench
      title={carrier ? 'Carrier · 17 mm' : 'Guide pins · 14 mm'}
      art={art}
      description={
        carrier ? 'Brake disc resting in a support cradle' : 'Caliper with a slack hose and support hook'
      }
    >
      <p role="status">
        {carrier
          ? 'Cradle the disc before loosening the carrier bolts. The hub face must be clean for the next disc.'
          : stage === 0
            ? 'Fit the support hook to a solid point before releasing the slider bolts. Never hang a caliper by its hose.'
            : 'Transfer the caliper to the hook with slack in the hose. Leave the hydraulic circuit closed.'}
      </p>
      <button onClick={() => (stage === 0 ? set(1) : onComplete())}>
        {carrier ? 'Support disc' : stage === 0 ? 'Attach hook' : 'Hang caliper'}
      </button>
    </Bench>
  )
}

function PadGauge({ mm, onComplete }) {
  const [pos, move] = useState(15)
  const [measured, lower] = useState(false)
  const [wrong, warn] = useState(false)
  const positioned = pos >= 50 && pos <= 92
  const surface = 179 - mm * 8
  return (
    <Bench
      title="Pad gauge · S1"
      description="Cross section showing the lining above the steel backing"
      art={
        <>
          <path d="M15 182H259V214H15Z" fill="#8197ab" stroke="#c1d1de" strokeWidth="4" />
          <rect x="94" y={surface} width="153" height={mm * 8} fill="#d89c5a" />
          <path d={'M94 ' + surface + 'H247'} stroke="#ffe2ae" strokeWidth="3" />
          <text x="134" y="236" textAnchor="middle" fill="#cee2f4">
            Steel backing
          </text>
          <path d="M137 169V90H229V169" stroke="#7ae8bc" strokeDasharray="5 5" fill="none" />
          <g transform={'translate(' + (27 + (220 * pos) / 100) + ' 0)'}>
            <path d={'M0 67V' + (measured ? surface : 81)} stroke="#e0e8f0" strokeWidth="9" />
            <rect
              x="-25"
              y="15"
              width="50"
              height="52"
              rx="6"
              fill="#376aa1"
              stroke="#7dc4ff"
              strokeWidth="3"
            />
            <text x="0" y="47" fill="white" fontSize="18" fontWeight="700" textAnchor="middle">
              {measured ? mm : '–'}
            </text>
          </g>
        </>
      }
    >
      <p role="status">
        {measured
          ? wrong
            ? 'Compare the friction material alone against the S1 exercise limit.'
            : 'Lining only · ' + mm + ' mm. Compare against the S1 training limit.'
          : positioned
            ? 'Lower the depth probe onto the lining. The gauge uses the steel face as its reference.'
            : 'Slide the probe over the dashed lining area. Exclude the steel backing.'}
      </p>
      {measured ? (
        <div className="ab-picks">
          {['Below 5 mm', 'At least 5 mm'].map((choice, i) => (
            <button key={choice} onClick={() => (i === Number(mm >= 5) ? onComplete() : warn(true))}>
              {choice}
            </button>
          ))}
        </div>
      ) : (
        <>
          <input
            type="range"
            aria-label="Gauge position"
            value={pos}
            onChange={(e) => move(+e.target.value)}
          />
          <button disabled={!positioned} onClick={() => lower(true)}>
            Lower probe
          </button>
        </>
      )}
    </Bench>
  )
}

function Spreader({ onComplete }) {
  const [checked, check] = useState(false)
  const [travel, move] = useState(0)
  const dx = travel * 0.66
  return (
    <Bench
      title="Front piston · S1"
      description="Spreader retracting the piston while the reservoir level rises"
      art={
        <>
          <path
            d="M12 225V101H122V124H44V201H122V225Z"
            fill="#607488"
            stroke="#a9bacf"
            strokeWidth="3"
          />
          <path d="M32 102V42H143" stroke="#86b1d4" strokeWidth="8" fill="none" />
          <rect
            x="144"
            y="10"
            width="112"
            height="70"
            rx="8"
            fill="#13283a"
            stroke="#8ca8c0"
            strokeWidth="4"
          />
          <rect x="149" y={58 - travel * 0.32} width="102" height={17 + travel * 0.32} fill="#dba74f" />
          <path d="M149 21H251" stroke="#fd8267" strokeWidth="3" strokeDasharray="6 4" />
          <g transform={'translate(' + -dx + ' 0)'}>
            <rect
              x="120"
              y="126"
              width="70"
              height="73"
              rx="4"
              fill="#c4d3e0"
              stroke="#526777"
              strokeWidth="4"
            />
            <path d="M194 114V210" stroke="#60b3fd" strokeWidth="12" />
          </g>
          <path d={'M' + (200 - dx) + ' 162H258'} stroke="#94a9bd" strokeWidth="19" />
          <path
            d={'M' + (200 - dx) + ' 162H258'}
            stroke="#33495c"
            strokeDasharray="3 5"
            strokeWidth="16"
          />
          <path d="M255 126V196" stroke="#f8c040" strokeWidth="13" strokeLinecap="round" />
        </>
      }
    >
      <p role="status">
        {!checked
          ? 'Check for reservoir headroom. Retracting the piston returns fluid to the reservoir.'
          : travel === 100
            ? 'The piston is clear. Seat the new pads on clean guides. Keep friction faces dry.'
            : 'Advance the spreader squarely. Keep the fluid level below the red line and watch the boot.'}
      </p>
      {!checked ? (
        <button onClick={() => check(true)}>Check reservoir</button>
      ) : (
        <>
          <input
            type="range"
            aria-label="Spreader travel"
            value={travel}
            onChange={(e) => move(+e.target.value)}
          />
          <button disabled={travel !== 100} onClick={onComplete}>
            Seat pads
          </button>
        </>
      )}
    </Bench>
  )
}

// A cosine sweep represents a single high spot. The reading starts at
// zero on the low spot, so a complete turn captures the full indicator range.
function Dial({ mm, onComplete }) {
  const [zero, calibrate] = useState(false)
  const [angle, rotate] = useState(0)
  const [wrong, warn] = useState(false)
  const reading = (mm * (1 - Math.cos((angle * Math.PI) / 180))) / 2
  const peak = angle >= 180 ? mm : reading
  return (
    <Bench
      title="Lateral runout"
      description="Disc clamped on a clean reference hub with a face contact dial"
      art={
        <>
          <Disc angle={angle} />
          <path d="M204 136H236V89" fill="none" stroke="#ffcb54" strokeWidth="7" />
          <circle cx="204" cy="136" r="6" fill="#1a2d43" stroke="#ffcb54" strokeWidth="3" />
          <circle cx="226" cy="56" r="47" fill="#102336" stroke="#97afc5" strokeWidth="5" />
          {Array.from({ length: 21 }, (_, i) => (
            <path
              key={i}
              d="M226 16v7"
              stroke="white"
              strokeWidth="2"
              transform={'rotate(' + (i * 13 - 130) + ' 226 56)'}
            />
          ))}
          <path
            d="M226 56V29"
            stroke="#ffbe47"
            strokeWidth="5"
            transform={'rotate(' + (reading * 1300 - 130) + ' 226 56)'}
          />
          <text x="226" y="84" fill="white" fontWeight="bold" textAnchor="middle">
            {zero ? reading.toFixed(3) : '—'}
          </text>
        </>
      }
    >
      <p role="status">
        {!zero
          ? 'The disc is clamped on a clean reference hub. Zero the indicator against the face near the outer edge.'
          : angle < 360
            ? 'Rotate through one full turn. The gauge tracks the difference between highest and lowest readings.'
            : wrong
              ? 'Compare peak-to-peak travel with 0.08 mm. The needle returns to zero at the end.'
              : 'The S1 limit is 0.08 mm. Judge the total travel over the full turn.'}
      </p>
      {!zero ? (
        <button onClick={() => calibrate(true)}>Zero dial</button>
      ) : (
        <>
          <output>
            {angle}° · {peak.toFixed(3)} mm travel
          </output>
          {angle === 360 ? (
            <div className="ab-picks">
              {['Within 0.08 mm', 'Above 0.08 mm'].map((choice, i) => (
                <button
                  key={choice}
                  onClick={() => (i === Number(mm > 0.08) ? onComplete() : warn(true))}
                >
                  {choice}
                </button>
              ))}
            </div>
          ) : (
            <input
              type="range"
              aria-label="Disc rotation"
              min="0"
              max="360"
              value={angle}
              onChange={(e) => rotate(+e.target.value)}
            />
          )}
        </>
      )}
    </Bench>
  )
}

export function SeatPedal({ onComplete }) {
  const [cycles, count] = useState(0)
  const [position, push] = useState(0)
  const [pressed, hold] = useState(false)
  function stroke(e) {
    const value = +e.target.value
    push(value)
    if (value === 100) hold(true)
    if (pressed && value === 0) {
      if (cycles === 2) {
        onComplete()
        return
      }
      count(cycles + 1)
      hold(false)
    }
  }
  return (
    <div className="ab-pedal">
      <span role="status">
        {cycles} / 3 · {pressed ? 'Release fully.' : 'Press fully to take up pad clearance.'}
      </span>
      <input type="range" aria-label="Pedal stroke" value={position} onChange={stroke} />
    </div>
  )
}

export default function BrakeTools({ mode, s, part, onComplete }) {
  switch (mode) {
    case 'hook':
    case 'carrier':
      return <Support carrier={mode === 'carrier'} onComplete={onComplete} />
    case 'spreader':
      return <Spreader onComplete={onComplete} />
    case 'padGauge':
      return <PadGauge mm={s?.padMm ?? 1.2} onComplete={onComplete} />
    case 'dial':
      return <Dial mm={part === 'rotor2' ? 0.025 : (s?.runoutMm ?? 0.18)} onComplete={onComplete} />
    default:
      throw new Error('Unknown brake fixture')
  }
}
