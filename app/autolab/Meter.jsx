import { useState } from 'react'
import { readMeter } from './meter.mjs'

const posts = { negative: [58, 32], positive: [86, 32] }
const leads = { black: [15, 86], red: [34, 86] }
export default function Meter({ voltage, onComplete }) {
  const [mode, setMode] = useState('off')
  const [attached, setAttached] = useState({})
  const [active, pick] = useState('')
  const [drag, setDrag] = useState(null)
  const [wrong, miss] = useState(false)
  const result = readMeter(mode, attached.red, attached.black, voltage)
  function connect(color, post) {
    if (!color) return
    setAttached((p) => ({ ...p, [color]: post }))
    pick('')
    miss(false)
  }
  function point(e) {
    const r = e.currentTarget.parentElement.getBoundingClientRect()
    return [(100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height]
  }
  function up(e, color) {
    const [x, y] = point(e)
    const post = Object.keys(posts).find(
      (k) => Math.abs(x - posts[k][0]) < 10 && Math.abs(y - posts[k][1]) < 16,
    )
    if (post) connect(color, post)
    setDrag(null)
  }
  return (
    <div className="kit-meter">
      <div className="kit-board">
        <div className="kit-cell">
          <b>S1 · 12 V</b>
          <span>TRAINING BATTERY</span>
        </div>
        <div className="kit-dmm">
          <output>{result.face}</output>
          {['off', 'dc', 'ac'].map((x, i) => (
            <button
              key={x}
              aria-pressed={mode === x}
              aria-label={['Off', 'DC volts', 'AC volts'][i]}
              onClick={() => {
                setMode(x)
                miss(false)
              }}
            >
              {['OFF', 'V ⎓', 'V ~'][i]}
            </button>
          ))}
          <div
            className="kit-dial"
            aria-hidden="true"
            style={{ transform: 'rotate(' + { off: -48, dc: 0, ac: 48 }[mode] + 'deg)' }}
          />
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {Object.entries(leads).map(([color, [x, y]]) => {
            const [a, b] = active === color && drag ? drag : posts[attached[color]] || [x + 5, 75]
            return (
              <path
                key={color}
                d={`M${x} ${y} C${x} 107 ${a} 102 ${a} ${b}`}
                fill="none"
                stroke={color === 'black' ? '#070b12' : '#ff5148'}
                strokeWidth="1.4"
              />
            )
          })}
        </svg>
        {Object.entries(posts).map(([post, [x, y]]) => (
          <button
            key={post}
            className={'kit-post ' + post}
            style={{ left: x + '%', top: y + '%' }}
            aria-label={post === 'positive' ? 'Positive terminal' : 'Negative terminal'}
            onClick={() => connect(active, post)}
          >
            {post === 'positive' ? '+' : '−'}
            <small>
              {Object.keys(attached)
                .filter((k) => attached[k] === post)
                .join(' + ')}
            </small>
          </button>
        ))}
        {Object.entries(leads).map(([color, [x, y]]) => (
          <button
            key={color}
            className={'kit-probe ' + color}
            style={{ left: x + '%', top: y + '%' }}
            aria-label={color === 'red' ? 'Red probe' : 'Black probe'}
            aria-pressed={active === color}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              pick(color)
              setDrag(point(e))
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) setDrag(point(e))
            }}
            onPointerCancel={() => setDrag(null)}
            onPointerUp={(e) => up(e, color)}
            onClick={(e) => {
              if (!e.detail) pick(color)
            }}
          >
            {color === 'black' ? 'COM' : 'V'}
          </button>
        ))}
      </div>
      <div role="status">{wrong ? result.correction : result.note}</div>
      {result.answer && (
        <div>
          {['Battery alone', 'Charging voltage'].map((x) => (
            <button key={x} onClick={() => (x === result.answer ? onComplete() : miss(true))}>
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
