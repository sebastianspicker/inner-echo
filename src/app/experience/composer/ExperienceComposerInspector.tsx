import { useMemo, useState } from 'react'
import type { CatalogEntry } from '../../../domain/experience/schema'
import type {
  ComposerMode,
  ExperienceDimensionDef,
  SelectedDimension,
  SelectedPreset,
} from '../../../domain/experience/composition/types'
import type { EvidenceDocPath } from '../../../content/evidence'
import { AdvancedComposerPanel } from './AdvancedComposerPanel'
import { CuratedProfilePicker } from './CuratedProfilePicker'
import { ProfileBlendList } from './ProfileBlendList'
import { PresetLibraryPanel, type PresetLibraryPanelProps } from '../presets/PresetLibraryPanel'
import { ExperienceDimensionList } from './ExperienceDimensionList'
import { EvidenceButton } from './EvidenceButton'
import { EvidenceGrade } from './EvidenceGrade'
import { Still } from './Still'
import { STILLS_NOTE } from './stills'
import { filterCatalog, strengthBadge } from './selection'

interface ExperienceComposerInspectorSelection {
  mode: ComposerMode
  conditionId: string
  presets: SelectedPreset[]
  dimensions: SelectedDimension[]
  /** During a session the weights stand beside the picture, not in the list. */
  showWeights: boolean
  onConditionIdChange: (id: string) => void
  onPresetsChange: (next: SelectedPreset[]) => void
  onDimensionsChange: (next: SelectedDimension[]) => void
}

interface ExperienceComposerInspectorControls {
  couplingStrength: number
  maxFeedback: number
  interactionAmount: number
  onCouplingStrengthChange: (value: number) => void
  onMaxFeedbackChange: (value: number) => void
  onInteractionAmountChange: (value: number) => void
}

interface ExperienceComposerInspectorProps {
  catalog: CatalogEntry[] | null
  dims: ExperienceDimensionDef[]
  conditionStrength: Record<string, string>
  selection: ExperienceComposerInspectorSelection
  controls: ExperienceComposerInspectorControls
  presetLibrary: PresetLibraryPanelProps
  onOpenEvidence: (docPath: EvidenceDocPath) => void
}

function useFilteredDimensions(dims: ExperienceDimensionDef[], query: string) {
  return useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return dims
    return dims.filter((entry) => {
      const haystack = `${entry.label} ${entry.description ?? ''} ${entry.id}`.toLowerCase()
      return haystack.includes(normalized)
    })
  }, [dims, query])
}

interface FilterControlProps {
  value: string
  placeholder: string
  label: string
  resultCount: number
  onChange: (value: string) => void
}

function FilterControl(props: FilterControlProps) {
  return (
    <label className="composer__filter">
      <span className="sr-only">Filter</span>
      <input
        type="text"
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        aria-label={props.label}
      />
      <span className="composer__filterCount">{props.resultCount} listed</span>
    </label>
  )
}

interface InspectorSelectionProps
  extends Omit<
    ExperienceComposerInspectorProps,
    'catalog' | 'dims' | 'controls' | 'presetLibrary'
  > {
  filteredCatalog: CatalogEntry[]
  filteredDims: ExperienceDimensionDef[]
}

function CuratedSelection(props: InspectorSelectionProps) {
  const currentConditionBadge = strengthBadge(props.conditionStrength[props.selection.conditionId])
  if (props.selection.mode !== 'preset') return null
  return (
    <div className="composer__section composer__section--curated">
      <CuratedProfilePicker
        catalog={props.filteredCatalog}
        value={props.selection.conditionId}
        onChange={props.selection.onConditionIdChange}
      />
      <div className="composer__row-meta">
        <EvidenceGrade badge={currentConditionBadge} />
        <EvidenceButton
          doc={`docs/references/conditions/${props.selection.conditionId}.md`}
          onOpen={props.onOpenEvidence}
        />
      </div>
      <Still id={props.selection.conditionId} />
      <p className="composer__hint">{STILLS_NOTE}</p>
    </div>
  )
}

function DimensionSelection(props: InspectorSelectionProps) {
  if (props.selection.mode !== 'symptom') return null
  return (
    <>
      <ExperienceDimensionList
        dims={props.filteredDims}
        dimensions={props.selection.dimensions}
        showWeights={props.selection.showWeights}
        onDimensionsChange={props.selection.onDimensionsChange}
        onOpenEvidence={props.onOpenEvidence}
      />
      {props.selection.dimensions.length === 0 && (
        <p className="composer__empty ie-gloss" role="status">
          No dimensions selected. Choose one or more to prepare an audiovisual profile.
        </p>
      )}
    </>
  )
}

function InspectorSelection(props: InspectorSelectionProps) {
  return (
    <>
      <CuratedSelection {...props} />
      {props.selection.mode === 'multimorbid' && (
        <ProfileBlendList
          catalog={props.filteredCatalog}
          presets={props.selection.presets}
          showWeights={props.selection.showWeights}
          conditionStrength={props.conditionStrength}
          onPresetsChange={props.selection.onPresetsChange}
          onOpenEvidence={props.onOpenEvidence}
        />
      )}
      <DimensionSelection {...props} />
    </>
  )
}

export function ExperienceComposerInspector({
  catalog,
  dims,
  conditionStrength,
  selection,
  controls,
  presetLibrary,
  onOpenEvidence,
}: ExperienceComposerInspectorProps) {
  const [conditionQuery, setConditionQuery] = useState('')
  const [dimensionQuery, setDimensionQuery] = useState('')
  const filteredCatalog = useMemo(
    () => filterCatalog(catalog, selection.conditionId, conditionQuery),
    [catalog, conditionQuery, selection.conditionId],
  )
  const filteredDims = useFilteredDimensions(dims, dimensionQuery)
  const selectionProps = {
    conditionStrength,
    selection,
    onOpenEvidence,
    filteredCatalog,
    filteredDims,
  }

  return (
    <div className="composer__inspector">
      {(selection.mode === 'preset' || selection.mode === 'multimorbid') && (
        <FilterControl
          value={conditionQuery}
          placeholder="Search experiences"
          label="Experience search"
          resultCount={filteredCatalog.length}
          onChange={setConditionQuery}
        />
      )}

      {selection.mode === 'symptom' && (
        <FilterControl
          value={dimensionQuery}
          placeholder="Find a dimension"
          label="Dimension search"
          resultCount={filteredDims.length}
          onChange={setDimensionQuery}
        />
      )}

      {selection.mode === 'symptom' && filteredDims.length === 0 ? (
        <p className="composer__empty ie-gloss" role="status">
          No dimensions match your search. Try a different word.
        </p>
      ) : (
        <InspectorSelection {...selectionProps} />
      )}

      <AdvancedComposerPanel mode={selection.mode} {...controls} />
      <PresetLibraryPanel {...presetLibrary} />
    </div>
  )
}
