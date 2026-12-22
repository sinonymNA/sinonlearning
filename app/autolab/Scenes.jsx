'use client'
// Explainer scenes for the learning path. Each shows ONE idea, drawn for that
// idea rather than taken from the full car model. `frame` is the narration
// line being read (see beat). In the play beat the scene owns its controls,
// reports what the learner just saw with note(id) and reports its goal once.
import { useEffect, useRef, useState } from 'react'
import { cycle } from './sim.mjs'

const gold = '#ffcf5a',
  green = '#76edb1',
  blue = '#63b7ff',
  red = '#ff8a6b',
  steel = '#8ea4b8',
  dark = '#0b1a2c'

function Art({ label, children }) {
  return (
    <svg className="ls-art" viewBox="0 0 400 260" role="img" aria-label={label}>
      <defs>
        <linearGradient id="ls-metal" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#d5e2ea" />
          <stop offset=".5" stopColor="#8ea4b8" />
          <stop offset="1" stopColor="#4d6378" />
        </linearGradient>
        <radialGradient id="ls-fire">
          <stop stopColor="#fff6b0" />
          <stop offset=".45" stopColor="#ffb13b" />
          <stop offset="1" stopColor="#ff5a2c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {children}
    </svg>
  )
}
// Fire the goal once, after the render that satisfied it.
function useGoal(done, goal) {
  const fired = useRef(false)
  useEffect(() => {
    if (done && !fired.current) {
      fired.current = true
      goal?.()
    }
  }, [done, goal])
}
const lit = (on) => ({ opacity: on ? 1 : 0.32, transition: 'opacity .3s' })

