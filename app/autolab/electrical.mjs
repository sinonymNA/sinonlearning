import { fresh, start, advance, injectFault } from './sim.mjs'

// Separate, stationary S1 fixture. No effect on a live customer's diagnosis.
export function capture(fault = '') {
  const stand = fresh()
  injectFault(stand, fault)
  const rest = stand.voltage
  start(stand)
  advance(stand, 0.2)
  const crank = stand.voltage
  const starter = stand.starterVoltage
  advance(stand, 2)
  return { rest, crank, starter, running: stand.status === 'running' ? stand.voltage : null }
}
export const reference = capture()
export const circuitCases = [
  {
    fault: 'terminal',
    title: 'Starter won’t turn',
    clue: 'The battery was just serviced. Compare the battery posts and the starter supply during the same start attempt.',
    fields: ['crank', 'starter'],
    answer: 'Inspect the cable connections',
    wrong: 'Replace the battery',
    reason:
      'The battery holds voltage under load but much less reaches the starter. Check the cables and ground for excessive voltage drop before replacing a part.',
  },
  {
    fault: 'alternator',
    title: 'Battery keeps going flat',
    clue: 'The engine starts. Compare voltage at the battery with the engine off and running.',
    fields: ['rest', 'running'],
    answer: 'Test the charging circuit',
    wrong: 'Replace the starter',
    reason:
      'The voltage did not rise above its resting value. The starter already turned the engine. Check the belt, wiring and alternator output.',
  },
  {
    fault: 'battery',
    title: 'Slow or absent cranking',
    clue: 'The driver left the cabin light on overnight. Compare the resting reading with the voltage under load.',
    fields: ['rest', 'crank'],
    answer: 'Recharge and retest',
    wrong: 'Replace the ground strap',
    reason:
      'Voltage is low at the battery itself and collapses under load. Recharge and test capacity before condemning the battery or its cables.',
  },
]
export function respond(record, choice) {
  const stage = record?.stage ?? 0
  const question = circuitCases[stage]
  if (!question || ![question.answer, question.wrong].includes(choice)) return record
  const correct = choice === question.answer
  return {
    stage: stage + Number(correct),
    misses: (record?.misses || 0) + Number(!correct),
    retry: !correct,
  }
}

export function saveCircuitResult(state, record) {
  state.circuits = record
}
