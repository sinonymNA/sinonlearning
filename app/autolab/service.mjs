import { benchOrders, benchTools, standGuide, standWork } from './overhaul.mjs'
import { clutchTest } from './transaxle.mjs'
import {
  supportJobs,
  fuelJobs,
  fuelParts,
  axleJobs,
  frictionJob,
  brakeCheck,
  bench,
  checkRun,
  circuits,
  wetParts,
} from './fixtures.mjs'
import { advance, fresh, injectFault, clearCodes } from './sim.mjs'

// [finding, complaint, follow-up, tool, test point, positive evidence, repair order]
// A complaint alone is intentionally insufficient for submitting a diagnosis.
export const cases = {
  battery: [
    'Discharged battery',
    'It barely turns over.',
    'The cabin lamp was on overnight.',
    'Battery tester',
    'battery',
    'State of charge too low for reliable cranking. Test again after charging before condemning the battery.',
    'battery',
  ],
  alternator: [
    'Charging failure',
    'I keep needing a jump.',
    'The charge lamp stayed on during the drive.',
    'Multimeter',
    'alternator',
    'Running voltage fails to rise above resting voltage.',
  ],
  starter: [
    'Failed starter',
    'It clicks but will not turn.',
    'The lights stay bright.',
    'Multimeter',
    'starter',
    'Supply reaches the starter, but the motor stays stationary.',
  ],
  terminal: [
    'Loose ground terminal',
    'It barely turns over.',
    'This started right after battery service.',
    'Flashlight',
    'terminalNeg',
    'Ground clamp has shifted and can rotate on its post.',
    'terminal',
  ],
  fuse: [
    'Open pump fuse',
    'It cranks but never catches.',
    'I no longer hear the pump prime.',
    'Flashlight',
    'fuse',
    'Pump fuse link melted. Check for a short before replacing.',
  ],
  coil3: [
    'Coil 3 breakdown',
    'The engine shakes at idle.',
    'It gets worse after rain.',
    'Flashlight',
    'coil3',
    'Carbon tracking down the coil boot suggests high voltage leakage.',
    'coil',
  ],
  plug3: [
    'Worn plug 3',
    'The engine shakes at idle.',
    'The plugs have never been serviced.',
    'Plug gauge',
    'plug3',
    'Eroded electrode. Gap exceeds the training reference.',
    'plug',
  ],
  vacuum: [
    'Unmetered air leak',
    'The idle hunts at traffic lights.',
    'There is a hiss after the throttle.',
    'Smoke tester',
    'airBox',
    'Test smoke escapes a split vacuum hose downstream of the meter.',
  ],
  airFilter: [
    'Restricted air filter',
    'It loses power uphill.',
    'I commute over a dirt road.',
    'Flashlight',
    'airFilter',
    'Packed pleats restrict the air inlet.',
    'air',
  ],
  maf: [
    'Biased airflow meter',
    'It loses power uphill.',
    'The problem began after intake work.',
    'Signal probe',
    'maf',
    'Sensor output is biased low against the reference airflow.',
    'maf',
  ],
  o2: [
    'Oxygen sensor fault',
    'Fuel economy has dropped.',
    'There is a warning lamp even on long trips.',
    'Signal probe',
    'oxygen',
    'Sensor fails the simulated rich-to-lean response check.',
  ],
  injector3: [
    'Injector 3 restriction',
    'The engine shakes at idle.',
    'It started after a fuel stop.',
    'Balance tester',
    'injector3',
    'Injector 3 causes less rail pressure drop than its peers.',
  ],
  fuelPump: [
    'Low fuel pressure',
    'It struggles under load.',
    'It gets worse on long hills.',
    'Fuel gauge',
    'fuelPump',
    'Delivery pressure is below the 350 kPa training baseline.',
  ],
  compression: [
    'Compression loss',
    'The engine shakes at idle.',
    'The cranking rhythm sounds uneven.',
    'Compression tester',
    'plug3',
    'One cylinder reads well below the other three.',
  ],
  coolantLeak: [
    'Radiator hose leak',
    'The temperature gauge climbs.',
    'There is a puddle near the front.',
    'Pressure tester',
    'hose',
    'Pressure decays and coolant beads at the hose seam.',
  ],
  thermostat: [
    'Thermostat stuck shut',
    'The temperature gauge climbs.',
    'The radiator feels cold while the engine gets hot.',
    'Bench tester',
    'thermostat',
    'No opening at the simulated operating temperature.',
  ],
  thermostatOpen: [
    'Thermostat stuck open',
    'The heater barely warms up.',
    'It gets colder at highway speed.',
    'Bench tester',
    'thermostat',
    'Valve remains open in the cold bath.',
  ],
  fan: [
    'Cooling fan failure',
    'It heats up in traffic.',
    'Temperature recovers when moving.',
    'Signal probe',
    'fan',
    'Commanded fan cycle produces no rotation despite supply voltage.',
  ],
  oilPump: [
    'Oil pump pressure loss',
    'The oil lamp stays on.',
    'I stopped immediately. The dipstick looks normal.',
    'Oil gauge',
    'oilFilter',
    'Pressure remains below the training threshold despite normal fill.',
  ],
  oilLeak: [
    'Oil filter seal leak',
    'Oil appears on the driveway.',
    'There is a fresh spot after every trip.',
    'Flashlight',
    'oilFilter',
    'Fresh oil tracks from the filter seal.',
    'oil',
  ],
  pads: [
    'Worn front pads',
    'Brakes squeal.',
    'The noise stops when I release the pedal.',
    'Pad gauge',
    'pad1',
    'Low remaining friction material. Inspect both sides of the axle.',
  ],
  rotor: [
    'Excess disc runout',
    'The steering wheel pulses.',
    'It only happens under braking.',
    'Dial indicator',
    'rotor1',
    'Disc deflection exceeds training tolerance. Check the hub too.',
  ],
  bearing: [
    'Front bearing wear',
    'There is a speed-related hum.',
    'The noise changes during bends.',
    'Dial indicator',
    'bearing1',
    'Excessive play at the unloaded bearing.',
  ],
  strut: [
    'Strut seal failure',
    'The front keeps bouncing.',
    'There is oil inside the wheel well.',
    'Flashlight',
    'strut1',
    'Damper oil trails down the strut.',
  ],
  abs: [
    'Wheel speed sensor fault',
    'The ABS light comes on.',
    'It appears as soon as I move.',
    'Signal probe',
    'speed1',
    'One wheel drops out on the 30 km/h simulated roller test.',
  ],
}

