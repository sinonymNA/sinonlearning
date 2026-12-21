import { useState, useEffect, useRef } from 'react'
import { Recovery, Retainer, Balance, Ring, SensorSocket } from './Fuel'
import { Driver, Pliers } from './Intake'
import { PlugSocket, Compression } from './Ignition'
import { Primer, Pan, FilterWrench, Funnel } from './Oil'
import {
  Fuel,
  Unplug,
  Paperclip,
  ChartColumn,
  ShieldCheck,
  Disc,
  PlugZap as SensorIcon,
  Hexagon,
  Scissors,
  Zap,
  Activity,
  Syringe,
  Container,
  Filter,
  Nut,
  Cable,
  CircleGauge,
  Flashlight,
  Gauge,
  Wrench,
  Settings2,
  Lock,
  Check,
  X,
  BriefcaseBusiness,
} from 'lucide-react'
import { equipment, trained, earn } from './toolkit.mjs'
import { Mechanic } from './Coach'
import Beam from './Beam'
import Ratchet from './Ratchet'
import Torque from './Torque'
import Meter from './Meter'
import { Connector, Fuse, Tensioner } from './Accessories'
import CircuitCases from './CircuitCases'
import { reference, saveCircuitResult } from './electrical.mjs'
import './toolbox.css'

