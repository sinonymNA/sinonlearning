import { RollerCheck } from './ClutchTools'
import { InletCheck } from './Intake'
import { inletCases, inletReading } from './intake.mjs'
import { SeatPedal } from './BrakeTools'
import { fixture, stationaryOrders, standOrders } from './toolkit.mjs'
import { standAdvice } from './overhaul.mjs'
import Clips from './Clips'
import { useState } from 'react'
import { ChevronRight, Lightbulb } from 'lucide-react'
import { assess, startPractice, lessons, observed } from './curriculum.mjs'
import { guide, work, orders } from './service.mjs'
import { stop } from './sim.mjs'
import { mastered } from './review.mjs'

export function Mechanic({ pose = 0 }) {
  return <span aria-hidden="true" className={'ag-mentor pose' + pose} />
}
const conditions = {
  off: 'Tap Stop and wait for zero RPM.',
  bottom: 'Drag Crank to 180°.',
  intake: 'Drag Crank to 450°.',
  compression: 'Drag Crank to 650°.',
  power: 'Drag Crank to 65°.',
  exhaust: 'Drag Crank to 270°.',
  overlap: 'Drag Crank to 360°.',
  spark: 'Drag Crank to 715°.',
  injection: 'Drag Crank to 390°.',
  pressure: 'Start the engine and watch for oil pressure.',
  charging: 'Start the engine and wait for charging voltage above 13 V.',
}
export function Coach({ s, refresh, parts, select, selected, briefing }) {
  const p = s.learning,
    l = lessons[p.index],
    a = p.active
  const [step, set] = useState(a ? 'practice' : 'teach')
  const [message, tell] = useState('')
  const target = a && l.ids[a.step]
  const item = (id) => parts.find((x) => x.id === id)
  const done = step === 'result'
  const result = p.results[l.title]
  const passed = done && mastered(result)
  const ready = !target || a.step !== l.ids.length - 1 || observed(l.condition, s)
  const practice = () => {
    startPractice(p, Date.now())
    refresh()
    tell('')
    set('practice')
  }
  function handleCheck(action, value) {
    const reply = assess(s, action, value)
    if (action === 'answer') {
      set('result')
      tell('')
    } else if (action === 'hint') {
      select(target)
      tell('I’ve focused on ' + item(target).name + '. Try a clean round afterward to earn XP.')
    } else
      tell(
        reply === 'Correct selection.'
          ? 'Exactly! ' + item(value).description
          : item(value).name + ' — ' + item(value).description + ' Try a different part.',
      )
    refresh()
  }
  const choices = target
    ? [
        item(target),
        ...parts
          .filter((x) => x.id !== target && x.name !== item(target).name)
          .sort(
            (x, y) =>
              Number(y.system === item(target).system) - Number(x.system === item(target).system),
          )
          .slice(0, 2),
      ]
    : []
  if (target) choices.splice((a.step + p.index + 1) % 3, 0, choices.shift())
  const answers = [l.answer, l.wrong]
  if ((p.history.length + p.index) % 2 === 0) answers.reverse()
  const first = p.index === 0
  const prompt = first
    ? a?.step === 0
      ? 'Tap the 12 V battery below, then tap Check. It stores the energy we need to start the engine.'
      : 'Now find the starter motor. It uses battery power to turn the crankshaft.'
    : l.task + ' Pick part ' + (a?.step + 1) + ' of ' + l.ids.length + ' and tap Check.'
  return (
    <section key={step + '-' + (a?.step || 0)} className="ag-coach" aria-label="Guided lesson">
      <div className="ag-wrap">
        <div className="ag-words" aria-live="polite">
          <Mechanic
            pose={
              passed || message.startsWith('Exactly') ? 2 : done || message || (a && !target) ? 1 : 0
            }
          />
          <div>
            <b>
              Leo ·{' '}
              {done
                ? passed
                  ? 'MISSION COMPLETE'
                  : 'TRY AGAIN'
                : a
                  ? target
                    ? 'PART ' + (a.step + 1) + ' / ' + l.ids.length
                    : 'KNOWLEDGE CHECK'
                  : l.title}
            </b>
            <p>
              {done
                ? passed
                  ? 'Great work! +50 XP. ' + l.advanced
                  : (result.pass
                      ? 'You got it with some help. Try again without hints or mistakes for credit. '
                      : 'The answer is ' + l.answer + '. ') + l.intermediate
                : step === 'teach'
                  ? l.beginner
                  : step === 'explain'
                    ? l.intermediate
                    : a && target
                      ? prompt
                      : l.question}
            </p>
          </div>
        </div>
        {step === 'explain' && (
          <small>
            First we’ll find the parts. Then you’ll answer a question. Finish without hints or mistakes
            for 50 XP.
          </small>
        )}
        {message && <small>{message}</small>}
        {target && !ready && <strong>{conditions[l.condition]}</strong>}
        <div className="ag-options">
          {done ? (
            <button onClick={passed ? briefing : practice}>
              {passed ? 'Continue career' : 'Retry lesson'}
              <ChevronRight />
            </button>
          ) : !a ? (
            <button onClick={() => (step === 'teach' ? set('explain') : practice())}>
              {step === 'teach' ? 'How does it work?' : 'Try it on the car'}
              <ChevronRight />
            </button>
          ) : target ? (
            <>
              {choices.map((x) => (
                <button key={x.id} aria-pressed={x.id === selected} onClick={() => select(x.id)}>
                  {x.name}
                </button>
              ))}
              <button aria-label="Hint" onClick={() => handleCheck('hint')}>
                <Lightbulb size={17} /> Hint
              </button>
              <button
                disabled={!item(selected) || !ready}
                onClick={() => handleCheck('identify', selected)}
              >
                {item(selected) ? 'Check · ' + item(selected).name : 'Choose a part'}
              </button>
            </>
          ) : (
            answers.map((x) => (
              <button key={x} onClick={() => handleCheck('answer', x)}>
                {x}
              </button>
            ))
          )}
        </div>
      </div>
    </section>
  )
}

