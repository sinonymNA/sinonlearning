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
}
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
]
export function requiredPractice(s, mode) {
  const needed =
    mode === 'Learn'
      ? s.learning?.index === 2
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
  if (mode === 'Repair' && s.service?.job === 'fuse') needed.push('puller')
  if (mode === 'Repair' && ['belt', 'alternator'].includes(s.service?.job)) needed.push('bar')
  return needed.find((id) => !trained(s, id))
}
export function fixture(step) {
  if (!step?.id) return null
  if (step.id.startsWith('connector')) return { id: 'connector', install: step.action === 'install' }
  if (step.tool === 'Plug socket') return { id: 'plug' }
  if (step.tool === 'Compression tester')
    return { id: 'compression', cylinder: Number(step.id.slice(-1)) }
  if (step.tool === 'Priming pump') return { id: 'primer' }
  if (step.tool === 'Drain pan') return { id: 'pan' }
  if (step.tool === 'Filter wrench') return { id: 'filter' }
  if (step.tool === 'Funnel') return { id: 'funnel' }
  const size = step.id.startsWith('plug')
    ? 16
    : ['batteryClamp', 'oilPump'].includes(step.id)
      ? 13
      : ['starter', 'alternator', 'drain'].includes(step.id)
        ? 14
        : 10
  if (step.tool === 'Fuse puller') return { id: 'puller', install: step.action !== 'remove' }
  if (step.tool === 'Tensioner bar') return { id: 'bar', install: step.action !== 'remove' }
  if (step.tool === 'Flashlight')
    return { id: 'light', part: step.id.startsWith('plug') ? 'plug' : step.id }
  if (step.tool === 'Torque wrench')
    return {
      id: 'torque',
      size,
      target: size === 16 ? 18 : step.id === 'drain' ? 25 : size === 14 ? 30 : size === 13 ? 12 : 6,
    }
  if (step.tool?.endsWith('mm ratchet')) return { id: 'socket', size: parseInt(step.tool, 10) }
  return null
}
