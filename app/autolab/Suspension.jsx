import { useState } from 'react'
import './suspension.css'

// Closed S1 fixtures. Slider travel represents tool position, never actual force.
// Only a completed task hands off to the vehicle's shared service interlocks.
const steel = 'url(#su-metal)',
  blue = '#499cf5',
  gold = '#ffbf4c',
  green = '#74edb3'
const aligned = (x) => Math.abs(x - 50) <= 4

function Bench({ title, figure, note, children }) {
  return (
    <section className="su-bench">
      <svg viewBox="0 0 280 260" role="img" aria-label={title} strokeLinejoin="round">
        <defs>
          <linearGradient id="su-metal" x1="0" x2="1" y1="0" y2="0">
            <stop stopColor="#526b83" />
            <stop offset=".28" stopColor="#d4e6f1" />
            <stop offset=".56" stopColor="#96aaba" />
            <stop offset="1" stopColor="#61798d" />
          </linearGradient>
        </defs>
        {figure}
      </svg>
      <div>
        <b>{title}</b>
        <p role="status">{note}</p>
        {children}
      </div>
    </section>
  )
}

function Slide({ name, value, onChange, disabled = false, min = 0, max = 100 }) {
  return (
    <label>
      {name}
      <input
        type="range"
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

function Flange({ x, y, r }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r={r} stroke="#55768f" strokeWidth="5" fill={steel} />
      <circle r={r * 0.46} stroke="#5c7281" strokeWidth="4" fill="#0d2034" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} transform={'rotate(' + a + ')'} cy={-r * 0.75} r={r * 0.11} fill="#15283d" />
      ))}
    </g>
  )
}

function Support({ corner, onComplete }) {
  const [x, move] = useState(12)
  const [y, raise] = useState(0)
  const under = aligned(x),
    contact = y === 100
  return (
    <Bench
      title={corner + ' · Knuckle support'}
      note={
        !under
          ? 'Center the saddle under the gold support boss. Keep the hose and wheel sensor wiring clear.'
          : !contact
            ? 'Bring the saddle up to the stop. Support the knuckle without lifting the car off its locks.'
            : 'The saddle carries the knuckle. Lock it so the brake hose and CV joint never take that load.'
      }
      figure={
        <>
          <path
            d="M123 15l-15 40 -13 64 26 25v19h38v-19l28-40 -18-60 -11-29Z"
            fill="#71879e"
            stroke="#a2b6c5"
            strokeWidth="4"
          />
          <path d="M110 31Q40 18 62 94T105 117" fill="none" stroke="#101e2c" strokeWidth="10" />
          <path d="M168 28Q236 36 214 77T187 107" fill="none" stroke="#7db2d0" strokeWidth="5" />
          <Flange x={140} y={91} r={48} />
          <rect x="118" y="151" width="44" height="16" rx="4" fill={contact ? green : gold} />
          <path d="M140 171v68" stroke={gold} strokeDasharray="4 4" strokeWidth="2" />
          <g transform={'translate(' + (55 + 1.7 * x) + ' 0)'}>
            <path d={'M0 239V' + (214 - y * 0.42)} stroke="#afc4da" strokeWidth="21" />
            <path d="M-42 240H42L15 224H-15Z" fill={blue} stroke="#66b2f3" strokeWidth="5" />
            <path
              d={'M-35 ' + (208 - y * 0.42) + 'v7h70v-7'}
              fill="none"
              stroke={under ? green : gold}
              strokeWidth="12"
            />
          </g>
        </>
      }
    >
      <Slide name="Saddle position" value={x} onChange={move} disabled={y !== 0} />
      <Slide name="Saddle lift" value={y} onChange={raise} disabled={!under} />
      <button disabled={!contact} onClick={onComplete}>
        Lock support
      </button>
    </Bench>
  )
}

