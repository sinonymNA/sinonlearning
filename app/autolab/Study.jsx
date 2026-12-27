'use client'
// Learning path lesson: hook → see → play → check → find. The rules and saved
// progress live in path.mjs; this file only presents them.
import { useCallback, useState } from 'react'
import { ChevronRight, Lightbulb, LogOut } from 'lucide-react'
import { Mechanic } from './Coach'
import { scenes } from './Scenes'
import {
  advance,
  answer,
  beats,
  closeStudy,
  locate,
  milestones,
  order,
  pathById,
  played,
  taught,
  terms,
} from './path.mjs'
import './study.css'

const labels = ['Why', 'See it', 'Try it', 'Check', 'Find it']

function Words({ ids, text }) {
  const [open, show] = useState('')
  const shown = ids.filter((t) => new RegExp('\\b' + t, 'i').test(text))
  if (!shown.length) return null
  return (
    <div className="ls-words" aria-label="New words">
      {shown.map((t) => (
        <button key={t} aria-expanded={open === t} onClick={() => show(open === t ? '' : t)}>
          {t}
        </button>
      ))}
      {open && (
        <p>
          <b>{open}:</b> {terms[open]}
        </p>
      )}
    </div>
  )
}

export default function Study({ s, refresh, select, selected, briefing, leave }) {
  const p = s.learning,
    st = p.study,
    l = pathById[st.id],
    beat = beats[st.beat]
  const [noteId, setNote] = useState('')
  const [feedback, tell] = useState('')
  const lines = taught(l)
  const Scene = scenes[l.scene]
  const step = (fn, ...args) => {
    const r = fn(p, ...args)
    refresh()
    return r
  }
  const note = useCallback((id) => setNote(id), [])
  // Reaching the goal unlocks the button. The learner reads Leo's last
  // reaction before moving on.
  const [ready, setReady] = useState(false)
  const goal = useCallback(() => setReady(true), [])
  const milestone = milestones.find((m) => m.id === l.milestone)

  if (beat === 'find' || beat === 'done') {
    const target = l.find[Math.min(st.f, l.find.length - 1)]
    if (beat === 'done')
      return (
        <div className="ls" role="dialog" aria-label="Lesson complete">
          <div className="ls-done">
            <Mechanic pose={2} />
            <b>{l.title} · complete · +50 XP</b>
            <p>What you learned:</p>
            <ul>
              {l.see.map(([id, text]) => (
                <li key={id}>{text}</li>
              ))}
            </ul>
            <button
              className="ls-next"
              onClick={() => {
                closeStudy(p)
                refresh()
                briefing()
              }}
            >
              Continue career <ChevronRight />
            </button>
          </div>
        </div>
      )
    const name = (id) => (id === target.id ? target.name : target.others.find((o) => o[0] === id)?.[1])
    const choices = [target.id, ...target.others.map((o) => o[0])]
    choices.push(...choices.splice(0, (st.f + l.id.length) % 3))
    return (
      <section className="ag-coach" aria-label="Guided lesson">
        <div className="ag-wrap">
          <div className="ag-words" aria-live="polite">
            <Mechanic pose={feedback ? 1 : 0} />
            <div>
              <b>
                Leo · FIND IT {st.f + 1} / {l.find.length}
              </b>
              <p>Now find the {target.name.toLowerCase()} on the car. Tap a name to highlight it, then check.</p>
            </div>
          </div>
          {feedback && <small role="status">{feedback}</small>}
          <div className="ag-options">
            {choices.map((id) => (
              <button key={id} aria-pressed={selected === id} onClick={() => select(id)}>
                {name(id)}
              </button>
            ))}
            <button aria-label="Hint" onClick={() => tell(target.where)}>
              <Lightbulb size={17} /> Hint
            </button>
            <button
              disabled={!choices.includes(selected)}
              onClick={() => {
                const r = step(locate, selected)
                tell(r.feedback)
              }}
            >
              {choices.includes(selected) ? 'Check · ' + name(selected) : 'Choose a part'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  const item = beat === 'check' ? l.check[st.q] : null
  const seeLine = beat === 'see' ? l.see[st.line] : null
  const text =
    beat === 'hook'
      ? l.hook
      : beat === 'see'
        ? seeLine[1]
        : beat === 'play'
          ? (noteId && lines[noteId]) || l.play.prompt
          : st.retry
            ? item.retry
            : item.prompt
  return (
    <div className="ls" role="dialog" aria-label={'Lesson · ' + l.title}>
      <header className="ls-head">
        <span>
          <small>{milestone.title}</small>
          <b>{l.title}</b>
        </span>
        <ol aria-label="Lesson steps">
          {labels.map((x, i) => (
            <li key={x} aria-current={i === st.beat ? 'step' : undefined} className={i < st.beat ? 'ls-past' : ''}>
              {x}
            </li>
          ))}
        </ol>
        <button aria-label="Leave lesson" onClick={leave}>
          <LogOut size={18} />
        </button>
      </header>
      <div className="ls-body">
        <Scene
          key={beat}
          frame={seeLine?.[0] ?? (beat === 'check' ? item.evidence[0] : '')}
          play={beat === 'play'}
          note={note}
          goal={goal}
        />
        <div className="ls-talk">
          <div className="ls-leo" aria-live="polite">
            <Mechanic pose={feedback ? 1 : beat === 'play' && noteId ? 2 : 0} />
            <div>
              <b>
                Leo ·{' '}
                {beat === 'see'
                  ? st.line + 1 + ' / ' + l.see.length
                  : beat === 'check'
                    ? 'QUESTION ' + (st.q + 1) + ' / ' + l.check.length
                    : beat === 'play'
                      ? 'YOUR TURN'
                      : l.title.toUpperCase()}
              </b>
              <p>{text}</p>
            </div>
          </div>
          {beat === 'see' && <Words ids={l.terms} text={seeLine[1]} />}
          {beat === 'play' && <small className="ls-goal">Goal · {l.play.goal}</small>}
          {feedback && beat === 'check' && (
            <p className="ls-feedback" role="status">
              {feedback}
            </p>
          )}
          <div className="ls-actions">
            {beat === 'check' ? (
              order(item, st.misses).map((i) => (
                <button
                  key={i}
                  className="ls-choice"
                  onClick={() => {
                    const r = step(answer, i)
                    tell(r.feedback)
                  }}
                >
                  {item.choices[i].text}
                </button>
              ))
            ) : (
              <button
                className="ls-next"
                disabled={beat === 'play' && !ready}
                onClick={() => {
                  setNote('')
                  setReady(false)
                  step(beat === 'play' ? played : advance)
                }}
              >
                {beat === 'hook'
                  ? 'Show me'
                  : beat === 'see' && st.line < l.see.length - 1
                    ? 'Next'
                    : beat === 'see'
                      ? 'Let me try'
                      : ready
                        ? 'I’ve got it'
                        : 'Reach the goal to continue'}
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
