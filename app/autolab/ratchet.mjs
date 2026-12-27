// Looking at a conventional right-hand fastener from above. The handle
// points down, so pulling it to the right turns it counterclockwise.
export const limit = 36
export const driveTarget = 6 * limit
export const sockets = (size) =>
  [...new Set([size - (size > 10 ? 3 : 2), size, size + (size >= 13 ? 1 : 2)])].sort((a, b) => a - b)

export function setupRatchet(loosen) {
  return { socket: null, direction: null, angle: loosen ? -limit : limit, driven: 0 }
}
export function fit(state, size, loosen) {
  if (state.socket === null) return 'empty'
  if (state.socket < size) return 'small'
  if (state.socket > size) return 'large'
  if (state.direction === null) return 'unset'
  if (state.direction !== loosen) return 'reversed'
  return state.driven >= driveTarget ? 'done' : 'ready'
}
export function swing(state, size, loosen, angle) {
  if (!Number.isFinite(angle) || fit(state, size, loosen) !== 'ready') return state
  const bounded = Math.min(limit, Math.max(-limit, angle))
  const drive = Math.max(0, (bounded - state.angle) * (loosen ? 1 : -1))
  // Markers move only on drive strokes. The pawl freewheels on return.
  return { ...state, angle: bounded, driven: Math.min(driveTarget, state.driven + drive) }
}