function Strut({ corner, onComplete }) {
  const [secured, secure] = useState(false)
  const [released, release] = useState(false)
  const [warning, warn] = useState(false)
  const [travel, lower] = useState(0)
  return (
    <Bench
      title={corner + ' · Loaded strut'}
      note={
        !secured
          ? 'Capture the complete assembly. Even with the wheel off, the spring stores energy.'
          : !released
            ? warning
              ? 'Stop. The center nut retains the spring seat. Only release the outer body mounts.'
              : 'The fixture has secured the strut and freed the lower bracket. Which top fasteners can you release?'
            : travel < 100
              ? 'Lower the complete unit out of the tower. Leave both spring seats in place.'
              : 'The loaded unit is clear. Keep it restrained in its storage cradle.'
      }
      figure={
        <>
          <path d="M36 30H244" stroke="#859fb8" strokeWidth="10" />
          <g transform={'translate(0 ' + travel * 0.38 + ')'}>
            {[86, 194].map((cx) => (
              <rect
                key={cx}
                x={cx - 8}
                y="10"
                width="16"
                height="30"
                fill={released ? '#566b7b' : gold}
              />
            ))}
            <rect x="128" y="9" width="24" height="26" fill="#de735b" />
            <path d="M140 31V211" stroke="#b8cbd9" strokeWidth="19" />
            <rect
              x="119"
              y="99"
              width="42"
              height="113"
              rx="5"
              fill="#142538"
              stroke="#587087"
              strokeWidth="3"
            />
            <path d="M70 42H210M81 146H199" stroke="#89a6bb" strokeWidth="14" />
            {Array.from({ length: 5 }, (_, i) => (
              <path
                key={i}
                transform={'translate(0 ' + i * 18 + ')'}
                d="M91 48C185 30 238 57 190 64L91 70"
                stroke={gold}
                fill="none"
                strokeWidth="9"
              />
            ))}
            <path d="M140 41V147" stroke="#cc8e42" opacity=".25" strokeWidth="6" />
            <path d="M238 209v-33H108v-20" fill="none" stroke={blue} strokeWidth="16" />
            <rect
              x={secured ? 106 : 185}
              y="165"
              width="68"
              height="22"
              rx="5"
              fill={secured ? green : blue}
            />
          </g>
        </>
      }
    >
      {!secured ? (
        <button onClick={() => secure(true)}>Secure cradle</button>
      ) : !released ? (
        <>
          <button onClick={() => warn(true)}>Center nut</button>
          <button onClick={() => release(true)}>Outer mounts</button>
        </>
      ) : (
        <>
          <Slide name="Cradle travel" value={travel} onChange={lower} />
          <button disabled={travel !== 100} onClick={onComplete}>
            Store assembly
          </button>
        </>
      )}
    </Bench>
  )
}

function Separator({ onComplete }) {
  const [protectedTip, protect] = useState(false)
  const [x, move] = useState(4)
  const [load, turn] = useState(0)
  const centered = aligned(x),
    free = load === 100
  return (
    <Bench
      title="Ball joint separator"
      note={
        !protectedTip
          ? 'Restrain the arm and protect the stud threads. The fixture catches the joint when the taper releases.'
          : !centered
            ? 'Center the screw on the stud. The lower jaw must bear on the knuckle, clear of the rubber boot.'
            : !free
              ? 'Turn the forcing screw. The axial load releases the taper without tearing the boot.'
              : 'The taper is free. The fixture has relieved screw pressure. Withdraw the separator.'
      }
      figure={
        <>
          <path d="M68 117H221V156H68Z" fill={steel} />
          <g transform={'translate(0 ' + (free ? 18 : 0) + ')'}>
            <path d="M128 90H152L162 183H118Z" fill="#a2bac7" stroke="#61788e" strokeWidth="3" />
            <path d="M103 195L117 163H163L177 195Z" fill="#101b28" stroke="#3f5871" strokeWidth="5" />
            <path d="M117 174H163M112 186H168" stroke="#4d627b" strokeWidth="5" />
            <path d="M139 207H23" stroke="#96acbc" strokeWidth="23" />
            <rect x="94" y="194" width="90" height="28" rx="7" fill="#687e91" />
            {protectedTip && <rect x="123" y="80" width="34" height="17" rx="3" fill={gold} />}
          </g>
          {protectedTip && (
            <g transform={'translate(' + (x - 50) * 0.46 + ' 0)'}>
              <path d="M117 45H50V164H91" fill="none" stroke={blue} strokeWidth="16" />
              <rect x="109" y="31" width="62" height="28" rx="6" fill={blue} />
              <g transform={'translate(0 ' + (free ? 0 : load * 0.18) + ')'}>
                <path d="M140 10V66" stroke={centered ? green : gold} strokeWidth="15" />
                <path d="M115 12H165" stroke="#ced9e9" strokeWidth="10" strokeLinecap="round" />
              </g>
            </g>
          )}
        </>
      }
    >
      {!protectedTip ? (
        <button onClick={() => protect(true)}>Protect threads</button>
      ) : (
        <>
          <Slide name="Jaw position" value={x} onChange={move} disabled={load !== 0} />
          <Slide name="Forcing screw" value={load} onChange={turn} disabled={!centered || free} />
          <button disabled={!free} onClick={onComplete}>
            Release tool
          </button>
        </>
      )}
    </Bench>
  )
}

