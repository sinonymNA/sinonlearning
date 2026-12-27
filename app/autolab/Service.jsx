import { Mechanic } from './Coach'
import TimingStand from './TimingStand'
import { deckLayout, clampOrder, boltState } from './deck.mjs'
import { benchOrders } from './overhaul.mjs'
import { useState, useMemo } from 'react'
import {
  hintUsed,
  begin,
  cases,
  clearCodes,
  diagnose,
  guide,
  newCase,
  orders,
  parts,
  test,
  tools,
  work,
} from './service.mjs'

const options = (list) =>
  Object.entries(list).map(([id, row]) => (
    <option key={id} value={id}>
      {row[0] || row.name}
    </option>
  ))

export default function Service({
  changeMode,
  guided,
  catalog,
  s,
  selected,
  select,
  refresh,
  mode,
  hood,
  lift,
}) {
  const [order, setOrder] = useState('air')
  const [hyp, setHyp] = useState('battery')
  const [tool, setTool] = useState(tools[0])
  const [support, setLevel] = useState('Guided')
  const [hint, setHint] = useState(false)
  const [report, setReport] = useState(null)
  const w = s.service
  const level = w?.exam ? 'Expert' : support
  const suspect = cases[hyp]
  const active = w && !w.done
  const job = active && orders[w.job]
  const next = job && guide(s, { hood, lift })
  const stand = benchOrders[w?.job]
  const catalogParts = useMemo(
    () => (stand ? Object.fromEntries(catalog.map((p) => [p.id, p])) : parts),
    [stand, catalog],
  )
  const partOptions = useMemo(() => options(catalogParts), [catalogParts])
  const removed = s.removed.includes(selected)
  const run = (result) => {
    setReport(result)
    setHint(false)
    refresh()
  }
  const apply = (action, bolt) => run(work(s, { action, id: selected, tool, hood, lift, bolt }))
  const instrument = (
    <label>
      Tool
      <select aria-label="Tool" value={tool} onChange={(e) => setTool(e.target.value)}>
        {tools.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  )

  return (
    <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
      {guided && w && (
        <div className="ag-helper">
          <Mechanic pose={w.done ? 2 : w.exam ? 1 : 0} />
          <div>
            <b>LEO</b>
            <p>
              {w.done
                ? 'The repair passed verification. Tap View career to check your score.'
                : w.exam
                  ? 'You’re in charge. Check your evidence carefully before you submit.'
                  : next && level === 'Guided'
                    ? (next.id ? 'Tap Select part and tool, then use the matching action below. ' : '') +
                      next.label
                    : 'Follow the work order. Check the parts tray as you go.'}
            </p>
          </div>
        </div>
      )}
      {report && (
        <p role="status" style={{ color: report.ok ? '#82e2bb' : '#ffba6b', margin: 0 }}>
          {report.message}
        </p>
      )}
      {w?.evidence?.length > 0 && (
        <details>
          <summary>Test log · {w.tests} readings</summary>
          <small>Most recent 30 measurements, newest first</small>
          {w.evidence.map((item, i) => (
            <p key={w.tests - i}>
              <strong>{item.tool}</strong> ·{' '}
              {catalog.find((p) => p.id === item.point)?.name || item.point} · {item.rpm} rpm
              <br />
              {item.message}
            </p>
          ))}
        </details>
      )}
      {active && !job && (
        <>
          <h3>Customer interview</h3>
          <p>“{cases[w.caseId][1]}”</p>
          <details>
            <summary>When does it happen?</summary>
            <p>{cases[w.caseId][2]}</p>
          </details>
          <h3>Test a hypothesis</h3>
          <select aria-label="Hypothesis" value={hyp} onChange={(e) => setHyp(e.target.value)}>
            {options(cases)}
          </select>
          {w.exam ? (
            <small>
              Expert exam · Choose the test point in the tree or model and select your instrument. Stop
              the engine for isolated checks. Use remote sensors for running measurements.
            </small>
          ) : (
            <>
              <small>
                Simulated fixture · {suspect[3]} at {suspect[4]}.{' '}
                {['alternator', 'fuelPump', 'oilPump', 'maf'].includes(hyp)
                  ? 'Start engine.'
                  : 'Stop engine.'}
              </small>
              <button onClick={() => select(suspect[4])}>Locate {suspect[4]}</button>
            </>
          )}
          {instrument}
          <button onClick={() => run(test(s, hyp, tool, selected))}>
            Measure at {selected || 'selection'}
          </button>
          <button
            onClick={() => {
              setTool('OBD-II scanner')
              run(test(s, hyp, 'OBD-II scanner', selected))
            }}
          >
            Scan OBD-II
          </button>
          {tool === 'OBD-II scanner' && (
            <button
              onClick={() => {
                clearCodes(s)
                run({ ok: true, message: 'Monitor memory cleared. Recheck after operation.' })
              }}
            >
              Clear codes
            </button>
          )}
          <small>
            {s.rpm.toFixed(0)} rpm · {s.voltage.toFixed(1)} V · {s.temp.toFixed(1)} °C ·{' '}
            {s.airflow.toFixed(1)} g/s
          </small>
          <button onClick={() => run(diagnose(s, hyp))}>Submit diagnosis</button>
        </>
      )}
      {job && (
        <>
          <h3>{job[0]}</h3>
          <small>{job[2]}</small>
          <select
            aria-label="Support level"
            disabled={!!w.exam}
            value={level}
            onChange={(e) => {
              setLevel(e.target.value)
              setHint(false)
            }}
          >
            {['Guided', 'Assisted', 'Expert'].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          {level === 'Assisted' && !hint && (
            <button
              onClick={() => {
                hintUsed(w)
                setHint(true)
                refresh()
              }}
            >
              Request hint
            </button>
          )}
          {next && (level === 'Guided' || hint) && (
            <>
              <strong>
                {next.label}
                {next.tool && ' · ' + next.tool}
              </strong>
              {next.id && (
                <button
                  onClick={() => {
                    select(next.id)
                    setTool(next.tool)
                  }}
                >
                  Select part and tool
                </button>
              )}
            </>
          )}
          <button onClick={() => apply(w.locked ? 'unlock' : 'lock')}>
            {w.locked ? 'Release lockout' : 'Secure vehicle'}
          </button>
          <select
            aria-label="Service part"
            value={catalogParts[selected] ? selected : ''}
            onChange={(e) => select(e.target.value)}
          >
            <option value="" disabled>
              Select a part
            </option>
            {partOptions}
          </select>
          {instrument}
          {selected === 'headBolts' && next?.action === 'bolt' ? (
            <section className="al-deck">
              <strong>
                {next.program} · pass {next.pass + 1}/2
              </strong>
              <small>Flywheel ← S1 deck → Timing</small>
              <div>
                {deckLayout.map((bolt) => {
                  const state = boltState(w, bolt)
                  const target = level === 'Guided' || hint
                  return (
                    <button
                      type="button"
                      key={bolt}
                      title={['Unloaded', 'Partial load', 'Clamped'][state]}
                      aria-label={'Turn bolt ' + bolt}
                      data-clamp={state}
                      aria-current={target && next.bolt === bolt ? 'step' : undefined}
                      onClick={() => apply('bolt', bolt)}
                    >
                      {bolt}
                      <span>{['Free', 'Set', 'Held'][state]}</span>
                    </button>
                  )
                })}
              </div>
              <small>Radiator side · S1 training fixture</small>
              <details>
                <summary>Fixture pattern</summary>
                <p>
                  Unload from the ends toward the center. When fitting the new set, start at the center
                  to distribute load across the gasket.
                </p>
                <p>
                  Release in two passes with the reverse socket. {[...clampOrder].reverse().join(' → ')}
                </p>
                <p>
                  Seat with the torque wrench, then repeat with the angle fixture.{' '}
                  {clampOrder.join(' → ')}
                </p>
                <small>
                  The fixture controls torque and travel. The sequence applies only to this simulation.
                </small>
              </details>
            </section>
          ) : w.job === 'rebuild' && /^liner[1-4]$/.test(selected) ? (
            <button onClick={() => apply('inspect')}>Measure bore</button>
          ) : !removed ? (
            <button onClick={() => apply('remove')}>Remove</button>
          ) : (
            <>
              <button onClick={() => apply('inspect')}>Inspect in tray</button>
              <button onClick={() => apply('install')}>Refit original</button>
              <button onClick={() => apply('replace')}>Fit new part</button>
            </>
          )}
          {stand && <TimingStand w={w} apply={apply} />}
          {stand && (
            <>
              <small>
                {w.mounted ? 'On stand' : 'In chassis'} · {w.pinned ? 'Timing locked' : 'Pins released'}{' '}
                · {w.checked.length} inspections
              </small>
              <div className="al-row">
                {Object.entries({
                  mount: 'Mount unit',
                  localize: 'Leak-down',
                  tdc: 'Find TDC',
                  pin: 'Lock timing',
                  unpin: 'Release timing',
                  ...(w.job === 'timing' ? {} : { rotate: 'Turn 720°' }),
                  commission: 'Reconnect and fill',
                  prime: 'Prime galleries',
                }).map(([action, label]) => (
                  <button key={action} onClick={() => apply(action)}>
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          {w.job === 'rotation' && (
            <>
              <small>FL · FR · RL · RR</small>
              <p>{s.tires.map((t) => 'T' + t.source + ' / ' + t.tread + ' mm').join(' · ')}</p>
              <button onClick={() => apply('swap')}>Exchange wheels on this side</button>
            </>
          )}
          {w.job === 'compressionTest' && (
            <>
              <button onClick={() => apply('compression')}>Measure cylinder</button>
              <small>
                {[1, 2, 3, 4].map((i) => 'C' + i + ' ' + (w.samples['plug' + i] || '—')).join(' · ')} kPa
              </small>
              <button onClick={() => apply('balanced')}>Within 10% spread</button>
              <button onClick={() => apply('uneven')}>Exceeds 10% spread</button>
            </>
          )}
          {w.job === 'clutch' && (
            <>
              <button onClick={() => apply('cradle')}>Support powertrain</button>
              <button onClick={() => apply('center')}>Center disc</button>
            </>
          )}
          {['arm', 'strut', 'bearing', 'axle', 'clutch'].includes(w.job) && (
            <>
              <button onClick={() => apply('support')}>Support knuckle</button>
              <button onClick={() => apply('geometry')}>Loaded geometry check</button>
            </>
          )}
          {!stand && selected === 'fuelLine' && (
            <>
              <small>Fuel rail {s.fuelPressure.toFixed(1)} kPa</small>
              <button onClick={() => apply('depressurize')}>Recover fuel pressure</button>
              <button onClick={() => apply('leakTest')}>Check fuel seals</button>
            </>
          )}
          {!stand && selected === 'oilPump' && (
            <button onClick={() => apply('prime')}>Prime oil circuit</button>
          )}
          {!stand && selected === 'reservoir' && (
            <>
              <button onClick={() => apply('recover')}>Recover coolant</button>
              <button onClick={() => apply('refill')}>Vacuum fill</button>
              <button onClick={() => apply('pressure')}>Pressure test</button>
            </>
          )}
          {w.coolantDrained > 0 && (
            <small>
              Coolant {s.coolant.toFixed(1)} L · Captured {w.coolantDrained.toFixed(1)} L
            </small>
          )}
          {['thermostat', 'waterPump', 'radiator', 'fan', 'oxygen'].includes(w.job) && (
            <button onClick={() => apply('warm')}>Stationary warm test</button>
          )}
          {!stand && selected === 'drain' && (
            <button onClick={() => apply('catch')}>Position pan</button>
          )}
          {!stand && selected === 'oilCap' && <button onClick={() => apply('fill')}>Fill oil</button>}
          {['pads', 'rotor'].includes(w.job) && (
            <>
              <button onClick={() => apply('seat')}>Seat pads</button>
              <small>
                Hydraulic pressure {Math.round(s.brakePressure)} kPa ·{' '}
                {w.seated ? 'Pads seated' : 'Keep the pedal released until reassembled'}
              </small>
            </>
          )}
          {w.job === 'abs' && <small>Roller reference 30 km/h · pickup {s.absSpeed} km/h</small>}
          {w.job === 'oil' && (
            <small>
              Sump {s.oil.toFixed(2)} L · Collected {w.waste.toFixed(2)} L
            </small>
          )}
          {s.removed.length > 0 && (
            <>
              <h3>Parts tray · {s.removed.length}</h3>
              {s.removed.map((id) => (
                <button key={id} onClick={() => select(id)}>
                  {catalogParts[id]?.name || id}
                </button>
              ))}
            </>
          )}
          <button onClick={() => apply('verify')}>Verify repair</button>
        </>
      )}
      {active && (
        <small>
          {w.tests} tests · {w.mistakes} mistakes · {w.safety} safety errors
        </small>
      )}
      {w?.done && w.rollerKmh && (
        <p>Roller test · {w.rollerKmh.toFixed(1)} km/h · disengagement verified</p>
      )}
      {w?.done && (
        <h3>
          {w.job ? 'Repair verified' : 'Diagnosis confirmed'} · {w.history.at(-1).score}/100
        </h3>
      )}
      {w?.done && <button onClick={() => changeMode('Career')}>View career</button>}
      <details open={!active}>
        <summary>{active ? 'Replace work order' : 'New work order'}</summary>
        <p>Resets vehicle condition. Keeps attempt history. Training fixtures only.</p>
        {mode === 'Diagnose' ? (
          <button onClick={() => run(newCase(s))}>Random customer</button>
        ) : (
          <>
            <select aria-label="Work order" value={order} onChange={(e) => setOrder(e.target.value)}>
              {options(orders)}
            </select>
            <button onClick={() => run(begin(s, order))}>Start repair</button>
          </>
        )}
      </details>
      {w?.history.length > 0 && (
        <details>
          <summary>Attempt history · {w.history.length}</summary>
          {[...w.history].reverse().map((h, i) => (
            <p key={i}>
              {orders[h.job]?.[0] || 'Diagnosis'} ·{' '}
              {h.abandoned ? 'abandoned' : h.score + '/100 · ' + h.seconds + ' s'} · {h.mistakes}{' '}
              mistakes
            </p>
          ))}
        </details>
      )}
    </div>
  )
}
