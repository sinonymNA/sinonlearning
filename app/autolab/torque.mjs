// Fictional trainer. The time ramp is a game input model, not a torque curve.
export const clickMs = 1500
export const releaseWindowMs = 1600
export function torquePhase(elapsed) {
  if (!Number.isFinite(elapsed) || elapsed < 0) return 'cancel'
  if (elapsed < clickMs) return 'pull'
  return elapsed <= clickMs + releaseWindowMs ? 'click' : 'over'
}
export function torqueResult(setting, target, elapsed) {
  if (!Number.isFinite(target) || target <= 0 || Number(setting) !== target) return 'setting'
  return torquePhase(elapsed)
}
