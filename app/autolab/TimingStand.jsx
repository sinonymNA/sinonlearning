import { camTeeth, camPitch, crankPitch } from './timingStand.mjs'
function Gauge({ kind, offset, angle }) {
  const side = kind === 'intake' ? 'Intake' : 'Exhaust'
  const degrees = angle + offset * camPitch
  const early = offset > 0 ? 'early' : 'late'
  return (
    <div style={{ textAlign: 'center' }}>
      <small>{side}</small>
      <svg
        viewBox="-53 -55 106 108"
        role="img"
        aria-label={side + ' sprocket at ' + degrees + ' degrees'}
      >
        <circle r="40" stroke="#70869e" fill="#182436" strokeWidth="2" />
        <g transform={'rotate(' + degrees + ')'}>
          {Array.from({ length: camTeeth }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + camPitch * i + ')'}
              d="M0 -37V-43"
              stroke={i % 5 ? '#99acc1' : '#e5f2ff'}
              strokeWidth={i % 5 ? 2 : 4}
            />
          ))}
          <path d="M0 -32V0" strokeWidth="3" stroke={offset ? '#f5b452' : '#6ce3ae'} />
          <circle r="4.5" cy="-33" fill={offset ? '#f5b452' : '#6ce3ae'} />
          <circle r="9" fill="#52657a" stroke="#b4c5d5" />
        </g>
        <path d="M-5 -52H5L0 -44Z" fill="#66b7ff" />
      </svg>
      <small>{offset ? Math.abs(offset) * crankPitch + '° ' + early : angle + '° cam'}</small>
    </div>
  )
}
export default function TimingStand({ w, apply }) {
  if (!w.mounted || w.job !== 'timing' || (!w.layout && !w.sweep)) return null
  const trial = !w.replaced.includes('chain')
  const angle = (w.sweep || 0) / 2
  return (
    <section style={{ display: 'grid', gap: 6 }}>
      <strong>{trial ? 'Trial sprocket alignment' : 'Hand rotation check'}</strong>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        {['intake', 'exhaust'].map((kind) => (
          <Gauge key={kind} kind={kind} offset={w.layout?.[kind] || 0} angle={angle} />
        ))}
      </div>
      {trial ? (
        <>
          <small>
            Match both marks to the blue references. Select a cam sprocket and use the timing gauge. The
            actual shafts stay pinned.
          </small>
          <div className="al-row">
            <button onClick={() => apply('retardMark')}>Retard 1 tooth</button>
            <button onClick={() => apply('advanceMark')}>Advance 1 tooth</button>
          </div>
          <small>
            Each of 40 teeth spans {camPitch}° at the cam and shifts valve events by {crankPitch}° at the
            crank. Offsets above use crank degrees.
          </small>
        </>
      ) : (
        <>
          <small>
            Crank {w.sweep || 0}° / 720° · cam {angle}° / 360°
          </small>
          <progress value={w.sweep || 0} max="720" style={{ width: '100%' }} />
          {!w.pinned && !w.timingPass && (
            <button onClick={() => apply('quarter')}>Turn crank 90°</button>
          )}
          {w.minGap != null && (
            <small>Smallest modeled gap {w.minGap.toFixed(2)} mm · flat crown approximation</small>
          )}
          <small>
            The crank returns to top dead center after one turn. Both cam marks return only after the
            second turn.
          </small>
        </>
      )}
    </section>
  )
}
