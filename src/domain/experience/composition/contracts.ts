import type { Profile } from '../schema'
import type { DimensionSignalMappingEntry, ExperienceDimensionDef } from './types'

type MissingNodesReport = {
  video: string[]
  audio: string[]
}

type EvidenceReport = {
  gaps: Array<{ dimensionId: string; reason: string }>
}

export type ComposeReport = {
  missingNodes: MissingNodesReport
  missingPresets: string[]
  /** Effects left out of the composition because Reduced Motion is on. */
  reducedMotionNodes: string[]
  evidence: EvidenceReport
}

export type ComposeResult = {
  profile: Profile
  report: ComposeReport
}

/** Immutable runtime capabilities injected by the application composition boundary. */
export type CompositionCapabilities = {
  readonly supportedVideoNodeIds: ReadonlySet<string>
  readonly supportedAudioNodeIds: ReadonlySet<string>
}

/** Content ports injected into the pure composition engine. */
export type ComposeSources = {
  loadPresetProfile: (profileId: string) => Promise<Profile | null>
  getDimensionMappingEntry: (dimensionId: string) => DimensionSignalMappingEntry | null
  getExperienceDimensions: () => ExperienceDimensionDef[]
}
