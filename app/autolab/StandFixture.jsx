import StandTools from './StandTools'
import TimingTools from './TimingTools'
import DeckTools from './DeckTools'
import EngineGauge from './EngineGauge'
import RebuildTools from './RebuildTools'

// Chapter 10 fixtures. On a job the live service record decides what the
// fixture accepts. Free Lab passes the training example from toolkit.mjs.
export default function StandFixture({ kind, step, w = {}, angle = 0, onComplete }) {
  if (kind === 'rig') return <StandTools step={step} onComplete={onComplete} />
  if (kind === 'timing') return <TimingTools step={step} w={w} angle={angle} onComplete={onComplete} />
  if (kind === 'deck') return <DeckTools step={step} w={w} onComplete={onComplete} />
  if (kind === 'gauge') return <EngineGauge step={step} onComplete={onComplete} />
  return <RebuildTools step={step} onComplete={onComplete} />
}
