import { cycle } from './sim.mjs'
const strokes = ['power', 'exhaust', 'intake', 'compression']
const colors = ['#ffb057', '#af9ff9', '#55bdff', '#61daba']
const explanations = [
  'Expanding combustion gases push the piston down, turning the crankshaft.',
  'The rising piston displaces spent gases through the exhaust valves.',
  'The descending piston draws a fresh charge through the intake valves.',
  'The piston rises and compresses the trapped charge before ignition.',
]
const lines = ['intake', 'exhaust'].map((k) =>
  Array.from({ length: 181 }, (_, i) => i * 4 + ',' + (95 - cycle(i * 4, 1)[k] * 8)).join(' '),
)
export default function Timing({ lab, refresh, scrub }) {
  const { s, cylinder: n } = lab,
    c = cycle(s.angle, n),
    i = strokes.indexOf(c.stroke)
  return (
    <>
      <div className="al-cap">Four-stroke cycle</div>
      <div className="al-cyl">
        {[1, 2, 3, 4].map((j) => (
          <button
            key={j}
            aria-pressed={j === n}
            onClick={() => {
              lab.cylinder = j
              refresh()
            }}
          >
            Cyl {j}
          </button>
        ))}
      </div>
      <h2 style={{ color: colors[i], textTransform: 'capitalize' }}>
        {c.stroke} <span>{Math.floor(c.phase)}°</span>
      </h2>
      <p>{explanations[i]}</p>
      <svg
        className="al-plot"
        viewBox="0 0 720 126"
        role="img"
        aria-label="Valve lift over local cylinder phase"
      >
        {colors.map((x, j) => (
          <g key={x}>
            <rect x={180 * j} width="178" height="100" fill={x} opacity=".08" />
            <rect x={180 * j} y="109" width="176" height="7" fill={x} />
          </g>
        ))}
        {lines.map((l, j) => (
          <polyline key={j} points={l} fill="none" stroke={colors[2 - j]} strokeWidth="5" />
        ))}
        <path d={'M' + c.phase + ' 0v126'} stroke="white" strokeWidth="4" />
      </svg>
      <div className="al-between">
        {[0, 180, 360, 540, 720].map((v) => (
          <small key={v}>{v}°</small>
        ))}
      </div>
      <div className="al-between">
        <small style={{ color: colors[2] }}>Intake {c.intake.toFixed(1)} mm</small>
        <small style={{ color: colors[1] }}>Exhaust {c.exhaust.toFixed(1)} mm</small>
      </div>
      <p>
        At this angle ·{' '}
        {c.spark ? 'Spark window' : c.injection ? 'Injection window' : 'No spark or injection command'}
      </p>
      <div className="al-cap">Firing order</div>
      <div className="al-cyl">
        {[1, 3, 4, 2].map((j, k) => (
          <button
            title={'Jump to cylinder ' + j + ' power stroke'}
            key={j}
            onClick={() => {
              lab.cylinder = j
              scrub(k * 180)
            }}
            style={{ borderBottom: '2px solid ' + colors[strokes.indexOf(cycle(s.angle, j).stroke)] }}
          >
            {j}
          </button>
        ))}
      </div>
    </>
  )
}
