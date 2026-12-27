'use client'
import { useState, useRef, useEffect } from 'react'
import {
  ChevronRight,
  ArrowLeft,
  Wrench,
  GraduationCap,
  Layers,
  Star,
  Flag,
  CheckCircle2,
  Map,
  X,
  Lock,
  Target,
  Smartphone,
  RotateCw,
} from 'lucide-react'
import { project } from './project.mjs'
import { orders } from './service.mjs'
import { equipment, trained } from './toolkit.mjs'
import { briefing, career } from './career.mjs'
import Lab from './Lab'
import { Mechanic } from './Coach'

// A native modal keeps controls inert, even when a map is already open.
// Rotating never unmounts a lesson or reloads the WebGL renderer.
function RotationPrompt() {
  const prompt = useRef(null)
  useEffect(() => {
    const dialog = prompt.current
    const portrait = window.matchMedia('(orientation: portrait) and (max-width: 600px)')
    const sync = () => {
      if (portrait.matches && !dialog.open) dialog.showModal()
      else if (!portrait.matches && dialog.open) dialog.close()
    }
    sync()
    portrait.addEventListener('change', sync)
    return () => {
      portrait.removeEventListener('change', sync)
      dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={prompt}
      className="ag-rotate"
      aria-labelledby="ag-turn"
      aria-describedby="ag-direction"
      onCancel={(event) => event.preventDefault()}
    >
      <div>
        <span aria-hidden="true">
          <RotateCw size={100} strokeWidth={1.25} />
          <Smartphone size={54} strokeWidth={1.8} />
        </span>
        <h1 id="ag-turn">Turn your phone sideways</h1>
        <p id="ag-direction">
          AutoLab plays in landscape. If the screen stays upright, turn off rotation lock.
        </p>
      </div>
    </dialog>
  )
}

export default function Game(props) {
  return (
    <>
      {!props.direct && <RotationPrompt />}
      <GameScreen {...props} />
    </>
  )
}

function GameScreen({ owner, direct }) {
  const map = useRef(null)
  const [screen, go] = useState(direct ? 'workshop' : 'menu')
  const [record, read] = useState(null)
  const [line, say] = useState(0)
  function open() {
    let save
    try {
      save = localStorage.getItem('sinon.autolab.1.' + owner)
    } catch {}
    const s = project(save).s
    const progress = career(s)
    const task = progress.stages[progress.level]?.next
    read({
      ...progress,
      guidance: briefing(s, progress.stages[progress.level]),
      tools: Object.entries(equipment).map(([id, tool]) => ({ ...tool, earned: trained(s, id) })),
      resume:
        task && task.type !== 'lesson' && s.service && !s.service.done
          ? s.service.caseId
            ? 'Customer diagnosis'
            : orders[s.service.job]?.[0] || 'Workshop service'
          : null,
      hasLight: trained(s, 'light'),
      active:
        (s.learning?.index === task?.id && s.learning?.active) || s.learning?.study?.id === task?.id,
      study: typeof task?.id === 'string' && task.type === 'lesson',
    })
    say(progress.earned || progress.graduated || s.learning?.active ? 1 : 0)
    go('brief')
  }
  const home = () => go('menu')
  if (screen !== 'menu' && screen !== 'brief')
    return <Lab key={screen} owner={owner} entry={screen} home={home} briefing={open} />
  const stage = record?.stages[record.level]
  const mission = stage?.next
  const service = mission?.type !== 'lesson'
  const dialogue = [
    'Welcome to the garage! I’m Leo. We’ll learn one system at a time, earn tools and use them on jobs. Eventually you’ll diagnose cars on your own.',
    record?.guidance,
    record?.study
      ? 'You don’t need to know anything yet. I’ll show you each idea, you’ll try it yourself, then we’ll find it on the real car.'
      : record?.hasLight
        ? 'Even with the engine off, a fan can start unexpectedly. Find the battery and the motor that turns the engine.'
        : 'Even with the engine off, a fan can start unexpectedly. Aim your flashlight at the battery, then the air cleaner. I’ll show you where to look.',
  ][line]
  return (
    <main className={'ag ' + (screen === 'brief' ? 'ag-brief' : '')}>
      <div className="ag-art" />
      <div className="ag-bar">
        {screen === 'menu' ? (
          <span>
            <Layers size={22} /> SINON LABS
          </span>
        ) : (
          <button onClick={home}>
            <ArrowLeft size={18} /> Main menu
          </button>
        )}
        {screen === 'brief' && (
          <span>
            <Star fill="#ffc955" color="#ffc955" size={19} />
            {record.earned.toLocaleString('en-US')} XP
          </span>
        )}
      </div>
      {screen === 'menu' ? (
        <>
          <div className="ag-title">
            <h1>
              Auto<em>Lab</em>
            </h1>
            <div>Mechanic Simulator</div>
          </div>
          <div className="ag-buttons">
            <button onClick={open} aria-label="Career">
              <GraduationCap />
              <span>
                Career<small>Learn with your mentor</small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => go('free')} aria-label="Free Lab">
              <Wrench />
              <span>
                Free Lab<small>Explore at your own pace</small>
              </span>
              <ChevronRight />
            </button>
          </div>
          <a className="ag-credits" href="/autolab/credits">
            Credits & licenses
          </a>
        </>
      ) : (
        <>
          <button className="ag-map-open" onClick={() => map.current.showModal()}>
            <Map size={17} /> Career map
          </button>
          <dialog className="ag-map" ref={map} aria-label="Career map">
            <div>
              <h2>Career map</h2>
              <button aria-label="Close map" onClick={() => map.current.close()}>
                <X />
              </button>
            </div>
            <p>
              Finish a lesson without hints or mistakes for 50 XP. Score 85 or more with no safety errors
              or unnecessary replacements for 100 XP per job. A correct first diagnosis and qualifying
              Expert repair earn 150 XP per file. Each mission pays once.
            </p>
            <p className="ag-tool-count">
              Toolbox · {record.tools.filter((t) => t.earned).length} / {record.tools.length} earned
            </p>
            {record.stages.map((chapter, i) => (
              <details key={chapter.name} open={i === record.level}>
                <summary>
                  {!chapter.next ? (
                    <CheckCircle2 size={17} />
                  ) : i === record.level ? (
                    <Flag size={17} />
                  ) : (
                    <Lock size={17} />
                  )}{' '}
                  {i + 1}. {chapter.name}
                  <small>
                    {chapter.completed}/{chapter.tasks.length}
                  </small>
                </summary>
                <p>{chapter.brief}</p>
                {record.tools
                  .filter((t) => t.chapter === i + 1)
                  .map((t) => (
                    <div className={'ag-map-skill ' + (t.earned ? 'ag-earned' : '')} key={t.name}>
                      {t.earned ? <CheckCircle2 size={16} /> : <Wrench size={16} />}
                      <span>
                        <b>{t.name}</b> · {t.earned ? 'Earned' : t.lesson}
                      </span>
                    </div>
                  ))}
                {chapter.tasks.map((t) => (
                  <div
                    key={t.label}
                    aria-current={i === record.level && t === chapter.next ? 'step' : undefined}
                    className={t.done ? 'ag-earned' : ''}
                  >
                    {t.done ? <CheckCircle2 size={15} /> : <Target size={15} />}
                    {t.label}
                  </div>
                ))}
              </details>
            ))}
          </dialog>
          <div className="ag-chapter">
            <span>
              <Flag size={15} />{' '}
              {stage
                ? 'CHAPTER ' + (record.level + 1) + ' / ' + record.stages.length
                : 'CAREER COMPLETE'}
            </span>
            <h1>{stage?.name || 'S1 master mechanic'}</h1>
            {stage && (
              <div
                className="ag-track"
                role="progressbar"
                aria-label="Chapter missions completed"
                aria-valuenow={stage.completed}
                aria-valuemin={0}
                aria-valuemax={stage.tasks.length}
              >
                {stage.tasks.map((t) => (
                  <i className={t.done ? 'complete' : t === mission ? 'now' : ''} key={t.label} />
                ))}
              </div>
            )}
          </div>
          <div className="ag-conversation">
            <Mechanic pose={record.graduated ? 2 : line === 0 ? 0 : 1} />
            <div className="ag-speech" key={line}>
              <b>
                LEO <small>LEAD MECHANIC</small>
              </b>
              <p aria-live="polite">{dialogue}</p>
              {!!line && mission && (
                <strong>
                  <Target size={17} />
                  <span>{record.resume || mission.label}</span>
                  {!record.resume && <small>+{mission.xp || 150} XP</small>}
                </strong>
              )}
              <button
                onClick={() => {
                  if (!line && !record.graduated) say(1)
                  else if (line === 1 && !record.earned && !record.active && !service) say(2)
                  else go(record.graduated ? 'review' : 'guided')
                }}
              >
                {record.graduated
                  ? 'Review skills'
                  : !line
                    ? 'Next'
                    : line === 1 && !record.earned && !record.active && !service
                      ? 'Tell me more'
                      : service
                        ? record.resume
                          ? 'Resume job'
                          : mission.type === 'case'
                            ? 'Meet customer'
                            : 'Start job'
                        : record.active
                          ? 'Resume lesson'
                          : 'Start lesson'}{' '}
                <ChevronRight size={21} />
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  )
}
