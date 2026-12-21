import { useState } from 'react'
import './engine-gauge.css'

// Magnified teaching fixtures. Readouts follow the inspection records in
// overhaul.mjs. Dimensions and limits belong to the fictional S1 stand.
function Station({ name, description, graphic, value, children }) {
  return (
    <section className="eg-station">
      <svg viewBox="0 0 280 232" role="img" aria-label={description}>
        {graphic}
      </svg>
      <div>
        <b>{name}</b>
        {value && <output>{value}</output>}
        {children}
      </div>
    </section>
  )
}

function Decision({ prompt, correct, other, reason, onComplete }) {
  const [retry, show] = useState(false)
  const answers = correct.startsWith('Within') ? [correct, other] : [other, correct]
  return (
    <>
      <p role="status">{retry ? reason : prompt}</p>
      <div className="eg-options">
        {answers.map((label) => (
          <button key={label} onClick={() => (label === correct ? onComplete() : show(true))}>
            {label}
          </button>
        ))}
      </div>
    </>
  )
}

function Chain({ onComplete }) {
  const [taut, tension] = useState(false)
  const [span, slide] = useState(0)
  const jaw = 35 + span * 2.1
  return (
    <Station
      name="Pin pitch · S1"
      description="A sliding gauge measuring ten chain pitches between pin centers"
      graphic={
        <>
          <rect x="18" y="38" width="245" height="22" rx="4" fill="#a4bacb" />
          {Array.from({ length: 51 }, (_, i) => (
            <path
              key={i}
              d={'M' + (35 + i * 4.2) + ' 38v' + (i % 5 ? 7 : 14)}
              stroke="#2d4966"
              strokeWidth="2"
            />
          ))}
          <path d="M35 62V165" stroke="#9db3c8" strokeWidth="11" />
          {Array.from({ length: 11 }, (_, i) => (
            <g
              key={i}
              transform={
                'translate(' +
                (35 + i * 21) +
                ' ' +
                (128 + (taut ? 0 : Math.sin((i * Math.PI) / 10) * 23)) +
                ')'
              }
            >
              {i !== 10 && (
                <path
                  d="M0 0H21"
                  stroke={i % 2 ? '#6b849f' : '#304c63'}
                  strokeWidth="21"
                  strokeLinecap="round"
                />
              )}
              <circle r="8.5" fill="#172b40" stroke="#b1c4d6" strokeWidth="3" />
              <circle r="3" fill={i === 0 || i === 10 ? '#ffd25e' : '#8aabc1'} />
            </g>
          ))}
          <g transform={'translate(' + jaw + ' 0)'}>
            <path d="M0 59V109" stroke="#58aaf1" strokeWidth="11" />
            <rect
              x="-13"
              y="32"
              width="26"
              height="33"
              stroke="#8dccff"
              strokeWidth="2"
              fill="#26649f"
              rx="5"
            />
            <path d="M-7 105L0 119L7 105Z" fill="#ffd25e" />
          </g>
          <path d="M35 179v14m0-7h210m0-7v14" stroke="#b4cce0" strokeWidth="2" />
          <text x="140" y="217">
            10 pitches
          </text>
        </>
      }
      value={span === 100 ? '101.6 mm · nominal 100.0 mm' : null}
    >
      {!taut ? (
        <>
          <p>
            Take up the slack before comparing pin centers. The reference span on this stand is 100 mm.
          </p>
          <button onClick={() => tension(true)}>Tension span</button>
        </>
      ) : span < 100 ? (
        <>
          <p>
            Move the sliding jaw over the last gold pin. Measure across ten pitches to reveal accumulated
            wear.
          </p>
          <input
            type="range"
            aria-label="Chain span"
            value={span}
            onChange={(e) => slide(+e.target.value)}
          />
        </>
      ) : (
        <Decision
          prompt="The S1 allows 1% elongation. Can this chain go back on?"
          correct="Replace chain"
          other="Reuse chain"
          reason="The extra 1.6 mm over 100 mm gives 1.6% elongation. That exceeds 1%."
          onComplete={onComplete}
        />
      )}
    </Station>
  )
}

