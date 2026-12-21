import { useState } from 'react'
import './accessories.css'

// The dashed paths show the full and nearly empty sump on the S1 stand.
export function Pan({ onComplete }) {
  const [x, move] = useState(65)
  const aligned = x >= 136 && x <= 161
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 280 240" aria-label="Sump and drain pan" role="img">
        <path d="M10 18H202L178 86H45Z" fill="#708699" stroke="#b2c1cc" strokeWidth="6" />
        <path d="M8 18H204M66 36l14 40m20-40 5 40m30-40-4 40" stroke="#b2c1cc" strokeWidth="7" />
        <path d="M118 92h28" stroke="#ced6df" strokeWidth="13" />
        <path
          d="M131 99q40 10 57 94M131 99v94"
          stroke="#ffbc41"
          strokeDasharray="6 4"
          strokeWidth="4"
          fill="none"
        />
        <g transform={'translate(' + x + ' 194)'}>
          <path d="M-64 0H64L52 31H-52Z" fill="#1e3149" stroke="#607893" strokeWidth="6" />
          <path d="M-68 0H68" stroke={aligned ? '#79efb2' : '#b8cce0'} strokeWidth="8" />
        </g>
      </svg>
      <div>
        <b>Catch the whole stream</b>
        <p role="status">
          {aligned
            ? 'Both paths land inside the rim with room to spare.'
            : 'The stream falls closer to the plug as the sump empties. Slide the pan to catch both dashed paths.'}
        </p>
        <input
          aria-label="Pan position"
          type="range"
          min="65"
          max="215"
          value={x}
          onChange={(e) => move(+e.target.value)}
        />
        <button disabled={!aligned} onClick={onComplete}>
          Park pan
        </button>
      </div>
    </section>
  )
}
export function FilterWrench({ onComplete }) {
  const [band, fit] = useState(false)
  const [angle, turn] = useState(0)
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 270 246" role="img" aria-label="Spin-on filter viewed from below">
        <g transform={'translate(135 101) rotate(' + -angle + ')'}>
          <circle r="80" stroke={band ? '#dae3ec' : '#65788d'} strokeWidth="10" fill="#b0322c" />
          {Array.from({ length: 14 }, (_, i) => (
            <rect
              key={i}
              transform={'rotate(' + (360 * i) / 14 + ')'}
              x="-11"
              y="-74"
              width="22"
              height="14"
              rx="5"
              fill="#802c24"
            />
          ))}
          <circle r="49" stroke="#ed7763" strokeWidth="4" fill="#c84233" />
          <path d="M0 -54V-21" stroke="#ffe281" strokeWidth="9" />
          {band && <path d="M-70 35L-12 129" stroke="#cfdfef" strokeWidth="18" strokeLinecap="round" />}
        </g>
      </svg>
      <div>
        <b>Break the seal · {angle}°</b>
        <p role="status">
          {!band
            ? 'Seat the band on the canister near its base.'
            : angle < 60
              ? 'Turn counterclockwise as seen from below. Keep the collection pan underneath.'
              : 'Finish unscrewing by hand. Keep the open end up to contain the oil.'}
        </p>
        <button disabled={band} onClick={() => fit(true)}>
          Seat band
        </button>
        <input
          aria-label="Filter rotation"
          disabled={!band}
          type="range"
          min="0"
          max="60"
          value={angle}
          onChange={(e) => turn(+e.target.value)}
        />
        <button disabled={angle !== 60} onClick={onComplete}>
          Spin off by hand
        </button>
      </div>
    </section>
  )
}
export function Funnel({ onComplete }) {
  const [dose, measure] = useState(0)
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 260 240" role="img" aria-label="Graduated clean oil dispenser">
        <path d="M66 13H192V166H66Z" fill="#abc2d72e" stroke="#a5b9ca" strokeWidth="4" />
        <rect x="69" y={164 - dose * 28} width="120" height={dose * 28} fill="#df9229" />
        {[1, 2, 3, 4, 5].map((n) => (
          <g key={n} transform={'translate(65 ' + (164 - n * 28) + ')'}>
            <path d="M0 0H32" stroke="white" strokeWidth="3" />
            <text x="-36" y="6" fill="white">
              {n} L
            </text>
          </g>
        ))}
        <path d="M80 180H178L139 212V236H119V212Z" fill="#df4a39" stroke="#fe8570" strokeWidth="4" />
      </svg>
      <div>
        <b>Measured oil · {dose.toFixed(1)} L</b>
        <p role="status">
          {dose === 4
            ? 'S1 service fill matched. Pour into the clean funnel and check the level.'
            : dose > 4
              ? 'Too much. The crank can whip excess oil into foam. Reduce the dose before pouring.'
              : 'Meter the 4.0 L S1 training fill. Too little oil can uncover the pump pickup.'}
        </p>
        <input
          aria-label="Oil dose"
          type="range"
          min="0"
          max="5"
          step="0.1"
          value={dose}
          onChange={(e) => measure(+e.target.value)}
        />
        <button disabled={dose !== 4} onClick={onComplete}>
          Pour through funnel
        </button>
      </div>
    </section>
  )
}