const hand = 'By hand',
  torque = 'Torque wrench',
  inspect = 'Flashlight'
const part = (name, requires = [], remove = hand, install = remove, access = 'hood') => ({
  name,
  requires,
  remove,
  install,
  access,
})
export const parts = {
  gearbox: part(
    'Transaxle assembly',
    ['starter', 'axle1', 'axle2'],
    'Bellhousing socket',
    torque,
    'lift',
  ),
  pressurePlate: part('Pressure plate', ['gearbox'], 'Diaphragm fixture', torque, 'lift'),
  clutch: part('Clutch disc', ['pressurePlate'], hand, hand, 'lift'),
  airClips: part('Air box clips'),
  airBox: part('Air box lid', ['airClips']),
  airFilter: part('Air filter', ['airBox']),
  cabinDoor: part('Cabin filter door', [], hand, hand, 'cabin'),
  cabinFilter: part('Cabin filter', ['cabinDoor'], hand, hand, 'cabin'),
  terminalNeg: part('Negative clamp', [], '10 mm ratchet', torque),
  terminalPos: part('Positive clamp', ['terminalNeg'], '10 mm ratchet', torque),
  batteryClamp: part('Hold-down', ['terminalNeg', 'terminalPos'], '13 mm ratchet', torque),
  battery: part('Battery', ['batteryClamp']),
  drain: part('Drain plug', [], '14 mm ratchet', torque, 'lift'),
  oilFilter: part('Oil filter', ['drain'], 'Filter wrench', hand, 'lift'),
  oilCap: part('Oil filler cap'),
  maf: part('Airflow meter', [], 'Torx driver'),
  vacuumHose: part('Vacuum hose', [], 'Clamp pliers'),
  fuelLine: part('Fuel feed', ['terminalNeg'], 'Line release tool'),
  fuelRail: part('Injector rail', ['fuelLine'], '10 mm ratchet', torque),
  injector3: part('Injector 3', ['fuelRail'], 'Clip pliers', hand),
  fuelPump: part(
    'Fuel module',
    ['fuelLine', 'seat3'],
    'Lock ring fixture',
    'Lock ring fixture',
    'cabin',
  ),
  seat3: part('Rear cushion', [], hand, hand, 'cabin'),
  coverBolts: part(
    'Cover fasteners',
    ['coil1', 'coil2', 'coil3', 'coil4', 'oilCap'],
    '10 mm ratchet',
    torque,
  ),
  cover: part('Valve cover', ['coverBolts']),
  camSeal: part('Cover seal', ['cover']),
  sump: part('Oil pan', ['drain'], '10 mm ratchet', torque, 'lift'),
  pickup: part('Pickup tube', ['sump'], '10 mm ratchet', torque, 'lift'),
  oilPump: part('Oil pump', ['belt', 'pickup'], '13 mm ratchet', torque, 'lift'),
  belt: part('Drive belt', ['terminalNeg'], 'Tensioner bar'),
  alternator: part('Alternator', ['belt'], '14 mm ratchet', torque),
  starter: part('Starter', ['terminalNeg'], '14 mm ratchet', torque, 'lift'),
  oxygen: part('Oxygen sensor', ['terminalNeg'], 'Sensor socket', torque, 'lift'),
  fan: part('Fan module', ['terminalNeg'], '10 mm ratchet', torque),
  reservoir: part('Expansion tank'),
  hose: part('Upper hose', [], 'Clamp pliers'),
  returnHose: part('Return hose', [], 'Clamp pliers'),
  thermostat: part('Thermostat', ['hose'], '10 mm ratchet', torque),
  radiator: part('Radiator', ['fan', 'hose', 'returnHose'], '13 mm ratchet', torque),
  waterPump: part('Water pump', ['belt', 'returnHose'], '10 mm ratchet', torque),
  fuse: part('Pump fuse', ['terminalNeg'], 'Fuse puller'),
}
for (let n = 1; n <= 4; n++) {
  parts['connector' + n] = part('Coil lead ' + n)
  parts['coilBolt' + n] = part('Coil bolt ' + n, ['connector' + n], '10 mm ratchet', torque)
  parts['coil' + n] = part('Coil ' + n, ['coilBolt' + n])
  parts['plug' + n] = part('Spark plug ' + n, ['coil' + n], 'Plug socket', torque)
  parts['lug' + n] = part('Lug set ' + n, [], '19 mm socket', torque, 'lift')
  if (n < 3) {
    const side = n === 1 ? 'left' : 'right'
    parts['strut' + n] = part(
      'Loaded ' + side + ' strut',
      ['wheel' + n, 'speed' + n],
      'Strut cradle',
      torque,
      'lift',
    )
    parts['arm' + n] = part(
      'Lower ' + side + ' arm',
      ['wheel' + n],
      'Ball joint separator',
      torque,
      'lift',
    )
    parts['axle' + n] = part(
      'CV axle ' + side,
      ['wheel' + n, 'speed' + n],
      'Axle puller + seal guard',
      torque,
      'lift',
    )
    parts['bearing' + n] = part(
      'Hub ' + side,
      ['rotor' + n, 'speed' + n, 'axle' + n],
      'Hub puller',
      torque,
      'lift',
    )
    parts['caliper' + n] = part(
      'Hang ' + side + ' caliper',
      ['wheel' + n],
      'Slider socket + hook',
      torque,
      'lift',
    )
    parts['pad' + n] = part('Front ' + side + ' pads', ['caliper' + n], hand, 'Piston spreader', 'lift')
    parts['rotor' + n] = part('Front ' + side + ' disc', ['pad' + n], 'Carrier socket', torque, 'lift')
    parts['speed' + n] = part('Wheel sensor ' + n, ['wheel' + n], 'Torx driver', torque, 'lift')
  }
  parts['wheel' + n] = part('Wheel ' + n, ['lug' + n], hand, hand, 'lift')
}