// ── Milestone 0 ─────────────────────────────────────────────────────────
const zones = [
  ['engine', 'Engine'],
  ['drive', 'Drivetrain'],
  ['brakes', 'Brakes'],
  ['steer', 'Steering'],
  ['battery', 'Battery'],
]
function Car({ frame, play, note, goal }) {
  const [seen, see] = useState([])
  const [active, set] = useState('')
  const on = play ? active : frame
  useGoal(seen.length === zones.length, () => {
    note('team')
    goal()
  })
  const pick = (id) => {
    set(id)
    note(id)
    if (!seen.includes(id)) see([...seen, id])
  }
  const all = !on || frame === 'team'
  const zone = (id) => (all ? 1 : on === id ? 1 : 0.28)
  return (
    <div className="ls-scene">
      <Art label="Side view of a car with its five systems highlighted">
        <path d="M20 232H380" stroke="#1d3550" strokeWidth="6" />
        <path
          d="M40 182 L60 138 Q70 120 96 116 L150 112 L196 76 Q206 68 224 68 L292 70 Q310 72 322 88 L346 118 Q372 124 374 150 L376 184 Z"
          fill="#2a4a6e"
          stroke="#7aa6cf"
          strokeWidth="3"
        />
        <path d="M206 82 L284 82 L306 112 L198 112 Z" fill="#14324f" stroke="#6b95bd" strokeWidth="2" />
        {/* engine bay, front on the right */}
        <g style={{ opacity: zone('engine'), transition: 'opacity .3s' }}>
          <rect x="300" y="128" width="58" height="40" rx="6" fill={on === 'engine' ? gold : '#7f97ad'} />
          <path d="M306 128v-8h14v8M326 128v-8h14v8" stroke="#cfdde8" strokeWidth="3" />
        </g>
        <g style={{ opacity: zone('battery'), transition: 'opacity .3s' }}>
          <rect x="252" y="128" width="30" height="24" rx="3" fill={on === 'battery' ? gold : '#506a82'} />
          <path d="M258 124v-4M276 124v-4" stroke={red} strokeWidth="4" />
          <text x="267" y="145" textAnchor="middle" fontSize="11" fontWeight="800" fill={dark}>
            + −
          </text>
        </g>
        <g style={{ opacity: zone('drive'), transition: 'opacity .3s' }}>
          <rect x="300" y="170" width="34" height="18" rx="4" fill={on === 'drive' ? gold : '#6f879c'} />
          <path d="M317 188 L318 204" stroke={on === 'drive' ? gold : steel} strokeWidth="7" />
        </g>
        {[96, 318].map((x) => (
          <g key={x}>
            <circle cx={x} cy="204" r="28" fill="#101b27" stroke="#3b4b5c" strokeWidth="6" />
            <circle cx={x} cy="204" r="15" fill="#5f7385" />
            <g style={{ opacity: zone('brakes'), transition: 'opacity .3s' }}>
              <circle cx={x} cy="204" r="11" fill="none" stroke={on === 'brakes' ? gold : '#9bb0c2'} strokeWidth="4" />
              <rect x={x + 6} y="192" width="9" height="16" rx="2" fill={on === 'brakes' ? red : '#7a8a9a'} />
            </g>
          </g>
        ))}
        <g style={{ opacity: zone('steer'), transition: 'opacity .3s' }}>
          <circle cx="214" cy="104" r="12" fill="none" stroke={on === 'steer' ? gold : '#9bb0c2'} strokeWidth="4" />
          <path d="M222 112 L300 196" stroke={on === 'steer' ? gold : '#5d7389'} strokeWidth="3" strokeDasharray="5 4" />
        </g>
        {(on === 'drive' || frame === 'team') && (
          <path
            className="ls-flow"
            d="M330 150 Q336 170 318 200"
            fill="none"
            stroke={gold}
            strokeWidth="4"
            strokeDasharray="6 6"
          />
        )}
      </Art>
      {play && (
        <div className="ls-controls ls-grid">
          {zones.map(([id, name]) => (
            <button key={id} aria-pressed={active === id} onClick={() => pick(id)}>
              {seen.includes(id) ? '✓ ' : ''}
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Spin({ speed, x, y, r, color = steel }) {
  // speed 0..1. CSS turns the wheel; reduced motion shows a still wheel.
  const t = speed > 0.02 ? (1.6 - speed * 1.3).toFixed(2) + 's' : '0s'
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <g className={speed > 0.02 ? 'ls-spin' : ''} style={{ '--t': t }}>
        <circle r={r} fill="#101b27" stroke="#3b4b5c" strokeWidth="5" />
        {[0, 60, 120].map((a) => (
          <path key={a} transform={'rotate(' + a + ')'} d={'M0 ' + -r * 0.75 + 'V' + r * 0.75} stroke={color} strokeWidth="4" />
        ))}
      </g>
    </g>
  )
}
function Gauge({ x, label, value }) {
  return (
    <g transform={'translate(' + x + ' 52)'}>
      <path d="M-30 0 A30 30 0 0 1 30 0" fill="none" stroke="#2c4a66" strokeWidth="7" />
      <path
        d="M0 0 L0 -26"
        stroke={gold}
        strokeWidth="3.5"
        transform={'rotate(' + (-90 + value * 180) + ')'}
        style={{ transition: 'transform .35s' }}
      />
      <text y="18" textAnchor="middle" fontSize="11" fill="#cfe2f3" fontWeight="700">
        {label}
      </text>
    </g>
  )
}
function Flow({ frame, play, note, goal }) {
  const [gas, press] = useState(0)
  const [clutch, hold] = useState(false)
  const [done, finish] = useState(false)
  const seen = useRef('')
  useGoal(done, goal)
  const preset = {
    gas: [0.85, false, false],
    clutch: [0.6, true, false],
    gearbox: [0.5, false, false],
    axle: [0.6, false, false],
    slip: [0.9, false, true],
  }[frame] || [0, false, false]
  const [g, c, slip] = play ? [gas / 100, clutch, false] : preset
  const engine = 0.15 + g * 0.85
  const wheel = c ? Math.max(0, engine * 0.25) : slip ? engine * 0.3 : engine * 0.9
  // The goal is pressing the clutch while the engine is revving.
  function update(nextGas, nextClutch) {
    press(nextGas)
    hold(nextClutch)
    const key = nextClutch ? (nextGas >= 50 ? 'released' : '') : nextGas >= 50 ? 'connected' : ''
    if (key && key !== seen.current) {
      seen.current = key
      note(key)
      if (key === 'released') finish(true)
    }
  }
  const hi = (k) => !frame || play || frame === k || (frame === 'slip' && (k === 'clutch' || k === 'gas'))
  return (
    <div className="ls-scene">
      <Art label="Power flowing from engine through clutch and gearbox to an axle and wheel">
        <Gauge x={86} label="ENGINE SPEED" value={engine} />
        <Gauge x={318} label="WHEEL SPEED" value={Math.min(1, wheel)} />
        <g style={lit(hi('gas'))}>
          <rect x="30" y="120" width="96" height="70" rx="8" fill="#6f879c" stroke="#cfdde8" strokeWidth="3" />
          <Spin speed={engine} x={78} y={155} r={20} color={gold} />
          <text x="78" y="208" textAnchor="middle" fontSize="12" fill="#e4f0fa" fontWeight="700">
            Engine
          </text>
        </g>
        <g style={lit(hi('clutch'))}>
          <rect x="132" y="134" width="10" height="42" rx="2" fill={c ? '#4c6075' : gold} />
          <rect x={c ? 152 : 145} y="134" width="10" height="42" rx="2" fill={c ? '#4c6075' : gold} style={{ transition: 'x .25s' }} />
          <text x="148" y="208" textAnchor="middle" fontSize="12" fill="#e4f0fa" fontWeight="700">
            Clutch
          </text>
        </g>
        <g style={lit(hi('gearbox'))}>
          <rect x="168" y="124" width="70" height="62" rx="8" fill="#5d7389" stroke="#cfdde8" strokeWidth="3" />
          <circle cx="190" cy="146" r="12" fill="none" stroke={gold} strokeWidth="5" strokeDasharray="4 3" />
          <circle cx="214" cy="166" r="17" fill="none" stroke={gold} strokeWidth="5" strokeDasharray="4 3" />
          <text x="203" y="208" textAnchor="middle" fontSize="12" fill="#e4f0fa" fontWeight="700">
            Gearbox
          </text>
        </g>
        <g style={lit(hi('axle'))}>
          <path d="M238 155 H300" stroke="url(#ls-metal)" strokeWidth="9" />
          <text x="268" y="146" textAnchor="middle" fontSize="12" fill="#e4f0fa" fontWeight="700">
            Axle
          </text>
        </g>
        <Spin speed={Math.min(1, wheel)} x={330} y={155} r={34} />
        {(slip || (play && clutch)) && (
          <text x="148" y="112" textAnchor="middle" fontSize="13" fill={red} fontWeight="800">
            {slip ? 'SLIPPING' : 'DISCONNECTED'}
          </text>
        )}
      </Art>
      {play && (
        <div className="ls-controls">
          <label>
            Gas pedal · {gas}%
            <input type="range" min="0" max="100" value={gas} aria-label="Gas pedal" onChange={(e) => update(+e.target.value, clutch)} />
          </label>
          <button aria-pressed={clutch} onClick={() => update(gas, !clutch)}>
            {clutch ? 'Release clutch' : 'Press clutch'}
          </button>
        </div>
      )}
    </div>
  )
}

const bayOrder = ['cap', 'key', 'stop', 'cool']
const bayNames = {
  stop: 'Stop the engine',
  key: 'Take the key out',
  cool: 'Wait until it is cool',
  cap: 'Open the radiator cap',
}
function Bay({ frame, play, note, goal }) {
  const [st, set] = useState({ running: true, key: true, hot: true, open: false, steam: false })
  useGoal(st.open, goal)
  function act(k) {
    if (k === 'stop') {
      set({ ...st, running: false, steam: false })
      note('stopped')
    } else if (k === 'key') {
      if (st.running) return note('early')
      set({ ...st, key: false, steam: false })
      note('key')
    } else if (k === 'cool') {
      if (st.running || st.key) return note('early')
      set({ ...st, hot: false, steam: false })
      note('cooled')
    } else if (st.hot) {
      set({ ...st, steam: true })
      note('danger')
    } else {
      set({ ...st, open: true })
      note('opened')
    }
  }
  const view = play
    ? st
    : { running: frame === 'off', key: true, hot: frame === 'cool' || frame === 'cap', steam: frame === 'cap', open: false }
  const hi = (k) => play || !frame || frame === k
  return (
    <div className="ls-scene">
      <Art label="Engine bay with key, belts, electric fan, temperature gauge and radiator cap">
        <rect x="30" y="40" width="250" height="180" rx="12" fill="#14273d" stroke="#45698e" strokeWidth="3" />
        <g style={lit(hi('off'))}>
          <circle cx="90" cy="120" r="24" fill="none" stroke={view.running ? gold : steel} strokeWidth="6" />
          <circle cx="170" cy="160" r="18" fill="none" stroke={view.running ? gold : steel} strokeWidth="6" />
          <path d="M70 108 L156 146 M108 136 L186 176" stroke={view.running ? gold : steel} strokeWidth="4" className={view.running ? 'ls-belt' : ''} strokeDasharray="7 5" />
          <text x="128" y="72" textAnchor="middle" fontSize="12" fill="#e4f0fa" fontWeight="700">
            {view.running ? 'BELTS MOVING' : 'Belts still'}
          </text>
        </g>
        <g style={lit(hi('fan'))}>
          <circle cx="236" cy="118" r="30" fill="#0f1f31" stroke={steel} strokeWidth="4" />
          <g className={view.running ? 'ls-spin' : ''} style={{ '--t': '.5s', transformOrigin: '236px 118px' }}>
            {[0, 90, 180, 270].map((a) => (
              <path key={a} transform={'rotate(' + a + ' 236 118)'} d="M236 118 Q250 96 238 90 Q228 100 236 118" fill="#9db6cb" />
            ))}
          </g>
          <text x="236" y="166" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            Electric fan
          </text>
        </g>
        <g style={lit(hi('cool') || hi('cap'))}>
          <rect x="196" y="186" width="60" height="22" rx="4" fill={view.hot ? red : blue} />
          <text x="226" y="201" textAnchor="middle" fontSize="11" fill={dark} fontWeight="800">
            {view.hot ? 'HOT' : 'COOL'}
          </text>
          <circle cx="66" cy="196" r="13" fill={view.open ? '#1b2b3c' : '#c9d6e0'} stroke="#56708a" strokeWidth="4" />
          <text x="66" y="226" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            Radiator cap
          </text>
          {view.steam && (
            <g className="ls-steam">
              {[-16, 0, 16].map((d) => (
                <path key={d} d={'M' + (66 + d) + ' 180 q-8 -14 0 -28 q8 -14 0 -28'} stroke="#f2f6fa" strokeWidth="5" fill="none" opacity=".85" />
              ))}
            </g>
          )}
        </g>
        <g style={lit(hi('off'))}>
          <rect x="300" y="88" width="72" height="92" rx="10" fill="#17304b" stroke="#5f87ad" strokeWidth="3" />
          <circle cx="336" cy="122" r="18" fill="#0d1b2a" stroke={steel} strokeWidth="3" />
          {view.key && <path d="M336 122 V96 M330 100 H342" stroke={gold} strokeWidth="6" strokeLinecap="round" />}
          <text x="336" y="166" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            {view.key ? 'Key in' : 'Key out'}
          </text>
        </g>
      </Art>
      {play && (
        <div className="ls-controls ls-grid">
          {bayOrder.map((k) => (
            <button
              key={k}
              disabled={
                (k === 'stop' && !st.running) || (k === 'key' && !st.key) || (k === 'cool' && !st.hot) || st.open
              }
              onClick={() => act(k)}
            >
              {bayNames[k]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Milestone 1 ─────────────────────────────────────────────────────────
function Cylinder({ frame, play, note, goal }) {
  const [sealed, seal] = useState(true)
  const [fire, light] = useState(false)
  const [tried, tryIt] = useState([])
  useGoal(tried.length === 2, goal)
  useEffect(() => {
    if (!fire) return
    const t = setTimeout(() => light(false), 1300)
    return () => clearTimeout(t)
  }, [fire])
  const showFire = play ? fire : frame === 'burn' || frame === 'expand' || frame === 'seal'
  const top = play ? sealed : true
  const drop = showFire && (play || frame === 'seal') ? (top ? 58 : 12) : 0
  return (
    <div className="ls-scene">
      <Art label="One cylinder with a piston. Fire above the piston pushes it down when the top is sealed">
        <rect x="120" y="40" width="12" height="180" fill="url(#ls-metal)" />
        <rect x="268" y="40" width="12" height="180" fill="url(#ls-metal)" />
        {top ? (
          <rect x="114" y="28" width="172" height="16" rx="4" fill="url(#ls-metal)" />
        ) : (
          <>
            <rect x="114" y="28" width="40" height="16" rx="4" fill="url(#ls-metal)" />
            <rect x="246" y="28" width="40" height="16" rx="4" fill="url(#ls-metal)" />
          </>
        )}
        <g style={{ transform: 'translateY(' + drop + 'px)', transition: 'transform .45s cubic-bezier(.2,.9,.3,1)' }}>
          <rect x="134" y="118" width="132" height="54" rx="6" fill={frame === 'parts' && !play ? gold : '#9fb3c4'} stroke="#e1ebf2" strokeWidth="3" />
          <path d="M134 132 H266 M134 142 H266" stroke="#5c7186" strokeWidth="3" />
          <text x="200" y="164" textAnchor="middle" fontSize="13" fill={dark} fontWeight="800">
            PISTON
          </text>
        </g>
        {showFire && (
          <g className="ls-fire">
            <ellipse cx="200" cy={80 + drop / 2} rx="58" ry={28 + drop / 3} fill="url(#ls-fire)" />
            {(frame === 'expand' || play) &&
              [-1, 1].map((s) => (
                <path key={s} d={'M200 ' + (80 + drop / 2) + ' l' + s * 46 + ' 0'} stroke={gold} strokeWidth="4" />
              ))}
          </g>
        )}
        {showFire && play && !top && (
          <g className="ls-steam">
            <path d="M200 40 q-10 -14 0 -26" stroke="#ffc38a" strokeWidth="6" fill="none" />
            <path d="M186 42 q-12 -12 -4 -28" stroke="#ffc38a" strokeWidth="5" fill="none" />
          </g>
        )}
        <text x="60" y="140" textAnchor="middle" fontSize="12" fill="#cfe2f3" fontWeight="700">
          CYLINDER
        </text>
        <path d="M84 136 H118" stroke="#cfe2f3" strokeWidth="2" />
      </Art>
      {play && (
        <div className="ls-controls">
          <button aria-pressed={!sealed} disabled={fire} onClick={() => seal(!sealed)}>
            {sealed ? 'Top sealed · tap to open' : 'Top open · tap to seal'}
          </button>
          <button
            disabled={fire}
            onClick={() => {
              light(true)
              const k = sealed ? 'sealed' : 'open'
              note(k)
              if (!tried.includes(k)) tryIt([...tried, k])
            }}
          >
            Light the fire
          </button>
        </div>
      )}
    </div>
  )
}

function Linkage({ angle, highlight }) {
  // Crank centre (200,200), throw 34, rod 92. 0° = piston at the top.
  const t = (angle * Math.PI) / 180
  const px = 200 + 34 * Math.sin(t),
    py = 200 - 34 * Math.cos(t)
  const pistonY = py - Math.sqrt(92 ** 2 - (px - 200) ** 2)
  return (
    <>
      <rect x="146" y="20" width="10" height="150" fill="url(#ls-metal)" />
      <rect x="244" y="20" width="10" height="150" fill="url(#ls-metal)" />
      <rect x="158" y={pistonY - 30} width="84" height="40" rx="5" fill={highlight === 'piston' ? gold : '#9fb3c4'} stroke="#e1ebf2" strokeWidth="3" />
      <path d={'M200 ' + pistonY + ' L' + px + ' ' + py} stroke={highlight === 'rod' ? gold : '#c6d4df'} strokeWidth="10" strokeLinecap="round" />
      <circle cx="200" cy="200" r="40" fill="#1a2d42" stroke="#3f5a74" strokeWidth="3" />
      <path d={'M200 200 L' + px + ' ' + py} stroke={highlight === 'offset' ? gold : '#8ea4b8'} strokeWidth="16" strokeLinecap="round" />
      <circle cx="200" cy="200" r="8" fill="#dde8f0" />
      <circle cx={px} cy={py} r="6" fill={gold} />
    </>
  )
}
function Crank({ frame, play, note, goal }) {
  const [angle, turn] = useState(0)
  const [bottom, reach] = useState(false)
  const [done, finish] = useState(false)
  useGoal(done, goal)
  function move(a) {
    turn(a)
    if (a >= 170 && a <= 190 && !bottom) {
      reach(true)
      note('bottom')
    }
    if (a === 360 && bottom && !done) {
      finish(true)
      note('top')
    }
  }
  const shown = play ? angle : frame === 'once' ? 180 : frame === 'offset' ? 90 : 40
  return (
    <div className="ls-scene">
      <Art label={'Piston, connecting rod and crankshaft at ' + shown + ' degrees'}>
        <Linkage angle={shown} highlight={play ? '' : frame === 'rod' ? 'rod' : frame === 'offset' ? 'offset' : ''} />
        {(frame === 'pedal' || frame === 'offset') && !play && (
          <g transform="translate(330 150)">
            <circle r="26" fill="none" stroke={steel} strokeWidth="4" />
            <path d="M0 0 L20 -18" stroke={gold} strokeWidth="7" strokeLinecap="round" />
            <rect x="14" y="-24" width="20" height="8" rx="2" fill={gold} />
            <text y="48" textAnchor="middle" fontSize="11" fill="#cfe2f3" fontWeight="700">
              Bicycle pedal
            </text>
          </g>
        )}
        <text x="60" y="230" textAnchor="middle" fontSize="12" fill="#cfe2f3" fontWeight="700">
          {Math.round(shown)}°
        </text>
      </Art>
      {play && (
        <div className="ls-controls">
          <label>
            Turn the crankshaft · {angle}°
            <input type="range" min="0" max="360" step="5" value={angle} aria-label="Turn the crankshaft" onChange={(e) => move(+e.target.value)} />
          </label>
        </div>
      )}
    </div>
  )
}

const strokeMid = { intake: 450, compression: 630, power: 90, exhaust: 270, words: 450, two: 715 }
function Strokes({ frame, play, note, goal }) {
  // The slider starts at the beginning of intake (phase 360) and runs two turns.
  const [v, set] = useState(0)
  const [seen, see] = useState([])
  useGoal(seen.length === 4, goal)
  const angle = play ? (v + 360) % 720 : strokeMid[frame] ?? 450
  const c = cycle(angle, 1)
  function move(n) {
    set(n)
    const k = cycle((n + 360) % 720, 1)
    if (!seen.includes(k.stroke)) {
      see([...seen, k.stroke])
      note(k.stroke)
    }
    if (k.spark) note('spark')
  }
  const y = 32 + (186 - c.pinY) * 1.05
  const mix = { intake: '#5fb4ff55', compression: '#7fc6ff99', power: '#ff9a4acc', exhaust: '#9aa6b255' }[c.stroke]
  const iv = c.intake * 2.2,
    ev = c.exhaust * 2.2
  return (
    <div className="ls-scene">
      <Art label={'Cylinder on the ' + c.stroke + ' stroke'}>
        <rect x="126" y="40" width="148" height={y + 10 - 40} fill={mix} />
        <rect x="114" y="40" width="12" height="190" fill="url(#ls-metal)" />
        <rect x="274" y="40" width="12" height="190" fill="url(#ls-metal)" />
        <rect x="114" y="22" width="172" height="18" rx="4" fill="url(#ls-metal)" />
        {/* valves: intake left, exhaust right */}
        <g>
          <path d={'M156 ' + (4 + iv) + ' V' + (34 + iv)} stroke="#cfdde8" strokeWidth="5" />
          <path d={'M140 ' + (38 + iv) + ' H172'} stroke={c.intake > 0.5 ? green : '#cfdde8'} strokeWidth="7" strokeLinecap="round" />
          <path d={'M244 ' + (4 + ev) + ' V' + (34 + ev)} stroke="#cfdde8" strokeWidth="5" />
          <path d={'M228 ' + (38 + ev) + ' H260'} stroke={c.exhaust > 0.5 ? red : '#cfdde8'} strokeWidth="7" strokeLinecap="round" />
        </g>
        <text x="156" y="14" textAnchor="middle" fontSize="11" fill={green} fontWeight="800">
          INTAKE
        </text>
        <text x="244" y="14" textAnchor="middle" fontSize="11" fill={red} fontWeight="800">
          EXHAUST
        </text>
        {c.spark && <circle cx="200" cy="48" r="12" fill="url(#ls-fire)" />}
        <path d="M200 26 V40" stroke={gold} strokeWidth="5" />
        <rect x="128" y={y} width="144" height="40" rx="5" fill="#9fb3c4" stroke="#e1ebf2" strokeWidth="3" />
        <text x="345" y="110" textAnchor="middle" fontSize="18" fill={gold} fontWeight="900">
          {c.stroke.toUpperCase()}
        </text>
        <text x="345" y="134" textAnchor="middle" fontSize="12" fill="#cfe2f3" fontWeight="700">
          {play ? 'Turn ' + (Math.floor(v / 360) + (v === 720 ? 0 : 1)) + ' of 2' : frame === 'two' ? '2 turns' : ''}
        </text>
        {play && (
          <g transform="translate(320 160)">
            {['intake', 'compression', 'power', 'exhaust'].map((k, i) => (
              <g key={k} transform={'translate(0 ' + i * 18 + ')'}>
                <circle r="5" fill={seen.includes(k) ? green : '#2b4560'} />
                <text x="10" y="4" fontSize="11" fill="#cfe2f3">
                  {k}
                </text>
              </g>
            ))}
          </g>
        )}
      </Art>
      {play && (
        <div className="ls-controls">
          <label>
            Crankshaft · {v}°
            <input type="range" min="0" max="720" step="10" value={v} aria-label="Crankshaft angle" onChange={(e) => move(+e.target.value)} />
          </label>
        </div>
      )}
    </div>
  )
}

const needs = [
  ['air', 'Air', 'noAir'],
  ['fuel', 'Fuel', 'noFuel'],
  ['spark', 'Spark', 'noSpark'],
  ['compression', 'Compression', 'noCompression'],
]
function Needs({ frame, play, note, goal }) {
  const [on, set] = useState({ air: true, fuel: true, spark: true, compression: true })
  const [result, show] = useState('')
  const [tried, tryIt] = useState([])
  useGoal(tried.length === 4, goal)
  function start() {
    const off = needs.filter(([k]) => !on[k])
    const r = off.length ? off[0][2] : 'ok'
    show(r)
    note(r)
    if (off.length === 1 && !tried.includes(r)) tryIt([...tried, r])
  }
  const status = {
    ok: ['RUNNING', green],
    noAir: ['COUGH… STALLED', red],
    noFuel: ['CRANKING · NO FIRE', red],
    noSpark: ['CRANKING · NO FIRE', red],
    noCompression: ['WEAK AND SHAKY', gold],
  }[result]
  const hi = (k) => play || !frame || frame === k || frame === 'rule'
  return (
    <div className="ls-scene">
      <Art label="The four needs of an engine: air, fuel, spark and compression">
        <rect x="140" y="90" width="120" height="96" rx="10" fill="#5d7389" stroke="#cfdde8" strokeWidth="3" className={result === 'noCompression' || result === 'ok' ? 'ls-shake' : ''} />
        <text x="200" y="144" textAnchor="middle" fontSize="14" fill={dark} fontWeight="900">
          ENGINE
        </text>
        {needs.map(([k, name], i) => {
          const [x, y] = [
            [70, 64],
            [330, 64],
            [70, 206],
            [330, 206],
          ][i]
          const present = play ? on[k] : true
          return (
            <g key={k} style={lit(hi(k))}>
              <path d={'M' + x + ' ' + y + ' L' + (x < 200 ? 140 : 260) + ' ' + (y < 138 ? 104 : 172)} stroke={present ? gold : '#2b4560'} strokeWidth="4" strokeDasharray={present ? '' : '6 6'} />
              <circle cx={x} cy={y} r="36" fill={present ? '#17324f' : '#2a1a1a'} stroke={present ? gold : red} strokeWidth="4" />
              <text x={x} y={y + 4} textAnchor="middle" fontSize={name.length > 6 ? 10 : 12} fill={present ? '#fff' : red} fontWeight="800">
                {name}
              </text>
            </g>
          )
        })}
        {play && status && (
          <text x="200" y="76" textAnchor="middle" fontSize="13" fill={status[1]} fontWeight="900">
            {status[0]}
          </text>
        )}
      </Art>
      {play && (
        <div className="ls-controls ls-grid">
          {needs.map(([k, name]) => (
            <button key={k} aria-pressed={on[k]} onClick={() => set({ ...on, [k]: !on[k] })}>
              {name} {on[k] ? 'on' : 'off'}
            </button>
          ))}
          <button className="ls-go" onClick={start}>
            Start the engine
          </button>
        </div>
      )}
    </div>
  )
}

function Filters({ frame, play, note, goal }) {
  const [clog, set] = useState({ engine: false, cabin: false })
  const [tried, tryIt] = useState([])
  useGoal(tried.length === 2, goal)
  function toggle(k) {
    const next = { ...clog, [k]: !clog[k] }
    set(next)
    if (next[k]) {
      note(k + 'Clogged')
      if (!tried.includes(k)) tryIt([...tried, k])
    }
  }
  const view = play ? clog : { engine: frame === 'clog', cabin: frame === 'clog' }
  const hi = (k) => play || !frame || frame === k || frame === 'apart' || frame === 'clog'
  const flow = (blocked) => ({ strokeDasharray: blocked ? '3 10' : '10 6', opacity: blocked ? 0.4 : 1 })
  return (
    <div className="ls-scene">
      <Art label="Two separate air paths: one through the engine air filter to the engine, one through the cabin filter to the vents">
        <text x="30" y="40" fontSize="12" fill="#cfe2f3" fontWeight="700">
          Outside air
        </text>
        <g style={lit(hi('engine'))}>
          <path className="ls-flow" d="M40 70 H150 M190 70 H300" stroke={blue} strokeWidth="6" style={flow(view.engine)} />
          <rect x="150" y="52" width="40" height="36" rx="4" fill={view.engine ? '#5a4a36' : '#e8eef2'} stroke="#9bb0c2" strokeWidth="3" />
          <text x="170" y="106" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            Engine air filter
          </text>
          <rect x="300" y="44" width="76" height="52" rx="8" fill="#5d7389" />
          <text x="338" y="75" textAnchor="middle" fontSize="12" fill={dark} fontWeight="900">
            {play && clog.engine ? 'WEAK' : 'ENGINE'}
          </text>
        </g>
        {(frame === 'apart' || play) && <path d="M24 130 H380" stroke="#45698e" strokeWidth="2" strokeDasharray="4 6" />}
        <g style={lit(hi('cabin'))}>
          <path className="ls-flow" d="M40 180 H150 M190 180 H290" stroke={green} strokeWidth="6" style={flow(view.cabin)} />
          <rect x="150" y="162" width="40" height="36" rx="4" fill={view.cabin ? '#5a4a36' : '#e8eef2'} stroke="#9bb0c2" strokeWidth="3" />
          <text x="170" y="216" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            Cabin filter
          </text>
          <path d="M290 166 l14 14 l-14 14" fill="none" stroke={green} strokeWidth="4" />
          {[322, 352].map((x) => (
            <g key={x}>
              <circle cx={x} cy="168" r="9" fill="#cfdde8" />
              <rect x={x - 11} y="180" width="22" height="26" rx="8" fill="#cfdde8" />
            </g>
          ))}
          <text x="338" y="226" textAnchor="middle" fontSize="11" fill="#e4f0fa" fontWeight="700">
            {play && clog.cabin ? 'Weak vents · musty' : 'People inside'}
          </text>
        </g>
      </Art>
      {play && (
        <div className="ls-controls">
          <button aria-pressed={clog.engine} onClick={() => toggle('engine')}>
            {clog.engine ? 'Clean the engine air filter' : 'Clog the engine air filter'}
          </button>
          <button aria-pressed={clog.cabin} onClick={() => toggle('cabin')}>
            {clog.cabin ? 'Clean the cabin filter' : 'Clog the cabin filter'}
          </button>
        </div>
      )}
    </div>
  )
}

// ── 3D cutaway versions (cutaway.js). The flat drawings above stay as the
// fallback when a device has no WebGL. Controls and their labels match.
let glOK
function hasGL() {
  if (glOK === undefined) {
    try {
      const c = document.createElement('canvas')
      glOK = Boolean(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      glOK = false
    }
  }
  return glOK
}
function withCutaway(Flat, Deep) {
  return function Scene(props) {
    const [gl, setGL] = useState(hasGL)
    return gl ? <Deep {...props} fail={() => setGL(false)} /> : <Flat {...props} />
  }
}
// Hosts the three.js view. `init` is applied once when it is created, `apply`
// after every render (it sets view, labels, highlights; never fights a tween).
const loaders = {
  cutaway: () => import('./cutaway.js').then((m) => m.createCutaway),
  car: () => import('./carscene.js').then((m) => m.createCarScene),
}
function Cutaway3D({ label, cutRef, init, apply, fail, onReady, children, kind = 'cutaway', ...handlers }) {
  const host = useRef(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let cut,
      dead = false
    loaders[kind]()
      .then((create) => {
        if (dead || !host.current) return
        cut = create(host.current, {
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        })
        if (!cut) return fail?.()
        cut.set(init || {})
        cutRef.current = cut
        setReady(true)
        onReady?.()
      })
      .catch(() => fail?.())
    return () => {
      dead = true
      cut?.dispose()
      cutRef.current = null
    }
    // Created once per mounted scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (ready && cutRef.current) apply(cutRef.current)
  })
  return (
    <div className="ls3" role="img" aria-label={label} data-ready={ready || undefined} {...handlers}>
      {/* three.js owns this node's children; React never renders into it. */}
      <div className="ls3-stage" ref={host} />
      {children}
    </div>
  )
}

function Cylinder3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [sealed, seal] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tried, tryIt] = useState([])
  useGoal(tried.length === 2, goal)
  const looping = !play && (frame === 'burn' || frame === 'expand' || frame === 'seal')
  useEffect(() => {
    if (!looping) return
    const go = () => cut.current?.fire(true)
    const first = setTimeout(go, 350)
    const t = setInterval(go, 2700)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [looping, frame])
  function light() {
    const k = sealed ? 'sealed' : 'open'
    setBusy(true)
    note(k)
    if (!tried.includes(k)) tryIt([...tried, k])
    if (cut.current) cut.current.fire(sealed, () => setBusy(false))
    else setTimeout(() => setBusy(false), 1300)
  }
  return (
    <div className="ls-scene">
      <Cutaway3D
        label="Cutaway of one cylinder: piston, valves and spark plug. Burning gas pushes the piston down when the top is sealed"
        cutRef={cut}
        fail={fail}
        init={{ phase: 700, view: 'top' }}
        apply={(c) =>
          c.set({
            view: play && !sealed ? 'open' : 'top',
            gas: true,
            rpm: 0,
            headOff: play && !sealed,
            arrows: play || frame !== 'parts',
            labels: frame === 'parts' && !play ? ['cylinder', 'piston'] : ['piston', 'plug'],
            highlight: frame === 'parts' && !play ? ['piston', 'cylinder'] : [],
          })
        }
      >
        {play && <span className="ls3-badge">{sealed ? 'Top sealed' : 'Top open'}</span>}
      </Cutaway3D>
      {play && (
        <div className="ls-controls">
          <button aria-pressed={!sealed} disabled={busy} onClick={() => seal(!sealed)}>
            {sealed ? 'Top sealed · tap to open' : 'Top open · tap to seal'}
          </button>
          <button className="ls-go" disabled={busy} onClick={light}>
            Light the fire
          </button>
        </div>
      )}
    </div>
  )
}

function Crank3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const drag = useRef(null)
  const [angle, turn] = useState(0)
  const [bottom, reach] = useState(false)
  const [done, finish] = useState(false)
  useGoal(done, goal)
  function move(a) {
    turn(a)
    if (a >= 170 && a <= 190 && !bottom) {
      reach(true)
      note('bottom')
    }
    if (a === 360 && bottom && !done) {
      finish(true)
      note('top')
    }
  }
  // Drag the piston: pushing it down (first half) or letting it rise (second
  // half) turns the crank forward, like pushing a pedal round.
  const handlers = play
    ? {
        onPointerDown: (e) => {
          drag.current = { y: e.clientY, a: angle }
          e.currentTarget.setPointerCapture?.(e.pointerId)
        },
        onPointerMove: (e) => {
          const d = drag.current
          if (!d) return
          const dy = e.clientY - d.y
          d.y = e.clientY
          d.a = Math.min(360, Math.max(0, d.a + (d.a < 180 ? dy : -dy) * 1.6))
          const a = Math.round(d.a / 5) * 5
          if (a !== angle) move(a)
        },
        onPointerUp: () => (drag.current = null),
        onPointerCancel: () => (drag.current = null),
      }
    : {}
  const auto = !play && (frame === 'once' || frame === 'pedal')
  return (
    <div className="ls-scene">
      <Cutaway3D
        label={'Piston, connecting rod and crankshaft' + (play ? ' at ' + angle + ' degrees' : '')}
        cutRef={cut}
        fail={fail}
        init={{ phase: 40, gas: false, view: 'engine' }}
        apply={(c) =>
          c.set({
            view: 'engine',
            gas: false,
            arrows: 'always',
            trails: play || frame === 'offset' || frame === 'once',
            rpm: auto ? 14 : 0,
            ...(auto ? {} : { phase: play ? angle : frame === 'offset' ? 90 : 40 }),
            labels: ['piston', 'rod', 'crank'],
            highlight: play ? [] : frame === 'rod' ? ['rod'] : frame === 'offset' ? ['crank'] : [],
          })
        }
        {...handlers}
      >
        {play && <span className="ls3-badge">{angle}° · drag the piston</span>}
      </Cutaway3D>
      {play && (
        <div className="ls-controls">
          <label>
            Turn the crankshaft · {angle}°
            <input type="range" min="0" max="360" step="5" value={angle} aria-label="Turn the crankshaft" onChange={(e) => move(+e.target.value)} />
          </label>
        </div>
      )}
    </div>
  )
}

function Strokes3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [v, set] = useState(0)
  const [seen, see] = useState([])
  useGoal(seen.length === 4, goal)
  const auto = !play && (frame === 'words' || frame === 'two')
  const angle = play ? (v + 360) % 720 : strokeMid[frame] ?? 450
  const c = cycle(angle, 1)
  function move(n) {
    set(n)
    const k = cycle((n + 360) % 720, 1)
    if (!seen.includes(k.stroke)) {
      see([...seen, k.stroke])
      note(k.stroke)
    }
    if (k.spark) note('spark')
  }
  const order = ['intake', 'compression', 'power', 'exhaust']
  return (
    <div className="ls-scene">
      <Cutaway3D
        label={'Cylinder cutaway on the ' + c.stroke + ' stroke'}
        cutRef={cut}
        fail={fail}
        init={{ phase: angle, view: 'top' }}
        apply={(k) =>
          k.set({
            view: 'top',
            gas: true,
            arrows: true,
            rpm: auto ? 16 : 0,
            ...(auto ? {} : { phase: angle }),
            labels: frame === 'words' && !play ? ['intake', 'exhaust', 'piston'] : ['intake', 'exhaust', 'plug'],
            highlight: !play && frame === 'words' ? ['valves'] : [],
          })
        }
      >
        {!auto && <span className="ls3-badge ls3-big">{c.stroke}</span>}
        {play && (
          <span className="ls3-steps">
            Turn {Math.floor(v / 360) + (v === 720 ? 0 : 1)} of 2
            {order.map((k) => (
              <i key={k} data-on={seen.includes(k) || undefined}>
                {k}
              </i>
            ))}
          </span>
        )}
        {!play && frame === 'two' && <span className="ls3-badge">2 turns = 4 strokes</span>}
      </Cutaway3D>
      {play && (
        <div className="ls-controls">
          <label>
            Crankshaft · {v}°
            <input type="range" min="0" max="720" step="10" value={v} aria-label="Crankshaft angle" onChange={(e) => move(+e.target.value)} />
          </label>
        </div>
      )}
    </div>
  )
}

function Needs3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [on, set] = useState({ air: true, fuel: true, spark: true, compression: true })
  const [result, show] = useState('')
  const [tried, tryIt] = useState([])
  const [running, run] = useState(false)
  useGoal(tried.length === 4, goal)
  useEffect(() => {
    if (!running || result === 'ok' || result === 'noCompression') return
    const t = setTimeout(() => run(false), 3200)
    return () => clearTimeout(t)
  }, [running, result])
  function start() {
    const off = needs.filter(([k]) => !on[k])
    const r = off.length ? off[0][2] : 'ok'
    show(r)
    note(r)
    run(true)
    if (off.length === 1 && !tried.includes(r)) tryIt([...tried, r])
  }
  const status = {
    ok: 'Running smooth',
    noAir: 'No air · no fire',
    noFuel: 'No fuel · no fire',
    noSpark: 'No spark · no fire',
    noCompression: 'Weak and shaky',
  }[result]
  const focus = { air: ['intake'], fuel: ['injector'], spark: ['plug'], compression: ['piston'] }
  const firing = result === 'ok' || result === 'noCompression'
  return (
    <div className="ls-scene">
      <Cutaway3D
        label="Cylinder cutaway showing air, fuel, spark and compression"
        cutRef={cut}
        fail={fail}
        init={{ phase: 360, view: 'top' }}
        apply={(c) =>
          c.set({
            view: 'top',
            gas: true,
            arrows: true,
            needs: play ? (running ? on : { air: true, fuel: true, spark: true, compression: true }) : { air: true, fuel: true, spark: true, compression: true },
            rpm: play ? (running ? (firing ? 150 : 60) : 0) : frame === 'rule' ? 120 : 12,
            labels: play ? ['intake', 'injector', 'plug'] : focus[frame] || ['intake', 'injector', 'plug', 'piston'],
            highlight: !play && frame === 'spark' ? ['plug'] : !play && frame === 'compression' ? ['piston'] : [],
          })
        }
      >
        {play && result && (
          <span className="ls3-badge" data-tone={result === 'ok' ? 'good' : result === 'noCompression' ? 'warn' : 'bad'}>
            {running || firing ? status : status + ' · stalled'}
          </span>
        )}
      </Cutaway3D>
      {play && (
        <div className="ls-controls ls-grid">
          {needs.map(([k, name]) => (
            <button key={k} aria-pressed={on[k]} onClick={() => set({ ...on, [k]: !on[k] })}>
              {name} {on[k] ? 'on' : 'off'}
            </button>
          ))}
          <button className="ls-go" onClick={start}>
            Start the engine
          </button>
        </div>
      )}
    </div>
  )
}

// ── See-through car scenes (carscene.js) ────────────────────────────────
const carLook = {
  engine: { view: 'engine', focus: ['engine'], labels: ['engine'], engineSpin: 0.45, rumble: true },
  drive: { view: 'drive', focus: ['drive'], labels: ['drive', 'axle'], engineSpin: 0.5, wheel: 0.5, power: true },
  brakes: { view: 'brakes', focus: ['brakes'], labels: ['brakes'], wheel: 0.7 },
  steer: { view: 'steer', focus: ['steer'], labels: ['steer'], steerWave: true },
  battery: { view: 'battery', focus: ['battery'], labels: ['battery'], current: true, lights: true },
}
const carRest = {
  view: 'car', focus: [], labels: [], engineSpin: 0, wheel: 0, power: false, rumble: false, brake: false,
  steerWave: false, current: false, lights: false, clutch: false, hood: true, hoodOpen: false, heat: 0,
  pressure: false, fan: false, capOpen: false, air: false, xray: [], insets: {}, clog: { engine: false, cabin: false },
}

function Car3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [seen, see] = useState([])
  const [active, set] = useState('')
  const [braking, brake] = useState(false)
  const [glass, toGlass] = useState(false)
  const [loaded, load] = useState(false)
  useGoal(seen.length === zones.length, () => {
    note('team')
    goal()
  })
  const pick = (id) => {
    set(id)
    note(id)
    if (!seen.includes(id)) see([...seen, id])
  }
  const on = play ? active : frame
  // The brakes frame repeats: wheels spin, the pads squeeze, they stop.
  useEffect(() => {
    if (on !== 'brakes') return
    const t = setInterval(() => brake((b) => !b), 1800)
    return () => {
      clearInterval(t)
      brake(false)
    }
  }, [on])
  // The hook opens on the painted car, then the body turns to glass.
  useEffect(() => {
    if (play || frame || !loaded) return
    const t = setTimeout(() => toGlass(true), 1400)
    return () => clearTimeout(t)
  }, [play, frame, loaded])
  const look = carLook[on]
  return (
    <div className="ls-scene">
      <Cutaway3D
        kind="car"
        label="See-through car with its five main systems in colour: engine, drivetrain, brakes, steering and battery"
        cutRef={cut}
        fail={fail}
        onReady={() => load(true)}
        init={{ ...carRest, solid: !play && !frame ? 1 : 0 }}
        apply={(c) => {
          c.set(
            look
              ? { ...carRest, ...look, brake: on === 'brakes' && braking, solid: 0, insets: { top: on === 'brakes' ? 36 : 4 } }
              : {
                  ...carRest,
                  labels: frame === 'team' || play ? ['engine', 'drive', 'brakes', 'steer', 'battery'] : [],
                  power: frame === 'team',
                  engineSpin: frame === 'team' ? 0.4 : 0,
                  wheel: frame === 'team' ? 0.4 : 0,
                  solid: !play && !frame && !glass ? 1 : 0,
                },
          )
        }}
      >
        {on === 'brakes' && <span className="ls3-badge" data-tone={braking ? 'bad' : undefined}>{braking ? 'Brakes squeezing' : 'Rolling'}</span>}
      </Cutaway3D>
      {play && (
        <div className="ls-controls ls-grid">
          {zones.map(([id, name]) => (
            <button key={id} aria-pressed={active === id} onClick={() => pick(id)}>
              {seen.includes(id) ? '✓ ' : ''}
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Flow3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [gas, press] = useState(0)
  const [clutch, hold] = useState(false)
  const [done, finish] = useState(false)
  const seen = useRef('')
  useGoal(done, goal)
  const preset = {
    gas: [0.85, false, false],
    clutch: [0.6, true, false],
    gearbox: [0.5, false, false],
    axle: [0.6, false, false],
    slip: [0.9, false, true],
  }[frame] || [0.3, false, false]
  const [g, c, slip] = play ? [gas / 100, clutch, false] : preset
  const engine = play && gas === 0 ? 0.12 : 0.15 + g * 0.85
  const wheel = c ? 0 : slip ? engine * 0.3 : play && gas === 0 ? 0 : engine * 0.9
  function update(nextGas, nextClutch) {
    press(nextGas)
    hold(nextClutch)
    const key = nextClutch ? (nextGas >= 50 ? 'released' : '') : nextGas >= 50 ? 'connected' : ''
    if (key && key !== seen.current) {
      seen.current = key
      note(key)
      if (key === 'released') finish(true)
    }
  }
  const labels =
    {
      gas: ['engine'],
      clutch: ['clutch'],
      gearbox: ['gearbox'],
      axle: ['axle', 'wheel'],
      slip: ['clutch', 'wheel'],
    }[frame] || ['engine', 'clutch', 'gearbox', 'axle', 'wheel']
  const focus = { gas: ['engine'], clutch: ['drive'], gearbox: ['drive'], axle: ['drive'], slip: ['engine', 'drive'] }[frame] || ['engine', 'drive']
  return (
    <div className="ls-scene">
      <Cutaway3D
        kind="car"
        label="Power path inside the car: engine, clutch, gearbox, axle and wheel, with gold arrows showing the spin travelling to the wheel"
        cutRef={cut}
        fail={fail}
        init={{ ...carRest, view: 'drive' }}
        apply={(cs) =>
          cs.set({
            ...carRest,
            view: (frame === 'clutch' || frame === 'slip') && !play ? 'clutch' : 'drive',
            focus: play ? ['engine', 'drive'] : focus,
            labels: play ? ['engine', 'clutch', 'gearbox', 'axle', 'wheel'] : labels,
            engineSpin: engine,
            wheel,
            clutch: c,
            xray: play || frame === 'clutch' || frame === 'slip' ? ['gearbox'] : [],
            power: true,
            rumble: engine > 0.6,
            insets: { top: slip || (play && clutch) ? 36 : 4, bottom: 56 },
          })
        }
      >
        <div className="ls3-meters">
          <span>
            Engine speed <b style={{ '--v': Math.round(engine * 100) + '%' }} />
          </span>
          <span>
            Wheel speed <b style={{ '--v': Math.round(Math.min(1, wheel) * 100) + '%' }} />
          </span>
        </div>
        {(slip || (play && clutch)) && (
          <span className="ls3-badge" data-tone="bad">
            {slip ? 'Clutch slipping' : 'Clutch pressed · disconnected'}
          </span>
        )}
      </Cutaway3D>
      {play && (
        <div className="ls-controls">
          <label>
            Gas pedal · {gas}%
            <input type="range" min="0" max="100" value={gas} aria-label="Gas pedal" onChange={(e) => update(+e.target.value, clutch)} />
          </label>
          <button aria-pressed={clutch} onClick={() => update(gas, !clutch)}>
            {clutch ? 'Release clutch' : 'Press clutch'}
          </button>
        </div>
      )}
    </div>
  )
}

function Bay3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [st, set] = useState({ running: true, key: true, hot: true, open: false })
  useGoal(st.open, goal)
  function act(k) {
    if (k === 'stop') {
      set({ ...st, running: false })
      note('stopped')
    } else if (k === 'key') {
      if (st.running) return note('early')
      set({ ...st, key: false })
      note('key')
    } else if (k === 'cool') {
      if (st.running || st.key) return note('early')
      set({ ...st, hot: false })
      note('cooled')
    } else if (st.hot) {
      cut.current?.burstSteam()
      note('danger')
    } else {
      set({ ...st, open: true })
      note('opened')
    }
  }
  // The cap frame repeats its warning: steam bursts out of a hot cap.
  useEffect(() => {
    if (play || frame !== 'cap') return
    const go = () => cut.current?.burstSteam()
    const first = setTimeout(go, 700)
    const t = setInterval(go, 2600)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [play, frame])
  const view = play
    ? st
    : { running: frame === 'off' || !frame, key: true, hot: frame !== 'fan' ? frame === 'cool' || frame === 'cap' || !frame : true, open: false }
  const fanOn = view.running || (!play && frame === 'fan') || (play && st.hot && !st.running)
  const camera = play ? (st.hot && !st.running && !st.key ? 'cap' : 'bay') : { fan: 'fan', cool: 'cap', cap: 'cap' }[frame] || 'bay'
  const labels = play
    ? ['fan', 'radiator', 'cap']
    : { off: ['engine', 'fan'], fan: ['fan'], cool: ['radiator', 'cap'], cap: ['cap'] }[frame] || ['engine', 'fan', 'cap']
  return (
    <div className="ls-scene">
      <Cutaway3D
        kind="car"
        label="Open engine bay with the electric fan, the radiator and its cap. Hot coolant is under pressure"
        cutRef={cut}
        fail={fail}
        init={{ ...carRest, view: 'bay', hoodOpen: true }}
        apply={(c) =>
          c.set({
            ...carRest,
            view: camera,
            hoodOpen: true,
            focus: ['engine', 'cooling'],
            labels,
            engineSpin: view.running ? 0.35 : 0,
            rumble: view.running,
            fan: fanOn,
            heat: view.hot ? 1 : 0,
            pressure: view.hot && !view.running,
            capOpen: view.open,
            xray: camera === 'fan' ? ['radiator'] : [],
            insets: { bottom: 64 },
          })
        }
      >
        <div className="ls3-chips">
          <i data-tone={view.running ? 'bad' : 'good'}>{view.running ? 'Engine running' : 'Engine off'}</i>
          <i data-tone={view.key ? 'bad' : 'good'}>{view.key ? 'Key in' : 'Key out'}</i>
          <i data-tone={view.hot ? 'bad' : 'good'}>{view.hot ? 'Coolant hot · under pressure' : 'Coolant cool'}</i>
          {fanOn && <i data-tone="bad">Fan spinning</i>}
        </div>
      </Cutaway3D>
      {play && (
        <div className="ls-controls ls-grid">
          {bayOrder.map((k) => (
            <button
              key={k}
              disabled={(k === 'stop' && !st.running) || (k === 'key' && !st.key) || (k === 'cool' && !st.hot) || st.open}
              onClick={() => act(k)}
            >
              {bayNames[k]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Filters3D({ frame, play, note, goal, fail }) {
  const cut = useRef(null)
  const [clog, set] = useState({ engine: false, cabin: false })
  const [tried, tryIt] = useState([])
  useGoal(tried.length === 2, goal)
  function toggle(k) {
    const next = { ...clog, [k]: !clog[k] }
    set(next)
    if (next[k]) {
      note(k + 'Clogged')
      if (!tried.includes(k)) tryIt([...tried, k])
    }
  }
  const shown = play ? clog : { engine: frame === 'clog', cabin: frame === 'clog' }
  const flow = { engine: { engine: 1, cabin: 0.15 }, cabin: { engine: 0.15, cabin: 1 } }[frame] || { engine: 1, cabin: 1 }
  const labels = play
    ? ['airFilter', 'cabinFilter', 'engine', 'vents']
    : { engine: ['airFilter', 'engine'], cabin: ['cabinFilter', 'vents'] }[frame] || ['airFilter', 'cabinFilter']
  const focus = play ? ['air', 'cabin', 'engine'] : { engine: ['air', 'engine'], cabin: ['cabin'] }[frame] || ['air', 'cabin']
  return (
    <div className="ls-scene">
      <Cutaway3D
        kind="car"
        label="Two separate air paths in the car: outside air through the engine air filter to the engine, and through the cabin filter to the vents"
        cutRef={cut}
        fail={fail}
        init={{ ...carRest, view: 'filters' }}
        apply={(c) =>
          c.set({
            ...carRest,
            view: 'filters',
            air: true,
            flow: play ? { engine: 1, cabin: 1 } : flow,
            clog: shown,
            focus,
            labels,
            engineSpin: 0.3,
            insets: { bottom: play && (clog.engine || clog.cabin) ? 36 : 4 },
          })
        }
      >
        {play && (clog.engine || clog.cabin) && (
          <div className="ls3-chips">
            {clog.engine && <i data-tone="bad">Engine · weak on the gas</i>}
            {clog.cabin && <i data-tone="bad">Vents · weak and musty</i>}
            {clog.engine !== clog.cabin && <i data-tone="good">{clog.engine ? 'Vents fine' : 'Engine fine'}</i>}
          </div>
        )}
      </Cutaway3D>
      {play && (
        <div className="ls-controls">
          <button aria-pressed={clog.engine} onClick={() => toggle('engine')}>
            {clog.engine ? 'Clean the engine air filter' : 'Clog the engine air filter'}
          </button>
          <button aria-pressed={clog.cabin} onClick={() => toggle('cabin')}>
            {clog.cabin ? 'Clean the cabin filter' : 'Clog the cabin filter'}
          </button>
        </div>
      )}
    </div>
  )
}

export const scenes = {
  car: withCutaway(Car, Car3D),
  flow: withCutaway(Flow, Flow3D),
  bay: withCutaway(Bay, Bay3D),
  cylinder: withCutaway(Cylinder, Cylinder3D),
  crank: withCutaway(Crank, Crank3D),
  strokes: withCutaway(Strokes, Strokes3D),
  needs: withCutaway(Needs, Needs3D),
  filters: withCutaway(Filters, Filters3D),
}
