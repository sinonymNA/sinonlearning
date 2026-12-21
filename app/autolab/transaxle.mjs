import { advance, shift } from './sim.mjs'

// The fixture is a stationary roller test. Work on a copy so a failed
// verification cannot leave the classroom vehicle turning unattended.
export function clutchTest(state) {
  const s = structuredClone(state)
  if (s.status !== 'running' || s.gear !== 0 || s.speed > 0)
    return 'Start in neutral on the stationary rollers.'
  s.clutch = 0
  s.brake = 0
  s.throttle = 0.3
  if (shift(s, 1)) return 'First gear did not engage.'
  advance(s, 0.5)
  for (let i = 1; i <= 20; i++) {
    s.clutch = i / 20
    advance(s, 0.05)
  }
  advance(s, 0.4)
  const drive = s.speed
  s.clutch = 0
  advance(s, 0.1)
  if (s.status !== 'running' || drive < 10 || Math.abs(s.axleTorque) > 1)
    return 'Clutch failed to transmit or release torque.'
  state.service.rollerKmh = drive
  return ''
}