// Introductory work orders keep the model visible while players
// learn the same parts, tools and lockout used by the full workshop.
const operations = {
  lock: [
    'Secure vehicle',
    'First, prevent a surprise start. Secure the ignition, apply the parking brake and put on protective equipment.',
  ],
  remove: ['Remove', 'Lift the part out and put it in your parts tray.'],
  inspect: [
    'Inspect in tray',
    'Shine the flashlight through the filter. Look for debris blocking the pleats.',
  ],
  replace: [
    'Fit new part',
    'Fit the clean filter in the same direction. Check that the seal sits flat all the way around.',
  ],
  install: ['Refit original', 'Reuse the undamaged part from your tray. Make sure it seats securely.'],
  unlock: [
    'Release lockout',
    'Check that every part is back in place. Clear your tools and release the lockout.',
  ],
  verify: [
    'Verify repair',
    'Tap Start below. Let the engine run for one simulated second, then verify the repair.',
  ],
}
export function FirstService({
  brake,
  s,
  hood,
  lift,
  access,
  select,
  selected,
  refresh,
  briefing,
  setKit,
}) {
  const w = s.service
  const [report, tell] = useState(null)
  const [prepared, equip] = useState('')
  const next = guide(s, { hood, lift })
  const standJob = standOrders.includes(w.job)
  const stepKey = (n) =>
    n?.action + '-' + n?.id + (n?.action === 'bolt' ? '-' + n.operation + n.pass : '')
  const key = stepKey(next)
  // The next bolt in a pass and each further quarter turn keep the tool fitted.
  const repeat =
    standJob &&
    (next?.action === 'bolt'
      ? (w.deck?.[next.operation]?.length || 0) % 10 > 0
      : next?.action === 'quarter' && (w.sweep || 0) > 0)
  const ready = next?.id === selected && prepared === key
  const [button, explanation] = operations[next?.action] || []
  const toolTask = fixture(next)
  const raise = next?.label === 'Raise the lift'
  const lower = lift && (!next?.action || next.action === 'verify' || next.action === 'lock')
  const clips = next?.id === 'airClips' && ['remove', 'install'].includes(next.action)
  const live = ['running', 'cranking'].includes(s.status)
  const action = (choice) => {
    const r = work(s, {
      action: choice === 'uneven' ? choice : next.action,
      id: next.id,
      tool: next.tool,
      bolt: next.bolt,
      hood,
      lift,
    })
    tell(r)
    if (r.ok) {
      // A repeated stand operation on the same part needs no fresh inspection.
      if (!standJob || stepKey(guide(s, { hood, lift })) !== key) equip('')
      if (w.done) stop(s)
    }
    refresh()
    return r.ok
  }
  const stationary = stationaryOrders.includes(w.job)
  const inlet = inletCases[w.job]
  if (
    inlet &&
    !w.inletCheck &&
    !w.done &&
    !w.locked &&
    !s.removed.length &&
    next?.action === 'lock' &&
    !live
  )
    return <InletCheck order={w} refresh={refresh} />
  function guidance() {
    if (w.job === 'clutch' && next?.action === 'verify')
      return live
        ? 'Check drive and release on the guarded roller stand.'
        : 'Start in neutral for the roller check.'
    if (next?.id === 'gearbox' && next.action === 'install' && ready)
      return 'With the cover tight, remove the arbor. Align the splines and seat the housing before tightening. Never pull it in with bolts.'
    if (w.done && stationary) return 'The stationary checks passed. Review your score before moving on.'
    if (next?.action === 'seat')
      return 'Before moving the car, use the pedal fixture to bring both pad sets into contact with the discs.'
    if (next?.action === 'pressureHold')
      return 'Use the brake control below. Hold at least 1,000 kPa on the stationary S1 fixture.'
    if (stationary && next?.action === 'verify' && !live)
      return w.job === 'abs'
        ? 'The roller fixture is at 30 km/h. The replaced pickup reads ' +
            s.absSpeed +
            ' km/h. Verify the match.'
        : w.seated
          ? 'The pads are seated. Keep pressure on the pedal while verifying.'
          : 'Wheels fitted. Verify the stationary assembly with the engine off.'
    if (next?.action === 'warm' && w.job !== 'oxygen')
      return w.job === 'fan'
        ? 'Start in neutral and run the warm test to check whether the fan switches on automatically.'
        : 'Start in neutral. The warm test checks whether coolant can flow through the radiator as the thermostat opens.'
    if (next?.action === 'warm')
      return 'Start in neutral, then run the warm test. A cold oxygen sensor cannot give a useful switching signal.'
    if (inlet && w.done)
      return (
        'The engine passed. The mixture correction returned to ' +
        s.fuelTrim.toFixed(0) +
        '%. I switched the engine off.'
      )
    if (inlet && next?.action === 'lock' && !live) return inlet.reason + ' Secure the vehicle.'
    if (inlet && next?.action === 'verify' && s.status === 'running')
      return (
        'Check the repaired engine. Air ' +
        inletReading(s).mgPerRev +
        ' mg per revolution · trim +' +
        Math.round(s.fuelTrim) +
        '%. Look for trim close to zero.'
      )
    if (w.done)
      return 'The engine passed the running checks. I’ve switched it off. Let’s see how you scored.'
    if (lower) return 'Check that the area is clear. Lower the lift before you continue.'
    if (raise)
      return 'The S1 is positioned on the training lift. Real lifting requires approved support points and a stability check. Raise and lock it before working underneath.'
    if (!next.action) return 'Open the hood to reach the engine bay.'
    if (live)
      return next.action === 'verify'
        ? 'Watch the RPM settle. When the engine has run for a second, check the repair.'
        : 'Tap Stop below. Pausing the animation does not make the car safe.'
    if (next.action === 'balanced')
      return (
        'Peak readings in kPa · ' +
        Object.values(w.samples).join(' / ') +
        '. Does the lowest reach 90% of the highest?'
      )
    if (next.id && !ready)
      return (
        next.label +
        '. Tap Inspect part to see it up close. We’ll use ' +
        (next.tool === 'By hand' ? 'our hands' : next.tool.toLowerCase()) +
        '.'
      )
    if (toolTask?.id === 'connector') return 'Work the plug by hand without straining the wiring.'
    if (toolTask) {
      const caution =
        toolTask.id === 'socket' && next.id === 'terminalNeg'
          ? ' Disconnect ground first to reduce the risk of a short to the chassis.'
          : toolTask.id === 'torque' && next.id.startsWith('plug')
            ? ' Start the threads by hand. Stop if the plug binds.'
            : ''
      return 'Open the toolbox. ' + next.label + ' · ' + next.tool + '.' + caution
    }
    if (standJob && standAdvice(next)) return standAdvice(next)
    if (clips)
      return next.action === 'install'
        ? 'Slide both clips inward to clamp the lid. An uneven seal can let dirt bypass the filter.'
        : 'The lid is held by spring clips. Drag both handles outward to free the lid.'
    if (next.action === 'replace')
      return (
        {
          clutch: 'Seat the driven disc in its marked orientation. Keep grease off the friction faces.',
          battery:
            'Lower the charged battery into the tray in the original orientation. Check polarity before connecting any leads.',
          oilFilter:
            'Clean the mounting face. Oil the new seal and hand-tighten this filter to its training mark.',
          camSeal:
            'Clean both sealing surfaces. Seat the new rubber seal in the groove without twisting it.',
          injector3:
            'Fit new seals to the replacement injector and seat the retaining clip. The fixture checks alignment.',
          coil3: 'Seat the new coil boot straight down over the plug. Keep the ignition isolated.',
        }[next.id] || explanation
      )
    if (next.action === 'remove' && next.id === 'oilCap' && w.job !== 'gasket')
      return 'The drain plug and filter are secure. Clean around the cap and remove it.'
    return explanation
  }
  const prompt = guidance()
  return (
    <section className="ag-coach" aria-label="Guided service">
      <div className="ag-wrap">
        <div className="ag-words" aria-live="polite">
          <Mechanic pose={w.done ? 2 : report && !report.ok ? 1 : 0} />
          <div>
            <b>Leo · {orders[w.job][0]}</b>
            <p>{prompt}</p>
          </div>
        </div>
        {report && <small role="status">{report.message}</small>}
        <div className="ag-options">
          {w.done ? (
            <button onClick={briefing}>
              View career <ChevronRight />
            </button>
          ) : raise ? (
            <button onClick={() => access('lift')}>Raise</button>
          ) : lower ? (
            <button onClick={() => access('lift')}>Lower</button>
          ) : !next.action ? (
            <button onClick={() => access('hood')}>Open hood</button>
          ) : next.id && !ready ? (
            <button
              onClick={() => {
                select(next.id)
                equip(key)
              }}
            >
              Inspect part
            </button>
          ) : w.job === 'clutch' &&
            next.action === 'verify' &&
            s.status === 'running' &&
            s.runTime >= 1 ? (
            <RollerCheck s={s} onComplete={action} />
          ) : next.action === 'seat' ? (
            <SeatPedal onComplete={action} />
          ) : next.action === 'pressureHold' ? (
            <label>
              Brake · {Math.round(s.brakePressure)} kPa
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Brake pressure hold"
                value={Math.round(s.brake * 100)}
                onChange={(e) => brake(+e.target.value / 100)}
              />
            </label>
          ) : next.action === 'warm' ? (
            <button disabled={s.status !== 'running'} onClick={action}>
              Run warm test
            </button>
          ) : next.action === 'balanced' ? (
            <>
              <button onClick={() => action('balanced')}>Within 10%</button>
              <button onClick={() => action('uneven')}>Outside 10%</button>
            </>
          ) : toolTask && !live ? (
            <button
              onClick={() => setKit({ ...toolTask, label: next.label, repeat, apply: action })}
            >
              {toolTask.id === 'connector' ? 'Handle plug' : 'Choose tool'}
            </button>
          ) : clips && !live ? (
            <Clips key={key} installing={next.action === 'install'} onComplete={action} />
          ) : (
            <button
              disabled={
                next.action === 'verify' && !stationary ? s.status !== 'running' || s.runTime < 1 : live
              }
              onClick={action}
            >
              {button}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
