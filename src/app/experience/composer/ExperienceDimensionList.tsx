import type {
  SelectedDimension,
  ExperienceDimensionDef,
} from '../../../domain/experience/composition/types'
import type { EvidenceDocPath } from '../../../content/evidence'
import { ChoiceTile } from './ChoiceTile'
import { strengthBadge, upsertDimension } from './selection'
import { STILLS_NOTE } from './stills'

interface ExperienceDimensionListProps {
  dims: ExperienceDimensionDef[]
  dimensions: SelectedDimension[]
  showWeights: boolean
  onDimensionsChange: (dims: SelectedDimension[]) => void
  onOpenEvidence: (docPath: EvidenceDocPath) => void
}

export function ExperienceDimensionList({
  dims,
  dimensions,
  showWeights,
  onDimensionsChange,
  onOpenEvidence,
}: ExperienceDimensionListProps) {
  return (
    <fieldset className="composer__section">
      <legend className="sr-only">Experience dimensions</legend>
      <p className="composer__hint">{STILLS_NOTE}</p>
      <div className="composer__list">
        {dims.map((dim) => {
          const selected = dimensions.find((entry) => entry.dimensionId === dim.id)
          const weight = selected?.weight ?? 0.5
          const update = (next: number, enabled: boolean) =>
            onDimensionsChange(upsertDimension(dimensions, dim.id, next, enabled))
          return (
            <ChoiceTile
              key={dim.id}
              id={dim.id}
              title={dim.label ?? dim.id}
              description={dim.description ?? ''}
              checked={selected !== undefined}
              weight={showWeights ? weight : null}
              badge={strengthBadge(dim.evidence_strength)}
              evidenceDoc={dim.rationale_doc}
              onToggle={(enabled) => update(weight, enabled)}
              onWeight={(next) => update(next, true)}
              onOpenEvidence={onOpenEvidence}
            />
          )
        })}
      </div>
    </fieldset>
  )
}