// Required order comes from the part graph, shared across jobs.
for (const [job, entry] of Object.entries({ ...circuits, ...axleJobs })) {
  const fault = entry[3]
  if (cases[fault]) cases[fault][6] = job
}
cases.thermostatOpen[6] = 'thermostat'
cases.compression[6] = 'headSeal'

export const orders = {
  ...benchOrders,
  clutch: [
    'Clutch replacement',
    'clutch',
    'Support the powertrain and withdraw the transaxle. Center the disc before even clamping, then test torque transfer on rollers.',
    'slip',
  ],
  ...circuits,
  ...axleJobs,
  rotation: [
    'Directional tire rotation',
    'wheel1',
    'Compare all four tread depths. Move each tire to the other axle on the same side to preserve rotation direction.',
  ],
  compressionTest: [
    'Cylinder compression survey',
    'plug1',
    'Isolate fuel and ignition, remove all plugs and sample each cylinder with the sealed cranking fixture. Compare the four readings.',
  ],
  air: [
    'Engine air filter',
    'airFilter',
    'Restore inlet flow without letting dirt into the clean side. Seat the gasket evenly.',
  ],
  cabin: [
    'Cabin air filter',
    'cabinFilter',
    'Restore cabin ventilation. Match the airflow arrow to the duct.',
  ],
  battery: [
    'Battery replacement',
    'battery',
    'Replace a known failed unit. Isolate ground first to prevent tool-to-body shorts.',
  ],
  terminal: [
    'Ground connection',
    'terminalNeg',
    'Inspect the clamp and secure it to restore the starter current path.',
  ],
  coil: ['Ignition coil 3', 'coil3', 'Isolate ignition and replace the damaged boot and coil assembly.'],
  plug: [
    'Spark plug 3',
    'plug3',
    'Remove the coil first. Inspect the plug gap and fit a fresh plug in a cold head.',
  ],
  oil: [
    'Oil and filter',
    'oilFilter',
    'Capture used oil, replace the filter and restore the 4 L training fill. Check pressure.',
  ],
  wheel: [
    'Front wheel refit',
    'wheel1',
    'Support the vehicle, inspect the inner rim and torque the lug set in a star pattern.',
  ],
  maf: [
    'Airflow meter',
    'maf',
    'Check the meter signal before replacing the sensor with its connector isolated.',
  ],
}

export const tools = [
  ...new Set([
    hand,
    ...benchTools,
    inspect,
    ...Object.values(parts).flatMap((p) => [p.remove, p.install]),
    'Fuel recovery station',
    'Seal tester',
    'Priming pump',
    'Knuckle support',
    'Geometry fixture',
    'Powertrain cradle',
    'Centering arbor',
    'Coolant recovery unit',
    'Vacuum filler',
    'Pressure tester',
    'Tread gauge',
    'Tire dolly',
    'Drain pan',
    'Funnel',
    'OBD-II scanner',
    ...Object.values(cases).map((c) => c[3]),
  ]),
]
const failed = (w, message, safety = false) => {
  w.mistakes++
  if (safety) w.safety++
  return { ok: false, message }
}
const pass = (message) => ({ ok: true, message })
const active = (s) => ['running', 'cranking'].includes(s.status)
const refit = (job) => ['terminal', 'wheel', 'rotation', 'compressionTest'].includes(job)
export function begin(s, job, fault = '', now = Date.now()) {
  const old = s.service
  if (active(s) || s.speed > 0 || s.removed.length || old?.locked)
    return { ok: false, message: 'Stop, reinstall all parts and release lockout first.' }
  const history = old?.history || []
  if (old && !old.done)
    history.push({ job: old.job, diagnosis: !!old.caseId, abandoned: true, mistakes: old.mistakes })
  Object.assign(s, fresh())
  s.service = {
    job,
    caseId: fault,
    started: now,
    history,
    locked: false,
    tests: 0,
    mistakes: 0,
    hints: 0,
    safety: 0,
    observed: [],
    removedOnce: [],
    checked: [],
    replaced: [],
    waste: 0,
    unnecessary: 0,
    incorrect: 0,
  }
  const preset = {
    air: 'airFilter',
    battery: 'battery',
    terminal: 'terminal',
    coil: 'coil3',
    plug: 'plug3',
    oil: 'oilLeak',
    maf: 'maf',
  }
  injectFault(s, fault || preset[job] || orders[job]?.[3] || '')
  if (job === 'rotation') s.tires = [5.3, 5.1, 5.8, 5.7].map((tread, i) => ({ source: i + 1, tread }))
  if (job === 'compressionTest') s.service.samples = {}
  if (fuelJobs.includes(job) || ['injector3', 'fuelPump'].includes(fault))
    s.fuelPressure = fault === 'fuelPump' || job === 'fuelPump' ? 225 : 350
  return pass(
    fault
      ? 'Interview the customer and collect evidence.'
      : 'Training vehicle reset. Secure the vehicle before working.',
  )
}
export function newCase(s, random = Math.random) {
  const pool = Object.keys(cases).filter((id) => id !== s.service?.caseId)
  return begin(s, '', pool[Math.floor(random() * pool.length)])
}

