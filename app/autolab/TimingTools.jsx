import { useState } from 'react'
import { camTeeth, camPitch, crankPitch, initialLayout } from './timingStand.mjs'
import './timing-tools.css'

const shafts = [
  { id: 'crank', name: 'Crank', x: 149, y: 226 },
  { id: 'intake', name: 'Intake', x: 72, y: 83 },
  { id: 'exhaust', name: 'Exhaust', x: 226, y: 83 },
]
const chain =
  'M72 30H226A53 53 0 0 1 268 115.3L170 242.15A26.5 26.5 0 0 1 128 242.15L30 115.3A53 53 0 0 1 72 30'
const signed = (n) => (n > 0 ? '+' + n : String(n))

// Schematic view from the chain end. The white triangle stays on the
// housing. Moving a trial chain mark never moves the pinned sprocket.
function Drive({ angle = 0, bar = false, layout, active, locks = [], links }) {
  return (
    <svg
      viewBox="0 0 298 286"
      role="img"
      aria-label="S1 timing references with 40-tooth cam sprockets and 20-tooth crank sprocket"
    >
      {shafts.map(({ id, x, y, name }) => {
        const crank = id === 'crank'
        const rotation = crank ? angle : angle / 2
        const teeth = crank ? camTeeth / 2 : camTeeth
        const offset = layout?.[id] || 0
        const lit = id === active
        return (
          <g key={id} transform={'translate(' + x + ' ' + y + ')'}>
            <text
              y={crank ? 50 : -70}
              textAnchor="middle"
              fontWeight="700"
              fontSize="14"
              fill={lit ? '#ffd677' : '#d1e5f8'}
            >
              {name}
            </text>
            <g transform={crank ? 'scale(.5)' : ''}>
              <g transform={'rotate(' + rotation + ')'}>
                <circle r="46" fill="#162435" stroke="#c5a473" strokeWidth="10" />
                {Array.from({ length: teeth }, (_, i) => (
                  <rect
                    key={i}
                    transform={'rotate(' + (i * 360) / teeth + ')'}
                    y="-55"
                    x={crank ? -5 : -2.4}
                    width={crank ? 10 : 4.8}
                    height="8"
                    rx="1.2"
                    fill="#daba82"
                  />
                ))}
                {Array.from({ length: 5 }, (_, i) => (
                  <path
                    key={i}
                    transform={'rotate(' + 72 * i + ')'}
                    d="M0 0V-43"
                    stroke="#a08965"
                    strokeWidth="11"
                  />
                ))}
                <path d="M0 -17V-46" stroke="#ffc44e" strokeWidth="8" />
                <circle r="19" fill="#40536a" stroke="#c2d1de" strokeWidth="3" />
                <circle r="9" fill="#101b27" />
              </g>
              <path d="M-9 -67H9L0 -57Z" fill="white" />
            </g>
            {locks.includes(id) && <circle r="8" fill="#60d9ff" stroke="#153352" strokeWidth="2" />}
            {layout && !crank && (
              <g transform={'rotate(' + offset * camPitch + ')'}>
                <circle
                  cy="-53"
                  r="6"
                  fill={offset ? '#ff8767' : '#64eeaa'}
                  stroke="#101e2d"
                  strokeWidth="2"
                />
              </g>
            )}
            {links?.includes(id) && (
              <rect x="-8" y={crank ? -31 : -57} width="16" height="8" rx="3" fill="#65efad" />
            )}
          </g>
        )
      })}
      {!layout && (
        <g opacity={links?.length < 3 ? 0.38 : 1}>
          <path
            d={chain}
            fill="none"
            stroke="#9aacbf"
            strokeWidth="6"
            strokeLinejoin="round"
            opacity=".85"
          />
          <path
            d={chain}
            fill="none"
            stroke="#283c53"
            strokeWidth="4"
            strokeDasharray="4 4.326"
            strokeDashoffset={(-angle / crankPitch) * 8.326}
          />
        </g>
      )}
      {bar && (
        <g transform={'translate(149 226) rotate(' + angle + ')'}>
          <path d="M0 0V-78" stroke="#c2d5df" strokeWidth="7" />
          <path d="M0 -47v-31" stroke="#3997e8" strokeLinecap="round" strokeWidth="13" />
          <circle r="9" fill="#7395b5" stroke="#122741" strokeWidth="3" />
        </g>
      )}
    </svg>
  )
}

