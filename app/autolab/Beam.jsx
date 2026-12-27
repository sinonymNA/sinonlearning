import { ChassisTray, chassisSamples } from './ChassisTray'
import { CoolingTray, coolingSamples } from './CoolingTray'
import { useState } from 'react'

// Bench illustration for diagram mode. WebGL uses the live S1 geometry.
function Bay() {
  return (
    <svg
      className="kit-bay"
      viewBox="0 0 600 300"
      preserveAspectRatio="none"
      role="img"
      aria-label="Training engine bay from above"
    >
      <rect width="600" height="300" fill="#32465c" />
      <path d="M0 25 H600 M30 40 V265 H570 V40" stroke="#1671bb" fill="none" strokeWidth="27" />
      <path
        stroke="#0c1621"
        strokeWidth="21"
        fill="none"
        d="M110 160Q120 50 295 65T450 150 M350 165Q470 260 225 257"
      />
      <rect x="209" y="80" width="182" height="124" rx="12" fill="#b4c3cc" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={240 + i * 36} y="106" width="25" height="66" fill="#151d28" />
      ))}
      <rect x="61" y="94" width="110" height="100" rx="10" fill="#101923" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={'M74 ' + (109 + i * 10) + ' h84'} stroke="#546372" strokeWidth="4" />
      ))}
      <rect
        x="419"
        y="94"
        width="110"
        height="100"
        rx="5"
        fill="#121b22"
        stroke="#708699"
        strokeWidth="4"
      />
      <rect x="426" y="135" width="95" height="15" fill="#748394" />
      <circle cx="442" cy="112" r="11" fill="silver" />
      <circle cx="442" cy="175" r="11" fill="#f13537" />
    </svg>
  )
}
const samples = {
  ...chassisSamples,
  ...coolingSamples,
  fuelPump: {
    labels: ['power socket', 'pump body', 'strainer'],
    q: 'Voltage holds but delivery falls under load. What next?',
    answer: 'Check flow against pressure',
    wrong: 'Change the fuse',
  },
  oxygen: {
    labels: ['wire lead', 'hex body', 'probe shield'],
    q: 'When can we assess probe switching?',
    answer: 'After warm-up',
    wrong: 'Cold and disconnected',
  },
  maf: {
    labels: ['plug contacts', 'sensor body', 'sensing film'],
    q: 'How do you inspect the delicate film?',
    answer: 'Look without touching',
    wrong: 'Rub with a brush',
  },
  vacuumHose: {
    labels: ['end fitting', 'split rubber', 'clamp seat'],
    q: 'What enters through this split at idle?',
    answer: 'Unmetered air',
    wrong: 'Pressurized fuel',
  },
  plug: {
    labels: ['terminal', 'insulator', 'electrode'],
    q: 'Which tool checks the spark gap?',
    answer: 'Wire gap gauge',
    wrong: 'Multimeter',
  },
  oilPump: {
    labels: ['inlet', 'rotors', 'outlet'],
    q: 'Before restarting a dry pump?',
    answer: 'Prime the circuit',
    wrong: 'Rev the engine',
  },
  camSeal: {
    labels: ['left radius', 'split lip', 'right radius'],
    q: 'What can escape through the split?',
    answer: 'Oil',
    wrong: 'Fuel pressure',
  },
  coil3: {
    labels: ['connector', 'housing', 'boot'],
    q: 'What can a split boot cause?',
    answer: 'Spark leakage',
    wrong: 'Low oil pressure',
  },
  oilFilter: {
    labels: ['canister wall', 'base plate', 'rubber seal'],
    q: 'What if the old seal stayed on the engine?',
    answer: 'Remove it before fitting',
    wrong: 'Stack the seals',
  },
  fuse: {
    labels: ['left blade', 'fusible link', 'right blade'],
    q: 'What do you see in the link?',
    answer: 'A break',
    wrong: 'An intact bridge',
  },
  belt: {
    labels: ['left ribs', 'middle ribs', 'right ribs'],
    q: 'What suggests belt damage?',
    answer: 'Missing rib sections',
    wrong: 'Straight ribs alone',
  },
  starter: {
    labels: ['pinion', 'motor housing', 'power terminal'],
    q: 'Can a visual check prove the motor turns?',
    answer: 'No, run a bench test',
    wrong: 'Yes, the housing is intact',
  },
  alternator: {
    labels: ['pulley', 'ventilation slots', 'output stud'],
    q: 'Which test checks rectification?',
    answer: 'Bench diode test',
    wrong: 'Tire pressure check',
  },
}
function BenchArt({ part }) {
  return (
    <svg viewBox="0 0 600 300" className="kit-bay" preserveAspectRatio="none">
      <rect width="600" height="300" fill="#3d566e" />
      <defs>
        <linearGradient id="kit-chrome" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#506070" />
          <stop offset=".33" stopColor="#eef6fb" />
          <stop offset=".75" stopColor="#98a8b7" />
          <stop offset="1" stopColor="#36485b" />
        </linearGradient>
      </defs>
      {chassisSamples[part] ? (
        <ChassisTray part={part} />
      ) : coolingSamples[part] ? (
        <CoolingTray part={part} />
      ) : part === 'oxygen' ? (
        <>
          <path d="M56 114Q146 90 155 148H323" stroke="#141a23" fill="none" strokeWidth="18" />
          <rect x="207" y="102" width="311" height="91" fill="url(#kit-chrome)" rx="19" />
          <path d="M291 80h66l18 22v88l-18 22h-66l-16-22v-88Z" fill="#8e9ca9" />
          {[420, 450, 480].map((x) => (
            <rect key={x} x={x} y="124" width="13" height="46" rx="5" fill="#203040" />
          ))}
        </>
      ) : part === 'fuelPump' ? (
        <>
          <rect x="76" y="111" width="172" height="73" rx="16" fill="#162637" />
          <path d="M97 135h68M97 160h68" stroke="#cf9b49" strokeWidth="10" />
          <rect x="167" y="68" width="231" height="164" fill="url(#kit-chrome)" rx="17" />
          <path d="M395 174H435V93H540V217H435V190H395Z" fill="#d2bd8e" />
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={'M445 ' + (102 + i * 11) + 'h87'} stroke="#806f52" strokeWidth="4" />
          ))}
        </>
      ) : part === 'maf' ? (
        <>
          <rect x="74" y="88" width="188" height="120" fill="#18222c" rx="18" />
          {[118, 149, 180].map((y) => (
            <path key={y} d={'M100 ' + y + 'h104'} stroke="#e0b568" strokeWidth="11" />
          ))}
          <rect x="240" y="51" width="121" height="198" rx="25" fill="#0e161f" />
          <path d="M340 105H507V195H340" stroke="#172534" strokeWidth="24" fill="none" />
          <path d="M402 114v71m39-71v71" stroke="#eea262" strokeWidth="5" />
        </>
      ) : part === 'vacuumHose' ? (
        <>
          <path d="M58 154H535" stroke="#131c27" strokeWidth="92" />
          <path d="M63 133H535" stroke="#283845" strokeWidth="18" />
          <path d="M300 106l-18 29 27 25 -15 34" fill="none" stroke="#857973" strokeWidth="10" />
          <path d="M125 104V204M474 104V204" stroke="url(#kit-chrome)" strokeWidth="34" />
        </>
      ) : part === 'plug' ? (
        <>
          <path d="M75 149H472" stroke="url(#kit-chrome)" strokeWidth="57" strokeLinecap="round" />
          <rect x="147" y="104" width="188" height="90" rx="21" fill="#eef3f3" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={146 + 22 * i} y="97" width="14" height="104" rx="6" fill="#ccd6df" />
          ))}
          <path d="M311 89h55l20 21v78l-20 21h-55l-16-21v-78Z" fill="url(#kit-chrome)" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={'M' + (397 + i * 10) + ' 109l-8 80'} stroke="#9eacb4" strokeWidth="8" />
          ))}
          <path d="M471 149h38M471 180h69v-31" stroke="#c1d1df" strokeWidth="12" fill="none" />
        </>
      ) : part === 'oilPump' ? (
        <>
          <rect x="68" y="36" width="464" height="228" rx="72" fill="url(#kit-chrome)" />
          <path d="M110 148H488" stroke="#27384a" strokeWidth="58" strokeLinecap="round" />
          <circle cx="300" cy="150" r="99" fill="#132133" stroke="#b7cadb" strokeWidth="12" />
          {Array.from({ length: 7 }, (_, i) => (
            <circle
              key={i}
              cx={300 + 72 * Math.cos((i * 2 * Math.PI) / 7)}
              cy={150 + 72 * Math.sin((i * 2 * Math.PI) / 7)}
              r="21"
              fill="url(#kit-chrome)"
            />
          ))}
          <circle cx="300" cy="150" r="43" fill="url(#kit-chrome)" />
          <circle cx="300" cy="150" r="20" fill="#1a2838" />
        </>
      ) : part === 'camSeal' ? (
        <>
          <rect
            x="95"
            y="94"
            width="410"
            height="130"
            rx="55"
            fill="none"
            stroke="#161d27"
            strokeWidth="28"
          />
          <path d="M312 78l-17 16 10 16" stroke="#bdcabf" fill="none" strokeWidth="6" />
        </>
      ) : part === 'coil3' ? (
        <>
          <path d="M78 148H492" stroke="#18222b" strokeWidth="58" strokeLinecap="round" />
          <rect
            x="163"
            y="80"
            width="176"
            height="143"
            rx="25"
            fill="#121924"
            stroke="#7d8d98"
            strokeWidth="8"
          />
          <path d="M438 117l-9 23 12 8 -14 32" stroke="#b6b1ad" strokeWidth="5" fill="none" />
          <path d="M74 138h52m-52 19h52" stroke="#dbb56d" strokeWidth="6" />
        </>
      ) : part === 'oilFilter' ? (
        <>
          <rect x="58" y="34" width="351" height="232" rx="45" fill="#ab3326" />
          <path
            d="M95 61H335M95 110H335M95 159H335M95 208H335"
            opacity=".23"
            stroke="#f59366"
            strokeWidth="14"
          />
          <ellipse
            cx="386"
            cy="150"
            rx="133"
            ry="121"
            fill="url(#kit-chrome)"
            stroke="#111b28"
            strokeWidth="8"
          />
          <ellipse cx="386" cy="150" rx="110" ry="101" fill="none" stroke="#1a232c" strokeWidth="20" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle
              key={i}
              cx={386 + 67 * Math.cos((i * Math.PI) / 4)}
              cy={150 + 67 * Math.sin((i * Math.PI) / 4)}
              r="11"
              fill="#121822"
            />
          ))}
          <circle cx="386" cy="150" r="30" fill="#1a212a" stroke="#8c9aa3" strokeWidth="8" />
        </>
      ) : part === 'fuse' ? (
        <>
          <rect
            x="100"
            y="46"
            width="400"
            height="194"
            fill="#145291"
            stroke="#062d5a"
            strokeWidth="10"
            rx="20"
          />
          <path
            d="M150 269V146H218L248 114L278 146 M321 146L350 176L380 146H450V269"
            fill="none"
            stroke="url(#kit-chrome)"
            strokeWidth="30"
          />
          <text x="300" y="90" textAnchor="middle" fontSize="28" fill="white">
            15 A
          </text>
          <path d="M277 146l14 -11m17 19l15 -8" stroke="#262a2e" strokeWidth="11" />
        </>
      ) : part === 'belt' ? (
        <>
          <rect x="22" y="63" width="556" height="170" rx="6" fill="#131923" />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={'M22 ' + (85 + i * 21) + ' H578'}
              stroke="url(#kit-chrome)"
              opacity=".47"
              strokeWidth="9"
            />
          ))}
          <path d="M211 113h92v18h-92zM250 137h95v48h-95z" fill="#482e21" />
          <path
            d="M231 128l13 45 16 16M318 146l24 22 8 37"
            fill="none"
            stroke="#090d13"
            strokeWidth="6"
          />
        </>
      ) : (
        <>
          <rect
            x="161"
            y="56"
            width="278"
            height="184"
            rx="26"
            fill="url(#kit-chrome)"
            stroke="#243647"
            strokeWidth="6"
          />
          <rect x="412" y="90" width="65" height="116" rx="8" fill="#1d2834" />
          <rect x="438" y="132" width="84" height="32" rx="4" fill="#d89754" />
          <rect x="86" y="126" width="100" height="46" rx="10" fill="url(#kit-chrome)" />
          {part === 'alternator' ? (
            <>
              {Array.from({ length: 9 }, (_, i) => (
                <rect key={i} x={204 + i * 23} y="101" width="14" height="90" rx="6" fill="#322722" />
              ))}
              {Array.from({ length: 6 }, (_, i) => (
                <rect key={i} x={95 + i * 12} y="83" width="9" height="137" fill="url(#kit-chrome)" />
              ))}
            </>
          ) : (
            <>
              <rect x="106" y="95" width="42" height="109" rx="4" fill="#556574" />
              {Array.from({ length: 5 }, (_, i) => (
                <rect key={i} x="101" y={92 + i * 25} width="54" height="14" fill="url(#kit-chrome)" />
              ))}
              <rect x="255" y="72" width="122" height="157" rx="8" fill="#233345" opacity=".65" />
            </>
          )}
        </>
      )}
    </svg>
  )
}