const live = ['alternator', 'fuelPump', 'oilPump', 'maf']
function reading(s, id) {
  const fields = {
    battery: (s.charge * 100).toFixed(0) + '% charge',
    alternator: s.voltage.toFixed(1) + ' V',
    starter: s.starterVoltage.toFixed(2) + ' V supply',
    compression: s.compression.join(' / ') + ' kPa',
    maf: s.airflow.toFixed(1) + ' g/s',
    fuelPump: s.fuelPressure.toFixed(0) + ' kPa',
    oilPump: s.oilPressure.toFixed(0) + ' kPa',
    pads: s.padMm + ' mm',
    bearing: s.playMm + ' mm',
    rotor: s.runoutMm + ' mm',
    abs: s.absSpeed + ' km/h',
  }
  return fields[id] || ''
}
export function test(s, id, tool, point) {
  const w = s.service
  function record(message) {
    w.tests++
    const entry = {
      tool,
      point: tool === 'OBD-II scanner' ? 'OBD-II' : point,
      rpm: Math.round(s.rpm),
      message,
    }
    w.evidence = [entry, ...(w.evidence || [])].slice(0, 30)
    return pass(message)
  }
  if (tool === 'OBD-II scanner') {
    const f = s.freeze
    return record(
      'DTCs · ' +
        (s.codes.join(', ') || 'none') +
        (f
          ? ' · Snapshot ' +
            f.code +
            ' at ' +
            Math.round(f.rpm) +
            ' rpm, ' +
            Number(f.temp).toFixed(1) +
            ' °C.'
          : ''),
    )
  }
  const c = cases[id]
  if (!c || c[3] !== tool || point !== c[4])
    return failed(w, 'Match the instrument and test point to the hypothesis.')
  if (live.includes(id) && s.status !== 'running')
    return failed(w, 'This reading requires a running engine. Use the remote sensor.')
  if (!live.includes(id) && active(s))
    return failed(w, 'Stop the engine before the isolated test.', true)
  if (id === 'coolantLeak' && s.temp > 45) return failed(w, 'Let the system cool below 45 °C.', true)
  w.observed.push(id)
  return record(
    [reading(s, id), s.fault === id ? c[5] : 'Normal result for this check.']
      .filter(Boolean)
      .join(' · '),
  )
}
function finish(s, now) {
  const w = s.service
  const score = Math.max(
    0,
    100 - w.mistakes * 5 - w.hints * 2 - w.unnecessary * 8 - Math.max(0, w.tests - 3) * 2,
  )
  w.history.push({
    job: w.job,
    diagnosis: !!w.caseId,
    caseId: w.caseId,
    exam: !!w.exam,
    score,
    seconds: Math.round((now - w.started) / 1000),
    tests: w.tests,
    mistakes: w.mistakes,
    safety: w.safety,
    hints: w.hints,
    unnecessary: w.unnecessary,
    incorrect: w.incorrect,
  })
  w.done = true
  return pass(
    (w.job ? 'Repair verified' : 'Diagnosis confirmed · refer for workshop repair') +
      ' · ' +
      score +
      '/100',
  )
}
export function diagnose(s, id, now = Date.now()) {
  const w = s.service
  if (!w.caseId || w.job || w.done) return failed(w, 'No open diagnosis.')
  if (!w.observed.includes(id)) return failed(w, 'Collect a test result for the hypothesis first.')
  if (id !== w.caseId) {
    w.incorrect++
    return failed(w, 'Your evidence does not explain the complaint. Test another system.')
  }
  w.job = cases[id][6] || ''
  return w.job ? pass('Diagnosis confirmed. Complete the repair on this vehicle.') : finish(s, now)
}

