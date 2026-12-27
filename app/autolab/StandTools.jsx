import { useState } from 'react'
import './stand-tools.css'

const steel = 'url(#stand-steel)'
const green = '#76edb1'
const amber = '#ffca53'

function Frame({ title, children }) {
  return (
    <svg className="stand-art" viewBox="0 0 300 264" role="img" aria-label={title}>
      <defs>
        <linearGradient id="stand-steel" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#536780" />
          <stop offset=".28" stopColor="#e0ebef" />
          <stop offset=".62" stopColor="#859aad" />
          <stop offset="1" stopColor="#3d526b" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="247" rx="140" ry="11" fill="#061125" opacity=".42" />
      {children}
    </svg>
  )
}

function Load({ part }) {
  if (part === 'crank')
    return (
      <>
        <rect x="-113" y="16" width="226" height="19" rx="5" fill={steel} />
        {[1, -1, -1, 1].map((side, i) => (
          <g key={i} transform={'translate(' + (i * 46 - 69) + ' 26) scale(1 ' + side + ')'}>
            <path
              d="M-21 -23Q-16 -34 -7 -24L-3 14L-20 21Z M21 -23Q16 -34 7 -24L3 14L20 21Z"
              fill="#758ba3"
              stroke="#2b4059"
              strokeWidth="2"
            />
            <rect x="-14" y="-30" width="28" height="16" rx="3" fill={steel} />
            <path d="M-22 20Q0 28 22 20" stroke="#b6c7d5" strokeWidth="6" fill="none" />
          </g>
        ))}
        <rect x="-115" y="6" width="12" height="40" rx="3" fill={steel} />
      </>
    )
  if (part === 'head')
    return (
      <>
        <path d="M-103 1H103V47H-103Z" fill="#778ea2" stroke="#abc1d7" strokeWidth="3" />
        <rect x="-109" y="40" width="218" height="11" rx="3" fill={steel} />
        {[-72, -24, 24, 72].map((x) => (
          <g key={x} transform={'translate(' + x + ' 21)'}>
            <ellipse rx="17" ry="13" fill="#1a2a3e" stroke="#c0cdd3" strokeWidth="4" />
            <circle cx="-19" cy="-14" r="3" fill="#253548" />
            <circle cx="19" cy="14" r="3" fill="#253548" />
          </g>
        ))}
      </>
    )
  return (
    <>
      <path d="M-95 0H95L102 52L63 80H-63L-102 52Z" fill="#556a80" stroke="#c5d1d7" strokeWidth="4" />
      <rect
        x="-103"
        y="-9"
        width="206"
        height="27"
        rx="6"
        fill="#237ec6"
        stroke="#94ceec"
        strokeWidth="3"
      />
      {[-73, -24, 24, 73].map((x) => (
        <g key={x} transform={'translate(' + x + ' 5)'}>
          <circle r="7" fill="#09253d" stroke="#92abc1" strokeWidth="3" />
          <path d="M-8 21H8L12 39H-12Z" fill="#394e62" stroke="#9badba" strokeWidth="3" />
        </g>
      ))}
      <path d="M-72 63H72" stroke="#849db2" strokeWidth="7" />
      <circle cy="57" r="24" fill={steel} stroke="#263d53" strokeWidth="4" />
      <circle cy="57" r="10" fill="#173148" />
    </>
  )
}

function Pair({ label, latches, engage }) {
  return (
    <div className="stand-pair">
      {['Left', 'Right'].map((side, i) => (
        <button key={side} aria-pressed={latches[i]} disabled={latches[i]} onClick={() => engage(i)}>
          {side + ' ' + label}
        </button>
      ))}
    </div>
  )
}

function Control({
  label,
  value,
  change,
  max = 100,
  step = 1,
  disabled = false,
  unit = '%',
  band = false,
}) {
  return (
    <label className="stand-control">
      <span>
        {label}
        <strong>
          {value}
          {unit}
        </strong>
      </span>
      <input
        type="range"
        aria-label={label}
        min="0"
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => change(+e.target.value)}
        className={band ? 'stand-balanced' : ''}
      />
    </label>
  )
}