function TurnBar({ action, angle, onComplete }) {
  const [fitted, fit] = useState(false)
  const [travel, turn] = useState(0)
  const sweep = action === 'quarter' ? 90 : action === 'tdc' ? 720 - angle : 720
  const preview = angle + (sweep * travel) / 100
  return (
    <section className="at-tool">
      <Drive angle={preview} bar={fitted} />
      <div>
        <b>
          {action === 'tdc'
            ? 'Find firing TDC'
            : action === 'quarter'
              ? 'Check a quarter turn'
              : 'Two crank turns'}
        </b>
        <p role="status">
          {travel === 100
            ? preview === 720
              ? 'All three marks line up. Cylinder 1 is at firing top dead center.'
              : 'Compare each gold mark to its white reference. The cams moved 45° for 90° of crank travel.'
            : preview === 360
              ? 'The crank mark is back, but the cam marks point down. This is overlap, not firing TDC.'
              : 'Turn slowly by hand. Stop at resistance. One full crank revolution turns the cams only halfway.'}
        </p>
        <output>
          Crank {Math.round(preview)}° · Cams {Math.round(preview / 2)}°
        </output>
        {!fitted ? (
          <button onClick={() => fit(true)}>Fit turning bar</button>
        ) : (
          <>
            <input
              aria-label="Crank travel"
              aria-valuetext={Math.round(preview) + ' degrees crank angle'}
              type="range"
              value={travel}
              max="100"
              min="0"
              onChange={(e) => turn(+e.target.value)}
            />
            <button disabled={travel !== 100} onClick={onComplete}>
              Check marks
            </button>
          </>
        )}
      </div>
    </section>
  )
}

function References({ action, angle, layout, onComplete }) {
  const [checked, check] = useState([])
  const chainFit = action === 'install' || action === 'replace'
  const release = action === 'unpin'
  const all = checked.length === 3
  const locked = shafts
    .filter(({ id }) => chainFit || (release ? !checked.includes(id) : checked.includes(id)))
    .map(({ id }) => id)
  const aligned = angle % 720 === 0 && !(layout?.intake || layout?.exhaust)
  return (
    <section className="at-tool">
      <Drive angle={angle} locks={locked} links={chainFit ? checked : undefined} />
      <div>
        <b>
          {chainFit
            ? 'Register chain links'
            : release
              ? 'Withdraw all three pins'
              : 'Lock the references'}
        </b>
        <p role="status">
          {!aligned
            ? 'Stop. Check firing top dead center and the trial offsets before proceeding.'
            : chainFit
              ? 'Keep the shafts pinned. Match the crank link first, then both cam links. Leave slack on the tensioner side.'
              : release
                ? 'Confirm the tensioner is back in place. Remove every pin before turning the crank.'
                : 'Align each gold line with its white reference. Seat the three blue pins without forcing them.'}
        </p>
        <div className="at-actions">
          {shafts.map(({ name, id }) => (
            <button
              key={id}
              disabled={
                !aligned || checked.includes(id) || (chainFit && id !== 'crank' && !checked.length)
              }
              onClick={() => check([...checked, id])}
            >
              {name} {chainFit ? 'link' : 'pin'}
            </button>
          ))}
        </div>
        <button disabled={!all} onClick={onComplete}>
          {chainFit ? 'Seat chain' : 'Check pins'}
        </button>
      </div>
    </section>
  )
}

function Trial({ step, w, onComplete }) {
  const [shift, move] = useState(0)
  const side = step.id === 'exhaustGear' ? 'exhaust' : 'intake'
  const layout = w.layout || initialLayout()
  const before = layout[side]
  const after = before + shift
  const better = Math.abs(after) < Math.abs(before)
  return (
    <section className="at-tool">
      <Drive active={side} layout={{ ...layout, [side]: after }} locks={shafts.map(({ id }) => id)} />
      <div>
        <b>{side === 'intake' ? 'Intake' : 'Exhaust'} trial mark</b>
        <p role="status">
          {shift === 0
            ? 'Move the colored mark toward the white reference. The cams stay pinned. Each tooth equals ' +
              camPitch +
              '° cam or ' +
              crankPitch +
              '° crank.'
            : better
              ? after
                ? 'Closer. Apply this one-tooth correction, then check again.'
                : 'Aligned. Apply the correction to save this mark.'
              : 'That increases the error. Try the opposite direction.'}
        </p>
        <output>
          {signed(before)} → {signed(after)} teeth · {signed(after * camPitch)}° cam
        </output>
        <div className="at-actions">
          {[-1, 1].map((n) => (
            <button
              key={n}
              disabled={Math.abs(before + n) > 3}
              aria-pressed={shift === n}
              onClick={() => move(n)}
            >
              {n === 1 ? 'Advance' : 'Retard'} 1 tooth
            </button>
          ))}
        </div>
        <button disabled={!better} onClick={onComplete}>
          Apply offset
        </button>
      </div>
    </section>
  )
}