function Hub({ onComplete }) {
  const [seated, seat] = useState(false)
  const [axis, center] = useState(80)
  const [travel, pull] = useState(0)
  const straight = aligned(axis)
  return (
    <Bench
      title="Bolt-in hub puller"
      note={
        !seated
          ? 'With the shaft clear and retaining bolts removed, seat the bridge against the knuckle.'
          : !straight
            ? 'Line up the blue puller with the hub center. Pulling at an angle can damage the bore.'
            : travel < 100
              ? 'Draw the hub straight out. The bridge reacts against the knuckle while the adapter pulls the flange.'
              : 'The cartridge is clear. Inspect the bore before seating a replacement.'
      }
      figure={
        <>
          <path d="M61 28L36 113L45 231L99 210V50Z" fill={steel} />
          <path d="M30 100H99V160H30Z" fill="#0e1b2d" />
          <g transform={'translate(' + travel * 0.62 + ' 0)'}>
            <rect x="56" y="104" width="79" height="52" rx="5" fill={steel} />
            <rect x="122" y="58" width="21" height="144" rx="5" fill="#829bad" />
            {[72, 188].map((y) => (
              <path key={y} d={'M137 ' + y + 'h25'} stroke="#d4dfed" strokeWidth="9" />
            ))}
            <path d="M143 130h25" stroke="#62768e" strokeWidth="26" />
          </g>
          <path d="M10 130H269" stroke={gold} strokeWidth="2" strokeDasharray="5 4" />
          {seated && (
            <>
              <path d="M99 48H218V212H99" stroke={blue} strokeWidth="12" fill="none" />
              <g transform={'translate(0 ' + (axis - 50) + ' )'}>
                <path
                  d={'M' + (143 + travel * 0.62) + ' 130H265'}
                  stroke={straight ? green : gold}
                  strokeWidth="12"
                />
                <rect x={142 + travel * 0.62} y="89" width="9" height="82" fill={blue} />
                <path d="M257 103v54" stroke="#d7e2ec" strokeWidth="10" strokeLinecap="round" />
              </g>
            </>
          )}
        </>
      }
    >
      {!seated ? (
        <button onClick={() => seat(true)}>Bolt on bridge</button>
      ) : (
        <>
          <Slide name="Puller axis" value={axis} onChange={center} disabled={travel > 0} />
          <Slide name="Hub travel" value={travel} onChange={pull} disabled={!straight} />
          <button disabled={travel !== 100} onClick={onComplete}>
            Lift hub clear
          </button>
        </>
      )}
    </Bench>
  )
}

function Axle({ onComplete }) {
  const [guard, fit] = useState(false)
  const [released, release] = useState(false)
  const [travel, pull] = useState(0)
  const [warning, warn] = useState(false)
  return (
    <Bench
      title="CV axle extraction"
      note={
        !guard
          ? 'The fixture supports the shaft with the hub end free and fluid collected. Shield the transaxle oil seal.'
          : !released
            ? warning
              ? 'Pulling on the shaft may separate the plunge joint. Use the puller at the inner housing.'
              : 'Where should the puller act to free the retaining clip?'
            : travel < 100
              ? 'Withdraw the shaft in line with the splines. Keep the guard in place as the splines cross the seal.'
              : 'Shaft removed. Check the seal lip and fit a new retaining clip and axle nut on reassembly.'
      }
      figure={
        <>
          <path d="M10 39L42 63L70 65V197L38 200L10 229Z" fill={steel} />
          <path d="M9 116H75V144H9" fill="#122034" />
          <path d="M67 92V115M67 145V168" stroke={gold} strokeWidth="10" />
          <path d="M131 238v-58h72v58" stroke="#5c7792" strokeWidth="13" fill="none" />
          <g transform={'translate(' + travel * 0.64 + ' 0)'}>
            <path d="M26 130H213" stroke="#c4d4e3" strokeWidth="18" />
            {[124, 130, 136].map((y) => (
              <path key={y} d={'M26 ' + y + 'h32'} stroke="#627b94" strokeWidth="2" />
            ))}
            <path d="M33 119v22" stroke={released ? green : gold} strokeWidth="5" />
            <rect x="88" y="88" width="55" height="84" rx="14" fill={steel} />
            {Array.from({ length: 5 }, (_, i) => (
              <rect
                key={i}
                x={138 + i * 11}
                y={92 + i * 5}
                width="14"
                height={76 - i * 10}
                rx="6"
                fill="#192737"
                stroke="#45617b"
                strokeWidth="3"
              />
            ))}
            <path d="M98 87H81v86h17" stroke={blue} strokeWidth="10" fill="none" />
          </g>
          {guard && <path d="M47 116H77V98M47 144H77V162" fill="none" stroke={green} strokeWidth="5" />}
        </>
      }
    >
      {!guard ? (
        <button onClick={() => fit(true)}>Fit seal guard</button>
      ) : !released ? (
        <>
          <button onClick={() => warn(true)}>Pull shaft</button>
          <button onClick={() => release(true)}>Release inner clip</button>
        </>
      ) : (
        <>
          <Slide name="Axle travel" value={travel} onChange={pull} />
          <button disabled={travel !== 100} onClick={onComplete}>
            Place on rack
          </button>
        </>
      )}
    </Bench>
  )
}

