import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import './clips.css'

// Mirrored close-ups of the two air box latches. Keep incomplete travel
// local. The service engine treats the matched pair as one tray item.
function Latch({ left, installing, done, finish, feedback }) {
  const name = left ? 'Left' : 'Right'
  const sign = left !== installing ? -1 : 1
  const drag = useRef(null)
  const [travel, move] = useState(0)
  const offset = done ? 1 : travel
  const position = sign === 1 ? offset : 1 - offset
  const Icon = done ? Check : sign === 1 ? ArrowRight : ArrowLeft
  const label = installing === done ? 'Seated' : 'Released'
  const key = sign === 1 ? 'ArrowRight' : 'ArrowLeft'
  function begin(e) {
    if (done || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX }
  }
  function track(e, release) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    const distance = sign * (e.clientX - start.x)
    if (!release) return move(Math.min(1, Math.max(0, distance / 54)))
    drag.current = null
    move(0)
    if (distance >= 44) finish()
    else
      feedback(
        distance < 0
          ? 'Follow the arrow on the clip.'
          : 'It sprang back. Drag farther until the clip clears the catch.',
      )
  }
  return (
    <div className="ag-latch">
      <div className={'ag-slide-clip' + (done ? ' latched' : '')} style={{ '--position': position }}>
        <div className="ag-hook" aria-hidden="true" />
        <div
          className="ag-grip"
          role="slider"
          tabIndex={done ? -1 : 0}
          aria-label={name + ' retaining clip'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position * 100)}
          aria-valuetext={travel ? 'Moving' : label}
          aria-disabled={done}
          aria-describedby="ag-clip-hint"
          onPointerDown={begin}
          onPointerMove={(e) => track(e, false)}
          onPointerUp={(e) => track(e, true)}
          onLostPointerCapture={() => {
            drag.current = null
            move(0)
          }}
          onKeyDown={(e) => {
            if (done || e.repeat || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            if (e.key === key || e.key === (sign === 1 ? 'End' : 'Home')) finish()
            else feedback('Follow the arrow on the clip.')
          }}
        >
          <Icon size={22} strokeWidth={3} />
        </div>
      </div>
      <span>
        {name} · {label}
      </span>
    </div>
  )
}

export default function Clips({ installing, onComplete }) {
  const [first, setFirst] = useState(null)
  const [notice, feedback] = useState('')
  function finish(side) {
    if (first === null) {
      setFirst(side)
      feedback('Click! One down. Move the other clip.')
    } else if (side !== first) {
      setFirst(null)
      feedback('')
      onComplete()
    }
  }
  return (
    <div className="ag-clips" role="group" aria-label="Air box spring clips">
      <div className="ag-clip-pair">
        {['left', 'right'].map((side) => (
          <Latch
            key={side}
            left={side === 'left'}
            installing={installing}
            done={first === side}
            finish={() => finish(side)}
            feedback={feedback}
          />
        ))}
      </div>
      <small id="ag-clip-hint" role="status">
        {notice || 'Drag the handles or press the matching arrow keys.'}
      </small>
    </div>
  )
}
