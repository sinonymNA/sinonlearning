import { useState } from 'react'
import Ratchet from './Ratchet'
import './accessories.css'

// Closed training station. Gauge movement is a preview until the service
// state machine accepts the corresponding isolation or seal check.
export function Recovery({ test, pressure = 350, onComplete }) {
  const [linked, link] = useState(false)
  const [value, adjust] = useState(0)
  const [held, hold] = useState(false)
  const reading = Math.round(test ? value * 4 : pressure * (1 - value / 100))
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 270 245" role="img" aria-label="Closed fuel station pressure gauge">
        <path d="M36 193H240" stroke="#9cabbf" strokeWidth="25" />
        <path
          d="M135 130V193"
          stroke={linked ? '#e7b04c' : '#253649'}
          strokeWidth="14"
          strokeDasharray={linked ? 'none' : '8 6'}
        />
        <circle cx="135" cy="91" r="79" fill="#0b1b2a" stroke="#93aec9" strokeWidth="9" />
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            d="M135 24v10"
            stroke="#c0cedf"
            strokeWidth="4"
            transform={'rotate(' + (i * 13 - 130) + ' 135 91)'}
          />
        ))}
        <path
          d="M135 90V38"
          stroke="#fcb341"
          strokeWidth="6"
          transform={'rotate(' + (reading * 0.65 - 130) + ' 135 91)'}
        />
        <text x="135" y="130" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="800">
          {linked ? reading + ' kPa' : 'OFF'}
        </text>
      </svg>
      <div>
        <b>{test ? 'Closed leak test' : 'Vapor recovery'}</b>
        <p role="status">
          {!linked
            ? 'Use only the sealed station. Lock both service couplings and enable vapor capture.'
            : test
              ? held
                ? 'The isolated test held 350 kPa with no decay. All connections stayed dry.'
                : reading > 350
                  ? 'Above target. The regulator blocks the test.'
                  : 'Set the S1 test regulator to 350 kPa. Check for pressure loss.'
              : 'Draw residual fuel into the closed tank. Uncoupling is blocked above zero gauge pressure.'}
        </p>
        {!linked ? (
          <button onClick={() => link(true)}>Lock couplings</button>
        ) : held ? (
          <button onClick={onComplete}>Accept seal test</button>
        ) : (
          <>
            <input
              type="range"
              step={test ? 2.5 : 1}
              aria-label="Station valve"
              value={value}
              onChange={(e) => adjust(+e.target.value)}
            />
            <button
              disabled={reading !== (test ? 350 : 0)}
              onClick={() => (test ? hold(true) : onComplete())}
            >
              {test ? 'Hold pressure' : 'Confirm zero'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export function Balance({ onComplete }) {
  const [run, pulse] = useState(false)
  const [wrong, warn] = useState(false)
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 280 245" role="img" aria-label="Injector delivery in millilitres">
        {[18, 17, 9, 19].map((n, i) => (
          <g key={i} transform={'translate(' + (16 + i * 66) + ' 30)'}>
            <rect width="46" height="162" fill="#152437" stroke="#98b1ca" strokeWidth="3" rx="6" />
            {run && <rect x="2" y={160 - n * 7} width="42" height={n * 7} fill="#3897bd" />}
            {Array.from({ length: 10 }, (_, j) => (
              <path key={j} d={'M0 ' + (20 + 14 * j) + 'h10'} stroke="#bdd5ed" strokeWidth="3" />
            ))}
            <text x="23" y="193" fill="#fff" fontSize="16" textAnchor="middle">
              #{i + 1}
            </text>
            {run && (
              <text x="23" y={147 - n * 7} fill="#fff" fontSize="17" textAnchor="middle">
                {n}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div>
        <b>Flow comparison · mL</b>
        <p role="status">
          {!run
            ? 'Use the closed bench with test fluid. Apply equal pulses at equal pressure.'
            : wrong
              ? 'That result matches the 17 to 19 mL reference. Look for low delivery.'
              : 'Compare sample 3 with the three reference runs. Which sample shows a restriction?'}
        </p>
        {!run ? (
          <button onClick={() => pulse(true)}>Pulse injectors</button>
        ) : (
          [1, 2, 3, 4].map((n) => (
            <button key={n} onClick={() => (n === 3 ? onComplete() : warn(true))}>
              #{n}
            </button>
          ))
        )}
      </div>
    </section>
  )
}

export function Retainer({ install, clip, onComplete }) {
  const [engaged, seat] = useState(false)
  const [travel, slide] = useState(0)
  const x = (install ? 100 - travel : travel) * 0.72
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 230" role="img" aria-label={clip ? 'Rail clip' : 'Quick coupling cutaway'}>
        <path d="M15 130H171" stroke="#a9becf" strokeWidth="43" />
        <path d="M87 101v58" stroke="#e3ebf3" strokeWidth="14" />
        <g transform={'translate(' + (clip ? 0 : x) + ' 0)'}>
          <path d="M72 130H180" stroke="#304a60" strokeWidth="80" />
          <path d="M164 130H270" stroke="#121921" strokeWidth="48" />
          <path
            d="M107 94v60h31V94"
            fill="none"
            stroke={engaged ? '#61d697' : '#e7bb6e'}
            strokeWidth="10"
            transform={'translate(0 ' + (clip ? -x : engaged ? -18 : 0) + ')'}
          />
        </g>
      </svg>
      <div>
        <b>{clip ? 'Injector clip' : 'Sealed fuel coupling'}</b>
        <p role="status">
          {clip
            ? 'Grip the retainer and slide it out of its groove. Keep the tips off the injector body.'
            : install
              ? 'Inspect the seal. Align the coupling, push it home and check retention.'
              : 'With pressure recovered, seat the release sleeve to unload the spring. Pull straight apart.'}
        </p>
        <button disabled={engaged} onClick={() => seat(true)}>
          {clip ? 'Grip clip' : install ? 'Align fitting' : 'Seat sleeve'}
        </button>
        <input
          type="range"
          aria-label="Retainer travel"
          disabled={!engaged}
          value={travel}
          onChange={(e) => slide(+e.target.value)}
        />
        <button disabled={travel !== 100} onClick={onComplete}>
          {install ? 'Check retention' : 'Place in tray'}
        </button>
      </div>
    </section>
  )
}

export function Ring({ install, onComplete }) {
  const [tabs, fit] = useState([])
  const [turn, rotate] = useState(0)
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 245" role="img" aria-label="Pump module retaining ring">
        <circle cx="130" cy="120" r="94" fill="#283547" stroke="#9aaebf" strokeWidth="18" />
        <path d="M74 117h47v-48m14 90h42" stroke="#d1bf94" strokeWidth="13" fill="none" />
        <g transform={'rotate(' + (install ? turn : -turn) + ' 130 120)'}>
          {[1, 2, 3].map((n) => (
            <g key={n} transform={'rotate(' + (n - 1) * 120 + ' 130 120)'}>
              <rect
                x="110"
                y="12"
                width="40"
                height="30"
                rx="4"
                fill={tabs.includes(n) ? '#69e3af' : '#f7b742'}
              />
              <text x="130" y="34" fontSize="17" textAnchor="middle">
                {n}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <div>
        <b>Module lock ring</b>
        <p>
          Use the sealed vapor enclosure. Engage all fixture tabs before turning{' '}
          {install ? 'clockwise over the new seal' : 'counterclockwise'}. Never strike the ring.
        </p>
        {[1, 2, 3].map((n) => (
          <button key={n} disabled={tabs.includes(n)} onClick={() => fit([...tabs, n])}>
            Tab {n}
          </button>
        ))}
        <input
          type="range"
          aria-label="Ring rotation"
          disabled={tabs.length < 3}
          value={turn}
          max="45"
          onChange={(e) => {
            rotate(+e.target.value)
            if (+e.target.value === 45) onComplete()
          }}
        />
      </div>
    </section>
  )
}

export function SensorSocket({ onComplete }) {
  const [clear, route] = useState(false)
  if (clear) return <Ratchet size={22} loosen onComplete={onComplete} />
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 240" role="img" aria-label="Slotted oxygen sensor socket">
        <path d="M130 175V109Q130 65 221 55" stroke="#fdc750" strokeWidth="10" fill="none" />
        <path
          d="M118 23H62V201H118M143 23H182V80M182 103V201H143"
          fill="#8b9bad"
          stroke="#c4d6e4"
          strokeWidth="9"
        />
      </svg>
      <div>
        <b>Slotted socket · 22 mm</b>
        <p>
          Exhaust cool, sensor unplugged. Route the lead through the open side so the tool cannot pinch
          it.
        </p>
        <button onClick={() => route(true)}>Route lead</button>
      </div>
    </section>
  )
}
