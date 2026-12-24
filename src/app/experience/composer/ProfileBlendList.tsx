import type { CatalogEntry } from '../../../domain/experience/schema'
import type { SelectedPreset } from '../../../domain/experience/composition/types'
import type { EvidenceDocPath } from '../../../content/evidence'
import { ChoiceTile } from './ChoiceTile'
import { strengthBadge, upsertPreset } from './selection'
import { STILLS_NOTE } from './stills'

interface ProfileBlendListProps {
  catalog: CatalogEntry[]
  presets: SelectedPreset[]
  conditionStrength: Record<string, string>
  showWeights: boolean
  onPresetsChange: (presets: SelectedPreset[]) => void
  onOpenEvidence: (docPath: EvidenceDocPath) => void
}

export function ProfileBlendList({
  catalog,
  presets,
  conditionStrength,
  showWeights,
  onPresetsChange,
  onOpenEvidence,
}: ProfileBlendListProps) {
  return (
    <fieldset className="composer__section">
      <legend className="sr-only">Selected collections</legend>
      <p className="composer__hint">
        Combine curated collections and adjust their relative contribution. Safe Mode limits the
        resulting profile. {STILLS_NOTE}
      </p>
      <div className="composer__list">
        {catalog.map((entry) => {
          const selected = presets.find((preset) => preset.profileId === entry.id)
          const weight = selected?.weight ?? 0.5
          return (
            <ChoiceTile
              key={entry.id}
              id={entry.id}
              title={entry.label}
              description={entry.description ?? ''}
              checked={selected !== undefined}
              weight={showWeights ? weight : null}
              badge={strengthBadge(conditionStrength[entry.id])}
              evidenceDoc={`docs/references/conditions/${entry.id}.md`}
              onToggle={(on) => onPresetsChange(upsertPreset(presets, entry.id, weight, on))}
              onWeight={(next) => onPresetsChange(upsertPreset(presets, entry.id, next, true))}
              onOpenEvidence={onOpenEvidence}
            />
          )
        })}
      </div>
    </fieldset>
  )
}