function Blade({ n, ring, onComplete }) {
  const [prepared, place] = useState(false)
  const [size, choose] = useState(ring ? 60 : 5)
  const [tested, check] = useState(false)
  // The ring sizes use the same hundredth-millimetre rounding as the stand.
  const actual = ring ? Number((0.68 + n * 0.025).toFixed(2)) * 100 : 3
  const difference = Math.round(size - actual)
  const thickness = (size / 100).toFixed(2) + ' mm'
  const matched = tested && difference === 0
  const inserted = tested && difference <= 0
  const deck = (
    <>
      <path d="M19 105 Q140 149 261 105V201H19Z" fill="#688096" stroke="#aec4d6" strokeWidth="4" />
      {[59, 113, 167, 221].map((x) => (
        <circle key={x} cx={x} cy="162" r="18" fill="#1c3650" stroke="#465e73" strokeWidth="6" />
      ))}
      <rect
        x="15"
        y={prepared ? 72 : 30}
        width="250"
        height="30"
        rx="3"
        fill="#c8d7e2"
        stroke="#edf6ff"
        strokeWidth="3"
      />
      {prepared && (
        <path
          d={'M154 105h-28v' + size * 6 + 'h28Z'}
          fill={matched ? '#5ce1b8' : '#ffbf46'}
          opacity={inserted ? 1 : 0.38}
        />
      )}
      <text x="140" y="223">
        Head face · enlarged gap
      </text>
    </>
  )
  const circle = (
    <>
      <circle cx="140" cy="119" r="103" fill="#0d2234" stroke="#91a9b9" strokeWidth="14" />
      <g transform={prepared ? '' : 'translate(0 25) scale(1 .75)'}>
        <path d="M120 30A91 91 0 1 0 160 30" stroke="#d6e0e8" strokeWidth="10" fill="none" />
      </g>
      <rect
        x={140 - (size * 20) / actual}
        y={inserted ? 7 : 2}
        width={(size * 40) / actual}
        height={inserted ? 69 : 17}
        fill={matched ? '#5ce1b8' : '#ffd25e'}
      />
      <text x="140" y="119">
        Ring {n}
      </text>
      <text x="140" y="140">
        Enlarged gap
      </text>
    </>
  )
  return (
    <Station
      name={ring ? 'End gap · S1' : 'Deck flatness · S1'}
      description={
        ring ? 'Squared piston ring and gauge leaf' : 'Straightedge and blade at the largest deck gap'
      }
      graphic={ring ? circle : deck}
      value={prepared ? thickness + (matched ? ' · light drag' : '') : null}
    >
      {!prepared ? (
        <>
          <p>
            {ring
              ? 'Use the stand piston to set the ring square in its bore at the measuring depth.'
              : 'Place the straightedge across the cleaned deck. The fixture marks the widest gap from several checks.'}
          </p>
          <button onClick={() => place(true)}>{ring ? 'Square ring' : 'Lay straightedge'}</button>
        </>
      ) : !matched ? (
        <>
          <p role="status">
            {!tested
              ? 'Adjust the blade to find light drag. Never force a thick leaf.'
              : difference > 0
                ? 'The leaf will not enter. Try a thinner size.'
                : 'The leaf slides freely. Try a thicker size.'}
          </p>
          <input
            type="range"
            aria-label={ring ? 'Leaf size' : 'Blade thickness'}
            aria-valuetext={thickness}
            min={ring ? 55 : 1}
            max={ring ? 85 : 7}
            value={size}
            onChange={(e) => {
              choose(+e.target.value)
              check(false)
            }}
          />
          <button onClick={() => check(true)}>{ring ? 'Test leaf' : 'Test blade'}</button>
        </>
      ) : (
        <Decision
          prompt={
            ring
              ? 'The S1 end gap limit is 0.60 mm. What should you do?'
              : 'Does the maximum face deviation meet the S1 limit?'
          }
          correct={ring ? 'Renew pack' : 'Within 0.05 mm'}
          other={ring ? 'Reuse rings' : 'Over 0.05 mm'}
          reason={
            ring
              ? 'The largest fitting leaf exceeds 0.60 mm. Filing would increase this gap.'
              : 'A 0.03 mm gap is smaller than the 0.05 mm limit.'
          }
          onComplete={onComplete}
        />
      )}
    </Station>
  )
}

