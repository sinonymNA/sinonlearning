// S1 bench layout. The gauge previews a proposed tooth registration with
// the shafts pinned. It never turns an unlocked cam independently.
import { cycle } from './sim.mjs'
export const camTeeth = 40
export const camPitch = 360 / camTeeth
export const crankPitch = camPitch * 2
const sides = ['intake', 'exhaust']
export function initialLayout() {
  return { intake: 2, exhaust: -1 }
}
export function nextMark(w) {
  const marks = w.layout
  if (!marks) return
  const side = sides.find((k) => marks[k] !== 0)
  if (!side) return
  const action = marks[side] > 0 ? 'retardMark' : 'advanceMark'
  return {
    id: side + 'Gear',
    tool: 'Timing gauge',
    action,
    label:
      (action === 'retardMark' ? 'Retard' : 'Advance') + ' the ' + side + ' trial mark by one tooth',
  }
}
export function adjustMark(s, { action, id, tool }, pass, refuse) {
  const w = s.service
  if (w.job !== 'timing' || !w.layout || !s.removed.includes('chain') || !w.pinned || s.angle % 720)
    return refuse(
      'Keep the shafts locked at firing TDC. Inspect the removed chain before setting the trial marks.',
      true,
    )
  if (tool !== 'Timing gauge') return refuse('Use the timing gauge on a cam sprocket.')
  const side = sides.find((k) => k + 'Gear' === id)
  if (!side) return refuse('Choose the intake or exhaust cam sprocket.')
  const n = w.layout[side] + (action === 'advanceMark' ? 1 : -1)
  if (!Number.isInteger(n) || Math.abs(n) > 3)
    return refuse('Outside the gauge range. Recheck the reference tooth.')
  w.layout[side] = n
  return pass(
    nextMark(w)
      ? 'Trial mark moved. Compare each center line with its reference before fitting the chain.'
      : 'Both trial marks aligned. Keep the shafts locked for chain installation.',
  )
}
export function measureSweep(from, to) {
  let gap = Infinity,
    nearest = null
  // The reduced geometric model uses parallel valves and a flat crown.
  for (let a = from; a <= to; a += 5) {
    for (let n = 1; n <= 4; n++) {
      const c = cycle(a, n)
      const clearance = 224 - Math.max(c.intake, c.exhaust) - (c.pinY + 26)
      if (clearance < gap) {
        gap = clearance
        nearest = { cylinder: n, angle: a }
      }
    }
  }
  return { gap, ...nearest }
}
export function handTurn(s, pass, refuse) {
  const w = s.service
  const from = w.sweep || 0
  if (w.pinned || !w.mounted || s.removed.length || nextMark(w) || s.angle % 720 !== from || from >= 720)
    return refuse('Stop. Check the chain, pins, crank reference and complete installation first.', true)
  const to = from + 90
  const check = measureSweep(from, to)
  if (!(check.gap > 0)) return refuse('Stop. Nominal clearance is insufficient.', true)
  w.minGap = Math.min(w.minGap ?? Infinity, check.gap)
  w.sweep = to
  s.angle = to % 720
  w.timingPass = to === 720
  return pass(
    to +
      '° crank · ' +
      to / 2 +
      '° cam. ' +
      (w.timingPass
        ? 'Marks returned to their original references.'
        : 'Compare the cam marks before another quarter turn.'),
  )
}