// Hand pump on a closed training circuit. Each full return charges the
// chamber. The discharge check valve holds oil between strokes.
export function Primer({ onComplete }) {
  const [linked, connect] = useState(false)
  const [position, move] = useState(0)
  const [strokes, count] = useState(0)
  const [charged, charge] = useState(true)
  const done = strokes === 3
  const filled = strokes * 60 + (charged ? position * 0.6 : 0)
  function pump(e) {
    const value = +e.target.value
    move(value)
    if (value === 0) charge(true)
    if (value === 100 && charged) {
      charge(false)
      count(strokes + 1)
    }
  }
  return (
    <section className="aux-kit">
      <svg viewBox="0 0 265 240" role="img" aria-label="Hand primer and transparent oil gallery">
        <path
          d="M72 103v98h131V38"
          stroke="#617e95"
          strokeWidth="27"
          fill="none"
          strokeLinejoin="round"
        />
        <path d="M72 103v98h131V38" stroke="#162633" strokeWidth="19" fill="none" />
        {linked && (
          <path
            d="M72 103v98h131V38"
            stroke="#e7a034"
            strokeWidth="17"
            fill="none"
            strokeDasharray={213 + filled + ' 500'}
          />
        )}
        <rect
          x="35"
          y="104"
          width="74"
          height="82"
          fill="#253b53"
          stroke="#95aaba"
          strokeWidth="6"
          rx="8"
        />
        <rect
          x="39"
          y={116 + position * 0.6}
          width="66"
          height={64 - position * 0.6}
          fill={linked ? '#dfa038' : '#53677c'}
        />
        <path
          d="M72 27v84 M45 111h54"
          stroke="#bacbd7"
          strokeWidth="10"
          transform={'translate(0 ' + position * 0.6 + ')'}
        />
        <path
          d="M38 25h68"
          stroke="#419be4"
          strokeWidth="18"
          strokeLinecap="round"
          transform={'translate(0 ' + position * 0.6 + ')'}
        />
        <circle
          cx="203"
          cy="35"
          r="15"
          fill={done ? '#55d994' : '#9daec0'}
          stroke="#19222e"
          strokeWidth="5"
        />
      </svg>
      <div>
        <b>Pre-lubrication · {strokes} / 3</b>
        <p role="status">
          {!linked
            ? 'Connect the oil-filled hand pump to the S1 service port. Keep the engine off.'
            : done
              ? 'Oil reached the gallery. Disconnect and seal the port before starting.'
              : charged
                ? 'Push the handle through a full stroke to displace air.'
                : 'Return fully to draw oil into the pump chamber.'}
        </p>
        {!linked ? (
          <button onClick={() => connect(true)}>Connect primer</button>
        ) : done ? (
          <button onClick={onComplete}>Seal port</button>
        ) : (
          <input
            type="range"
            aria-label="Primer stroke"
            min="0"
            max="100"
            value={position}
            onChange={pump}
          />
        )}
      </div>
    </section>
  )
}
