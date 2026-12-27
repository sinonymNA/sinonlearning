import { useState } from 'react'
import './rebuild-tools.css'

// Tool stroke is normalized to the guarded stand's travel stops. The shared
// overhaul model owns part order, retention, tray contents and clearances.
const metal = 'url(#rb-alloy)',
  blue = '#53a8fb',
  amber = '#ffc75a',
  safe = '#75dfb1'
const centered = (n) => Math.abs(n - 50) <= 8

function Stand({ step, figure, message, children }) {
  const label = step.id?.match(/(\d)(B?)$/)
  const side = step.id?.startsWith('intake') ? 'Intake' : step.id?.startsWith('exhaust') ? 'Exhaust' : ''
  return (
    <section className="rb-tool">
      <svg
        viewBox="0 0 300 250"
        role="img"
        aria-label={step.tool + ' on the S1 engine stand'}
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient id="rb-alloy">
            <stop stopColor="#809caf" />
            <stop offset=".28" stopColor="#dbedf4" />
            <stop offset=".68" stopColor="#93b0c3" />
            <stop offset="1" stopColor="#53718c" />
          </linearGradient>
        </defs>
        {figure}
      </svg>
      <div>
        <small>
          {label
            ? 'Cylinder ' + label[1] + (side ? ' · ' + side + ' ' + (label[2] || 'A') : '')
            : 'S1 training stand'}
        </small>
        <b>{step.tool}</b>
        <p role="status">{message}</p>
        {children}
      </div>
    </section>
  )
}

function Stroke({ name, value, set, windowed = false, disabled = false }) {
  return (
    <label>
      {name}
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        className={windowed ? 'rb-window' : ''}
        disabled={disabled}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  )
}

function Spring({ step, onComplete }) {
  const remove = step.action === 'remove'
  const [travel, set] = useState(0)
  const [changed, latch] = useState(false)
  const locked = remove !== changed
  const top = 32 + travel * 0.56
  const pitch = (184 - top) / 6
  const full = travel === 100
  function move(value) {
    set(value)
    if (changed && value === 0) onComplete()
  }
  return (
    <Stand
      step={step}
      message={
        changed
          ? remove
            ? 'Ease back to zero. Keep the spring captured until the retainer is unloaded.'
            : 'Ease back to zero so both keepers seat evenly in the retainer.'
          : full
            ? remove
              ? 'The retainer is clear. Use the magnetic tips to catch both halves.'
              : 'The stem groove is exposed. Seat both tapered keepers before releasing the tool.'
            : 'Valve face supported. Compress to the stand stop to uncover the keeper groove. Keep fingers clear.'
      }
      figure={
        <>
          <path d="M111 213L140 194H160L189 213V220H111Z" fill={metal} />
          <rect x="140" y="16" width="20" height="190" rx="4" fill={metal} />
          <path d="M140 32H160" stroke="#344455" strokeWidth="5" />
          <path
            d="M93 188H133V213H78M207 188H167V213H222"
            fill="#627c92"
            stroke="#96acba"
            strokeWidth="4"
          />
          <path d="M150 224V237H49V26H92" fill="none" stroke={blue} strokeWidth="15" />
          <path d="M125 226H175" stroke="#8dcbf8" strokeWidth="10" />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d={
                'M110 ' +
                (top + 12 + i * pitch) +
                'L190 ' +
                (top + 12 + (i + 0.5) * pitch) +
                'L110 ' +
                (top + 12 + (i + 1) * pitch)
              }
              fill="none"
              stroke={amber}
              strokeWidth="8"
              strokeLinecap="round"
            />
          ))}
          <g transform={'translate(0 ' + top + ')'}>
            <path d="M88 0H126L132 13H88ZM212 0H174L168 13H212Z" fill={metal} />
            <path d="M102 -5V-22H198V-5M83 -22H102" fill="none" stroke={blue} strokeWidth="10" />
            <path d="M83 -21V-20" stroke="#aedcf9" strokeWidth="9" />
          </g>
          <path d={'M83 20V' + (top - 18)} stroke={blue} strokeWidth="10" />
          {[-1, 1].map((sign) => (
            <g key={sign} transform={'translate(150 0) scale(' + sign + ' 1)'}>
              <path
                d="M9 25H24L16 46H9Z"
                fill={locked ? safe : amber}
                stroke="#162632"
                strokeWidth="2"
                transform={'translate(' + (locked ? 0 : 80) + ' 0)'}
              />
            </g>
          ))}
        </>
      }
    >
      <Stroke name="Spring travel" value={travel} set={move} />
      {!changed && (
        <button disabled={!full} onClick={() => latch(true)}>
          {remove ? 'Collect keepers' : 'Fit keepers'}
        </button>
      )}
    </Stand>
  )
}