function Leak({ local, onComplete }) {
  const [connected, lock] = useState(false)
  const [air, set] = useState(0)
  const [vent, release] = useState(false)
  const [wrong, warn] = useState(false)
  const leak = air > 30
  return (
    <Station
      name={local ? 'Cylinder 3 · S1' : 'Seal sample · S1'}
      description="Closed air circuit with a bubble trap on the coolant passage"
      graphic={
        <>
          <path d="M19 105V25H87V104" fill="none" stroke="#a7c1d6" strokeWidth="8" />
          <path d="M47 25H87V104" fill="none" stroke="#ffca50" strokeWidth="4" opacity={air / 100} />
          <rect
            x="26"
            y="87"
            width="122"
            height="116"
            rx="7"
            fill="#132339"
            stroke="#849eb7"
            strokeWidth="12"
          />
          <path d="M21 113H153" stroke="#c29e65" strokeWidth="8" />
          {local ? (
            <>
              <rect x="36" y="141" width="102" height="54" rx="5" fill="#acbfce" />
              <path d="M36 155h102m-102 10h102" stroke="#425166" strokeWidth="5" />
            </>
          ) : (
            <ellipse cx="87" cy="155" rx="39" ry="25" stroke="#deaa59" fill="none" strokeWidth="7" />
          )}
          <rect
            x="183"
            y="50"
            width="79"
            height="144"
            rx="8"
            fill="#123344"
            stroke="#9bbbd0"
            strokeWidth="4"
          />
          <path d="M187 88H258V189H187Z" fill="#216e85" />
          <path d="M129 110H203V169" fill="none" stroke="#7b9fb3" strokeWidth="10" />
          {leak && (
            <>
              {[0, 1, 2, 3, 4].map((i) => (
                <circle
                  key={i}
                  cx={214 + (i % 2) * 17}
                  cy={162 - i * 16}
                  r={4 + i * 0.5}
                  stroke="#a4f7ff"
                  fill="none"
                  strokeWidth="2"
                />
              ))}
            </>
          )}
          <text x="222" y="218">
            Jacket
          </text>
          <text x="87" y="229">
            {local ? 'Cylinder 3' : 'Fire ring'}
          </text>
        </>
      }
      value={connected ? 'Regulator · ' + air + '%' : null}
    >
      {!connected ? (
        <>
          <p>
            {local
              ? 'The stand has isolated fuel and ignition. Secure cylinder 3 at compression TDC. Air can turn the crank.'
              : 'The head is off. Clamp the removed gasket between the test plates to trace leakage at the fire ring.'}
          </p>
          <button onClick={() => lock(true)}>{local ? 'Lock cylinder 3' : 'Clamp seal sample'}</button>
        </>
      ) : (
        <>
          <p role="status">
            {vent
              ? air
                ? 'Return the regulator to zero. Vent all pressure before releasing the coupling.'
                : 'The circuit is vented. Disconnect the tester.'
              : wrong
                ? 'Intake leakage would vent at the intake port. Follow the bubbles in the jacket trap.'
                : air === 100
                  ? 'Bubbles rise in the blue trap. Which path is leaking?'
                  : 'Raise the regulated air supply to the full S1 test setting. Watch the coolant trap.'}
          </p>
          <input
            aria-label="Test air"
            type="range"
            max={vent ? air : 100}
            disabled={vent && !air}
            value={air}
            onChange={(e) => {
              set(+e.target.value)
              warn(false)
            }}
          />
          {vent ? (
            <button disabled={air !== 0} onClick={onComplete}>
              Disconnect tester
            </button>
          ) : air === 100 ? (
            <div className="eg-options">
              <button onClick={() => warn(true)}>Intake port</button>
              <button onClick={() => release(true)}>Coolant jacket</button>
            </div>
          ) : null}
        </>
      )}
    </Station>
  )
}

function Bore({ n, onComplete }) {
  const [zero, calibrate] = useState(false)
  const [depth, move] = useState(0)
  const taper = 0.006 + 0.002 * n
  const top = 82 + taper
  const current = top - (depth * taper) / 100
  return (
    <Station
      name={'Bore ' + n + ' · S1'}
      description="An internal comparator moving down the thrust axis of the cylinder"
      graphic={
        <>
          <path
            d="M15 82H51L59 220H15ZM265 82H229L221 220H265Z"
            stroke="#a1b8ca"
            fill="#546d80"
            strokeWidth="4"
          />
          <path d="M140 57V214" stroke="#93aabf" strokeWidth="12" />
          <circle cx="140" cy="46" r="39" stroke="#bacbda" strokeWidth="5" fill="#102237" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <path
              key={i}
              d="M140 14v6"
              stroke="#dceafe"
              strokeWidth="3"
              transform={'rotate(' + (i * 30 - 120) + ' 140 46)'}
            />
          ))}
          <path
            d="M140 46V21"
            stroke="#ffca50"
            strokeWidth="4"
            transform={'rotate(' + (current - 82) * 7000 + ' 140 46)'}
          />
          <g transform={'translate(0 ' + (105 + depth) + ')'}>
            <path
              d={'M' + (53 + depth * 0.06) + ' 0H' + (227 - depth * 0.06)}
              stroke="#f8be54"
              strokeWidth="10"
            />
            <rect x="107" y="-11" width="66" height="22" rx="6" fill="#7c96ad" />
          </g>
        </>
      }
      value={
        zero
          ? 'Top ' +
            top.toFixed(3) +
            ' · ' +
            (depth === 100 ? 'Base ' : 'Now ') +
            current.toFixed(3) +
            ' mm'
          : null
      }
    >
      {!zero ? (
        <>
          <p>Set the comparator against the 82 mm master. The stand holds one axis for both readings.</p>
          <button onClick={() => calibrate(true)}>Zero at 82 mm</button>
        </>
      ) : depth < 100 ? (
        <>
          <p>
            Slide from the top measuring point to the lower one. Compare diameters along the same axis.
          </p>
          <input
            type="range"
            aria-label="Bore depth"
            value={depth}
            onChange={(e) => move(+e.target.value)}
          />
        </>
      ) : (
        <Decision
          prompt="Subtract the smaller diameter. Is this taper acceptable on the S1?"
          correct="Within 0.03 mm"
          other="Above 0.03 mm"
          reason={'The difference is ' + taper.toFixed(3) + ' mm. Compare it with the 0.030 mm limit.'}
          onComplete={onComplete}
        />
      )}
    </Station>
  )
}