const icons = {
  light: Flashlight,
  meter: Gauge,
  socket: Wrench,
  torque: Settings2,
  puller: Cable,
  bar: CircleGauge,
  pan: Container,
  filter: Nut,
  funnel: Filter,
  primer: Syringe,
  plug: Zap,
  compression: Activity,
  torx: Hexagon,
  pliers: Scissors,
  recovery: Fuel,
  coupling: Unplug,
  clip: Paperclip,
  balance: ChartColumn,
  seal: ShieldCheck,
  ring: Disc,
  sensor: SensorIcon,
}
const tips = {
  torx: 'Ignition and connector isolated. Hold the bit straight. The captive fastener has a quarter-turn stop on this training fixture.',
  pliers:
    'Protect your eyes. Keep the spring restrained and keep fingers clear. Only the simulated fixture holds the clamp for you.',

  plug: 'Use a 16 mm deep socket for the S1 plug. Work on a cold engine and keep debris out of the cylinder.',
  compression:
    'Compare all cylinders under the same conditions. Cranking speed and throttle position affect the result.',

  primer:
    'Dry surfaces can wear before the engine builds pressure. Use full strokes on this closed S1 training circuit.',
  connector:
    'Use your fingers on the housing with ignition secured. Keep the connector lined up to protect the pins.',
  pan: 'Work only on a secured, cool training vehicle. Keep used oil in a closed container for recycling.',
  filter:
    'Use the wrench only to loosen this filter. Check that the old gasket came off before fitting a new one.',
  funnel:
    'The simulator checks the level on a flat surface. Real vehicles have different capacities and level check procedures.',
  puller:
    'The ground is isolated on this fixture. Check the fuse rating before fitting a replacement. Never bypass circuit protection.',
  bar: 'A spring keeps the belt taut. Move the bar gradually. The fixture holds the load while you practice routing.',
  light: 'Drag the beam and release over the target. You can also use arrow keys and Enter.',
  meter:
    'Set DC volts. Connect black to negative and red to positive. Compare two readings on the S1 training stand.',
  socket:
    'Match the head size. To loosen a right-hand thread, drive counterclockwise. Swing back to reset the handle.',
  torque:
    'Set the value on the job card. Pull smoothly and release when the wrench clicks. Values are fictional.',
}
export default function Toolbox({ s, free, request, viewer, refresh, close, notify }) {
  const manual = request.id === 'connector'
  const [active, setActive] = useState(manual ? 'connector' : '')
  const [search, filter] = useState('')
  const visible = Object.entries(icons).filter(([id]) =>
    equipment[id].name.toLowerCase().includes(search.toLowerCase().trim()),
  )
  const [message, say] = useState('')
  const [award, show] = useState('')
  const [running, run] = useState(false)
  const [cases, compare] = useState(false)
  const drawer = useRef(null)
  const required = request.id
  const info = equipment[active || required]
  const liveBay = active === 'light' && !request.part && viewer?.beam && !s.removed.length
  const beam = liveBay ? viewer : null
  useEffect(() => {
    drawer.current?.focus()
    if (!beam) return
    beam.beam(true)
    return () => beam.beam(false)
  }, [beam, active])
  function complete() {
    if (active === 'meter' && !running) {
      run(true)
      return
    }
    if (active === 'meter' && !cases) {
      compare(true)
      return
    }
    if (request.apply) {
      close()
      if (request.apply() && !free && earn(s, active)) {
        refresh()
        notify(equipment[active].name + ' added to your toolbox')
      }
      return
    }
    if (!free && earn(s, active)) refresh()
    show(active)
    setActive('')
  }
  function choose(id) {
    if (required && id !== required) {
      say(equipment[id].name + ' won’t do this job. ' + equipment[required].description)
      return
    }
    say('')
    filter('')
    setActive(id)
  }
  return (
    <div
      className={'kit ' + (beam ? 'kit-live' : '')}
      ref={drawer}
      tabIndex={-1}
      role="dialog"
      aria-label="Toolbox"
      aria-modal="true"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close(true)
      }}
    >
      <div className="kit-head">
        <BriefcaseBusiness size={21} /> Toolbox{' '}
        <small>
          {free
            ? 'FREE LAB'
            : Object.keys(icons).filter((id) => trained(s, id)).length +
              ' / ' +
              Object.keys(icons).length +
              ' EARNED'}
        </small>
        {!active && !award && (
          <input
            type="search"
            aria-label="Find a tool"
            className="kit-search"
            placeholder="Find a tool"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        )}
        <button aria-label="Close toolbox" onClick={() => close(true)}>
          <X size={20} />
        </button>
      </div>
      <div className="kit-work">
        <div className="kit-fixture">
          {award ? (
            <div className="kit-award">
              <Check size={45} />
              <strong>{equipment[award].name}</strong>
              <span>{free ? 'Practice complete' : 'Added to your toolbox'}</span>
              <button onClick={() => close(false)}>Continue</button>
            </div>
          ) : !active ? (
            <div className="kit-drawer">
              {!visible.length && (
                <button className="kit-clear" onClick={() => filter('')}>
                  No tools found · Clear search
                </button>
              )}
              {visible.map(([id, Icon]) => {
                const locked = !free && !trained(s, id) && id !== required
                return (
                  <button
                    key={id}
                    ref={
                      required === id
                        ? (node) => {
                            if (node) node.scrollIntoView({ block: 'nearest' })
                          }
                        : undefined
                    }
                    aria-label={equipment[id].name}
                    className={required === id ? 'kit-needed' : ''}
                    disabled={locked}
                    onClick={() => choose(id)}
                  >
                    <Icon size={37} strokeWidth={1.65} />
                    <span>
                      {equipment[id].name}
                      <small>
                        {locked
                          ? 'Chapter ' + equipment[id].chapter
                          : free
                            ? 'Practice'
                            : trained(s, id)
                              ? 'Earned'
                              : 'Train now'}
                      </small>
                    </span>
                    {locked ? <Lock size={15} /> : trained(s, id) && !free ? <Check size={16} /> : null}
                  </button>
                )
              })}
            </div>
          ) : active === 'connector' ? (
            <Connector install={request.install} onComplete={complete} />
          ) : active === 'recovery' || active === 'seal' ? (
            <Recovery
              pressure={request.apply ? s.fuelPressure : 350}
              test={active === 'seal'}
              onComplete={complete}
            />
          ) : active === 'coupling' || active === 'clip' ? (
            <Retainer install={request.install} clip={active === 'clip'} onComplete={complete} />
          ) : active === 'balance' ? (
            <Balance onComplete={complete} />
          ) : active === 'ring' ? (
            <Ring install={request.install} onComplete={complete} />
          ) : active === 'sensor' ? (
            <SensorSocket onComplete={complete} />
          ) : active === 'torx' ? (
            <Driver install={request.install} onComplete={complete} />
          ) : active === 'pliers' ? (
            <Pliers install={request.install} onComplete={complete} />
          ) : active === 'plug' ? (
            <PlugSocket onComplete={complete} />
          ) : active === 'compression' ? (
            <Compression
              pressure={request.apply ? s.compression[request.cylinder - 1] : 1200}
              cylinder={request.cylinder}
              onComplete={complete}
            />
          ) : active === 'primer' ? (
            <Primer onComplete={complete} />
          ) : active === 'pan' ? (
            <Pan onComplete={complete} />
          ) : active === 'filter' ? (
            <FilterWrench onComplete={complete} />
          ) : active === 'funnel' ? (
            <Funnel onComplete={complete} />
          ) : active === 'puller' ? (
            <Fuse
              reuse={request.apply && s.service?.job === 'compressionTest'}
              install={request.install ?? true}
              onComplete={complete}
            />
          ) : active === 'bar' ? (
            <Tensioner install={request.install ?? false} onComplete={complete} />
          ) : active === 'light' ? (
            <Beam part={request.part} view={beam} onComplete={complete} />
          ) : active === 'socket' ? (
            <Ratchet size={request.size || 10} loosen onComplete={complete} />
          ) : active === 'torque' ? (
            <Torque size={request.size || 10} target={request.target || 6} onComplete={complete} />
          ) : cases ? (
            <CircuitCases
              saved={free ? null : s.circuits}
              record={(record) => {
                if (!free) {
                  saveCircuitResult(s, record)
                  refresh()
                }
              }}
              complete={complete}
            />
          ) : (
            <Meter
              key={String(running)}
              voltage={running ? reference.running : reference.rest}
              onComplete={complete}
            />
          )}
        </div>
        <div className="kit-guide">
          <Mechanic pose={award ? 2 : message ? 1 : 0} />
          <b>
            LEO ·{' '}
            {award
              ? 'NICE WORK'
              : cases
                ? 'COMPARE READINGS'
                : active === 'meter'
                  ? running
                    ? 'ENGINE RUNNING'
                    : 'ENGINE OFF'
                  : manual
                    ? 'COIL LEAD'
                    : info?.name || 'PRACTICE'}
          </b>
          <p role="status">
            {message ||
              (award
                ? 'You can practice again from the toolbox.'
                : cases
                  ? 'These are recorded measurements from three simulated cars. Use the healthy S1 for comparison.'
                  : active
                    ? tips[active] || info?.description
                    : request.apply
                      ? 'Choose the right tool for this step. ' + request.label
                      : required
                        ? 'Your next skill is ' +
                          info.name.toLowerCase() +
                          '. ' +
                          info.description +
                          ' Select it to get started.'
                        : 'Choose any tool for a practice round on the training stand.')}
          </p>
          {active && !manual && (
            <button
              onClick={() => {
                setActive('')
                run(false)
                compare(false)
              }}
            >
              Change tool
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
