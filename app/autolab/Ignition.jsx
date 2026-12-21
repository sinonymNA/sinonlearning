import { useState } from 'react'
import Ratchet from './Ratchet'
import './accessories.css'

export function PlugSocket({ onComplete }) {
  const [depth, lower] = useState(0)
  const [straight, align] = useState(false)
  const [ready, drive] = useState(false)
  if (ready) return <Ratchet size={16} loosen onComplete={onComplete} />
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 250 260" role="img" aria-label="Extension and spark plug in a deep well">
        <path d="M33 86h36v136h112V86h36v165H33Z" fill="#8195aa" />
        <path d="M125 251V132" stroke="#d5deef" strokeWidth="26" />
        <path d="M125 199v36" stroke="#677887" strokeWidth="53" />
        <path d="M125 130v-13" stroke="#c5a361" strokeWidth="15" />
        <g transform={'translate(0 ' + depth * 0.92 + ') rotate(' + (straight ? 0 : 12) + ' 125 110)'}>
          <path d="M125 -98v116" stroke="#e2edf5" strokeWidth="18" />
          <path d="M93 126V17h64v109" stroke="#bbd3e7" strokeWidth="11" fill="none" />
          <path d="M105 50v23m40-23v23" stroke="#384657" strokeWidth="11" />
        </g>
      </svg>
      <div>
        <b>Deep plug socket</b>
        <p role="status">
          {!straight
            ? 'Clean the well first. Line the extension up with the insulator. Side loads can crack the ceramic.'
            : depth === 100
              ? 'The socket is seated on the hex. Use the ratchet to loosen the plug.'
              : 'Lower the socket until the hex engages.'}
        </p>
        <button disabled={straight} onClick={() => align(true)}>
          Align extension
        </button>
        <input
          type="range"
          disabled={!straight}
          value={depth}
          aria-label="Socket depth"
          onChange={(e) => lower(+e.target.value)}
        />
        <button disabled={depth !== 100} onClick={() => drive(true)}>
          Attach ratchet
        </button>
      </div>
    </section>
  )
}

export function Compression({ pressure = 1200, cylinder = 1, onComplete }) {
  const [connected, connect] = useState(false)
  const [pulses, set] = useState(0)
  const [logged, record] = useState(false)
  const value = Math.round(pressure * [0, 0.6, 0.86, 0.97, 1, 1][pulses])
  const stable = pulses === 5
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 250 258" role="img" aria-label="Peak holding compression gauge">
        <path d="M125 201v21q0 24 46 19h47" stroke="#080e16" strokeWidth="15" fill="none" />
        <path d="M201 241h26" stroke={connected ? '#64d8a3' : '#c0cdd6'} strokeWidth="22" />
        <circle cx="125" cy="112" r="100" stroke="#9fb4c8" strokeWidth="12" fill="#101b28" />
        {Array.from({ length: 31 }, (_, i) => (
          <path
            key={i}
            d={'M125 22v' + (i % 5 ? 8 : 17)}
            stroke="#bed3e9"
            strokeWidth="3"
            transform={'rotate(' + (i * 9 - 135) + ' 125 112)'}
          />
        ))}
        <path
          d="M125 112V38"
          stroke="#ffb43b"
          strokeWidth="6"
          transform={'rotate(' + ((logged ? 0 : value) * 0.18 - 135) + ' 125 112)'}
        />
        <circle cx="125" cy="112" r="9" fill="#c0cada" />
        <text x="125" y="158" fill="white" fontWeight="bold" fontSize="21" textAnchor="middle">
          {logged ? 0 : value} kPa
        </text>
      </svg>
      <div>
        <b>Cylinder {cylinder} · 220 rpm</b>
        <p role="status">
          {!connected
            ? 'The isolated S1 stand uses an external drive with fuel and spark disabled. Hand-seat the adapter.'
            : logged
              ? 'Pressure vented. Remove the adapter before moving on.'
              : stable
                ? 'Two equal peaks. Record the maximum and vent the tester.'
                : 'Pulse the drive until the gauge stops climbing. The check valve holds the highest reading.'}
        </p>
        {!connected ? (
          <button onClick={() => connect(true)}>Fit adapter</button>
        ) : logged ? (
          <button onClick={onComplete}>Remove adapter</button>
        ) : stable ? (
          <button onClick={() => record(true)}>Record and vent</button>
        ) : (
          <button onClick={() => set(pulses + 1)}>Pulse drive</button>
        )}
      </div>
    </section>
  )
}
