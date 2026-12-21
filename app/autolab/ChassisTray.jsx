// Beam scans the left, middle and right of a 600 × 300 illustration.
// The hub is shown with its layers separated for identification only.
export const chassisSamples = {
  speed1: {
    labels: ['plug contacts', 'sensor cable', 'pickup tip'],
    q: 'How can you confirm a dropout on the rollers?',
    answer: 'Compare wheel signals',
    wrong: 'Read tire pressure',
  },
  bearing1: {
    labels: ['hub flange', 'rolling elements', 'bearing housing'],
    q: 'Which tool measures hub play?',
    answer: 'Dial indicator',
    wrong: 'Tread gauge',
  },
  strut1: {
    labels: ['upper mount', 'wet rod seal', 'damper body'],
    q: 'What leaked past this seal?',
    answer: 'Damper oil',
    wrong: 'Brake fluid',
  },
  strut2: {
    labels: ['upper mount', 'dry rod seal', 'damper body'],
    q: 'What still stores energy with the strut off the car?',
    answer: 'The loaded spring',
    wrong: 'The mounting bolts',
  },
  arm1: {
    labels: ['ball joint', 'arm web', 'torn rear bushing'],
    q: 'Where has rubber separated from its sleeve?',
    answer: 'Rear bushing',
    wrong: 'Ball joint boot',
  },
  axle1: {
    labels: ['axle shaft', 'split outer boot', 'joint housing'],
    q: 'What does the torn boot allow?',
    answer: 'Grease out, grit in',
    wrong: 'Brake fluid out',
  },
  clutch: {
    labels: ['friction lining', 'splined hub', 'lining rivets'],
    q: 'Which finding indicates clutch disc wear?',
    answer: 'Lining near the rivets',
    wrong: 'Springs in the hub',
  },
}

const metal = 'url(#kit-chrome)'
const rubber = '#121e29'
const repeats = (count, draw) => Array.from({ length: count }, (_, i) => draw(i))

function Pickup() {
  return (
    <>
      <path d="M160 145C268 30 276 259 369 157L413 106" fill="none" stroke="#101820" strokeWidth="24" />
      <path d="M160 140C268 25 276 254 369 152L413 101" fill="none" stroke="#465269" strokeWidth="5" />
      <rect
        x="49"
        y="88"
        width="149"
        height="112"
        rx="16"
        fill={rubber}
        stroke="#4f6273"
        strokeWidth="5"
      />
      <rect
        x="61"
        y="100"
        width="105"
        height="89"
        rx="12"
        fill="#0b131c"
        stroke="#586d7c"
        strokeWidth="5"
      />
      <path d="M85 128H147M85 159H147" stroke="#cfac73" strokeWidth="11" />
      <path d="M83 125H144M83 156H144" stroke="#f5d89a" strokeWidth="4" />
      <g transform="rotate(35 423 142)">
        <rect x="376" y="88" width="138" height="80" rx="12" fill={rubber} />
        <rect x="450" y="93" width="39" height="69" rx="6" fill="#465366" />
        <rect x="494" y="105" width="57" height="46" rx="6" fill={metal} />
        <rect x="505" y="102" width="12" height="53" rx="3" fill="#c57741" />
        <path d="M387 165V197a32 32 0 0 0 64 0V165" fill={rubber} />
        <circle cx="419" cy="197" r="16" fill="#3d566e" stroke="#879bab" strokeWidth="7" />
      </g>
    </>
  )
}

