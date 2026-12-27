import { useState } from 'react'
import './accessories.css'

// Controls preview a closed bench operation. work() still validates
// temperature, missing connections and quantities before changing state.
export default function Cooling({ mode, s, onComplete }) {
  const [locked, connect] = useState(false)
  const [value, set] = useState(0)
  const [phase, change] = useState(0)
  const cold = s.temp <= 45 && s.coolantPressure <= 16
  const recover = mode === 'coolant'
  const pressure = mode === 'pressure'
  const filling = !recover && !pressure
  const dose = recover ? (s.coolant * value) / 100 : (6 * value) / 100
  const fluid = recover ? s.coolant - dose : pressure ? s.coolant : phase ? dose : 0
  const dial = pressure ? value : filling && !phase ? -value : s.coolantPressure
  const ready = recover ? value === 100 : pressure ? value === 90 : phase ? value === 100 : value === 65
  const text = !cold
    ? 'Do not open the system. End the exercise and allow it to cool and depressurize.'
    : !locked
      ? 'Review temperature and pressure. Couple the closed service unit only when both indicators are safe.'
      : recover
        ? 'Transfer all coolant into the sealed waste tank. Keep it away from people and animals.'
        : pressure
          ? phase
            ? 'The sealed circuit held 90 kPa for a simulated minute. Vent the test fixture.'
            : value > 90
              ? 'Above the test limit. Reduce the regulator setting.'
              : 'Set the S1 test pressure to 90 kPa. Hold and check for decay.'
          : phase
            ? 'Draw in 6 L of premixed training coolant. The vacuum pulls fluid into empty passages.'
            : 'Set the closed unit to −65 kPa gauge pressure to remove air. Isolate and check for loss.'
  function finish() {
    if (recover || phase) {
      onComplete()
      return
    }
    change(1)
    if (filling) set(0)
  }
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 244" role="img" aria-label="Sealed coolant station">
        <rect
          x="16"
          y="10"
          width="226"
          height="68"
          rx="10"
          fill="#101c2c"
          stroke="#66849c"
          strokeWidth="4"
        />
        <g textAnchor="middle" fontSize="18" fill={cold ? '#97f2bd' : '#ff927a'}>
          <text x="72" y="48">
            {Math.round(s.temp)} °C
          </text>
          <text x="176" y="48">
            {Math.round(dial)} kPa
          </text>
        </g>
        <path d="M50 94H210V224H50Z" stroke="#abc2d3" fill="#1b2d43" strokeWidth="6" />
        <rect x="54" width="152" height={fluid * 20} y={220 - fluid * 20} fill="#249d88" />
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={'M52 ' + (100 + i * 20) + 'h24'} stroke="#e1edff" strokeWidth="4" />
        ))}
        <text x="136" y="171" textAnchor="middle" fontSize="22" fontWeight="bold" fill="white">
          {fluid.toFixed(1)} L
        </text>
      </svg>
      <div>
        <b>{recover ? 'Recover cold coolant' : pressure ? 'Check for leaks' : 'Vacuum refill'}</b>
        <p role="status">{text}</p>
        {!locked ? (
          <button disabled={!cold} onClick={() => connect(true)}>
            Couple station
          </button>
        ) : (
          <>
            {!(pressure && phase === 1) && (
              <input
                type="range"
                aria-label="Coolant control"
                value={value}
                min="0"
                max={pressure ? 120 : 100}
                step={pressure || (!phase && filling) ? 5 : 1}
                onChange={(e) => set(+e.target.value)}
              />
            )}
            <button disabled={!ready} onClick={finish}>
              {recover
                ? 'Seal waste tank'
                : pressure
                  ? phase
                    ? 'Vent fixture'
                    : 'Test for decay'
                  : phase
                    ? 'Check level'
                    : 'Isolate vacuum'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
