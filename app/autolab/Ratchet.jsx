'use client'
import { useId, useRef, useState } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'
import { setupRatchet, sockets, fit, limit, driveTarget, swing } from './ratchet.mjs'
import './ratchet.css'

function Socket({ metal }) {
  return (
    <svg viewBox="0 0 40 46" aria-hidden="true">
      <path d="M3 9V37Q3 44 20 44T37 37V9" fill={metal} stroke="#061521" />
      <path
        d="M3 30Q20 40 37 30M3 34Q20 44 37 34"
        fill="none"
        stroke="#172737"
        strokeOpacity=".75"
        strokeWidth="2"
      />
      <ellipse cx="20" cy="10" rx="17" ry="8" fill="#d7e0ec" stroke="#8192a7" />
      <path d="M7 10L13 5H27L33 10L27 15H13Z" fill="#122337" stroke="#718497" />
      <path d="M7 10L13 5H27L33 10L27 9H13Z" fill="#465265" />
    </svg>
  )
}

export default function Ratchet({ size, loosen, onComplete }) {
  const id = useId()
  const metal = 'url(#' + id + '-metal)'
  const [state, setState] = useState(() => setupRatchet(loosen))
  const latest = useRef(state)
  const dragging = useRef(null)
  const stage = useRef(null)
  const status = fit(state, size, loosen)
  const locked = status !== 'ready'
  const percent = Math.floor((100 * state.driven) / driveTarget)
  const right = loosen ? state.angle < limit : state.angle === -limit
  const prompt = {
    empty: 'Match the size across the flat sides of the hex.',
    small: 'Too small to seat. Try a larger socket.',
    large: 'Too loose. A smaller socket protects the corners.',
    unset: 'Socket seated. Choose a direction for this right-hand thread.',
    reversed: loosen
      ? 'That would tighten. Switch to counterclockwise.'
      : 'That would loosen. Switch to clockwise.',
    ready:
      right === loosen
        ? 'Swing the grip ' + (right ? 'right' : 'left') + ' to drive. Drag or use the arrow keys.'
        : 'Return ' + (right ? 'right' : 'left') + ' until it clicks. The fastener stays still.',
    done: loosen ? 'Released.' : 'Seated. Final torque is a separate step.',
  }[status]
  function update(next) {
    latest.current = next
    setState(next)
  }
  function move(angle) {
    const now = latest.current
    const next = swing(now, size, loosen, angle)
    if (next === now) return
    update(next)
    if (next.driven === driveTarget) onComplete()
  }
  function angleAt(event) {
    const matrix = stage.current.getScreenCTM()
    if (!matrix) return null
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const y = point.y - 46
    if (y < 15) return null
    return (Math.atan2(point.x - 113, y) * 180) / Math.PI
  }
  function begin(event) {
    if (locked || !event.isPrimary || event.button !== 0) return
    const angle = angleAt(event)
    if (angle === null || Math.abs(state.angle - angle) > 23) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragging.current = event.pointerId
  }
  function drag(event) {
    if (dragging.current !== event.pointerId) return
    const angle = angleAt(event)
    if (angle !== null) move(angle)
  }
  function key(event) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    if (event.repeat) return
    move(['ArrowRight', 'ArrowUp'].includes(event.key) ? limit : -limit)
  }
  return (
    <section className="ar-fixture" aria-label="Socket and ratchet">
      <div className="ar-work">
        <div className="ar-top">
          <span>
            {loosen ? 'Loosen' : 'Seat'} · {size} mm
          </span>
          <span>{percent}%</span>
        </div>
        <progress value={state.driven} max={driveTarget} aria-label="Drive progress" />
        <svg
          ref={stage}
          viewBox="0 0 226 205"
          role="slider"
          aria-label="Ratchet handle"
          aria-disabled={locked}
          aria-valuemin={Number(-limit)}
          aria-valuemax={limit}
          aria-valuenow={Math.round(state.angle)}
          aria-valuetext={percent + '% driven'}
          tabIndex={locked ? -1 : 0}
          onKeyDown={key}
          onPointerDown={begin}
          onPointerMove={drag}
          onPointerUp={drag}
          onLostPointerCapture={() => {
            dragging.current = null
          }}
        >
          <defs>
            <linearGradient id={id + '-metal'}>
              {['#425165', '#d8e5f6', '#fcffff', '#6e849b', '#adbdcf', '#344054'].map((c, i) => (
                <stop key={c} offset={i / 5} stopColor={c} />
              ))}
            </linearGradient>
            <linearGradient id={id + '-rubber'}>
              {['#011626', '#24629a', '#297dcd', '#1c5a90', '#072238'].map((c, i) => (
                <stop key={c} offset={i / 4} stopColor={c} />
              ))}
            </linearGradient>
          </defs>
          <g transform="translate(113 46)">
            <path
              d="M-90 124A153 153 0 0 0 90 124"
              fill="none"
              stroke="#577390"
              strokeDasharray="2 5"
              strokeWidth="5"
            />
            <path
              d="M-88 114L-98 126L-81 131M88 114L98 126L81 131"
              fill="none"
              stroke="#7496b7"
              strokeWidth="3"
            />
            <circle r="40" fill="#0e1926" stroke="#52647b" strokeWidth="3" />
            <circle r="34" fill={metal} />
            <g transform={'rotate(' + state.driven * (loosen ? -1 : 1) + ')'}>
              <path
                d="M0 -30L26 -15V15L0 30L-26 15V-15Z"
                fill="#73849a"
                stroke="#e2f0ff"
                strokeWidth="2"
              />
              <circle r="14" fill="#37485b" stroke="#a2bad3" strokeWidth="2" />
              <path d="M0 -39V-28" stroke="#ffbb32" strokeWidth="5" />
            </g>
            {state.socket === size && (
              <g transform={'rotate(' + -state.angle + ')'}>
                <path d="M-12 9L-8 93L8 93L12 9Z" fill={metal} stroke="#121925" />
                <rect
                  x="-16"
                  y="77"
                  width="32"
                  height="74"
                  rx="12"
                  fill={'url(#' + id + '-rubber)'}
                  stroke="#061b30"
                  strokeWidth="2"
                />
                {Array.from({ length: 7 }, (_, i) => (
                  <path
                    key={i}
                    d={'M-14 ' + (99 + i * 6) + 'q14 4 28 0'}
                    stroke="#062c4e"
                    strokeWidth="3"
                    fill="none"
                  />
                ))}
                <rect x="-15" y="86" width="30" height="6" rx="2" fill="#f9b339" />
                <ellipse rx="24" ry="27" fill={metal} stroke="#43566d" strokeWidth="2" />
                <circle r="18" fill="#1b2a3c" stroke="#d6e8ff" strokeWidth="2" />
                <circle r="9" fill={metal} stroke="#536a80" />
                <path d="M-8 16H8" stroke="#8c9fb8" strokeWidth="5" strokeLinecap="round" />
                <circle
                  cy="16"
                  cx={state.direction === null ? 0 : state.direction ? -7 : 7}
                  r="4"
                  fill="#ffbc43"
                />
              </g>
            )}
            {!locked && (
              <g transform={right ? '' : 'scale(-1 1)'}>
                <path
                  d="M-27 111H28L18 101M28 111L18 121"
                  fill="none"
                  stroke="#ffcd55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="5"
                />
              </g>
            )}
          </g>
        </svg>
      </div>
      <div className="ar-select">
        <div className="ar-sockets">
          {sockets(size).map((n) => (
            <button
              key={n}
              aria-label={n + ' mm socket'}
              aria-pressed={state.socket === n}
              onClick={() => update({ ...state, socket: n })}
            >
              <Socket metal={metal} />
              {n} mm
            </button>
          ))}
        </div>
        <div className="ar-drive">
          {[true, false].map((ccw) => (
            <button
              key={String(ccw)}
              aria-label={ccw ? 'Counterclockwise' : 'Clockwise'}
              aria-pressed={state.direction === ccw}
              onClick={() => update({ ...state, direction: ccw })}
            >
              {ccw ? <RotateCcw size={17} /> : <RotateCw size={17} />} {ccw ? 'CCW' : 'CW'}
            </button>
          ))}
        </div>
        <p role="status">{prompt}</p>
      </div>
    </section>
  )
}
