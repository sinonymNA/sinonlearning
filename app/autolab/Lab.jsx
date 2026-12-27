'use client'
import { useState, useEffect, useRef, useSyncExternalStore, useEffectEvent } from 'react'
import {
  Boxes,
  Box,
  ChevronRight,
  Eye,
  EyeOff,
  Search,
  Maximize,
  Focus,
  RotateCcw,
  Settings,
  BookOpen,
  Wrench,
  Activity,
  ChartColumn,
  PanelLeft,
  PanelRight,
  Power,
  Pause,
  Play,
  StepForward,
  Layers,
  Tag,
  Scan,
  HelpCircle,
  Save,
  Car,
  SlidersHorizontal,
  LucideX,
  LocateFixed,
  Undo2,
  Redo2,
  Camera,
} from 'lucide-react'
import { advance, start, stop, shift } from './sim.mjs'
import { paths } from './paths.mjs'
import { createLab, project, serialize, cutaway } from './project.mjs'
import Diagram from './Diagram'
import Service from './Service'
import { liftError } from './service.mjs'
import Learn from './Learn'
import Career from './Career'
import Toolbox from './Toolbox'
import './toolbox.css'
import { benchOrders, requiredPractice } from './toolkit.mjs'
import { Coach, FirstService } from './Coach'
import Study from './Study'
import { launch } from './career.mjs'
import { Award, Home } from 'lucide-react'
import Timing from './Timing'