function Hub() {
  return (
    <>
      <path d="M29 150H556" stroke="#b6d2dc" strokeWidth="2" strokeDasharray="11 8" />
      <g transform="translate(119 150) scale(.72 1)">
        <circle cx="18" r="108" fill={metal} />
        <circle r="108" fill="#8997a6" stroke="#c6d5df" strokeWidth="4" />
        {repeats(5, (i) => (
          <g key={i} transform={'rotate(' + i * 72 + ')'}>
            <circle cy="-81" r="14" fill="#202f40" stroke="#647889" strokeWidth="5" />
          </g>
        ))}
        <ellipse cx="-11" rx="62" ry="60" fill={metal} />
        <circle cx="-25" r="45" fill="#182738" stroke="#bcc8cf" strokeWidth="9" />
      </g>
      <g transform="translate(296 150) scale(.8 1)">
        <circle r="76" stroke="#ad8155" strokeWidth="29" fill="none" />
        {repeats(12, (i) => (
          <g key={i} transform={'rotate(' + i * 30 + ')'}>
            <circle cy="-76" r="18" fill={metal} stroke="#2b3e51" strokeWidth="2" />
          </g>
        ))}
        <circle r="49" fill="none" stroke="#cfd6d8" strokeWidth="14" />
      </g>
      <g transform="translate(471 150) scale(.7 1)">
        <path
          d="M-112-89Q-143-132-91-118H93Q146-130 115-85V85Q146 130 93 118H-91Q-143 132-112 89Z"
          fill="#7e8997"
        />
        {repeats(4, (i) => (
          <circle key={i} cx={i % 2 ? 96 : -96} cy={i < 2 ? -93 : 93} r="13" fill="#243649" />
        ))}
        <circle r="111" fill={metal} />
        <circle cx="-21" r="105" fill="#637283" stroke="#b5c5d1" strokeWidth="6" />
        <circle cx="-21" r="81" fill="#192531" stroke="#33455a" strokeWidth="17" />
        <circle cx="-15" r="58" fill="#3d566e" stroke="#7f93a5" strokeWidth="6" />
      </g>
    </>
  )
}

