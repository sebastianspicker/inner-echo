import type { CatalogEntry } from '../../../domain/experience/schema'
import type {
  SelectedDimension,
  SelectedPreset,
} from '../../../domain/experience/composition/types'
import { captionEntries } from '../media/PlateCaption'
import type { ExperienceSettings } from '../workspace/settings'
import { upsertDimension, upsertPreset } from './selection'
import { WeightSlider } from './WeightSlider'

interface SelectedWeightsProps {
  settings: ExperienceSettings
  catalog: CatalogEntry[]
  onDimensionsChange: (dimensions: SelectedDimension[]) => void
  onPresetsChange: (presets: SelectedPreset[]) => void
}

/** During a session: only what is chosen, beside the picture, instead of inside the long list. */
export function SelectedWeights(props: SelectedWeightsProps) {
  const { settings } = props
  const entries = captionEntries(settings, props.catalog)
  if (settings.composerMode === 'preset' || entries.length === 0) return null

  const setWeight = (id: string, weight: number): void => {
    if (settings.composerMode === 'symptom')
      props.onDimensionsChange(upsertDimension(settings.dimensions, id, weight, true))
    else props.onPresetsChange(upsertPreset(settings.presets, id, weight, true))
  }

  return (
    <section className="ie-selected" aria-labelledby="selected-weights-title">
      <h2 id="selected-weights-title" className="ie-sectionHead">
        Selected
      </h2>
      {entries.map((entry) => (
        <WeightSlider
          key={entry.id}
          name={entry.label}
          label={entry.label}
          weight={entry.weight ?? 1}
          onWeight={(weight) => setWeight(entry.id, weight)}
        />
      ))}
    </section>
  )
}