const missing = (s, id) => s.removed.includes(id)
const info = (s, id) => {
  const w = s.service
  if (id === orders[w.job][1] && s.fault && bench(s, id)) return bench(s, id)
  if (id.startsWith('pad'))
    return 'Friction material ' + s.padMm + ' mm. Inspect for taper and replace across the axle.'
  if (id.startsWith('rotor'))
    return (
      'Indicated runout ' + (id === 'rotor1' ? s.runoutMm : 0.025) + ' mm. Verify the hub face is clean.'
    )
  if (id === 'cabinFilter') return 'Debris blocks the pleats. Fit a clean filter.'
  if (w.job === 'rotation' && wheels.includes(id)) {
    const t = s.tires[wheels.indexOf(id)]
    return 'Tire ' + t.source + ' · ' + t.tread + ' mm remaining. Keep on the same side.'
  }
  if (id.startsWith('wheel')) return 'No visible rim cracks or bead damage. Refit the wheel.'
  if (w.replaced.includes(id)) return 'New part. Compare fit and orientation before assembly.'
  const c = cases[s.fault]
  return c && c[4] === id ? c[5] : 'No visible defect.'
}
const wheels = ['wheel1', 'wheel2', 'wheel3', 'wheel4']
const plugs = ['plug1', 'plug2', 'plug3', 'plug4']
function targets(w) {
  if (w.job === 'rotation') return wheels
  if (w.job === 'compressionTest') return plugs
  return axleJobs[w.job]?.[4] || [orders[w.job][1]]
}
function remaining(w) {
  return targets(w).filter(
    (id) => !w.checked.includes(id) || (!refit(w.job) && !w.replaced.includes(id)),
  )
}
function ready(s) {
  const w = s.service
  const id = orders[w.job][1]
  if (benchOrders[w.job])
    return (
      w.primed &&
      w.timingPass &&
      w.filled &&
      !w.mounted &&
      !s.removed.length &&
      !s.fault &&
      Math.min(...s.compression) > 1000
    )
  return (
    (w.job !== 'rotation' || s.tires.every((t, i) => t.source === ((i + 2) % 4) + 1)) &&
    (w.job !== 'compressionTest' || w.surveyPass) &&
    (!supportJobs.includes(w.job) || w.geometryPass) &&
    (!fuelJobs.includes(w.job) || w.leakPass) &&
    (w.job !== 'oilPump' || w.primed) &&
    !remaining(w).length &&
    (!frictionJob(w.job) || w.seated) &&
    (!wetParts.includes(id) || w.pressurePass) &&
    w.checked.includes(id) &&
    !s.removed.length &&
    !s.fault &&
    (refit(w.job) || w.replaced.includes(id)) &&
    (w.job !== 'oil' || (w.waste > 0 && s.oil === 4))
  )
}
export function work(s, { action, id, tool, hood, lift, bolt, now = Date.now() }) {
  const w = s.service,
    part = parts[id]
  const refuse = (msg, safety = false) => failed(w, msg, safety)
  if (!w?.job || w.done) return { ok: false, message: 'Open a repair order first.' }
  if (action === 'warm') {
    if (!ready(s) || w.locked || lift || s.status !== 'running' || s.gear || s.speed > 0)
      return refuse('Reassemble and run at idle in neutral first.', true)
    if (!['thermostat', 'waterPump', 'radiator', 'fan', 'oxygen'].includes(w.job))
      return refuse('No warm test specified.')
    const saved = [s.throttle, s.load]
    s.throttle = 0
    s.load = 0
    for (let i = 0; i < 480 && s.status === 'running'; i++) {
      advance(s, 1)
      if (i >= 2 && !checkRun(s)) break
    }
    ;[s.throttle, s.load] = saved
    return pass(
      'Stationary test · ' +
        s.temp.toFixed(1) +
        ' °C · radiator flow ' +
        Math.round(s.circulation * 100) +
        '% · fan ' +
        (s.fan ? 'on' : 'off') +
        ' · oxygen ' +
        s.o2.toFixed(2) +
        ' V',
    )
  }
  if (action === 'verify') {
    if (w.locked || !ready(s) || lift)
      return refuse('Complete the job, release lockout and lower the lift first.')
    if (brakeCheck(s)) return refuse(brakeCheck(s))
    if (w.job === 'abs' && s.absSpeed !== 30)
      return refuse('Check the speed pickup against the roller reference.')
    if (
      !axleJobs[w.job] &&
      !['wheel', 'rotation'].includes(w.job) &&
      (s.status !== 'running' ||
        s.runTime < 1 ||
        s.voltage < 13 ||
        s.oilPressure < 60 ||
        s.ignition.includes(false))
    )
      return refuse(
        'Start the engine and check charging, oil pressure and spark after one simulated second.',
      )
    const error = w.job === 'clutch' ? clutchTest(s) : checkRun(s)
    if (error) return refuse(error)
    return finish(s, now)
  }
  if (s.speed > 0) return refuse('Stop the vehicle before service.', true)
  if (active(s)) return refuse('Stop the engine. Pause does not isolate rotating parts.', true)
  if (action === 'lock') {
    if (w.mounted) return refuse('The unit is already mounted.')
    if (w.primed && benchOrders[w.job]) return refuse('Unit already commissioned. Start and verify.')
    w.locked = true
    return pass('Ignition secured · parking brake set · PPE on.')
  }
  if (!w.locked) return refuse('Secure ignition before service.', true)
  if (benchOrders[w.job]) return standWork(s, { action, id, tool, hood, lift, bolt }, pass, refuse)
  if (action === 'swap' && w.job === 'rotation') {
    if (!lift || !['wheel1', 'wheel2'].includes(id) || tool !== 'Tire dolly')
      return refuse('Select the front corner and tire dolly on the locked lift.')
    const i = wheels.indexOf(id)
    const pair = [id, wheels[i + 2]]
    if (pair.some((x) => !missing(s, x) || !w.checked.includes(x)))
      return refuse('Remove and inspect both tires on this side first.')
    const t = s.tires
    ;[t[i], t[i + 2]] = [t[i + 2], t[i]]
    return pass('Tires exchanged between axles. Refit the wheels to their marked positions.')
  }
  if (action === 'compression' && w.job === 'compressionTest') {
    if (
      !hood ||
      lift ||
      !plugs.includes(id) ||
      tool !== 'Compression tester' ||
      !missing(s, 'fuse') ||
      plugs.some((x) => !missing(s, x))
    )
      return refuse(
        'Isolate fuel and ignition and remove all plugs before connecting the closed cranking fixture.',
        true,
      )
    if (s.gear || s.charge < 0.4) return refuse('Check neutral and battery charge.')
    const n = plugs.indexOf(id)
    w.samples[id] = s.compression[n]
    s.charge -= 0.002
    return pass('Remote cranking · cylinder ' + (n + 1) + ' · ' + s.compression[n] + ' kPa at 220 rpm.')
  }
  if (['balanced', 'uneven'].includes(action) && w.job === 'compressionTest') {
    const values = Object.values(w.samples)
    if (values.length !== 4) return refuse('Measure every cylinder first.')
    const ratio = Math.min(...values) / Math.max(...values)
    if ((action === 'balanced') !== ratio >= 0.9)
      return refuse('Compare the lowest pressure against 90% of the highest training reading.')
    w.surveyPass = true
    return pass('Spread ' + ((1 - ratio) * 100).toFixed(1) + '% · reassemble and verify a restart.')
  }
  if (action === 'cradle' && w.job === 'clutch') {
    if (!lift || id !== 'gearbox' || tool !== 'Powertrain cradle' || missing(s, 'gearbox'))
      return refuse('Support the installed transaxle from the raised service fixture.', true)
    w.cradle = true
    return pass('Engine suspended and gearbox supported on the transmission jack.')
  }
  if (action === 'center' && w.job === 'clutch') {
    if (
      !lift ||
      id !== 'clutch' ||
      tool !== 'Centering arbor' ||
      !missing(s, 'pressurePlate') ||
      missing(s, 'clutch')
    )
      return refuse('Seat the driven disc with the pressure plate removed before centering.')
    w.centered = true
    return pass('Disc hub is coaxial with the crank. Secure the pressure plate evenly.')
  }
  if (action === 'support') {
    if (
      !supportJobs.includes(w.job) ||
      !lift ||
      tool !== 'Knuckle support' ||
      !/^wheel[12]$/.test(id) ||
      !missing(s, id)
    )
      return refuse(
        'Raise the car, remove the relevant wheel and fit the knuckle support at that corner.',
        true,
      )
    w.supported = { ...w.supported, [id.slice(-1)]: true }
    return pass('Knuckle restrained. Brake hose and sensor wiring isolated from suspension loads.')
  }
  if (action === 'geometry') {
    if (
      !supportJobs.includes(w.job) ||
      s.removed.length ||
      lift ||
      remaining(w).length ||
      tool !== 'Geometry fixture' ||
      id !== 'wheel1'
    )
      return refuse(
        'Refit the suspension and wheels. Lower onto the geometry fixture before checking.',
        true,
      )
    if (s.playMm > 0.08 || s.strutLeak || s.fault)
      return refuse('The fixture detected bearing play or an unresolved suspension fault.')
    w.geometryPass = true
    return pass(
      'Loaded-height tightening and alignment fixture complete. Hub play ' +
        s.playMm +
        ' mm. Both shafts rotate freely.',
    )
  }
  if (action === 'seat') {
    if (!frictionJob(w.job) || s.removed.length || remaining(w).length || lift)
      return refuse('Complete both corners and lower the vehicle before seating the pads.', true)
    w.seated = true
    return pass(
      'Pedal pumped to firm contact. Release lockout and hold pressure with the brake control.',
    )
  }
  if (action === 'unlock') {
    if (
      (w.fuelSafe && !w.leakPass) ||
      (w.pumpOpen && !w.primed) ||
      s.removed.length ||
      s.oil < 1.5 ||
      s.coolant < 2 ||
      (w.coolantDrained && !w.pressurePass)
    )
      return refuse('Reassemble and restore safe fluid levels first.', true)
    w.locked = false
    return pass('Lockout released. Lower lift before testing.')
  }
  if (!part) return refuse('Select a serviceable part.')
  if (!missing(s, id) && action === 'inspect')
    return refuse('Remove the part for bench inspection first.')
  if (action === 'inspect') {
    if (w.job === 'rotation' && wheels.includes(id) && tool !== 'Tread gauge')
      return refuse('Measure tread depth first.')
    if (!(w.job === 'rotation' && wheels.includes(id)) && tool !== toolFor(id))
      return refuse('Use ' + toolFor(id) + ' for the bench check.')
    if (!w.checked.includes(id)) w.checked.push(id)
    return pass(info(s, id))
  }
  if (part.access === 'lift' && !lift) return refuse('Raise and secure the lift.', true)
  if (part.access === 'hood' && (!hood || lift)) return refuse('Lower the lift and open the hood.', true)
  if (
    (['drain', 'oilFilter', 'oilCap'].includes(id) || id.startsWith('plug')) &&
    Math.max(s.temp, s.oilTemp) > 45
  )
    return refuse('Allow the engine to cool below 45 °C.', true)
  if (fuelParts.includes(id)) {
    if (!fuelJobs.includes(w.job)) return refuse('Open a fuel service order first.')
    if (s.temp > 40 || s.oilTemp > 45)
      return refuse('Fuel work requires a cold engine and isolated vapor recovery.', true)
    if (action === 'depressurize' && id === 'fuelLine' && tool === 'Fuel recovery station') {
      if (!missing(s, 'terminalNeg'))
        return refuse('Isolate ground before using the closed recovery fixture.', true)
      s.fuelPressure = 0
      w.fuelSafe = true
      w.leakPass = false
      return pass('Closed station connected · vapors contained · 0 kPa gauge pressure confirmed.')
    }
    if (action === 'leakTest' && id === 'fuelLine' && tool === 'Seal tester') {
      if (!w.fuelSafe || s.removed.length || remaining(w).length)
        return refuse('Reconnect all lines, seals, ground and fittings before the test.')
      w.leakPass = true
      s.fuelPressure = 350
      return pass('External fixture held 350 kPa without decay. Inspect for leaks before restart.')
    }
    if (!w.fuelSafe || s.fuelPressure > 0)
      return refuse('Capture residual fuel pressure at the line with the closed recovery station.', true)
  }
  if (['coverBolts', 'cover', 'camSeal', 'sump', 'pickup', 'oilPump'].includes(id)) {
    if (Math.max(s.temp, s.oilTemp) > 45) return refuse('Oil service requires a cold assembly.', true)
    if (action === 'prime' && id === 'oilPump' && tool === 'Priming pump') {
      if (s.removed.length || s.oil !== 4 || !w.pumpOpen)
        return refuse('Reassemble and fill before priming.')
      w.primed = true
      return pass('Priming circuit filled. Verify pressure after restart.')
    }
  }
  if (id === 'oxygen' && (s.temp > 45 || s.oilTemp > 45))
    return refuse('Allow the exhaust to cool. Run a full simulated cooldown.', true)
  if (id === 'reservoir' || wetParts.includes(id)) {
    if (s.temp > 45 || s.coolantPressure > 16)
      return refuse('Do not open a hot or pressurized cooling circuit.', true)
    if (id === 'reservoir') {
      if (action === 'recover' && tool === 'Coolant recovery unit' && s.coolant > 0) {
        w.coolantDrained = (w.coolantDrained || 0) + s.coolant
        s.coolant = 0
        w.pressurePass = false
        return pass('Cold coolant captured in the closed service fixture.')
      }
      if (wetParts.some((key) => missing(s, key))) return refuse('Seal all coolant connections first.')
      if (action === 'refill' && tool === 'Vacuum filler' && s.coolant === 0) {
        s.coolant = 6
        return pass('Vacuum fill complete · 6 L training mixture. Check for leaks before running.')
      }
      if (action === 'pressure' && tool === 'Pressure tester' && s.coolant === 6) {
        if (['coolantLeak', 'radiatorLeak'].includes(s.fault))
          return refuse('Pressure drops. Locate the leak.')
        w.pressurePass = true
        return pass('Cold pressure fixture held 90 kPa for a simulated minute and vented.')
      }
      return refuse('Select the appropriate closed cooling fixture and check fill level.')
    }
    if (s.coolant !== 0) return refuse('Recover cold coolant at the expansion tank first.', true)
  }
  if (action === 'catch' && id === 'drain' && tool === 'Drain pan') {
    w.pan = true
    return pass('Collection pan aligned below sump.')
  }
  if (action === 'fill' && id === 'oilCap' && tool === 'Funnel') {
    if (!missing(s, 'oilCap') || missing(s, 'drain') || missing(s, 'oilFilter') || s.oil !== 0)
      return refuse('Check cap, drain plug, filter and level first.')
    s.oil = 4
    return pass('4 L added · dipstick at full.')
  }
  if (id === 'gearbox' && (!w.cradle || w.job !== 'clutch'))
    return refuse('Support the powertrain before removing the transaxle.', true)
  if (id === 'pressurePlate' && ['install', 'replace'].includes(action) && !w.centered)
    return refuse('Center the driven disc on the arbor before clamping.')
  if (action === 'remove' && !missing(s, id)) {
    if (id === 'clutch') w.centered = false
    const first = part.requires.find((key) => !missing(s, key))
    if (first) return refuse('First release ' + parts[first].name + '.')
    if (tool !== part.remove) return refuse('Incorrect tool. Use ' + part.remove + '.')
    if (id === 'drain') {
      if (w.job === 'oilPump' && !missing(s, 'belt'))
        return refuse('Remove the accessory belt at ground level before draining for pump service.')
      if (!w.pan) return refuse('Position the drain pan first.', true)
      w.waste += s.oil
      s.oil = 0
    }
    if (/^(strut|arm|bearing|axle)/.test(id)) {
      if (!supportJobs.includes(w.job) || !w.supported?.[id.slice(-1)])
        return refuse('Use the knuckle support and a suspension work order first.', true)
      w.geometryPass = false
    }
    if (/^(pad|caliper|rotor)/.test(id)) {
      if (!frictionJob(w.job) && w.job !== 'bearing') return refuse('Open an axle work order first.')
      if (s.brake > 0 || s.brakePressure > 0)
        return refuse('Release brake pressure before disassembly.', true)
      w.seated = false
    }
    if (id === 'oilPump') {
      w.primed = false
      w.pumpOpen = true
    }
    s.removed.push(id)
    w.removedOnce.push(id)
    return pass(part.name + ' placed in tray.')
  }
  if (['replace', 'install'].includes(action) && missing(s, id)) {
    const first = s.removed.find((key) => parts[key]?.requires.includes(id))
    if (first) return refuse('Refit ' + parts[first].name + ' first.')
    if (tool !== part.install) return refuse('Use ' + part.install + ' to fit this part.')
    if (
      w.job === 'rotation' &&
      wheels.includes(id) &&
      s.tires[wheels.indexOf(id)].source !== ((wheels.indexOf(id) + 2) % 4) + 1
    )
      return refuse('Exchange the inspected wheels on this side before refitting.')
    if (w.job === 'compressionTest' && plugs.includes(id) && !w.surveyPass)
      return refuse('Finish all four cylinder readings first.')
    if (targets(w).includes(id) && !w.checked.includes(id))
      return refuse('Inspect the removed part before assembly.')
    if (action === 'replace') {
      if (!targets(w).includes(id) || refit(w.job)) w.unnecessary++
      if (!w.replaced.includes(id)) w.replaced.push(id)
      if (id === 'battery') s.charge = 0.95
    }
    if (id.startsWith('wheel') && w.supported) delete w.supported[id.slice(-1)]
    s.removed = s.removed.filter((key) => key !== id)
    if (targets(w).includes(id) && !remaining(w).length && (action === 'replace' || refit(w.job)))
      injectFault(s, '')
    return pass(part.name + ' fitted.' + (tool === torque ? ' Training torque applied.' : ''))
  }
  return refuse('Check the selected part, tool and action.')
}

