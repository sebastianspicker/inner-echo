import type { EvidenceDocPath } from '../../../content/evidence'
import { EvidenceButton } from './EvidenceButton'
import { EvidenceGrade } from './EvidenceGrade'
import type { StrengthBadge } from './selection'
import { Still } from './Still'
import { WeightSlider } from './WeightSlider'

interface ChoiceTileProps {
  id: string
  title: string
  description: string
  checked: boolean
  /** Null while the weights are shown elsewhere. */
  weight: number | null
  badge: StrengthBadge | null
  evidenceDoc?: string
  onToggle: (checked: boolean) => void
  onWeight: (weight: number) => void
  onOpenEvidence: (docPath: EvidenceDocPath) => void
}

/** One dimension or collection on the contact sheet: a still, a name, and how well it is sourced. */
export function ChoiceTile(props: ChoiceTileProps) {
  return (
    <div className="composer__row">
      <label className="composer__row-main">
        <Still id={props.id} />
        <input
          type="checkbox"
          checked={props.checked}
          onChange={(event) => props.onToggle(event.target.checked)}
        />
        <span className="composer__row-title">{props.title}</span>
        <span className="composer__row-sub">{props.description}</span>
      </label>
      <div className="composer__row-meta">
        <EvidenceGrade badge={props.badge} />
        <EvidenceButton doc={props.evidenceDoc} onOpen={props.onOpenEvidence} />
      </div>
      {props.checked && props.weight !== null && (
        <WeightSlider name={props.title} weight={props.weight} onWeight={props.onWeight} />
      )}
    </div>
  )
}