function TensionerPin({ install, onComplete }) {
  const [travel, move] = useState(install ? 80 : 0)
  const [seated, seat] = useState(!install)
  const [pinned, pin] = useState(install)
  const x = 201 - travel
  const spring = Array.from(
    { length: 13 },
    (_, i) => 38 + ((x - 38) * i) / 12 + ',' + (105 + (i % 2 ? 17 : -17)),
  ).join(' ')
  return (
    <section className="at-tool">
      <svg
        viewBox="0 0 290 220"
        role="img"
        aria-label="Cross-section of spring plunger and retaining pin"
      >
        <path d="M190 66H23V144H190" fill="#192638" stroke="#92a9bb" strokeWidth="9" />
        <polyline points={spring} fill="none" stroke="#ffcd76" strokeWidth="5" strokeLinejoin="round" />
        <rect x={x} y="81" width="67" height="48" rx="6" fill="#b1c5d2" />
        <rect x={x + 14} y="81" width="11" height="48" fill="#20364b" />
        <path
          d="M140 41V168"
          stroke={pinned ? '#5fdcff' : '#fcdb87'}
          strokeWidth={pinned ? 9 : 3}
          strokeDasharray={pinned ? 'none' : '6 5'}
        />
        {seated && <rect x={x + 67} y="34" width="13" height="142" rx="4" fill="#b2c4d2" />}
        <text x="141" y="202" textAnchor="middle" fill="white" fontSize="16">
          {pinned ? 'Pin engaged' : travel === 80 ? 'Bore aligned' : 'Pin clear'}
        </text>
      </svg>
      <div>
        <b>Spring restraint · {travel}%</b>
        <p role="status">
          {!seated
            ? 'Fit the restrained tensioner against the guide before pulling the pin.'
            : pinned
              ? 'Support the plunger with the fixture. Withdraw the retaining pin.'
              : install
                ? 'Ease the plunger out to zero. The guide takes up the slack.'
                : travel === 80
                  ? 'The retaining holes line up. Insert the pin before removing the unit.'
                  : 'Compress the plunger in the fixture. Match the dark bore to the dashed line at 80% travel.'}
        </p>
        <input
          type="range"
          aria-label="Plunger travel"
          disabled={pinned}
          min="0"
          max="100"
          step="5"
          value={travel}
          onChange={(e) => move(+e.target.value)}
        />
        {!seated ? (
          <button onClick={() => seat(true)}>Seat tensioner</button>
        ) : pinned ? (
          <button onClick={() => pin(false)}>Withdraw pin</button>
        ) : (
          <button disabled={travel !== (install ? 0 : 80)} onClick={onComplete}>
            {install ? 'Check tension' : 'Insert pin'}
          </button>
        )}
      </div>
    </section>
  )
}

export default function TimingTools({ step = {}, w = {}, angle = 0, onComplete }) {
  const action =
    step.action ||
    {
      'Timing pins': 'pin',
      'Timing gauge': 'retardMark',
      'Tensioner pin': 'remove',
      'Crank turning bar': 'quarter',
    }[step.tool]
  if (step.tool === 'Tensioner pin' || step.id === 'tensioner')
    return <TensionerPin install={action !== 'remove'} onComplete={onComplete} />
  if (['advanceMark', 'retardMark'].includes(action))
    return <Trial step={step} w={w} onComplete={onComplete} />
  if (['tdc', 'quarter', 'rotate'].includes(action))
    return <TurnBar action={action} angle={angle % 720} onComplete={onComplete} />
  return <References action={action} angle={angle} layout={w.layout} onComplete={onComplete} />
}
