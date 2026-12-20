import { cycle, burns } from './sim.mjs'

const tint = { intake: '#58b2ff', compression: '#5ed4ba', power: '#ffae62', exhaust: '#b79bf5' }
export default function Diagram({ lab, select, part }) {
  const { s } = lab
  const installed = (id) => !s.removed.includes(id)
  return (
    <div className="al-diagram">
      <svg viewBox="0 0 512 366" role="img" aria-label="Synchronized piston and valve diagram">
        {[1, 2, 3, 4].map((n) => {
          const c = cycle(s.angle, n),
            y = 274 - c.pinY,
            color = tint[c.stroke]
          const fire = s.status === 'running' && burns(s, n - 1) && c.stroke === 'power'
          return (
            <g key={n} transform={'translate(' + (64 + 128 * (n - 1)) + ' 0)'}>
              <text y="14" textAnchor="middle" fill={color} fontSize="14">
                C{n} · {c.stroke}
              </text>
              <path d="M-44 214V46H44V214" fill="none" stroke="#77899c" strokeWidth="5" />
              {installed('piston' + n) && (
                <>
                  <rect
                    x="-40"
                    width="80"
                    y="49"
                    height={y - 75}
                    fill={color}
                    opacity={fire ? 0.62 : 0.2}
                  />
                  {installed('rod' + n) && (
                    <g stroke="#bdcfde" fill="#253344">
                      <line x1="0" x2={c.pinZ} y1={y} y2={274 - c.crankY} strokeWidth="12" />
                      <circle r={43} cy="274" strokeDasharray="4 6" fill="none" opacity=".65" />
                      <line
                        x1="0"
                        y1="274"
                        x2={c.pinZ}
                        y2={274 - c.crankY}
                        stroke="#6f91b1"
                        strokeWidth="18"
                      />
                      <circle cy="274" r="8" strokeWidth="4" />
                      <circle cx={c.pinZ} cy={274 - c.crankY} r="11" strokeWidth="5" />
                    </g>
                  )}
                  <g
                    onClick={() => select('piston' + n)}
                    style={{ cursor: 'pointer' }}
                    transform={'translate(0 ' + y + ')'}
                  >
                    <rect
                      x="-40"
                      y="-26"
                      width="80"
                      height="47"
                      rx="4"
                      fill={lab.selected === 'piston' + n ? '#4ba9ff' : '#d2dce4'}
                    />
                    <path d="M-40 -18h80M-40 -11h80" stroke="#314456" strokeWidth="3" />
                    <circle r="9" fill="#354454" stroke="#70879c" strokeWidth="3" />
                  </g>
                </>
              )}
              {installed('head') &&
                ['intake', 'exhaust'].map(
                  (k, j) =>
                    installed(k + 'Valve' + n) && (
                      <path
                        key={k}
                        d="M0 -22v22M-12 0h24"
                        strokeWidth="5"
                        stroke={tint[k]}
                        transform={'translate(' + (j ? 20 : -20) + ' ' + (47 + c[k]) + ')'}
                      />
                    ),
                )}
              <text y="353" textAnchor="middle" fill="#cad8e6">
                {Math.round(c.phase)}°
              </text>
            </g>
          )
        })}
      </svg>
      <p>
        {part
          ? part.name + ' · ' + (installed(part.id) ? part.system : 'Parts tray')
          : 'Cylinder phase · projected crank motion'}
      </p>
      <small>
        Schematic view · <a href="/autolab">Try 3D</a>
      </small>
    </div>
  )
}