function Geometry({ s, onComplete }) {
  const [loaded, load] = useState(false)
  const [angle, steer] = useState(-18)
  const [measured, measure] = useState(false)
  const [warning, warn] = useState(false)
  const play = s?.playMm ?? 0.02
  const ok = play <= 0.08
  function check(within) {
    if (within === ok) onComplete()
    else warn(true)
  }
  return (
    <Bench
      title="Loaded geometry check"
      note={
        !loaded
          ? 'Settle the car on the level fixture. Bonded control arm bushings need final tightening at ride height.'
          : !measured
            ? 'Center the steering before checking alignment and wheel play. The stand compares both sides.'
            : warning
              ? 'Compare the measured movement with the S1 limit of 0.08 mm.'
              : 'Hub play ' +
                play.toFixed(2) +
                ' mm. Does that satisfy the 0.08 mm maximum for the S1 trainer?'
      }
      figure={
        <>
          <path d="M140 14V240" stroke="#7392ab" strokeDasharray="6 6" strokeWidth="3" />
          <rect x="36" y="75" width="208" height="38" fill="#526b7e" rx="10" />
          <path d="M64 145H216M140 145V202" stroke={steel} strokeWidth="11" />
          {[47, 233].map((x) => (
            <g key={x}>
              <rect
                x={x - 44}
                y="31"
                width="88"
                height="126"
                rx="7"
                fill={loaded ? '#4d779a' : '#25405c'}
              />
              <g transform={'translate(' + x + ' 94) rotate(' + angle + ')'}>
                <rect x="-23" y="-50" width="46" height="100" rx="10" fill="#0d1520" />
                {[-10, 0, 10].map((i) => (
                  <path key={i} d={'M' + i + ' -46v92'} stroke="#506074" strokeWidth="3" />
                ))}
                <path d="M0 -76v151" stroke={angle === 0 ? green : gold} strokeWidth="3" />
              </g>
            </g>
          ))}
          <g transform={'translate(140 203) rotate(' + angle * 2 + ')'}>
            <circle r="38" fill="#142837" stroke="#91aabc" strokeWidth="8" />
            <path d="M-38 0H38M0 0v38" stroke="#91aabc" strokeWidth="8" />
            <path d="M0 -42v14" stroke={gold} strokeWidth="7" />
          </g>
          {measured && (
            <text x="227" y="213" fontSize="19" fill="white" textAnchor="middle">
              {play.toFixed(2)} mm
            </text>
          )}
        </>
      }
    >
      {!loaded ? (
        <button onClick={() => load(true)}>Set ride height</button>
      ) : !measured ? (
        <>
          <Slide name="Steering center" value={angle} onChange={steer} min={-25} max={25} />
          <button disabled={angle !== 0} onClick={() => measure(true)}>
            Measure play
          </button>
        </>
      ) : (
        <>
          <button onClick={() => check(true)}>Within limit</button>
          <button onClick={() => check(false)}>Excess play</button>
        </>
      )}
    </Bench>
  )
}

const stations = {
  support: Support,
  strut: Strut,
  separator: Separator,
  hub: Hub,
  axle: Axle,
  geometry: Geometry,
}
export default function Suspension({ mode, s, part, onComplete }) {
  const Station = stations[mode]
  return (
    <Station key={part} corner={part?.endsWith('2') ? 'Right' : 'Left'} s={s} onComplete={onComplete} />
  )
}