function Icon({ i: I, t, fn, on }) {
  return (
    <button className="al-icon" title={t} aria-label={t} aria-pressed={on} onClick={fn}>
      <I size={17} />
    </button>
  )
}
function Slider({ name, value, fn, min = 0, max = 1, step = 0.01, unit }) {
  return (
    <label className="al-slide">
      <span>{name}</span>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => fn(+e.target.value)}
      />
      {unit != null && <b>{unit}</b>}
    </label>
  )
}
const tabs = {
  Career: Award,
  Explore: Boxes,
  Repair: Wrench,
  Diagnose: Activity,
  Learn: BookOpen,
  Progress: ChartColumn,
}
export default function Lab({ owner, entry, home, briefing }) {
  const key = 'sinon.autolab.1.' + owner
  const [diagram, setDiagram] = useState(false)
  const [store] = useState(createLab)
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot)
  const lab = store.getModel()
  const [mode, setMode] = useState(
      entry === 'free' ? 'Explore' : entry === 'review' ? 'Progress' : 'Career',
    ),
    [left, L] = useState(false),
    [right, R] = useState(false),
    [query, Q] = useState(''),
    [opened, O] = useState([]),
    [tool, T] = useState(''),
    [msg, M] = useState(''),
    [status, S] = useState('Loading 3D workspace'),
    [parts, P] = useState([]),
    [full, F] = useState(false)
  const history = useRef({ past: [], future: [] })
  const protectSave = useRef(false)
  const render = store.publish
  const host = useRef(),
    api = useRef(),
    timer = useRef(),
    side = useRef()
  function notify(x) {
    M(x)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => M(''), 4500)
  }
  const freeView = useRef(null)
  function save() {
    if (protectSave.current) return false
    try {
      localStorage.setItem(key, serialize(freeView.current ? { ...lab, ...freeView.current } : lab))
      return true
    } catch {
      return false
    }
  }
  function refresh(persist = true) {
    api.current?.invalidate()
    render()
    if (persist && !save()) notify('Storage unavailable · changes are temporary')
  }
  function view() {
    const { car, hidden, selected, isolate, opacity, explode, section, cut, path } = lab
    return {
      layout: { car, hidden, selected, isolate, opacity, explode, section, cut, path },
      camera: api.current?.save?.(),
    }
  }
  function restoreView({ layout, camera }) {
    Object.assign(lab, layout)
    if (camera) api.current?.recall?.(camera)
    T('')
    refresh()
  }
  function undo(back) {
    const { past, future } = history.current
    const next = (back ? past : future).pop()
    if (!next) return notify('No more view changes')
    ;(back ? future : past).push(view())
    restoreView(next)
  }
  function set(patch) {
    if (['car', 'hidden', 'section', 'isolate', 'opacity', 'explode'].some((k) => k in patch)) {
      history.current.past.push(view())
      if (history.current.past.length > 40) history.current.past.shift()
      history.current.future = []
    }
    Object.assign(lab, patch)
    refresh()
  }
  function showContext() {
    if (lab.isolate) {
      set({ isolate: false, hood: lab.car || lab.hood, opacity: 0.16, hidden: [] })
      api.current?.reset()
    } else select(lab.selected)
  }
  function preset(k) {
    const z = lab.lift ? 1200 : 0
    const views = {
      Bay: [
        [550, 1150, 700],
        [0, 60, 0],
      ],
      Underbody: [
        [800, -1050, -430],
        [0, -100, -1100],
      ],
      Driver: [
        [410, 590, -1480],
        [390, 440, 120],
      ],
      Tail: [
        [-1650, 650, -5800],
        [0, 200, -2400],
      ],
    }
    set({
      car: true,
      path: null,
      hidden: [],
      selected: '',
      section: false,
      opacity: 1,
      isolate: false,
      explode: 0,
      hood: k === 'Bay' || lab.hood,
    })
    api.current?.recall?.(views[k].map(([x, y, d]) => [x, y + z, d]))
    T('')
  }
  function select(id, focus = true) {
    const a = api.current,
      p = a?.parts.find((x) => x.id === id)
    if (!p) return
    store.choose(p)
    if (freeView.current && !diagram)
      Object.assign(lab, {
        isolate: true,
        opacity: 1,
        section: false,
        path: null,
        explode: 0,
        car: !!p.car,
      })
    if (focus && !diagram) {
      if (lab.s.removed.includes(id)) {
        Object.assign(lab, { isolate: true, section: false, path: null, explode: 0 })
        notify(p.name + ' · in parts tray')
      }
      a.focus(id)
    }
    if (window.innerWidth < 1000) L(false)
    if (side.current) side.current.scrollTop = 0
    refresh()
  }
  const [viewer, setViewer] = useState(null)
  const [kit, setKit] = useState(null)
  const guided = entry === 'guided'
  const [coaching, guideLesson] = useState(false)
  const lesson = coaching && mode === 'Learn' && lab.s.learning
  const trainingJob =
    guided && mode === 'Repair' && !lab.s.service?.caseId && benchOrders.includes(lab.s.service?.job)
  const studying = mode === 'Learn' && Boolean(lab.s.learning?.study)
  const training = lesson || trainingJob || studying
  const initialized = useRef(false)
  const enter = useEffectEvent(() => {
    if (initialized.current) return
    initialized.current = true
    if (entry === 'review') R(true)
    if (!guided) return
    const result = launch(lab.s)
    if (result.error) {
      R(true)
      notify(result.error)
      return
    }
    const skill = requiredPractice(lab.s, result.mode)
    if (skill) setKit({ id: skill, required: true })
    if (result.mode === 'Learn') {
      freeView.current = { ...view().layout, hood: lab.hood }
      Object.assign(lab, {
        selected: '',
        isolate: false,
        car: false,
        path: null,
        section: false,
        opacity: 1,
        explode: 0,
        hidden: [...cutaway],
      })
      api.current?.reset?.()
      L(false)
      R(false)
      guideLesson(true)
      setMode('Learn')
    } else {
      setMode(result.mode)
      if (
        result.mode === 'Repair' &&
        !lab.s.service?.caseId &&
        benchOrders.includes(lab.s.service?.job)
      ) {
        freeView.current = view().layout
        Object.assign(lab, {
          car: true,
          hidden: [],
          selected: '',
          isolate: false,
          path: null,
          opacity: 1,
          section: false,
          explode: 0,
        })
        api.current?.reset?.()
        L(false)
        R(false)
      } else R(true)
    }
    refresh()
  })
  const onSelect = useEffectEvent(select)
  const onRefresh = useEffectEvent(refresh)
  const onSave = useEffectEvent(save)
  const onNotice = useEffectEvent(notify)
  useEffect(() => {
    let cancelled = false,
      interval
    const persist = () => onSave()
    try {
      Object.assign(
        lab,
        project(localStorage.getItem(key), (raw) => {
          try {
            const backup = key + '.recovery'
            const existing = localStorage.getItem(backup)
            if (existing !== raw)
              localStorage.setItem(existing == null ? backup : backup + '.' + Date.now(), raw)
            onNotice('Could not load this project. A recovery copy was kept on this device.')
          } catch {
            protectSave.current = true
            onNotice('Could not load this project. Original protected. Changes are temporary.')
          }
        }),
      )
    } catch {}
    const requested = new URLSearchParams(window.location.search).has('diagram')
    function fallback() {
      return import('./diagramParts.json')
        .then(({ default: catalog }) => {
          if (cancelled) return
          setViewer(null)
          setDiagram(true)
          L(!guided && window.innerWidth >= 1000)
          R(!guided && window.innerWidth >= 760)
          S('')
          P(catalog)
          enter()
          O([catalog[0].system])
          let previous = performance.now(),
            lastSave = previous,
            lastReport = previous
          api.current = { parts: catalog, invalidate: () => {}, dispose: () => {}, reset: () => {} }
          interval = setInterval(() => {
            const now = performance.now()
            const dt = Math.min(0.5, (now - previous) / 1000)
            previous = now
            if (document.hidden || lab.paused || lab.s.service?.mounted) return
            const s = lab.s
            const moving = ['running', 'cranking'].includes(s.status) || s.speed > 0
            const cooling =
              s.status === 'off' && (s.temp > 21 || s.oilTemp > 21 || s.fuelPressure > 0.05)
            if (moving || cooling) {
              advance(lab.s, dt * lab.speed)
              if (
                now - lastReport > (moving ? 90 : 1000) ||
                (moving && !['running', 'cranking'].includes(s.status))
              ) {
                lastReport = now
                onRefresh(false)
              }
              if (now - lastSave > 2000) {
                lastSave = now
                persist()
              }
            }
          }, 50)
          window.addEventListener('pagehide', persist)
        })
        .catch(() => S('Parts catalog unavailable. Reload the page.'))
    }
    if (requested) fallback()
    else
      import('./viewer')
        .then(async ({ mount }) => {
          if (cancelled) return
          S('3D renderer loaded · preparing geometry')
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          if (cancelled) return
          L(!guided && window.innerWidth >= 1000)
          R(!guided && window.innerWidth >= 760)
          const a = mount(
            host.current,
            lab,
            (...args) => onRefresh(...args),
            (...args) => onSelect(...args),
            S,
            () => {
              if (cancelled) return
              clearInterval(interval)
              lab.paused = true
              persist()
              api.current?.dispose()
              api.current = null
              T('')
              onNotice('Graphics context lost · paused in diagram view')
              fallback()
            },
          )
          api.current = a
          setViewer(a)
          P(a.parts)
          enter()
          O([a.parts[0]?.system])
          S('Geometry ready · drawing first frame')
          interval = setInterval(() => {
            if (!lab.paused && lab.s.status === 'running') persist()
          }, 3000)
          window.addEventListener('pagehide', persist)
        })
        .catch((e) => {
          if (!cancelled) {
            S('3D unavailable · ' + e.message)
            fallback()
          }
        })
    return () => {
      cancelled = true
      api.current?.dispose()
      api.current = null
      clearTimeout(timer.current)
      clearInterval(interval)
      window.removeEventListener('pagehide', persist)
    }
  }, [key, lab, guided])
  const { s, car, selected, hidden, isolate, opacity, section, explode, quality, paused } = lab
  const path = paths[lab.path]
  const part = parts.find((x) => x.id === selected)
  const live = ['running', 'cranking'].includes(s.status)
  const mobile = () => window.innerWidth < 1000
  function restore(vehicle = car, cut = false) {
    T('')
    set({
      path: null,
      car: vehicle,
      isolate: false,
      hidden: cut ? [...cutaway] : [],
      opacity: 1,
      section: false,
      explode: 0,
      selected: '',
    })
    api.current?.reset()
  }
  function toggle(id) {
    set({ hidden: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] })
  }
  function scrub(v) {
    if (s.service?.mounted) return notify('Use the stand turning bar to move a mounted crankshaft.')
    set({ paused: true, s: Object.assign(s, { angle: v === 720 ? 720 : v % 720 }) })
  }
  function choose(t) {
    T(tool === t ? '' : t)
  }
  function changeMode(t) {
    if (t === 'Career' && entry !== 'workshop' && entry !== 'review') {
      save()
      briefing()
      return
    }
    if (t === 'Learn' && coaching) {
      R(false)
      L(false)
      setMode(t)
      return
    }
    setMode(t)
    R(true)
    if (mobile()) L(false)
    T('')
    side.current?.scrollTo(0, 0)
  }
  const systems = Object.groupBy(
    parts.filter((p) =>
      [p.name, p.id, p.system, p.description].join(' ').toLowerCase().includes(query.toLowerCase()),
    ),
    (p) => p.system,
  )
  function access(k) {
    if (k === 'lift') {
      const reason = liftError(s, lab.lift)
      if (reason) return notify(reason)
    }
    set({ [k]: !lab[k] })
    if (k === 'lift' && car) api.current?.reset()
  }
  const accessButtons = (
    <div className="al-row">
      {['hood', 'doors', 'trunk', 'lift'].map((k) => {
        const action = lab[k] ? 'Close' : 'Open'
        const label = k === 'lift' ? (lab[k] ? 'Lower' : 'Raise') : action + ' ' + k
        return (
          <button key={k} aria-pressed={lab[k]} aria-label={label} onClick={() => access(k)}>
            {k === 'lift' ? (
              label
            ) : (
              <span className="al-access-label">
                <span>{action} </span>
                {k}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
  return (
    <main
      className={
        'al ' + (kit ? 'kit-open ' : '') + (full ? 'al-full ' : '') + (training ? 'ag-lesson' : '')
      }
    >
      <header inert={kit && !kit.required ? true : undefined}>
        <div className="al-logo">
          <Icon
            i={Home}
            t="Main menu"
            fn={() => {
              if (parts.length) save()
              home()
            }}
          />
          AutoLab <small>SINON LABS</small>
        </div>
        {entry !== 'workshop' && (
          <button className="kit-launch" disabled={!parts.length || !!kit} onClick={() => setKit({})}>
            Toolbox
          </button>
        )}
        {training ? (
          <button onClick={briefing}>Career</button>
        ) : (
          <nav>
            {Object.entries(tabs).map(([t, I]) => (
              <button key={t} aria-pressed={t === mode} onClick={() => changeMode(t)}>
                <I size={16} />
                {t}
              </button>
            ))}
          </nav>
        )}
        <div className="al-row">
          <Icon
            i={Save}
            t="Save project"
            fn={() => notify(save() ? 'Saved on this device' : 'Storage unavailable')}
          />
          <Icon i={HelpCircle} t="Help" fn={() => choose('Help')} />
          <Icon i={Settings} t="Settings" fn={() => choose('Settings')} />
          <Icon
            i={Maximize}
            t="Focus mode"
            fn={() => {
              F(!full)
              L(full)
              R(full)
            }}
          />
        </div>
      </header>
      <div className="al-main" inert={kit ? true : undefined}>
        {left && (
          <aside>
            <div className="al-between">
              <h3>Components</h3>
              <Icon t="Close components" i={PanelLeft} fn={() => L(false)} />
            </div>
            <label className="al-search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search components"
                placeholder="Search components"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
            <div className="al-between">
              <small>{parts.length} entries</small>
              <button
                onClick={() =>
                  set({ hidden: [], isolate: false, opacity: 1, path: null, section: false })
                }
              >
                Show all
              </button>
            </div>
            <div className="al-tree">
              {Object.entries(systems).map(([sys, items]) => {
                const open = query || opened.includes(sys)
                return (
                  <div key={sys}>
                    <button
                      className="al-system"
                      onClick={() => O(open ? opened.filter((x) => x !== sys) : [...opened, sys])}
                    >
                      <ChevronRight size={14} style={{ transform: open ? 'rotate(90deg)' : '' }} />
                      {sys}
                      <small>{items.length}</small>
                    </button>
                    {open &&
                      items.map((p) => (
                        <div key={p.id} className="al-item">
                          <button
                            data-id={p.id}
                            aria-pressed={p.id === selected}
                            onClick={() => select(p.id)}
                          >
                            <Box size={13} />
                            {p.name}
                          </button>
                          {s.removed.includes(p.id) ? (
                            <small>Tray</small>
                          ) : (
                            !diagram && (
                              <Icon
                                i={hidden.includes(p.id) ? EyeOff : Eye}
                                t={(hidden.includes(p.id) ? 'Show ' : 'Hide ') + p.name}
                                fn={() => toggle(p.id)}
                              />
                            )
                          )}
                        </div>
                      ))}
                  </div>
                )
              })}
              {!Object.keys(systems).length && <p>No matching parts</p>}
            </div>
            <a href="/autolab/credits" target="_blank">
              Credits & licenses ↗
            </a>
          </aside>
        )}
        <section className="al-middle">
          <div className="al-stage">
            <div className="al-host" ref={host} />
            {diagram && <Diagram lab={lab} part={part} select={select} />}
            <div className="al-top">
              {!left && (
                <Icon
                  i={PanelLeft}
                  t="Components"
                  fn={() => {
                    L(true)
                    if (mobile()) R(false)
                  }}
                />
              )}
              {diagram ? (
                <b>Engine diagram</b>
              ) : (
                <select
                  aria-label="Assembly"
                  value={car ? 'Vehicle' : hidden.includes('block') ? 'Cutaway' : 'Engine'}
                  onChange={(e) => restore(e.target.value === 'Vehicle', e.target.value === 'Cutaway')}
                >
                  <option value="Cutaway">I4 · Cutaway</option>
                  <option value="Engine">I4 · Complete</option>
                  <option value="Vehicle">S1 · Vehicle</option>
                </select>
              )}
              <div className={'al-state ' + s.status}>{paused && live ? 'Paused' : s.status}</div>
              {!right && !training && (
                <Icon
                  i={PanelRight}
                  t="Inspector"
                  fn={() => {
                    R(true)
                    if (mobile()) L(false)
                  }}
                />
              )}
            </div>
            {!diagram && (
              <div className="al-rail">
                <Icon i={Camera} t="Camera views" fn={() => choose('Camera views')} />
                <Icon i={RotateCcw} t="Reset camera" fn={() => api.current?.reset()} />
                <Icon
                  t="Focus selected"
                  i={Focus}
                  fn={() => (selected ? api.current?.focus(selected) : notify('Select a part first'))}
                />
                <Icon i={Tag} t="Labels" on={lab.labels} fn={() => set({ labels: !lab.labels })} />
                <Icon i={LocateFixed} t="Restore assembly" fn={() => restore()} />
              </div>
            )}
            {training && selected && !diagram && (
              <button className="ag-context" onClick={showContext}>
                {isolate ? 'Show in ' + (car ? 'vehicle' : 'engine') : 'Inspect part'}
              </button>
            )}
            {status && <div className="al-status">{status}</div>}
            {msg && (
              <div className="al-notice" role="status">
                {msg}
              </div>
            )}
            {tool && tool !== 'Access' && (
              <div className="al-pop">
                <div className="al-between">
                  <h3>{tool}</h3>
                  <Icon i={LucideX} t="Close" fn={() => T('')} />
                </div>
                {tool === 'Explode' && (
                  <Slider name="Distance" value={explode} fn={(v) => set({ explode: v })} />
                )}
                {tool === 'X-ray' && (
                  <Slider name="Opacity" min={0.04} value={opacity} fn={(v) => set({ opacity: v })} />
                )}
                {tool === 'Section' && (
                  <Slider name="Depth" min={-1} value={lab.cut} fn={(v) => set({ cut: v })} />
                )}
                {tool === 'Camera views' && (
                  <>
                    <button
                      onClick={() => {
                        T('')
                        host.current.querySelector('canvas')?.focus()
                      }}
                    >
                      Fly · WASD / QE / arrows
                    </button>
                    <div className="al-row">
                      {['Bay', 'Underbody', 'Driver', 'Tail'].map((k) => (
                        <button key={k} onClick={() => preset(k)}>
                          {k}
                        </button>
                      ))}
                    </div>
                    <div className="al-row">
                      <button onClick={() => undo(true)}>
                        <Undo2 size={14} />
                        Undo view
                      </button>
                      <button onClick={() => undo(false)}>
                        <Redo2 size={14} />
                        Redo view
                      </button>
                    </div>
                    <button onClick={() => set({ captured: view() })}>Save view</button>
                    {lab.captured && (
                      <button onClick={() => restoreView(lab.captured)}>Recall view</button>
                    )}
                  </>
                )}
                {tool === 'Help' && (
                  <>
                    <p>
                      Drag to orbit. Right-drag to pan. Focus the model, then use W A S D to fly, Q and E
                      for elevation and arrow keys to look around. Scroll or pinch to zoom. Double-click
                      a part to focus it. Search across the engine and car.
                    </p>
                    <p>
                      Scrub to pause at any angle. Start at 1×, then slow down to watch valve events. The
                      S1 is fictional. Training only. Never use these exercises as service instructions.
                    </p>
                    <a href="/autolab/credits">Credits & licenses</a>
                  </>
                )}
                {tool === 'Settings' && (
                  <>
                    <a href={diagram ? '/autolab' : '/autolab?diagram=1'}>
                      {diagram ? 'Open 3D workspace' : 'Switch to lightweight engine diagram'}
                    </a>
                    {!diagram && (
                      <>
                        <select
                          aria-label="Graphics"
                          value={quality}
                          onChange={(e) => set({ quality: +e.target.value })}
                        >
                          {['Low', 'Medium', 'High', 'Ultra'].map((q, i) => (
                            <option key={q} value={i}>
                              {q}
                            </option>
                          ))}
                        </select>
                        <p>
                          {owner === 'guest' ? 'Guest' : 'Account'} · device storage ·{' '}
                          {lab.software ? 'Software graphics' : 'WebGL 2'} · {lab.fps || 0} rendered fps
                        </p>
                        <div className="al-row">
                          <button onClick={() => set({ bookmark: api.current?.save?.() })}>
                            Save camera
                          </button>
                          {lab.bookmark && (
                            <button onClick={() => api.current?.recall?.(lab.bookmark)}>Recall</button>
                          )}
                          <button
                            onClick={() =>
                              document.fullscreenElement
                                ? document.exitFullscreen()
                                : document.querySelector('.al').requestFullscreen?.()
                            }
                          >
                            Fullscreen
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
                {tool === 'Dynamometer' && (
                  <>
                    <Slider
                      name="Load"
                      value={s.load}
                      fn={(v) => {
                        store.input('load', v)
                        refresh()
                      }}
                      unit={Math.round(s.load * 100) + '%'}
                    />
                    <Slider
                      name="Clutch engagement"
                      value={s.clutch}
                      fn={(v) => {
                        store.input('clutch', v)
                        refresh()
                      }}
                      unit={Math.round(s.clutch * 100) + '%'}
                    />
                    <Slider
                      name="Brake"
                      value={s.brake}
                      fn={(v) => {
                        store.input('brake', v)
                        refresh()
                      }}
                      unit={Math.round(s.brake * 100) + '%'}
                    />
                    <div className="al-row">
                      {[0, 1, 2, 3, 4, 5].map((g) => (
                        <button
                          key={g}
                          aria-pressed={g === s.gear}
                          onClick={() => {
                            const err = shift(s, g)
                            if (err) notify(err)
                            refresh()
                          }}
                        >
                          {g || 'N'}
                        </button>
                      ))}
                    </div>
                    <small>
                      Rollers · {s.speed.toFixed(1)} km/h · {Math.round(s.brakePressure)} kPa
                    </small>
                  </>
                )}
              </div>
            )}
            <div className="al-tools">
              {[
                [Boxes, 'Explode', explode > 0],
                [Layers, 'X-ray', opacity < 1],
                [Scan, 'Section', section],
                [Car, 'Access', tool === 'Access'],
                [SlidersHorizontal, 'Dynamometer', tool === 'Dynamometer'],
              ]
                .filter((_, i) => !diagram || i > 2)
                .map(([I, t, on]) => (
                  <button
                    title={t}
                    key={t}
                    aria-pressed={on}
                    onClick={() => {
                      if (t === 'Explode') {
                        set({ explode: on ? 0 : 0.6 })
                        api.current?.reset()
                      }
                      if (t === 'X-ray') set({ opacity: on ? 1 : 0.22 })
                      if (t === 'Section') set({ section: !on })
                      T(on ? '' : t)
                    }}
                  >
                    <I size={17} />
                    <span>{t === 'Dynamometer' ? 'Load' : t}</span>
                  </button>
                ))}
            </div>
          </div>
          {tool === 'Access' && (
            <div className="al-access" role="group" aria-label="Vehicle access">
              {accessButtons}
              <Icon i={LucideX} t="Close access" fn={() => T('')} />
            </div>
          )}
          {trainingJob && (
            <FirstService
              brake={(v) => {
                store.input('brake', v)
                refresh()
              }}
              {...{
                s,
                hood: lab.hood,
                lift: lab.lift,
                access,
                select,
                selected,
                refresh,
                briefing,
                setKit,
              }}
            />
          )}
          {/* Path lessons open from the guided game and the workshop alike. */}
          {studying ? (
            <Study {...{ s, refresh, select, selected, briefing }} leave={home} />
          ) : (
            lesson && <Coach {...{ s, refresh, parts, select, selected, briefing }} />
          )}
          <footer>
            <div className="al-actions">
              <button
                className={live ? 'al-stop' : 'al-start'}
                onClick={() => {
                  if (live) stop(s)
                  else if (lab.lift) return notify('Lower the lift first.')
                  else {
                    const err = start(s)
                    if (err) notify(err)
                  }
                  set({ paused: false })
                }}
              >
                <Power size={16} />
                {live ? 'Stop' : 'Start'}
              </button>
              <Icon
                i={paused ? Play : Pause}
                t={paused ? 'Resume' : 'Pause'}
                fn={() => set({ paused: !paused })}
              />
              <Icon i={StepForward} t="Step 5 degrees" fn={() => scrub(s.angle + 5)} />
              <select
                aria-label="Speed"
                value={lab.speed}
                onChange={(e) => set({ speed: +e.target.value })}
              >
                {[1, 0.25, 0.05, 0.01].map((v) => (
                  <option value={v} key={v}>
                    {v}×
                  </option>
                ))}
              </select>
              <strong>
                {Math.round(s.rpm)} <small>RPM</small>
              </strong>
              <Slider
                name="Throttle"
                value={s.throttle}
                fn={(v) => {
                  store.input('throttle', v)
                  refresh()
                }}
                unit={Math.round(100 * s.throttle) + '%'}
              />
            </div>
            <Slider
              name="Crank"
              value={s.angle}
              max={720}
              step={1}
              fn={scrub}
              unit={Math.floor(s.angle) + '° / 720°'}
            />
          </footer>
        </section>
        {right && !training && (
          <aside className="al-right" ref={side}>
            <div className="al-between">
              <h3>{mode === 'Explore' ? 'Inspector' : mode}</h3>
              <Icon i={PanelRight} t="Close inspector" fn={() => R(false)} />
            </div>
            {mode === 'Career' ? (
              <Career {...{ s, refresh, changeMode, notify }} />
            ) : mode === 'Explore' ? (
              <>
                {part ? (
                  <>
                    <div className="al-cap">{part.system}</div>
                    <h2>{part.name}</h2>
                    <p>{part.description}</p>
                    {!diagram && (
                      <div className="al-row">
                        <button onClick={() => set({ isolate: !isolate })} aria-pressed={isolate}>
                          Isolate
                        </button>
                        <button onClick={() => toggle(selected)}>
                          {hidden.includes(selected) ? 'Show' : 'Hide'}
                        </button>
                        <button onClick={() => set({ selected: '', isolate: false })}>Deselect</button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="al-cap">Sinon S1 / Powertrain</div>
                    <h2>Inline-four</h2>
                    <p>1.8 L · DOHC · 16 valves · Gasoline</p>
                    <small>Training simulation · Fictional specifications</small>
                  </>
                )}
                <hr />
                <select
                  aria-label="Trace system"
                  value={lab.path || ''}
                  onChange={(e) => {
                    const id = e.target.value
                    if (!id) {
                      set({ path: null })
                      return
                    }
                    const ids = paths[id].ids
                    set({
                      path: id,
                      selected: '',
                      isolate: false,
                      car: parts.some((p) => p.car && ids.includes(p.id)),
                      hidden: [],
                      section: false,
                      opacity: 1,
                      explode: 0,
                    })
                    api.current?.reset()
                  }}
                >
                  <option value="">Trace a system</option>
                  {Object.keys(paths).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                {path && (
                  <>
                    <b style={{ color: path.color }}>
                      {Number(path.value(s)[0]).toFixed(1)} {path.value(s)[1]}
                    </b>
                    <p>{path.note}</p>
                    <div className="al-row">
                      {path.ids.map((id, i) => (
                        <button key={id} aria-pressed={id === selected} onClick={() => select(id)}>
                          {i + 1} · {parts.find((p) => p.id === id)?.name}
                        </button>
                      ))}
                    </div>
                    <small>Representative path · shaded by connection, independent of flow rate</small>
                  </>
                )}
                <Timing lab={lab} refresh={refresh} scrub={scrub} />
                <hr />
                <div className="al-cap">Live readings</div>
                {Object.entries({
                  Coolant: s.temp.toFixed(1) + ' °C',
                  'Oil pressure': Math.round(s.oilPressure) + ' kPa',
                  'Fuel rail': Math.round(s.fuelPressure) + ' kPa',
                  Battery: s.voltage.toFixed(1) + ' V',
                  'Cam angle': Math.floor(s.angle / 2) + '°',
                }).map(([k, v]) => (
                  <div className="al-between" key={k}>
                    <small>{k}</small>
                    <b>{v}</b>
                  </div>
                ))}
              </>
            ) : ['Repair', 'Diagnose'].includes(mode) ? (
              <>
                {tool !== 'Access' && accessButtons}
                {!diagram && isolate && (
                  <button
                    onClick={() => {
                      set({ isolate: false })
                      api.current.reset()
                    }}
                  >
                    {s.removed.includes(selected) ? 'Tray' : 'Isolated'} · {part?.name} · Return to
                    assembly
                  </button>
                )}
                <Service
                  changeMode={changeMode}
                  guided={guided}
                  catalog={parts}
                  {...{ s, selected, select, refresh, mode, hood: lab.hood, lift: lab.lift }}
                />
              </>
            ) : (
              <Learn {...{ s, selected, select, refresh, parts, mode, changeMode }} />
            )}
            {!live && (s.temp > 38 || s.oilTemp > 45) && (
              <button
                onClick={() => {
                  advance(s, 3600)
                  refresh()
                }}
              >
                Cool for one simulated hour
              </button>
            )}
            {s.reason && <p className="al-warn">{s.reason}</p>}
          </aside>
        )}
      </div>
      {kit && (
        <Toolbox
          notify={notify}
          s={s}
          free={entry === 'free'}
          request={kit}
          viewer={diagram ? null : viewer}
          refresh={refresh}
          close={(cancel) => {
            if (cancel && kit.required) return home()
            const next = kit.required && requiredPractice(s, mode)
            setKit(next ? { id: next, required: true } : null)
          }}
          key={kit.id || 'practice'}
        />
      )}
    </main>
  )
}