function Micrometer({ onComplete }) {
  const [zero, calibrate] = useState(false)
  const [end, next] = useState(false)
  const [travel, turn] = useState(0)
  const contact = travel === 100
  const finished = end && contact
  return (
    <Station
      name="Main journal · S1"
      description="Micrometer closing on the crank journal at two axial positions"
      graphic={
        <>
          <rect x="68" y="45" width="90" height="152" rx="9" fill="#acbdcd" />
          <path d="M80 45V197M141 45V197" stroke="#dae3eb" strokeWidth="7" />
          <path d="M53 48H174M53 195H174" stroke="#657c93" strokeWidth="22" />
          <g transform={'translate(0 ' + (end ? 144 : 86) + ')'}>
            <path
              d="M60 0H34Q8 113 188 60V0"
              fill="none"
              stroke="#2162a6"
              strokeWidth="22"
              strokeLinejoin="round"
            />
            <path d="M42 0H68" stroke="#f2cb66" strokeWidth="14" />
            <path d={'M' + (179 - travel * 0.21) + ' 0H256'} stroke="#e3bb55" strokeWidth="14" />
            <rect x="181" y="-15" width="49" height="30" fill="#d2dfed" rx="3" />
            <g transform={'translate(' + (16 - travel * 0.16) + ' 0)'}>
              <rect x="216" y="-22" width="44" height="44" rx="4" fill="#7690ab" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <path key={i} d={'M220 ' + (-16 + i * 6) + 'h27'} stroke="#23415c" strokeWidth="2" />
              ))}
            </g>
          </g>
        </>
      }
      value={end ? 'A 48.000 mm' + (contact ? ' · B 47.996 mm' : '') : contact ? 'A 48.000 mm' : null}
    >
      {!zero ? (
        <>
          <p>
            Clean the faces. Verify the micrometer against its setting standard before measuring the
            journal.
          </p>
          <button onClick={() => calibrate(true)}>Check zero</button>
        </>
      ) : finished ? (
        <Decision
          prompt="Compare the two diameters. Does taper meet the S1 limit?"
          correct="Within 0.01 mm"
          other="Above 0.01 mm"
          reason="48.000 minus 47.996 gives 0.004 mm. Compare with 0.010 mm."
          onComplete={onComplete}
        />
      ) : contact ? (
        <>
          <p>Back off and reposition at the other end. Keep the same axis to isolate taper.</p>
          <button
            onClick={() => {
              turn(0)
              next(true)
            }}
          >
            Move to end B
          </button>
        </>
      ) : (
        <>
          <p>
            Close the spindle at end {end ? 'B' : 'A'} until the ratchet slips. Never force the spindle.
          </p>
          <input
            type="range"
            aria-label="Micrometer spindle"
            value={travel}
            onChange={(e) => turn(+e.target.value)}
          />
        </>
      )}
    </Station>
  )
}

export default function EngineGauge({ step, onComplete }) {
  const n = Number(step.id?.slice(-1)) || 1
  switch (step.tool) {
    case 'Chain gauge':
      return <Chain onComplete={onComplete} />
    case 'Straightedge':
      return <Blade onComplete={onComplete} />
    case 'Leak-down tester':
      return <Leak local={step.action === 'localize'} onComplete={onComplete} />
    case 'Bore gauge':
      return <Bore n={n} onComplete={onComplete} />
    case 'Outside micrometer':
      return <Micrometer onComplete={onComplete} />
    case 'Feeler gauge':
      return <Blade ring n={n} onComplete={onComplete} />
    default:
      throw new Error('Unknown S1 measuring tool')
  }
}
