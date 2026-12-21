import { Award, CheckCircle2, Lock, Play, BookOpen, Wrench, ChevronRight } from 'lucide-react'
import { career, launch } from './career.mjs'
export default function Career({ s, refresh, changeMode, notify }) {
  const { stages, level, earned, graduated } = career(s)
  const stage = stages[level]
  const resume = s.service && !s.service.done
  const previous = s.service?.history.at(-1)
  function play() {
    const result = launch(s)
    if (result.error) return notify(result.error)
    refresh()
    changeMode(result.mode)
  }
  return (
    <div className="al-career">
      <div className="al-between">
        <span className="al-cap">S1 · Mechanic career</span>
        <b>{earned.toLocaleString('en-US')} XP</b>
      </div>
      <h2>{graduated ? 'S1 master mechanic' : stage.name}</h2>
      <small>
        {graduated
          ? 'All workshop chapters cleared'
          : 'Chapter ' +
            (level + 1) +
            ' of ' +
            stages.length +
            ' · ' +
            stage.completed +
            ' / ' +
            stage.tasks.length +
            ' missions'}
      </small>
      <progress
        max={stages.length}
        value={graduated ? stages.length : level + stage.completed / stage.tasks.length}
      />
      {graduated ? (
        <>
          <Award color="#ffbe68" size={44} />
          <p>
            You completed the S1 simulator. Keep practicing weak areas and take your skills to a
            supervised workshop.
          </p>
          <button onClick={() => changeMode('Progress')}>Review components</button>
        </>
      ) : (
        <>
          <p>{stage.brief}</p>
          <div className="al-mission">
            <small>
              {stage.next.type === 'lesson'
                ? 'Practical lesson'
                : stage.next.type === 'job'
                  ? 'Service order'
                  : 'Blind diagnosis'}{' '}
              · +{stage.next.xp || 150} XP
            </small>
            <strong>{stage.next.label}</strong>
            <button onClick={play}>
              <Play size={14} />
              {stage.next.type === 'lesson'
                ? 'Open lesson'
                : resume
                  ? 'Resume current job'
                  : stage.next.type === 'job'
                    ? 'Take work order'
                    : 'Meet customer'}
            </button>
            <small>
              {stage.next.type === 'lesson' && typeof stage.next.id === 'string'
                ? 'Watch, try it yourself, answer three questions, then find it on the car. Mistakes are explained.'
                : stage.next.type === 'lesson'
                  ? 'Find the parts and pass the question without hints or mistakes. Retry as often as needed.'
                : resume
                  ? 'Finish the open job before starting another.'
                  : 'Starts a fresh training vehicle. Earn 85 or higher with no safety errors or unrelated replacements.'}
            </small>
            {stage.next.type === 'case' && (
              <small>
                Diagnose correctly on the first submission and verify the repair in Expert mode. Each
                unique file pays once.
              </small>
            )}
          </div>
          {previous && !previous.abandoned && (
            <small>
              Last job · {previous.score}/100 · {previous.safety} safety errors · {previous.unnecessary}{' '}
              extra parts · {previous.incorrect} wrong diagnoses
            </small>
          )}
          <h3>Chapter missions</h3>
          {stage.tasks.map((task) => {
            const Icon = task.done ? CheckCircle2 : task.type === 'lesson' ? BookOpen : Wrench
            return (
              <div
                key={task.label}
                className={'al-goal ' + (task.done ? 'passed' : task === stage.next ? 'current' : '')}
              >
                <Icon size={15} />
                {task.label}
              </div>
            )
          })}
        </>
      )}
      <h3>Career path</h3>
      {stages.map((c, i) => (
        <details key={c.name}>
          <summary>
            <span>
              {graduated || i < level ? (
                <CheckCircle2 size={14} />
              ) : i === level ? (
                <ChevronRight size={14} />
              ) : (
                <Lock size={13} />
              )}
            </span>{' '}
            {i + 1}. {c.name}
          </summary>
          <p>{c.brief}</p>
          <small>{c.tasks.map((t) => t.label).join(' · ')}</small>
        </details>
      ))}
      <small>
        Free practice stays open. XP rewards verified work once. Game ranks reflect simulated performance
        only. Real repairs require supervised practice and vehicle-specific procedures.
      </small>
    </div>
  )
}