function Rig({ step, onComplete }) {
  const mount = step.action === 'mount' || step.tool === 'Power unit stand'
  const removing = step.action === 'remove' || !step.action
  const part = mount ? 'block' : step.id === 'crank' ? 'crank' : 'head'
  const [state, set] = useState(mount ? 0 : 2)
  const [latches, latch] = useState([false, false])
  const [balance, adjust] = useState(25)
  const [travel, move] = useState(0)
  const secured = latches.every(Boolean)
  const level = mount || Math.abs(balance - 50) <= 3
  const ready = level && secured
  const height = mount ? 80 + travel * 0.29 : removing ? 160 - travel * 0.93 : 67 + travel * 0.93
  const tilt = !mount && secured ? (balance - 50) * 0.22 : 0
  const left = latches[0],
    right = latches[1]
  const destination = mount ? 'stand' : removing ? 'indexed cradle' : 'locating guides'
  const message =
    state === 0
      ? 'Cold, secured S1 only. Isolate battery ground and contain residual fuel pressure.'
      : state === 1
        ? 'Capture oil and coolant in separate closed tanks before transferring the power unit.'
        : !secured
          ? mount
            ? 'The rated hoist supports the engine. Pin both stand adapters before transferring its weight.'
            : 'Use both rated lifting points. Keep hands clear and never stand under a suspended part.'
          : !level
            ? 'Adjust the leveler into the green band. The test rig prevents side-loading.'
            : travel === 100
              ? mount
                ? 'Weight transferred. Lock the rotation pin before releasing the hoist.'
                : 'The fixture now supports the part. Lock it before releasing either sling.'
              : mount
                ? 'Lower onto the stand. Watch the load transfer from the hoist to the supports.'
                : removing
                  ? 'Raise vertically until clear. The trolley positions the indexed cradle below the load.'
                  : 'Lower straight onto the guides. Stop if the load binds.'
  return (
    <section className="stand-tools">
      <Frame
        title={
          mount
            ? 'Hoist transferring the engine to a locked stand'
            : 'Twin-sling hoist and ' + destination
        }
      >
        <path d="M12 232H288" stroke="#2c5278" strokeWidth="16" strokeLinecap="round" />
        <path d="M32 240V13H268V240" fill="none" stroke="#62819a" strokeWidth="11" />
        <rect x="15" y="5" width="270" height="15" rx="4" fill={steel} />
        <rect x="123" y="6" width="54" height="23" rx="4" fill={amber} />
        <path d={'M150 25V' + (height - 32)} stroke="#96acbf" strokeWidth="5" />
        <g transform={'translate(150 ' + height + ') rotate(' + tilt + ')'}>
          <rect x="-80" y="-36" width="160" height="8" rx="4" fill="#93b6c8" />
          {[-1, 1].map((side, i) => (
            <g key={side} transform={'scale(' + side + ' 1)'}>
              <path
                d="M72 -28V6"
                stroke={mount || latches[i] ? green : amber}
                strokeWidth="5"
                strokeDasharray={mount || latches[i] ? 'none' : '4 4'}
              />
              <circle cx="72" cy="-31" r="6" fill={mount || latches[i] ? green : amber} />
            </g>
          ))}
          <Load part={part} />
        </g>
        {mount ? (
          <>
            {[-1, 1].map((side, i) => (
              <g key={side} transform={'translate(150 0) scale(' + side + ' 1)'}>
                <path d="M98 231V192H51" stroke="#3180bc" fill="none" strokeWidth="15" />
                <circle
                  cx="98"
                  cy="192"
                  r="12"
                  fill={latches[i] ? green : amber}
                  stroke="#1d3853"
                  strokeWidth="4"
                />
              </g>
            ))}
            <rect x="72" y="213" width="156" height="9" rx="3" fill="#112540" />
            <rect x="72" y="213" width={(156 * travel) / 100} height="9" rx="3" fill={green} />
          </>
        ) : (
          <>
            <path d="M53 224V216H247V224" fill="none" stroke={steel} strokeWidth="11" />
            {removing && travel === 100 && (
              <path d="M59 220V123H241V220" fill="none" stroke="#398bd2" strokeWidth="9" />
            )}
            {(!removing || travel < 100) && (
              <path d="M60 219V190M240 219V190" stroke="#398bd2" strokeWidth="7" />
            )}
          </>
        )}
        {state < 2 && (
          <text x="150" y="212" textAnchor="middle" fontWeight="bold" fontSize="12" fill="#efc961">
            {state === 0 ? 'ISOLATE FIRST' : 'RECOVER FLUIDS'}
          </text>
        )}
      </Frame>
      <div>
        <b>{mount ? 'Stand transfer' : part === 'head' ? 'Cylinder head' : 'Crankshaft'}</b>
        <p role="status">{message}</p>
        {state === 0 ? (
          <button onClick={() => set(1)}>Isolate supplies</button>
        ) : state === 1 ? (
          <button onClick={() => set(2)}>Recover fluids</button>
        ) : (
          <>
            {!secured && (
              <Pair
                label={mount ? 'latch' : 'sling'}
                latches={latches}
                engage={(i) => latch([left || i === 0, right || i === 1])}
              />
            )}
            {!mount && secured && travel === 0 && (
              <Control label="Hoist balance" value={balance} change={adjust} band />
            )}
            <Control
              label={mount ? 'Stand load transfer' : 'Hoist travel'}
              value={travel}
              change={move}
              disabled={!ready || travel === 100}
            />
            {travel === 100 && (
              <button onClick={onComplete}>{mount ? 'Lock stand' : 'Secure load'}</button>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function Commission({ onComplete }) {
  const [stage, set] = useState(0)
  const [oil, dose] = useState(0)
  const [coolant, fill] = useState(0)
  const correct = oil === 4 && coolant === 6
  const message =
    stage === 0
      ? 'The S1 sits back on its mounts. Secure the mounts and connect the sealed circuits before filling.'
      : stage === 1
        ? oil > 4 || coolant > 6
          ? 'Above the S1 training fill. Reduce the dose.'
          : 'Set separate dispensers to 4 L of oil and 6 L of premixed coolant.'
        : stage === 2
          ? 'Both circuits filled. Check for leaks on the isolated cold station before releasing it.'
          : 'The simulated pressure hold passed. Vent the tester. Prime the oil galleries before starting.'
  return (
    <section className="stand-tools">
      <Frame title="Separate oil and coolant dispensers with sealed service couplings">
        {[
          [oil, 4, '#e9a243', 'OIL'],
          [coolant, 6, '#36bfad', 'COOLANT'],
        ].map(([volume, target, color, name], i) => (
          <g key={name} transform={'translate(' + (i ? 182 : 36) + ' 0)'}>
            <path d="M41 156V225" stroke="#182637" strokeWidth="18" />
            <path d="M41 156V225" stroke={stage >= 2 ? color : '#596f81'} strokeWidth="7" />
            <rect
              x="26"
              y="191"
              width="30"
              height="23"
              rx="4"
              fill={stage === 3 ? green : stage ? steel : amber}
            />
            <rect
              y="30"
              width="82"
              height="139"
              rx="7"
              stroke="#8fb0c7"
              strokeWidth="4"
              fill="#172638"
            />
            <rect
              x="4"
              y={165 - (128 * volume) / (target + 1)}
              width="74"
              height={(128 * volume) / (target + 1)}
              rx="4"
              fill={color}
            />
            <path
              d={'M4 ' + (165 - (128 * target) / (target + 1)) + 'H78'}
              stroke="#fff"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <text x="41" y="19" fill="#fff" fontSize="13" fontWeight="bold" textAnchor="middle">
              {name}
            </text>
            <text
              x="41"
              y="144"
              fill={volume > 1 ? '#172638' : '#fff'}
              fontSize="19"
              textAnchor="middle"
              fontWeight="bold"
            >
              {volume} L
            </text>
          </g>
        ))}
        <rect x="43" y="218" width="214" height="22" fill={steel} rx="4" />
        <circle cx="150" cy="195" r="31" stroke="#a6bacd" strokeWidth="6" fill="#0c1b2c" />
        <path
          d="M150 195L150 172"
          stroke={stage === 3 ? green : amber}
          strokeWidth="5"
          transform={'rotate(' + (stage === 3 ? 56 : -110) + ' 150 195)'}
        />
        <circle cx="150" cy="195" r="5" fill="#d8e6ed" />
      </Frame>
      <div>
        <b>Closed fill station</b>
        <p role="status">{message}</p>
        {stage === 0 ? (
          <button onClick={() => set(1)}>Lock mounts</button>
        ) : stage === 1 ? (
          <>
            <Control label="Oil volume" max={5} step={0.5} unit=" L" value={oil} change={dose} />
            <Control label="Coolant volume" max={7} step={0.5} unit=" L" value={coolant} change={fill} />
            <button disabled={!correct} onClick={() => set(2)}>
              Fill circuits
            </button>
          </>
        ) : stage === 2 ? (
          <button onClick={() => set(3)}>Pressure test</button>
        ) : (
          <button onClick={onComplete}>Vent station</button>
        )}
      </div>
    </section>
  )
}

export default function StandTools({ step, onComplete }) {
  return step?.action === 'commission' || step?.tool === 'Closed fill station' ? (
    <Commission onComplete={onComplete} />
  ) : (
    <Rig step={step || { action: 'mount' }} onComplete={onComplete} />
  )
}
