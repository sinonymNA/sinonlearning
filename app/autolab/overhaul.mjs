// Dedicated power-unit stand. Macroscopic subassemblies attached to a lifted
// unit follow it to the parts tray. The four jobs share actual removal rules.
import { deckStep, turnBolt } from './deck.mjs'
import { nextMark, initialLayout, handTurn, adjustMark } from './timingStand.mjs'
import { injectFault, cycle } from './sim.mjs'
export const benchOrders = {
  timing: [
    'Timing chain service',
    'chain',
    'Pin the crank and both cams at cylinder 1 firing TDC. Replace the chain, restore tension and prove alignment across 720 degrees.',
    'stretch',
  ],
  headService: [
    'Cylinder head removal',
    'head',
    'Isolate the cold power unit. Remove the complete head, inspect its face, replace the sealing set and verify compression.',
    'deck',
  ],
  headSeal: [
    'Head gasket replacement',
    'headGasket',
    'Confirm cylinder 3 leakage into the coolant fixture, inspect the sealing faces and retest cylinder spread after replacing the gasket.',
    'compression',
  ],
  rebuild: [
    'Engine teardown and rebuild',
    'crank',
    'Strip the short block and valve train on the dedicated stand. Gauge journals, rings and bores. Refit the matched parts and prime before restart.',
    'bearingWear',
  ],
}
const cylinders = [1, 2, 3, 4]
const sides = ['intake', 'exhaust']
const count = Array.from({ length: 5 }, (_, i) => i + 1)
const valveIds = sides.flatMap((side) =>
  cylinders.flatMap((n) => ['', 'B'].map((b) => [side + 'Spring' + n + b, side + 'Valve' + n + b])),
)
const layers = [
  ['connector', 'coilBolt', 'coil', 'plug'].map((k) => cylinders.map((n) => k + n)),
  [['oilCap'], ['coverBolts'], ['cover'], ['camSeal'], ['tensioner'], ['chain']],
]
const topEnd = [...layers.flat(1)]
const strippedHead = [
  ['intakeGear', 'exhaustGear'],
  ['intakeCam', 'exhaustCam'],
  valveIds.map((p) => p[0]),
  valveIds.map((p) => p[1]),
]
const headAccess = [['fuelRail', 'intake', 'exhaustManifold'], ['headBolts'], ['head'], ['headGasket']]
const bottom = [
  ['flywheel', 'drain'],
  ['sump'],
  ['pickup', 'oilPump', 'oilFilter', 'crankGear'],
  cylinders.map((n) => 'rodBearing' + n),
  cylinders.map((n) => 'piston' + n),
  cylinders.map((n) => 'rings' + n),
  cylinders.map((n) => 'pin' + n),
  cylinders.map((n) => 'rod' + n),
  count.map((n) => 'mainCap' + n),
  ['crank'],
  count.map((n) => 'mainBearing' + n),
]
function groups(job) {
  if (job === 'timing') return topEnd
  if (job === 'rebuild')
    return [...topEnd, ...strippedHead.slice(0, 2), ...headAccess, ...strippedHead.slice(2), ...bottom]
  return [...topEnd, ...headAccess]
}
function specs(id) {
  if (id.includes('Spring')) return ['Spring compressor', 'Spring compressor']
  if (id.startsWith('rings')) return ['Ring expander', 'Ring expander']
  if (id.startsWith('piston')) return ['Rod guide', 'Ring compressor']
  if (id.startsWith('pin')) return ['Pin puller', 'Pin press']
  if (id.startsWith('plug')) return ['Plug socket', 'Torque wrench']
  if (id === 'head' || id === 'crank') return ['Stand hoist', 'Stand hoist']
  if (id === 'headBolts') return ['Reverse-sequence socket', 'By hand']
  if (id === 'tensioner') return ['Tensioner pin', 'Tensioner pin']
  if (id === 'chain') return ['By hand', 'Timing gauge']
  if (
    /Cam$|Gear$|Bolt|^mainCap|^rodBearing|^sump|^pickup|^oilPump|^drain|^flywheel|^fuelRail|Manifold$|^intake$/.test(
      id,
    )
  )
    return ['Bench ratchet', 'Torque wrench']
  return ['By hand', 'By hand']
}
const freshSeal = (id) => ['camSeal', 'headGasket', 'headBolts', 'oilFilter'].includes(id)
function renew(w, id) {
  return (
    freshSeal(id) ||
    (w.job === 'timing' && id === 'chain') ||
    (w.job === 'rebuild' && /^(rings|mainBearing|rodBearing)/.test(id))
  )
}
const tools = [
  'Angle torque fixture',
  'Power unit stand',
  'Crank turning bar',
  'Timing pins',
  'Leak-down tester',
  'Straightedge',
  'Chain gauge',
  'Bore gauge',
  'Outside micrometer',
  'Feeler gauge',
  'Closed fill station',
  'Pre-oiler',
]
export const benchTools = [...new Set([...tools, ...groups('rebuild').flat(1).flatMap(specs)])]
const measurements = {
  chain: [
    'Chain gauge',
    'Compare pin spacing',
    'Chain elongation is 1.6% against the fictional 1% limit. Replace the chain.',
  ],
  head: [
    'Straightedge',
    'Check deck flatness',
    'Training deck deviation 0.03 mm, below the 0.05 mm inspection limit.',
  ],
  headGasket: [
    'Leak-down tester',
    'Examine seal and test coolant jacket',
    'Cylinder 3 has a failed fire ring and a path to the jacket. Fit a fresh gasket.',
  ],
  crank: [
    'Outside micrometer',
    'Measure journal diameters',
    'Journal taper 0.004 mm, within the simulated 0.01 mm allowance. Preserve cap locations.',
  ],
}
for (const n of cylinders) {
  measurements['liner' + n] = [
    'Bore gauge',
    'Check bore taper',
    'Cylinder ' +
      n +
      ' taper ' +
      (0.006 + 0.002 * n).toFixed(3) +
      ' mm. All four remain within the 0.03 mm training allowance.',
  ]
  measurements['rings' + n] = [
    'Feeler gauge',
    'Check squared ring end gap',
    'End gap ' +
      (0.68 + n * 0.025).toFixed(2) +
      ' mm exceeds the simulation allowance of 0.60 mm. Renew this pack.',
  ]
}
function samples(w) {
  if (w.job === 'timing') return ['chain']
  const ids = ['head', ...(w.job === 'headService' ? [] : ['headGasket'])]
  if (w.job === 'rebuild') ids.push('crank', ...cylinders.flatMap((n) => ['liner' + n, 'rings' + n]))
  return ids
}
const step = (id, action, tool, label) => ({ id, action, tool, label })
function available(s) {
  const w = s.service
  const has = (id) => s.removed.includes(id)
  if (!w.mounted)
    return [step('block', 'mount', 'Power unit stand', 'Isolate, recover fluids and mount on stand')]
  if (w.job === 'headSeal' && !w.leakLocated)
    return [step('plug3', 'localize', 'Leak-down tester', 'Check cylinder 3 leakage path')]
  if (!w.pinned && !w.stripped) {
    if (s.angle % 720 !== 0)
      return [step('crank', 'tdc', 'Crank turning bar', 'Turn to cylinder 1 firing TDC')]
    return [step('crank', 'pin', 'Timing pins', 'Lock crank and both cams')]
  }
  const stages = groups(w.job)
  if (!w.stripped) {
    const layer = stages.find((ids) => ids.some((id) => !has(id)))
    if (layer?.includes('headBolts')) {
      const release = deckStep(w, 'release')
      if (release) return [release]
    }
    if (layer)
      return layer.filter((id) => !has(id)).map((id) => step(id, 'remove', specs(id)[0], 'Remove'))
  }
  const inspections = samples(w).filter((id) => !w.checked.includes(id))
  if (inspections.length)
    return inspections.map((id) => step(id, 'inspect', ...measurements[id].slice(0, 2)))
  if (w.job === 'timing' && has('chain') && nextMark(w)) return [nextMark(w)]
  if (w.replaced.includes('headBolts') && w.deck) {
    const tighten = deckStep(w, 'tighten')
    if (tighten) return [tighten]
  }
  if (s.removed.length) {
    const layer = [...stages].reverse().find((ids) => ids.some(has))
    return layer
      .filter(has)
      .map((id) =>
        step(id, renew(w, id) ? 'replace' : 'install', specs(id)[1], renew(w, id) ? 'Renew' : 'Refit'),
      )
  }
  if (w.pinned) return [step('crank', 'unpin', 'Timing pins', 'Release timing pins')]
  if (w.job === 'timing' && !w.timingPass)
    return [step('crank', 'quarter', 'Crank turning bar', 'Hand-turn the crank by 90°')]
  if (!w.timingPass)
    return [step('crank', 'rotate', 'Crank turning bar', 'Hand-turn two revolutions and verify timing')]
  if (!w.filled)
    return [
      step(
        'reservoir',
        'commission',
        'Closed fill station',
        'Reconnect and pressure-test sealed circuits',
      ),
    ]
  if (!w.primed) return [step('oilPump', 'prime', 'Pre-oiler', 'Prime the galleries before restart')]
  return [{ action: 'unlock', label: 'Release lockout' }]
}
export function standGuide(s, { hood, lift }) {
  const w = s.service
  if (!w.locked)
    return w.primed
      ? { action: 'verify', label: 'Start and check compression and pressure' }
      : { action: 'lock', label: 'Stop and secure the vehicle' }
  if (!hood || lift) return { label: 'Lower lift and open hood' }
  return available(s)[0]
}
export function standWork(s, { action, id, tool, hood, lift, bolt }, pass, refuse) {
  const w = s.service
  if (!hood || lift) return refuse('The cold stand requires open hood access at ground level.', true)
  if (Math.max(s.oilTemp, s.temp) > 40 || s.coolantPressure > 8)
    return refuse('Cool and depressurize before mounting.', true)
  if (!w.mounted && action === 'unlock') {
    w.locked = false
    return pass('Lockout released.')
  }
  if (['advanceMark', 'retardMark'].includes(action))
    return adjustMark(s, { action, id, tool }, pass, refuse)
  if (w.job === 'timing' && id === 'chain' && action === 'replace' && nextMark(w))
    return refuse(
      'Trial marks disagree with the pins. Correct both offsets before seating the chain.',
      true,
    )
  const valid = available(s)
  const item = valid.find((x) => x.action === action && (!x.id || x.id === id))
  if (!item)
    return refuse(
      'Blocked by the stand interlock. Check alignment, component dependencies and inspection results.',
      true,
    )
  if (item.tool && item.tool !== tool) return refuse('Use ' + item.tool + ' for this operation.')
  if (action === 'bolt') return turnBolt(w, item, bolt, pass, refuse)
  if (action === 'mount') {
    w.mounted = true
    w.collected = [s.oil, s.coolant]
    s.oil = s.coolant = s.fuelPressure = s.voltage = 0
    return pass(
      'Ground and fuel isolated. Hoist and stand latched. Oil and coolant captured in separate tanks.',
    )
  }
  if (action === 'localize') {
    w.leakLocated = true
    return pass('Leak-down bubbles at the coolant fixture. Cylinder 3 requires inspection at the deck.')
  }
  if (action === 'tdc') {
    s.angle = 0
    return pass('Cylinder 1 at firing TDC. Check the crank and both cam references.')
  }
  if (action === 'pin') {
    w.pinned = true
    return pass('All three references locked. Spring forces restrained.')
  }
  if (action === 'remove') {
    if (w.pinned && s.angle % 720) return refuse('Crank position changed. Return to firing TDC.', true)
    s.removed.push(id)
    w.removedOnce.push(id)
    if (s.removed.length === groups(w.job).flat(1).length) w.stripped = true
    return pass(id + ' secured in its indexed tray location.')
  }
  if (action === 'inspect') {
    if (w.job === 'timing' && id === 'chain') w.layout = initialLayout()
    w.checked.push(id)
    return pass(measurements[id][2])
  }
  if (['install', 'replace'].includes(action)) {
    if (id === 'chain' && (s.angle % 720 || !w.pinned))
      return refuse('Align both cam references at firing TDC first.')
    if (w.job === 'timing' && id === 'chain') w.layout ??= { intake: 0, exhaust: 0 }
    if (id === 'headBolts') w.deck ??= { release: [], tighten: [] }
    if (action === 'replace') w.replaced.push(id)
    s.removed = s.removed.filter((k) => k !== id)
    if (id === 'headBolts') return pass('Fresh bolts started by hand. Complete both tightening passes.')
    return pass(id + ' seated and secured on the stand.')
  }
  if (action === 'quarter') return handTurn(s, pass, refuse)
  if (action === 'unpin') {
    if (w.job === 'timing') w.layout ??= { intake: 0, exhaust: 0 }
    w.pinned = false
    return pass('Pins withdrawn. Turn by hand before using the starter.')
  }
  if (action === 'rotate') {
    if (s.angle % 720) return refuse('Begin at firing TDC.')
    for (let a = 0; a <= 720; a += 5) {
      for (let n = 1; n <= 4; n++) {
        const c = cycle(a, n)
        if (c.pinY + 26 + Math.max(c.intake, c.exhaust) >= 224)
          return refuse('Insufficient nominal piston-to-valve clearance.')
      }
    }
    w.timingPass = true
    return pass('Two crank turns and one cam turn checked in 5° increments. Nominal clearance passes.')
  }
  if (action === 'commission') {
    s.coolant = 6
    s.oil = 4
    w.filled = true
    return pass('Power unit remounted. Supply connections restored. Cold pressure fixture sealed.')
  }
  if (action === 'prime') {
    w.primed = true
    return pass('Pre-oiler supplied the bearing gallery.')
  }
  if (action === 'unlock') {
    w.locked = false
    w.mounted = false
    injectFault(s, '')
    return pass('Lockout released. Start in neutral and verify oil pressure and cylinder balance.')
  }
}
export function onStand(s, id) {
  const has = (k) => s.removed.includes(k)
  if (has('head') && (/^(intake|exhaust)(Cam|Valve|Guide|Spring|Gear)/.test(id) || id === 'headRear'))
    return true
  if (has('headGasket') && id === 'gasketRear') return true
  if (has('fuelRail') && id.startsWith('injector')) return true
  if (has('intake') && ['vacuumHose', 'throttle', 'butterfly'].includes(id)) return true
  if (has('sump') && id === 'drain') return true
  if (has('piston' + id.slice(-1)) && /^(pin|rod|rings)\d$/.test(id)) return true
  if (s.service?.mounted && id.startsWith('charge')) return true
  return false
}
// Coach wording for hand operations on the stand. Tool steps are explained by
// their fixtures. Never fall back to the generic filter or lid wording here.
const renewal = {
  camSeal: 'Clean both sealing surfaces. Seat the new seal in its groove without twisting it.',
  headGasket:
    'Clean both deck faces. Lay the new gasket over the dowels with its marked side up. Never reuse a crushed fire ring.',
  headBolts:
    'Start the new stretch bolts by hand. They yield when tightened, so the old set is never reused.',
  oilFilter: 'Oil the new seal and hand-tighten the filter to its training mark.',
  mainBearing:
    'Seat the new shell with its tab in the saddle notch. Oil only the running face, never the back.',
}
export function standAdvice(step) {
  if (!step?.action) return ''
  if (step.action === 'replace')
    return renewal[step.id.replace(/\d+$/, '')] || 'Fit the new part from the overhaul kit.'
  if (step.action === 'remove')
    return 'Lift it free by hand and place it in its indexed tray slot. Matched parts must return to the same position.'
  if (step.action === 'install')
    return 'Take it from its indexed tray slot. Refit it in the same position and orientation.'
  if (step.action === 'unlock')
    return 'Both circuits are filled and the galleries primed. Clear the stand and release the lockout.'
  if (step.action === 'lock')
    return 'The S1 is coming off the car onto the stand. Secure the ignition and set the parking brake first.'
  return ''
}