function Expander({ step, onComplete }) {
  const remove = step.action === 'remove'
  const [opening, set] = useState(0)
  const [shifted, shift] = useState(false)
  const inGroove = remove !== shifted
  const ready = centered(opening)
  const radius = 72 + opening * 0.25
  const gap = 6 + opening * 0.54
  const end = Math.sqrt(radius * radius - gap * gap)
  function adjust(value) {
    if (shifted && value > opening) return
    set(value)
    if (shifted && value === 0) onComplete()
  }
  return (
    <Stand
      step={step}
      message={
        shifted
          ? remove
            ? 'Ring clear. Close the expander gently to release it into the tray.'
            : 'Close gently into the groove. The fixture checks each ring in the matched set.'
          : opening > 58
            ? 'Too far. Excess spread can permanently distort the ring. Ease back to the green zone.'
            : ready
              ? remove
                ? 'Lift straight over the crown without twisting the ring.'
                : 'Top mark facing the crown. Lower the ring squarely into its groove.'
              : 'Spread only enough to clear the piston. Use the green band. This exercise represents one ring in the pack.'
      }
      figure={
        <>
          <g transform="translate(150 146)">
            <circle r="78" fill={metal} stroke="#a2bbcc" strokeWidth="3" />
            <circle r="57" fill="#839ead" stroke="#6f8b9d" strokeWidth="3" />
            <path
              d="M-48 -17q15 14 30 0M18 -17q15 14 30 0M-48 17q15-14 30 0M18 17q15-14 30 0"
              fill="none"
              stroke="#627787"
              strokeWidth="8"
            />
          </g>
          <g transform={'translate(150 ' + (inGroove ? 146 : 105) + ')'}>
            <path
              d={'M' + gap + ' ' + -end + 'A' + radius + ' ' + radius + ' 0 1 1 ' + -gap + ' ' + -end}
              stroke={ready ? safe : opening > 58 ? '#ff806c' : amber}
              strokeWidth="8"
              fill="none"
            />
            {[-1, 1].map((sign) => (
              <g key={sign} transform={'scale(' + sign + ' 1)'}>
                <path
                  d={'M' + gap + ' ' + -end + 'L' + (52 - opening * 0.18) + ' ' + (-end - 20)}
                  stroke={blue}
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle cx={gap} cy={-end} r="4" fill="#e9f7ff" />
              </g>
            ))}
          </g>
        </>
      }
    >
      <Stroke name="Ring opening" value={opening} set={adjust} windowed />
      {!shifted && (
        <button disabled={!ready} onClick={() => shift(true)}>
          {remove ? 'Lift ring' : 'Seat ring'}
        </button>
      )}
    </Stand>
  )
}

function Piston({ step, onComplete }) {
  const inserting = step.tool === 'Ring compressor'
  const [fitted, fit] = useState(false)
  const [travel, set] = useState(0)
  const y = 15 + (inserting ? travel : 100 - travel) * 0.96
  const band = inserting && fitted
  const width = band || !inserting ? 56 : 61
  function move(value) {
    set(value)
    if (value === 100) onComplete()
  }
  return (
    <Stand
      step={step}
      message={
        inserting
          ? fitted
            ? 'Guide the rod while pressing the crown. Stop if a ring catches at the deck.'
            : 'Check ring positions and crown orientation. Seat the band flush against the deck and compress the pack.'
          : fitted
            ? 'Push the assembly toward the deck. Keep the rod clear of the journal and bore.'
            : 'The rod cap is off. Protect the rod end so it cannot score the journal or liner.'
      }
      figure={
        <>
          <path
            d="M32 109H91V240H32ZM268 109H209V240H268Z"
            fill="#57728a"
            stroke="#8da9c1"
            strokeWidth="4"
          />
          <path d="M94 106V242M206 106V242" stroke="#bacfdb" strokeWidth="4" />
          <g transform={'translate(150 ' + y + ')'}>
            <path d="M-13 51L-19 184L-5 185L0 86L5 185L19 184L13 51Z" fill={metal} />
            <path
              d="M-28 188Q0 152 28 188"
              stroke={!inserting && fitted ? blue : '#b0c6d7'}
              strokeWidth="11"
              fill="none"
            />
            <path d="M-52 0H52V81H32Q0 58 -32 81H-52Z" fill={metal} />
            {[10, 22, 34].map((h) => (
              <path key={h} d={'M' + -width + ' ' + h + 'H' + width} stroke={amber} strokeWidth="6" />
            ))}
            <circle cy="55" r="12" fill="#324b65" stroke="#92a9ba" strokeWidth="5" />
            {!inserting && fitted && (
              <path d="M-29 185v22M29 185v22" stroke={blue} strokeWidth="8" strokeLinecap="round" />
            )}
          </g>
          {inserting && (
            <g fill={blue}>
              {[-1, 1].map((sign) => (
                <g key={sign} transform={'translate(150 0) scale(' + sign + ' 1)'}>
                  <rect x={band ? 56 : 72} y="14" width="18" height="94" rx="3" />
                  <path d={'M' + (band ? 73 : 89) + ' 43h18v32h-18Z'} fill="#a9c9da" />
                </g>
              ))}
            </g>
          )}
          {!inserting && (
            <path
              d="M150 32V92M129 51L150 29L171 51"
              stroke={fitted ? safe : blue}
              strokeWidth="8"
              fill="none"
            />
          )}
        </>
      }
    >
      {!fitted && <button onClick={() => fit(true)}>{inserting ? 'Close band' : 'Fit guide'}</button>}
      <Stroke name="Piston travel" disabled={!fitted} value={travel} set={move} />
    </Stand>
  )
}

