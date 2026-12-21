import { fresh, injectFault, start, advance } from './sim.mjs'

// Matched operating points on the S1 teaching stand. Normalize airflow
// by revolutions so the high idle of a leaky engine does not mask a bias.
export function inletReading(s) {
  return {
    mgPerRev: s.rpm > 0 ? Math.round((s.airflow * 60000) / s.rpm) : null,
    trim: Math.round(s.fuelTrim),
  }
}
export function inletTrace(fault = '') {
  const s = fresh()
  injectFault(s, fault)
  s.temp = 85
  start(s)
  return [0, 0.5].map((throttle) => {
    s.throttle = throttle
    advance(s, 3)
    return inletReading(s)
  })
}
export const inletCases = {
  maf: {
    question:
      'The reference meter reads more air per revolution at both settings. Which test comes next?',
    answer: 'Compare meter output',
    wrong: 'Replace the fuel pump',
    reason:
      'Low indicated air can make the controller command too little fuel. Check for leaks, supply and ground before condemning a meter. This stand confirmed a sensor bias.',
  },
  vacuum: {
    question: 'Positive trim falls as the throttle opens. Where should you check for extra air?',
    answer: 'Downstream of the meter',
    wrong: 'Before the air filter',
    reason:
      'The controller adds fuel to correct a lean mixture. An unmetered leak has its biggest relative effect at idle. Smoke escaped at the hose on this stand.',
  },
}

export function assessInlet(order, choice) {
  const q = inletCases[order.job]
  if (!q || order.done || order.inletCheck) return false
  if (choice === q.answer) {
    order.inletCheck = true
    return true
  }
  order.mistakes++
  return false
}
