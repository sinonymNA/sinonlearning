'use client'
import { useState, useEffect, useId, useRef } from 'react'
import { clickMs, torquePhase, torqueResult } from './torque.mjs'
import './torque.css'

const feedback = {
  ready: 'Match the setting. Hold Pull wrench until the click, then release.',
  setting: 'Check the job card. Set the wrench to the specified N·m before pulling.',
  pull: 'Keep a smooth pull on the grip…',
  click: 'Click! Release now.',
  early: 'Released before the click. Hold longer on your next pull.',
  over: 'Past the click! The fixture has reset. Release sooner next time.',
  cancel: 'Pull interrupted. Start again.',
  done: 'Correct release. Fastener secured.',
}

function Wrench({ fraction, clicked }) {
  const id = useId()
  const steel = 'url(#' + id + '-steel)'
  const grip = 'url(#' + id + '-grip)'
  const angle = -6 + fraction * 12
  return (
    <svg aria-hidden="true" viewBox="0 0 386 89" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={id + '-steel'} x2="0" y2="100%">
          <stop stopColor="#68819a" />
          <stop offset=".21" stopColor="#f3f8ff" />
          <stop offset=".5" stopColor="#b4c6dc" />
          <stop offset=".79" stopColor="#5c738c" />
          <stop offset="1" stopColor="#a5bacd" />
        </linearGradient>
        <linearGradient id={id + '-grip'} x2="0" y2="100%">
          <stop stopColor="#163e83" />
          <stop offset=".23" stopColor="#459cff" />
          <stop offset=".83" stopColor="#144690" />
          <stop offset="1" stopColor="#092754" />
        </linearGradient>
      </defs>
      <path d="M0 20h94l13 15v19L94 69H0" fill="#45586c" stroke="#75869e" />
      <circle cx="40" cy="44" r="34" fill="#101b2a" stroke="#98acc1" strokeWidth="2" />
      <g transform={'rotate(' + angle + ' 40 44)'}>
        <rect x="43" y="35" width="165" height="18" rx="4" fill={steel} />
        <path d="M59 24L87 35V53L59 64Z" fill={steel} />
        <circle cx="40" cy="44" r="27" fill={steel} />
        <circle cx="40" cy="44" r="21" fill="#1d3146" />
        <path d="M24 44l8-14h16l8 14-8 14H32Z" fill={steel} />
        <circle cx="40" cy="44" r="8" fill="#42566b" />
        <g transform={clicked ? 'rotate(1.5 115 44)' : undefined}>
          <rect x="110" y="32" width="144" height="24" rx="4" fill={steel} />
          <rect x="136" y="37" width="84" height="14" rx="2" fill="#152339" />
          {Array.from({ length: 21 }, (_, i) => (
            <path key={i} d={'M' + (140 + i * 3.8) + ' 37v' + (i % 5 ? 6 : 11)} stroke="#dde7f1" />
          ))}
          <rect x="225" y="29" width="14" height="30" rx="3" fill="#ffbd44" />
          <rect x="240" y="28" width="123" height="32" rx="7" fill={grip} />
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={'M' + (254 + i * 8) + ' 32l-6 24'} stroke="#092d60" strokeWidth="4" />
          ))}
          <rect x="358" y="31" width="14" height="26" rx="4" fill={steel} />
        </g>
      </g>
      {clicked && (
        <path
          d="M75 14l-7 8m20-3-11 7M62 8l-2 9"
          stroke="#ffcf58"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

export default function Torque({ size, target, onComplete }) {
  const [setting, setSetting] = useState('')
  const [status, show] = useState('ready')
  const [fraction, draw] = useState(0)
  const pull = useRef(null)
  const frame = useRef(null)
  const active = status === 'pull' || status === 'click'
  const done = status === 'done'
  useEffect(() => {
    const abort = () => {
      if (!pull.current) return
      cancelAnimationFrame(frame.current)
      pull.current = null
      show('cancel')
      draw(0)
    }
    window.addEventListener('blur', abort)
    document.addEventListener('visibilitychange', abort)
    return () => {
      window.removeEventListener('blur', abort)
      document.removeEventListener('visibilitychange', abort)
      cancelAnimationFrame(frame.current)
      pull.current = null
    }
  }, [])
  function begin(input) {
    if (done || pull.current) return
    if (torqueResult(setting, target, 0) === 'setting') {
      show('setting')
      return
    }
    pull.current = { input, start: performance.now() }
    show('pull')
    draw(0)
    function update() {
      if (!pull.current) return
      const elapsed = performance.now() - pull.current.start
      const phase = torquePhase(elapsed)
      if (phase === 'over') {
        show('over')
        draw(0)
        pull.current = null
        return
      }
      show(phase)
      draw(Math.min(1, elapsed / clickMs))
      frame.current = requestAnimationFrame(update)
    }
    frame.current = requestAnimationFrame(update)
  }
  function end(input, cancel = false) {
    const state = pull.current
    if (!state || state.input !== input) return
    cancelAnimationFrame(frame.current)
    pull.current = null
    const result = cancel ? 'cancel' : torqueResult(setting, target, performance.now() - state.start)
    if (result === 'click') {
      show('done')
      draw(1)
      onComplete()
      return
    }
    draw(0)
    show(result === 'pull' ? 'early' : result)
  }
  function key(e, down) {
    if (!['Enter', ' '].includes(e.key)) return
    e.preventDefault()
    if (down && !e.repeat) begin(e.key)
    if (!down) end(e.key)
  }
  return (
    <section className="al-torque" data-phase={status} aria-label="Torque wrench training">
      <div className="tq-job">
        <b>Torque wrench</b>
        <span>{size} mm socket</span>
        <strong>S1 training · {target} N·m</strong>
      </div>
      <Wrench fraction={fraction} clicked={status === 'click' || done} />
      <div className="tq-bar">
        <i style={{ width: fraction * 100 + '%' }} />
      </div>
      <div role="status">{feedback[status]}</div>
      <div className="tq-controls">
        <label>
          Set{' '}
          <input
            aria-label="Torque setting"
            inputMode="decimal"
            type="number"
            min="0"
            step="any"
            value={setting}
            disabled={active || done}
            onChange={(e) => {
              setSetting(e.target.value)
              show('ready')
            }}
          />{' '}
          N·m
        </label>
        <button
          type="button"
          aria-label="Pull wrench"
          disabled={done}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.currentTarget.setPointerCapture(e.pointerId)
            begin(e.pointerId)
          }}
          onPointerUp={(e) => end(e.pointerId)}
          onLostPointerCapture={(e) => end(e.pointerId, true)}
          onPointerCancel={(e) => end(e.pointerId, true)}
          onKeyDown={(e) => key(e, true)}
          onKeyUp={(e) => key(e, false)}
          onBlur={() => {
            if (typeof pull.current?.input === 'string') end(pull.current.input, true)
          }}
        >
          {status === 'click' ? 'Release now' : active ? 'Hold steady' : 'Pull wrench'}
        </button>
      </div>
    </section>
  )
}