function Pin({ step, onComplete }) {
  const press = step.tool === 'Pin press'
  const [supported, support] = useState(false)
  const [alignment, center] = useState(20)
  const [travel, set] = useState(0)
  const ready = press ? centered(alignment) : supported
  const offset = press && !ready ? (alignment - 50) * 0.64 : 0
  const x = 87 - (press ? 100 - travel : travel) * 0.8
  function advance(value) {
    set(value)
    if (value === 100) onComplete()
  }
  return (
    <Stand
      step={step}
      message={
        !ready
          ? press
            ? 'Line up the lubricated small end with both supported piston bosses. Never force a misaligned pin.'
            : 'Retainers removed on the stand. Brace both pin bosses before drawing the hollow pin out.'
          : press
            ? 'Advance the mandrel straight through both bosses. The fixture stops at center and checks retention.'
            : 'Draw the pin into the receiver. The support keeps the piston skirt free of pulling load.'
      }
      figure={
        <>
          <path d="M87 48H213V171H190V74H110V171H87Z" fill={metal} />
          <path d="M128 234V140H172V234" fill={metal} transform={'translate(0 ' + offset + ')'} />
          <path
            d="M127 88H173V156H127Z"
            fill="#93abbc"
            stroke="#687e92"
            strokeWidth="3"
            transform={'translate(0 ' + offset + ')'}
          />
          <path
            d="M127 122h46"
            stroke="#112339"
            strokeWidth="23"
            transform={'translate(0 ' + offset + ')'}
          />
          <path d="M87 122H110M190 122H213" stroke="#13253a" strokeWidth="23" />
          <path d="M7 122H293" stroke={ready ? safe : amber} strokeWidth="2" strokeDasharray="5 4" />
          <g transform={'translate(' + x + ' 0)'}>
            <rect y="112" width="126" height="20" fill={amber} rx="3" />
            <path d="M0 122H126" stroke="#465268" strokeWidth="8" />
          </g>
          {ready && (
            <>
              <path
                d="M75 176H116M184 176H225M74 177V237M226 177V237"
                fill="none"
                stroke={blue}
                strokeWidth="11"
              />
              {!press && <path d="M78 100H7V144H78" fill="none" stroke={blue} strokeWidth="7" />}
              <path
                d={press ? 'M0 122H' + x : 'M300 122H' + (126 + x)}
                stroke="#aac9de"
                strokeWidth="15"
              />
            </>
          )}
        </>
      }
    >
      {press ? (
        <Stroke name="Bore alignment" value={alignment} set={center} disabled={travel > 0} windowed />
      ) : (
        !supported && <button onClick={() => support(true)}>Support bosses</button>
      )}
      <Stroke name="Pin travel" disabled={!ready} value={travel} set={advance} />
    </Stand>
  )
}

const stations = {
  'Spring compressor': Spring,
  'Ring expander': Expander,
  'Ring compressor': Piston,
  'Rod guide': Piston,
  'Pin puller': Pin,
  'Pin press': Pin,
}
export default function RebuildTools({ step, onComplete }) {
  const Station = stations[step.tool]
  return <Station key={step.id + '-' + step.action} step={step} onComplete={onComplete} />
}
