// S1 fixture as seen from above. +X is the timing end, +Z faces the radiator.
// Each row runs left to right from flywheel to timing cover. The ID of the
// reusable assembly stays headBolts so existing inventories can be resumed.
export const deckLayout = ['A1', 'B1', 'C1', 'D1', 'E1', 'A2', 'B2', 'C2', 'D2', 'E2']
export const clampOrder = ['C1', 'C2', 'B2', 'D1', 'B1', 'D2', 'A2', 'E1', 'A1', 'E2']
const releaseOrder = [...clampOrder].reverse()
const programs = {
  release: ['Break tension', 'Unload'],
  tighten: ['Seat', 'Angle finish'],
}
export function deckStep(service, operation) {
  const release = operation === 'release'
  const completed = service.deck?.[operation] || []
  const index = completed.length
  if (index >= 20) return null
  const pass = Math.floor(index / 10)
  const bolt = (release ? releaseOrder : clampOrder)[index % 10]
  const program = programs[operation][pass]
  return {
    id: 'headBolts',
    action: 'bolt',
    bolt,
    operation,
    program,
    pass,
    label: program + ' · head bolt ' + bolt,
    tool: release ? 'Reverse-sequence socket' : pass ? 'Angle torque fixture' : 'Torque wrench',
  }
}
export function boltState(service, bolt) {
  const fresh = service?.replaced?.includes('headBolts')
  const turns = service?.deck?.[fresh ? 'tighten' : 'release']
  if (!turns) return 2
  const count = turns.filter((id) => id === bolt).length
  return fresh ? count : 2 - count
}
export function turnBolt(service, expected, bolt, pass, refuse) {
  if (bolt !== expected.bolt)
    return refuse(
      'Out of sequence. Keep clamping load even across the deck. Follow the S1 pattern in reverse for removal and forward for assembly.',
    )
  service.deck ??= { release: [], tighten: [] }
  const log = service.deck[expected.operation]
  log.push(bolt)
  return pass(
    expected.program +
      ' · ' +
      bolt +
      ' recorded. ' +
      (log.length === 20
        ? 'Both passes complete.'
        : log.length === 10
          ? 'First pass complete. Begin the second pass.'
          : 10 - (log.length % 10) + ' left on this pass.'),
  )
}
