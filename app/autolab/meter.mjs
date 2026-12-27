// 12 V S1 exercise. These bands describe the training model, not service limits.
export function readMeter(mode, red, black, voltage) {
  if (mode === 'ac')
    return { face: 'V~', note: 'AC mode measures alternating voltage. Select DC volts for the battery.' }
  if (mode !== 'dc')
    return { face: 'OFF', note: 'Select DC volts. Our S1 uses a 12 V direct current system.' }
  if (!red || !black)
    return { face: '— —', note: 'Drag each probe to a post, or select a probe and then a terminal.' }
  if (red === black)
    return {
      face: '0.00',
      note: 'Both probes touch one post. Measure the difference between two posts.',
    }
  if (!Number.isFinite(voltage) || voltage < 0)
    return { face: '— —', note: 'No battery measurement available.' }
  const reversed = red === 'negative'
  const face = (reversed ? -voltage : voltage).toFixed(2)
  if (reversed)
    return { face, note: 'Negative reading. Swap the leads so red touches + and black touches −.' }
  if (voltage < 11.4 || voltage > 14.5)
    return { face, note: 'Check the connections and wait for a steady S1 reading outside cranking.' }
  const charging = voltage >= 13.5
  return {
    face,
    answer: charging ? 'Charging voltage' : 'Battery alone',
    note: 'What does this reading suggest on the S1?',
    correction: charging
      ? 'The S1 charging system raises voltage above its resting level.'
      : 'Our S1 battery can supply this voltage without the alternator.',
  }
}