function toolFor(id) {
  return id === 'injector3'
    ? 'Balance tester'
    : id.startsWith('pad')
      ? 'Pad gauge'
      : id.startsWith('rotor')
        ? 'Dial indicator'
        : inspect
}
export function liftError(s, lift) {
  if (s.service?.mounted) return 'Finish stand work before operating the vehicle lift.'
  if (lift && s.removed.some((id) => /^(wheel|lug|drain)/.test(id)))
    return 'Reinstall wheels, lugs and drain plug before lowering.'
  if (active(s) || s.speed > 0) return 'Stop the powertrain before moving the lift.'
  return ''
}
export function guide(s, { hood, lift }) {
  const w = s.service
  if (!w.job || w.done) return null
  if (benchOrders[w.job]) return standGuide(s, { hood, lift })
  const target = remaining(w)[0] || orders[w.job][1]
  if (!w.locked) {
    if (ready(s)) {
      if (lift) return { label: 'Lower the lift' }
      if (frictionJob(w.job) && s.brakePressure < 1000)
        return { action: 'pressureHold', label: 'Load panel · hold brake above 1,000 kPa' }
      if (axleJobs[w.job] || w.job === 'rotation')
        return { action: 'verify', label: 'Verify stationary fixture readings' }
      if (checkRun(s) && ['thermostat', 'waterPump', 'radiator', 'fan', 'oxygen'].includes(w.job))
        return { action: 'warm', label: 'Start in neutral and run the stationary warm test' }
      return {
        action: 'verify',
        label: w.job === 'wheel' ? 'Verify wheel fit' : 'Start and verify after 1 simulated second',
      }
    }
    return { action: 'lock', label: 'Stop and secure the vehicle' }
  }
  const at = (id, action, tool, label) => {
    const access = parts[id].access
    if (access === 'hood' && (!hood || lift)) return { label: 'Lower lift and open hood' }
    if (access === 'lift' && !lift) return { label: 'Raise the lift' }
    return { id, action, tool, label: label + ' · ' + parts[id].name }
  }
  function take(id) {
    const p = parts[id]
    const first = p.requires.find((key) => !missing(s, key))
    if (first) return take(first)
    if (/^(strut|arm|bearing|axle)/.test(id) && !w.supported?.[id.slice(-1)])
      return at('wheel' + id.slice(-1), 'support', 'Knuckle support', 'Support knuckle')
    if (id === 'gearbox' && !w.cradle) return at(id, 'cradle', 'Powertrain cradle', 'Support powertrain')
    if (fuelParts.includes(id) && (!w.fuelSafe || s.fuelPressure > 0))
      return at('fuelLine', 'depressurize', 'Fuel recovery station', 'Recover fuel pressure')
    if (wetParts.includes(id) && s.coolant > 0)
      return at('reservoir', 'recover', 'Coolant recovery unit', 'Recover cold coolant')
    if (id === 'drain' && !w.pan) return at(id, 'catch', 'Drain pan', 'Position pan')
    return at(id, 'remove', p.remove, 'Remove')
  }
  // A project saved with the old bottom-first guide can have an open
  // sump and an installed belt. Close the lower assembly before lowering.
  if (w.job === 'oilPump' && missing(s, 'drain') && !missing(s, 'belt') && !missing(s, 'oilPump')) {
    const key = ['pickup', 'sump', 'oilFilter', 'drain'].find((id) => missing(s, id))
    return at(key, 'install', parts[key].install, 'Refit before lowering')
  }
  if (w.job === 'rotation') {
    for (let i = 0; i < 2; i++) {
      if (s.tires[i].source === i + 3) continue
      for (const key of [wheels[i], wheels[i + 2]]) {
        if (!missing(s, key)) return take(key)
        if (!w.checked.includes(key)) return at(key, 'inspect', 'Tread gauge', 'Measure tread')
      }
      return at(wheels[i], 'swap', 'Tire dolly', 'Exchange wheels')
    }
  }
  if (w.job === 'compressionTest' && !w.surveyPass) {
    if (!missing(s, 'fuse')) return take('fuse')
    for (const key of plugs) {
      if (!missing(s, key)) return take(key)
      if (!w.checked.includes(key)) return at(key, 'inspect', inspect, 'Inspect electrode')
    }
    const key = plugs.find((k) => !w.samples[k])
    if (key) return at(key, 'compression', 'Compression tester', 'Test cylinder')
    return { action: 'balanced', label: 'Compare all four readings · 10% maximum spread' }
  }
  if (
    (!w.checked.includes(target) || (!refit(w.job) && !w.replaced.includes(target))) &&
    !missing(s, target)
  )
    return take(target)
  if (missing(s, target) && remaining(w).length) {
    if (!w.checked.includes(target))
      return {
        id: target,
        action: 'inspect',
        tool: toolFor(target),
        label: 'Inspect · ' + parts[target].name,
      }
    return refit(w.job)
      ? at(target, 'install', parts[target].install, 'Refit')
      : at(target, 'replace', parts[target].install, 'Fit new')
  }
  const id = s.removed.at(-1)
  if (id === 'pressurePlate' && !w.centered)
    return at('clutch', 'center', 'Centering arbor', 'Center driven disc')
  if (id === 'oilCap' && !s.oil) return at(id, 'fill', 'Funnel', 'Fill oil')
  if (id) return at(id, 'install', parts[id].install, 'Refit')
  if (supportJobs.includes(w.job) && !w.geometryPass)
    return lift
      ? { label: 'Lower the lift' }
      : { id: 'wheel1', tool: 'Geometry fixture', action: 'geometry', label: 'Check loaded geometry' }
  if (frictionJob(w.job) && !w.seated)
    return lift
      ? { label: 'Lower the lift' }
      : { action: 'seat', label: 'Seat pads with the pedal simulator' }
  if (!s.oil) return take('oilCap')
  if (w.pumpOpen && !w.primed) return at('oilPump', 'prime', 'Priming pump', 'Prime oil circuit')
  if (w.fuelSafe && !w.leakPass)
    return at('fuelLine', 'leakTest', 'Seal tester', 'Pressure test fuel seals')
  if (w.coolantDrained && !s.coolant)
    return at('reservoir', 'refill', 'Vacuum filler', 'Refill and bleed')
  if (w.coolantDrained && !w.pressurePass)
    return at('reservoir', 'pressure', 'Pressure tester', 'Pressure test')
  return { action: 'unlock', label: 'Release lockout' }
}
export { clearCodes }

export function hintUsed(w) {
  w.hints++
}