function Strut({ leak }) {
  return (
    <>
      <rect x="60" y="130" width="82" height="40" rx="4" fill={metal} />
      <rect x="88" y="83" width="44" height="134" rx="13" fill={rubber} />
      <rect x="123" y="46" width="22" height="208" rx="8" fill={metal} />
      {repeats(4, (i) => (
        <path
          key={i}
          transform={'translate(' + (152 + i * 49) + ' 0)'}
          d="M39 231C62 223 30 92 49 69"
          fill="none"
          stroke="#29394b"
          strokeWidth="17"
          strokeLinecap="round"
        />
      ))}
      <rect x="144" y="129" width="172" height="42" fill={metal} />
      <rect
        x="301"
        y="99"
        width="210"
        height="102"
        rx="20"
        fill="#1a2b39"
        stroke="#101923"
        strokeWidth="4"
      />
      <rect x="310" y="113" width="187" height="17" rx="8" fill="#43576a" />
      <rect
        x="293"
        y="103"
        width="24"
        height="94"
        rx="9"
        fill="#0c151e"
        stroke="#8093a2"
        strokeWidth="4"
      />
      <rect x="393" y="53" width="22" height="194" rx="8" fill={metal} />
      {repeats(5, (i) => (
        <g key={i} transform={'translate(' + (152 + i * 49) + ' 0)'}>
          <path
            d="M0 69C-24 96 47 215 39 231"
            fill="none"
            stroke="#17202a"
            strokeWidth="19"
            strokeLinecap="round"
          />
          <path
            d="M-2 69C-26 96 45 215 37 231"
            fill="none"
            stroke="#697a8d"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      ))}
      <rect
        x="454"
        y="81"
        width="77"
        height="137"
        rx="17"
        fill="#34495b"
        stroke="#7f93a5"
        strokeWidth="6"
      />
      {[115, 184].map((y) => (
        <circle key={y} cx="493" cy={y} r="15" fill="#142231" stroke="#c3cbd5" strokeWidth="5" />
      ))}
      {leak && (
        <>
          <path
            d="M299 159Q314 134 323 161T366 175L379 193Q354 189 341 208T322 195Q306 187 299 159"
            fill="#9d621e"
          />
          <path
            d="M303 164C324 158 318 184 344 182M334 194L332 201"
            stroke="#ffc350"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </>
  )
}

function Arm() {
  return (
    <>
      <path
        d="M114 129L295 56L462 118L461 214L291 164L122 191Z"
        fill="#6a7c8b"
        stroke="#b0bfcc"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path d="M196 137L294 94L394 146L291 125Z" fill="#2c4357" />
      <path d="M238 104L296 82L378 118" stroke="#c6d8e8" strokeWidth="5" fill="none" />
      <circle cx="294" cy="68" r="42" fill={rubber} stroke="#aabdcf" strokeWidth="7" />
      <circle cx="294" cy="68" r="16" fill="#31475b" stroke="#8294a2" strokeWidth="6" />
      <rect x="107" y="54" width="35" height="114" fill={metal} />
      {repeats(4, (i) => (
        <path key={i} d={'M107 ' + (60 + i * 8) + 'l35 4'} stroke="#576e83" strokeWidth="3" />
      ))}
      <path d="M96 95H153Q165 127 178 158Q133 190 70 158Z" fill={rubber} />
      <rect x="70" y="150" width="108" height="50" rx="13" fill={metal} />
      <path d="M82 127H166" stroke="#3f5363" strokeWidth="11" strokeLinecap="round" />
      <circle cx="456" cy="165" r="75" fill={rubber} stroke="#b3c3cc" strokeWidth="13" />
      <path
        d="M408 155L420 135L417 116L445 142Q464 115 495 143L514 122L505 155Q486 199 463 193L454 174Z"
        fill="#62768c"
      />
      <circle cx="455" cy="176" r="32" fill="#384c5f" stroke={metal} strokeWidth="12" />
    </>
  )
}

function Shaft() {
  return (
    <>
      <rect x="41" y="128" width="515" height="44" rx="5" fill={metal} />
      <rect x="71" y="126" width="178" height="48" fill={rubber} />
      <rect x="71" y="134" width="178" height="7" fill="#4b6071" />
      <rect x="354" y="71" width="125" height="158" rx="18" fill={metal} />
      {repeats(5, (i) => (
        <path key={i} d={'M490 ' + (132 + i * 9) + 'h58'} stroke="#475961" strokeWidth="4" />
      ))}
      <path d="M199 113H249L376 56V244L249 187H199Z" fill={rubber} />
      {repeats(4, (i) => (
        <rect
          key={i}
          x={238 + i * 33}
          y={91 - i * 12}
          width="36"
          height={118 + 24 * i}
          rx="18"
          fill="#27394b"
          stroke={rubber}
          strokeWidth="9"
        />
      ))}
      <rect x="205" y="110" width="18" height="80" fill={metal} />
      <rect x="371" y="58" width="21" height="184" fill={metal} />
      <path d="M280 118L312 142L294 150L331 181" fill="none" stroke="#925e28" strokeWidth="13" />
      <path d="M280 118L312 142L294 150L331 181" fill="none" stroke="#d09f51" strokeWidth="4" />
      {[
        [274, 60],
        [318, 224],
        [299, 234],
        [344, 253],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" fill="#bd8d4a" />
      ))}
    </>
  )
}

function Disc() {
  return (
    <g transform="translate(300 150) scale(1.4 1)">
      <circle r="140" fill="#182532" />
      <circle r="111" fill="none" stroke="#81674c" strokeWidth="48" />
      {repeats(16, (i) => (
        <g key={i} transform={'rotate(' + i * 22.5 + ')'}>
          <path d="M0 -86L8 -137" stroke="#2b3136" strokeWidth="4" />
          <circle cx="-17" cy="-112" r="7" fill="#c3a783" stroke="#44392f" strokeWidth="3" />
        </g>
      ))}
      <circle r="78" fill="#4a5a6a" stroke="#99a6ae" strokeWidth="5" />
      {repeats(4, (i) => (
        <g key={i} transform={'rotate(' + i * 90 + ')'}>
          <rect x="-28" y="-68" width="56" height="28" rx="5" fill="#151e29" />
          {repeats(6, (j) => (
            <path key={j} d={'M' + (-20 + j * 7) + ' -64l3 20'} stroke="#e69e45" strokeWidth="5" />
          ))}
        </g>
      ))}
      <circle r="33" fill="#152535" stroke={metal} strokeWidth="13" />
      <circle r="24" fill="none" stroke="#a6b5c0" strokeWidth="8" strokeDasharray="4 5" />
    </g>
  )
}

export function ChassisTray({ part }) {
  switch (part) {
    case 'speed1':
      return <Pickup />
    case 'bearing1':
      return <Hub />
    case 'strut1':
    case 'strut2':
      return <Strut leak={part === 'strut1'} />
    case 'arm1':
      return <Arm />
    case 'axle1':
      return <Shaft />
    case 'clutch':
      return <Disc />
    default:
      return null
  }
}
