export const coolingSamples = {
  hose: {
    labels: ['left cuff', 'split rubber', 'right cuff'],
    q: 'How does a split affect cooling?',
    answer: 'Loses coolant and pressure',
    wrong: 'Raises oil pressure',
  },
  fan: {
    labels: ['blade tip', 'hub motor', 'blade root'],
    q: 'What keeps the blades safe to handle?',
    answer: 'Power isolated',
    wrong: 'Ignition off alone',
  },
  radiator: {
    labels: ['inlet tank', 'core fins', 'outlet tank'],
    q: 'How do the fins help?',
    answer: 'Increase heat transfer area',
    wrong: 'Increase coolant pressure',
  },
  waterPump: {
    labels: ['drive flange', 'shaft seal', 'impeller'],
    q: 'What does the impeller do?',
    answer: 'Circulates coolant',
    wrong: 'Measures temperature',
  },
  thermostat: {
    labels: ['valve', 'spring', 'wax capsule'],
    q: 'What should happen as coolant warms?',
    answer: 'Radiator path opens',
    wrong: 'All flow stops',
  },
}
export function CoolingTray({ part }) {
  if (part === 'hose')
    return (
      <>
        <path d="M62 160Q232 97 333 151T534 157" fill="none" stroke="#121b26" strokeWidth="88" />
        <path d="M65 138Q230 76 330 130T534 136" fill="none" stroke="#2a3848" strokeWidth="12" />
        <path d="M312 103l-22 36 19 10 -17 24" stroke="#83929c" fill="none" strokeWidth="7" />
      </>
    )
  if (part === 'thermostat')
    return (
      <>
        <rect x="130" y="117" width="351" height="68" rx="20" fill="#aa7337" />
        <path d="M141 53V246m35-167v142m0-72h236" stroke="url(#kit-chrome)" strokeWidth="26" />
        {Array.from({ length: 7 }, (_, i) => (
          <ellipse
            key={i}
            cx={205 + 28 * i}
            cy="150"
            rx="18"
            ry="76"
            transform={'skewX(-5)'}
            fill="none"
            stroke="#d6e0e4"
            strokeWidth="10"
          />
        ))}
      </>
    )
  if (part === 'radiator')
    return (
      <>
        <rect x="95" y="44" width="410" height="210" fill="#112233" />
        {Array.from({ length: 45 }, (_, i) => (
          <path key={i} d={'M' + (110 + i * 8) + ' 49v200'} stroke="#8a9fb0" strokeWidth="4" />
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={'M101 ' + (56 + i * 18) + 'h399'} stroke="#506b80" strokeWidth="6" />
        ))}
        <path d="M95 45v210m410-210v210" stroke="#19202c" strokeWidth="49" />
        <path d="M471 206l30 19 -13 20" stroke="#66dfbb" strokeWidth="7" fill="none" />
      </>
    )
  const fan = part === 'fan'
  return (
    <g transform={fan ? 'translate(300 150) scale(1.36 1)' : 'translate(435 150) scale(.85)'}>
      {!fan && (
        <>
          <path d="M-375 0H-56" stroke="url(#kit-chrome)" strokeWidth="79" />
          <path d="M-351 -93v186M-170 -64v128" stroke="#909eab" strokeWidth="33" />
        </>
      )}
      <circle r="130" fill="#101b26" stroke={fan ? '#111826' : '#b1c4d5'} strokeWidth="10" />
      {Array.from({ length: 7 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + (360 * i) / 7 + ')'}
          d="M-10 0Q-68 -46 -38 -111Q-4 -132 26 -111Q-24 -48 14 0Z"
          fill={fan ? '#4e6170' : '#be9a65'}
        />
      ))}
      <circle r="39" stroke="#283442" fill="url(#kit-chrome)" strokeWidth="7" />
    </g>
  )
}
