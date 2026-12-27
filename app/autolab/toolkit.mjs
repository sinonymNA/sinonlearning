import { clampOrder, deckStep } from './deck.mjs'
// Tool checkouts are persistent learning records. Opening the drawer does not
// award credit. Free Lab runs the same fixtures without changing this record.
export const equipment = {
  light: {
    name: 'Flashlight',
    chapter: 1,
    lesson: 'Sweep the bay',
    description: 'Inspect two parts without touching the engine.',
  },
  meter: {
    name: 'Multimeter',
    chapter: 2,
    lesson: 'Measure DC voltage',
    description: 'Compare battery voltage with the alternator running.',
  },
  socket: {
    name: 'Socket ratchet',
    chapter: 2,
    lesson: 'Break a clamp loose',
    description: 'Fit a socket, choose direction and swing the handle.',
  },
  torque: {
    name: 'Torque wrench',
    chapter: 2,
    lesson: 'Stop at the click',
    description: 'Set the training torque and release at the click.',
  },
  puller: {
    name: 'Fuse puller',
    chapter: 2,
    lesson: 'Replace a blade fuse',
    description: 'Match the original rating and seat both blades.',
  },
  bar: {
    name: 'Tensioner bar',
    chapter: 2,
    lesson: 'Control stored tension',
    description: 'Relieve belt load, then slowly release spring tension.',
  },
  pan: {
    name: 'Drain pan',
    chapter: 3,
    lesson: 'Catch used oil',
    description: 'Align the pan under both ends of the drain path.',
  },
  filter: {
    name: 'Filter wrench',
    chapter: 3,
    lesson: 'Release the filter',
    description: 'Loosen a spin-on oil filter without crushing it.',
  },
  funnel: {
    name: 'Funnel',
    chapter: 3,
    lesson: 'Measure the oil',
    description: 'Meter the S1 service fill before pouring.',
  },
  primer: {
    name: 'Priming pump',
    chapter: 3,
    lesson: 'Pre-lubricate the engine',
    description: 'Charge the oil circuit before restarting.',
  },
  plug: {
    name: 'Plug socket',
    chapter: 4,
    lesson: 'Protect the insulator',
    description: 'Align the extension and drive the deep socket.',
  },
  compression: {
    name: 'Compression tester',
    chapter: 4,
    lesson: 'Measure peak pressure',
    description: 'Connect the gauge and build a stable peak reading.',
  },
  torx: {
    name: 'Torx driver',
    chapter: 5,
    lesson: 'Seat a six-lobe bit',
    description: 'Match the driver to the recess and turn the captive screw.',
  },
  pliers: {
    name: 'Clamp pliers',
    chapter: 5,
    lesson: 'Restrain spring clamps',
    description: 'Grip the tabs and move the clamp without releasing stored energy.',
  },
  recovery: {
    onJob: true,
    name: 'Fuel recovery station',
    chapter: 5,
    lesson: 'Recover trapped pressure',
    description: 'Lock the sealed circuit and confirm zero gauge pressure.',
  },
  coupling: {
    onJob: true,
    name: 'Line release tool',
    chapter: 5,
    lesson: 'Free the coupling',
    description: 'Relieve the spring before separating the fitting.',
  },
  clip: {
    onJob: true,
    name: 'Clip pliers',
    chapter: 5,
    lesson: 'Capture the rail clip',
    description: 'Lift the retainer without marking the injector.',
  },
  balance: {
    onJob: true,
    name: 'Balance tester',
    chapter: 5,
    lesson: 'Compare injector flow',
    description: 'Apply equal test pulses to identify low delivery.',
  },
  seal: {
    onJob: true,
    name: 'Seal tester',
    chapter: 5,
    lesson: 'Test the closed rail',
    description: 'Apply test pressure and inspect for loss.',
  },
  ring: {
    onJob: true,
    name: 'Lock ring fixture',
    chapter: 5,
    lesson: 'Engage the module ring',
    description: 'Engage every tab before turning the pump retainer.',
  },
  sensor: {
    onJob: true,
    name: 'Sensor socket',
    chapter: 5,
    lesson: 'Protect the lead',
    description: 'Route the lead and use a slotted socket on a cold exhaust.',
  },
  coolant: {
    name: 'Coolant recovery unit',
    chapter: 6,
    onJob: true,
    lesson: 'Recover cold coolant',
    description: 'Check temperature and pressure before using the sealed tank.',
  },
  vacuumFill: {
    name: 'Vacuum filler',
    chapter: 6,
    onJob: true,
    lesson: 'Remove trapped air',
    description: 'Pull a vacuum before drawing in premixed coolant.',
  },
  pressure: {
    name: 'Pressure tester',
    chapter: 6,
    onJob: true,
    lesson: 'Prove the seal',
    description: 'Watch the cold system hold test pressure before releasing it.',
  },
  lug: {
    name: '19 mm socket',
    chapter: 7,
    onJob: true,
    lesson: 'Release the wheel',
    description: 'Match the lug socket. Loosen in a star pattern with the wheel supported.',
  },
  tread: {
    name: 'Tread gauge',
    chapter: 7,
    onJob: true,
    lesson: 'Measure a groove',
    description: 'Seat the gauge and lower the probe to the groove floor.',
  },
  dolly: {
    name: 'Tire dolly',
    chapter: 7,
    onJob: true,
    lesson: 'Preserve rotation direction',
    description: 'Swap the two wheels from the same side.',
  },
  hook: {
    name: 'Slider socket + hook',
    chapter: 7,
    onJob: true,
    lesson: 'Support the caliper',
    description: 'Keep the weight of the caliper off the flexible brake hose.',
  },
  padGauge: {
    name: 'Pad gauge',
    chapter: 7,
    onJob: true,
    lesson: 'Check lining thickness',
    description: 'Measure only the friction material, excluding its backing plate.',
  },
  spreader: {
    name: 'Piston spreader',
    chapter: 7,
    onJob: true,
    lesson: 'Create pad clearance',
    description: 'Check reservoir space before moving fluid back up the circuit.',
  },
  carrier: {
    name: 'Carrier socket',
    chapter: 7,
    onJob: true,
    lesson: 'Remove the bracket',
    description: 'Support the disc before releasing the carrier.',
  },
  dial: {
    name: 'Dial indicator',
    chapter: 7,
    onJob: true,
    lesson: 'Read disc runout',
    description: 'Zero the gauge and compare total movement over a complete revolution.',
  },
  support: {
    name: 'Knuckle support',
    chapter: 8,
    onJob: true,
    lesson: 'Prevent a hanging load',
    description: 'Center the support boss and lock the saddle before splitting a joint.',
  },
  strut: {
    name: 'Strut cradle',
    chapter: 8,
    onJob: true,
    lesson: 'Handle stored energy',
    description: 'Remove a complete loaded strut. Never disturb the center spring nut.',
  },
  separator: {
    name: 'Ball joint separator',
    chapter: 8,
    onJob: true,
    lesson: 'Separate the taper',
    description: 'Protect threads and center the forcing screw.',
  },
  hub: {
    name: 'Hub puller',
    chapter: 8,
    onJob: true,
    lesson: 'Extract a hub',
    description: 'Center the fixture on the hub axis before loading the screw.',
  },
  axle: {
    name: 'Axle puller + seal guard',
    chapter: 8,
    onJob: true,
    lesson: 'Protect the output seal',
    description: 'Support the shaft. Release the inner clip without stretching the CV boot.',
  },
  geometry: {
    name: 'Geometry fixture',
    chapter: 8,
    onJob: true,
    lesson: 'Check loaded geometry',
    description: 'Set ride height, center steering and compare play with the training limit.',
  },
  cradle: {
    name: 'Powertrain cradle',
    chapter: 9,
    onJob: true,
    lesson: 'Support both assemblies',
    description: 'Carry the engine and transaxle on separate supports before unbolting.',
  },
  bell: {
    name: 'Bellhousing socket',
    chapter: 9,
    onJob: true,
    lesson: 'Separate the transaxle',
    description: 'Use the 17 mm socket on the restrained fixture. Keep the shaft straight.',
  },
  diaphragm: {
    name: 'Diaphragm fixture',
    chapter: 9,
    onJob: true,
    lesson: 'Unload stored force',
    description: 'Hold the pressure plate while loosening the cover evenly.',
  },
  arbor: {
    name: 'Centering arbor',
    chapter: 9,
    onJob: true,
    lesson: 'Align the clutch',
    description: 'Center the driven disc before tightening the cover.',
  },
  ...standEquipment(),
}
// Chapter 10 power-unit stand. Each entry names the service tool exactly as
// overhaul.mjs does, the fixture family that draws it and a safe Free Lab
// example (a step plus the minimum service record that fixture reads).
function standEquipment() {
  const fresh = { deck: { release: [], tighten: [] }, replaced: [] }
  const angled = { deck: { release: [], tighten: [...clampOrder] }, replaced: ['headBolts'] }
  const rows = [
    ['stand', 'Power unit stand', 'rig', 'Transfer the load', 'Isolate, recover fluids and lower the unit onto a pinned stand.', { id: 'block', action: 'mount' }],
    ['hoist', 'Stand hoist', 'rig', 'Lift a heavy part', 'Use both slings, level the load and lower it into its cradle.', { id: 'head', action: 'remove' }],
    ['fill', 'Closed fill station', 'rig', 'Refill sealed circuits', 'Meter separate oil and coolant fills, then prove the seal.', { id: 'reservoir', action: 'commission' }],
    ['turnBar', 'Crank turning bar', 'timing', 'Turn the crank by hand', 'Find firing TDC. One crank turn moves the cams only halfway.', { id: 'crank', action: 'tdc' }],
    ['pins', 'Timing pins', 'timing', 'Lock the references', 'Pin the crank and both cams before releasing chain tension.', { id: 'crank', action: 'pin' }],
    ['tensionPin', 'Tensioner pin', 'timing', 'Restrain the plunger', 'Compress the spring and pin it before the tensioner comes out.', { id: 'tensioner', action: 'remove' }],
    ['timingGauge', 'Timing gauge', 'timing', 'Register the chain', 'Correct trial marks one tooth at a time with the shafts pinned.', { id: 'intakeGear', action: 'retardMark' }],
    ['chainGauge', 'Chain gauge', 'gauge', 'Measure chain stretch', 'Compare ten pin pitches with the 100 mm reference.', { id: 'chain', action: 'inspect' }],
    ['straightedge', 'Straightedge', 'gauge', 'Check deck flatness', 'Find the thickest blade that fits under the straightedge.', { id: 'head', action: 'inspect' }],
    ['leakDown', 'Leak-down tester', 'gauge', 'Trace escaping air', 'Pressurize a locked cylinder and follow where the air leaves.', { id: 'plug3', action: 'localize' }],
    ['boreGauge', 'Bore gauge', 'gauge', 'Measure bore taper', 'Zero on the master, then compare top and bottom diameters.', { id: 'liner2', action: 'inspect' }],
    ['micrometer', 'Outside micrometer', 'gauge', 'Measure a journal', 'Close the spindle at both ends of the journal to find taper.', { id: 'crank', action: 'inspect' }],
    ['feeler', 'Feeler gauge', 'gauge', 'Gap a piston ring', 'Square the ring in its bore and find the leaf with light drag.', { id: 'rings1', action: 'inspect' }],
    ['springCompressor', 'Spring compressor', 'rebuild', 'Capture valve keepers', 'Compress the spring to its stop before touching the keepers.', { id: 'intakeSpring1', action: 'remove' }],
    ['ringExpander', 'Ring expander', 'rebuild', 'Spread a ring safely', 'Open the ring only into the green zone to avoid distortion.', { id: 'rings1', action: 'remove' }],
    ['rodGuide', 'Rod guide', 'rebuild', 'Push out a piston', 'Guard the journal and bore while the piston leaves the deck.', { id: 'piston1', action: 'remove' }],
    ['ringCompressor', 'Ring compressor', 'rebuild', 'Insert a piston', 'Close the band around the rings before pressing into the bore.', { id: 'piston1', action: 'install' }],
    ['pinPuller', 'Pin puller', 'rebuild', 'Draw out a gudgeon pin', 'Support both bosses before drawing the pin.', { id: 'pin1', action: 'remove' }],
    ['pinPress', 'Pin press', 'rebuild', 'Press in a gudgeon pin', 'Center the small end between the bosses, then press straight.', { id: 'pin1', action: 'install' }],
    ['deckSocket', 'Reverse-sequence socket', 'deck', 'Release head bolts', 'Unload the head bolts in reverse sequence, in two passes.', deckStep(fresh, 'release'), fresh],
    ['angleFixture', 'Angle torque fixture', 'deck', 'Finish by angle', 'Turn each fresh head bolt through the marked angle in sequence.', deckStep(angled, 'tighten'), angled],
  ]
  return Object.fromEntries(
    rows.map(([id, name, stand, lesson, description, step, w = {}]) => [
      id,
      {
        name,
        chapter: 10,
        onJob: true,
        stand,
        lesson,
        description,
        sample: { step: { tool: name, ...step }, w },
      },
    ]),
  )
}
export const standOrders = ['timing', 'headService', 'headSeal', 'rebuild']
export const stationaryOrders = [
  'wheel',
  'rotation',
  'pads',
  'rotor',
  'abs',
  'strut',
  'arm',
  'bearing',
  'axle',
]
export const trained = (s, id) => Object.hasOwn(equipment, id) && s.toolSkills?.[id] === true
export function earn(s, id) {
  if (!Object.hasOwn(equipment, id) || trained(s, id)) return false
  s.toolSkills = { ...s.toolSkills, [id]: true }
  return true
}
export const benchOrders = [
  'air',
  'cabin',
  'terminal',
  'battery',
  'fuse',
  'starter',
  'belt',
  'alternator',
  'oil',
  'oilPump',
  'gasket',
  'coil',
  'plug',
  'compressionTest',
  'maf',
  'vacuum',
  'injector',
  'fuelPump',
  'oxygen',
  'hose',
  'thermostat',
  'fan',
  'radiator',
  'waterPump',
  ...stationaryOrders,
  'clutch',
  ...standOrders,
]
export function requiredPractice(s, mode) {
  const needed =
    mode === 'Learn'
      ? s.learning?.study
        ? []
        : s.learning?.index === 2
        ? ['light', 'meter']
        : ['light']
      : mode === 'Repair' &&
          ['terminal', 'battery', 'fuse', 'starter', 'belt', 'alternator'].includes(s.service?.job)
        ? ['light', 'meter', 'socket', 'torque']
        : mode === 'Repair' && benchOrders.includes(s.service?.job)
          ? ['light']
          : []
  if (mode === 'Repair' && s.service?.job === 'oil')
    needed.push('socket', 'torque', 'pan', 'filter', 'funnel')
  if (mode === 'Repair' && s.service?.job === 'oilPump')
    needed.push('socket', 'torque', 'bar', 'pan', 'funnel', 'primer')
  if (mode === 'Repair' && ['gasket', 'coil'].includes(s.service?.job)) needed.push('socket', 'torque')
  if (mode === 'Repair' && ['plug', 'compressionTest'].includes(s.service?.job))
    needed.push('socket', 'torque', 'plug')
  if (mode === 'Repair' && s.service?.job === 'compressionTest') needed.push('puller', 'compression')
  if (mode === 'Repair' && ['injector', 'fuelPump', 'oxygen'].includes(s.service?.job))
    needed.push('socket', 'torque')
  if (
    mode === 'Repair' &&
    ['hose', 'thermostat', 'fan', 'radiator', 'waterPump'].includes(s.service?.job)
  ) {
    if (s.service.job !== 'hose') needed.push('socket', 'torque')
    if (s.service.job !== 'fan') needed.push('pliers')
    if (s.service.job === 'waterPump') needed.push('bar')
  }
  if (mode === 'Repair' && s.service?.job === 'clutch') needed.push('torx', 'socket', 'torque')
  if (mode === 'Repair' && stationaryOrders.includes(s.service?.job)) {
    needed.push('torque')
    if (['abs', 'strut', 'bearing', 'axle'].includes(s.service.job)) needed.push('torx')
  }
  if (mode === 'Repair' && s.service?.job === 'maf') needed.push('torx')
  if (mode === 'Repair' && s.service?.job === 'vacuum') needed.push('pliers')
  if (mode === 'Repair' && s.service?.job === 'fuse') needed.push('puller')
  if (mode === 'Repair' && ['belt', 'alternator'].includes(s.service?.job)) needed.push('bar')
  return needed.find((id) => !trained(s, id))
}
export function fixture(step) {
  if (!step?.id) return null
  if (step.id.startsWith('connector')) return { id: 'connector', install: step.action === 'install' }
  if (/^lug/.test(step.id))
    return {
      id: step.action === 'remove' ? 'lug' : 'torque',
      lugs: true,
      install: step.action === 'install',
    }
  if (/^wheel/.test(step.id) && step.tool === 'Flashlight')
    return { id: 'light', rim: true, part: step.id }
  // The first head bolt pass uses the ordinary torque wrench on the deck fixture.
  if (step.action === 'bolt' && step.tool === 'Torque wrench')
    return { id: 'torque', stand: 'deck', step }
  const station = Object.entries(equipment).find(([, t]) => t.onJob && t.name === step.tool)
  if (station)
    return {
      id: station[0],
      part: step.id,
      install: step.action === 'install' || step.action === 'replace',
      ...(station[1].stand && { stand: station[1].stand, step }),
    }
  // The stand bench names generic tools. Reuse the trained ratchet and primer.
  if (step.tool === 'Bench ratchet')
    return { id: 'socket', size: (trainerSettings[step.id.replace(/\d+$/, '')] || [10])[0] }
  if (step.tool === 'Pre-oiler') return { id: 'primer' }
  if (step.tool === 'Torx driver') return { id: 'torx', install: step.action !== 'remove' }
  if (step.tool === 'Clamp pliers') return { id: 'pliers', install: step.action !== 'remove' }
  if (step.tool === 'Plug socket') return { id: 'plug' }
  if (step.tool === 'Compression tester')
    return { id: 'compression', cylinder: Number(step.id.slice(-1)) }
  if (step.tool === 'Priming pump') return { id: 'primer' }
  if (step.tool === 'Drain pan') return { id: 'pan' }
  if (step.tool === 'Filter wrench') return { id: 'filter' }
  if (step.tool === 'Funnel') return { id: 'funnel' }
  if (step.tool === 'Fuse puller') return { id: 'puller', install: step.action !== 'remove' }
  if (step.tool === 'Tensioner bar') return { id: 'bar', install: step.action !== 'remove' }
  if (step.tool === 'Flashlight')
    return { id: 'light', part: step.id.startsWith('plug') ? 'plug' : step.id }
  if (step.tool === 'Torque wrench') {
    const [size, target] = trainerSettings[step.id.replace(/\d+$/, '')] || [10, 6]
    return { id: 'torque', size, target }
  }
  if (step.tool?.endsWith('mm ratchet')) return { id: 'socket', size: parseInt(step.tool, 10) }
  return null
}

// Fictional S1 trainer only. Each pair is [socket mm, click setting N·m].
// A grouped fixture uses a single representative fastener for its assembly.
const trainerSettings = {
  oxygen: [22, 40],
  plug: [16, 18],
  batteryClamp: [13, 12],
  oilPump: [13, 12],
  radiator: [13, 12],
  starter: [14, 30],
  alternator: [14, 30],
  drain: [14, 25],
  rotor: [17, 75],
  caliper: [14, 30],
  strut: [19, 95],
  arm: [17, 85],
  bearing: [17, 80],
  axle: [30, 180],
  pressurePlate: [12, 20],
  gearbox: [17, 60],
  // Power-unit stand refits.
  mainCap: [17, 60],
  rodBearing: [12, 25],
  flywheel: [17, 70],
  sump: [10, 10],
}