function Sample({ part }) {
  if (samples[part]) return <BenchArt part={part} />
  const filter = part.endsWith('Filter')
  return (
    <svg
      className="kit-bay"
      viewBox="0 0 600 300"
      preserveAspectRatio="none"
      aria-label="Inspection tray"
      role="img"
    >
      <rect width="600" height="300" fill="#3b5266" />
      <rect
        x="72"
        y="42"
        width="456"
        height="216"
        rx="17"
        fill={filter ? '#d78322' : '#161f2a'}
        stroke="#0b1421"
        strokeWidth="7"
      />
      {filter ? (
        Array.from({ length: 29 }, (_, i) => (
          <g key={i}>
            <rect x={95 + 14 * i} y="62" width="14" height="175" fill="#b5a787" />
            <rect x={95 + 14 * i} y="62" width="6" height="175" fill="#f7e9c5" />
          </g>
        ))
      ) : (
        <>
          <circle cx="164" cy="147" r="48" fill="#a4b1bc" stroke="#647886" strokeWidth="12" />
          <circle cx="164" cy="147" r="24" fill="#202937" />
          <rect x="210" y="130" width="230" height="35" fill="#778999" />
          <circle cx="419" cy="147" r="39" fill="#c3c8ca" />
        </>
      )}
      {filter &&
        Array.from({ length: 145 }, (_, i) => (
          <circle
            key={i}
            cx={108 + ((i * 247) % 382)}
            cy={71 + ((i * 47) % 154)}
            r={(i % 5) + 1}
            fill="#584328"
            opacity=".78"
          />
        ))}
      {!filter && (
        <text x="286" y="213" fontSize="17" fill="#f3f5fb" textAnchor="middle">
          S1 · 12 V
        </text>
      )}
    </svg>
  )
}
export default function Beam({ part, view, onComplete }) {
  const [pos, aim] = useState([50, 75])
  const [found, mark] = useState([])
  const [note, say] = useState('')
  const filter = part?.endsWith('Filter')
  const count = part ? 3 : 2
  const goal = found.length
  const labels =
    samples[part]?.labels ||
    (filter
      ? ['left pleats', 'center pleats', 'right pleats']
      : ['left contact', 'connection', 'right contact'])
  function hit([x, y]) {
    if (part) return y > 27 && y < 73 && x > 15 && x < 85 ? Math.floor((x - 15) / 23.34) : -1
    if (view) {
      const id = view.beamHit(x, y)
      if (['battery', 'batteryClamp', 'terminalNeg', 'terminalPos'].includes(id)) return 0
      if (['airBox', 'airClips'].includes(id)) return 1
      return -1
    }
    return y > 31 && y < 65 ? (x > 69 && x < 89 ? 0 : x > 10 && x < 29 ? 1 : -1) : -1
  }
  function inspect(p) {
    if (goal >= count) return
    if (hit(p) !== goal) {
      say('Try again. Center the beam on the requested area.')
      return
    }
    mark([...found, goal])
    say(!part && goal === 0 ? 'Battery located. Now look for the wide air cleaner lid on the left.' : '')
  }
  function move(e) {
    const r = e.currentTarget.getBoundingClientRect()
    const p = [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100].map((n) =>
      Math.max(0, Math.min(n, 100)),
    )
    aim(p)
    return p
  }
  const target = part ? labels[goal] : ['12 V battery · right side', 'Air cleaner lid · left side'][goal]
  const answer =
    samples[part]?.answer ||
    (filter ? 'Dirt in the pleats' : part ? 'Check fit and condition' : 'Intake air')
  return (
    <div className="kit-beam">
      <div
        className="kit-aim"
        tabIndex={0}
        role="application"
        aria-label="Flashlight beam"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons) move(e)
        }}
        onPointerUp={(e) => inspect(move(e))}
        onKeyDown={(e) => {
          const delta = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[
            e.key
          ]
          if (delta) {
            e.preventDefault()
            aim(pos.map((n, i) => Math.max(0, Math.min(100, n + delta[i]))))
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inspect(pos)
          }
        }}
      >
        {part ? <Sample part={part} /> : !view ? <Bay /> : null}
        <div
          className="kit-glow"
          style={{
            background:
              'radial-gradient(circle at ' +
              pos[0] +
              '% ' +
              pos[1] +
              '%,#fff7b729 0%,#fff5c21f 9%,#061122c9 28%,#020919e6 70%)',
          }}
        />
        <i style={{ left: pos[0] + '%', top: pos[1] + '%' }} />
      </div>
      <div className="kit-beam-label" role="status">
        {goal === count ? (
          <>
            <span>
              {samples[part]?.q ||
                (filter
                  ? 'What blocked the filter?'
                  : part
                    ? 'What should you do next?'
                    : 'What passes through the air cleaner?')}
            </span>
            {[
              answer,
              samples[part]?.wrong || (filter ? 'Broken belt' : part ? 'Skip inspection' : 'Coolant'),
            ].map((a) => (
              <button
                key={a}
                onClick={() =>
                  a === answer ? onComplete() : say('Look again. Trace what this part connects to.')
                }
              >
                {a}
              </button>
            ))}
          </>
        ) : (
          <b>
            {goal + 1} / {count} · {target}
          </b>
        )}
        {note && <small>{note}</small>}
      </div>
    </div>
  )
}
