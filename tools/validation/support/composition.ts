import { profileSchema, type Profile } from '../../../src/domain/experience/schema'
import { composeEffectiveProfileCore } from '../../../src/domain/experience/composition/composeCore'
import type {
  ComposerSettings,
  DimensionSignalMappingEntry,
  ExperienceDimensionDef,
} from '../../../src/domain/experience/composition/types'
import { IMPLEMENTED_AUDIO_NODES, IMPLEMENTED_VIDEO_NODES } from '../../../src/runtime/capabilities'

export type { ComposerSettings }
type Selection = { profileId: string; weight: number }
type DimensionSelection = { dimensionId: string; weight: number }
type Dependencies = {
  loadPresetProfile(profileId: string): Promise<Profile | null>
  getDimensionMappingEntry(dimensionId: string): DimensionSignalMappingEntry | null
  getExperienceDimensions(): ExperienceDimensionDef[]
}

export type ComposerCase = {
  name: string
  presets: Selection[]
  dimensions: DimensionSelection[]
  reducedMotion: boolean
}

const MIXED_CASES: Array<Omit<ComposerCase, 'reducedMotion'>> = [
  {
    name: 'preset:anxiety+panic',
    presets: [
      { profileId: 'anxiety', weight: 0.7 },
      { profileId: 'panic', weight: 0.5 },
    ],
    dimensions: [],
  },
  {
    name: 'symptom:hyperarousal+rumination_loop',
    presets: [],
    dimensions: [
      { dimensionId: 'hyperarousal', weight: 0.8 },
      { dimensionId: 'rumination_loop', weight: 0.6 },
    ],
  },
  {
    name: 'hybrid:adhd+preset + sensory_overload dimension',
    presets: [{ profileId: 'adhd', weight: 0.8 }],
    dimensions: [{ dimensionId: 'sensory_overload', weight: 0.5 }],
  },
]

/** Every dimension and collection on its own plus the mixed cases, with and without motion. */
export function composerCases(dimensionIds: string[], collectionIds: string[]): ComposerCase[] {
  const cases = [
    ...dimensionIds.map((dimensionId) => ({
      name: `symptom:${dimensionId}`,
      presets: [],
      dimensions: [{ dimensionId, weight: 1 }],
    })),
    ...collectionIds.map((profileId) => ({
      name: `preset:${profileId}`,
      presets: [{ profileId, weight: 1 }],
      dimensions: [],
    })),
    ...MIXED_CASES,
  ]
  return [true, false].flatMap((reducedMotion) =>
    cases.map((entry) => ({
      ...entry,
      name: `${entry.name} (Reduced Motion ${reducedMotion ? 'on' : 'off'})`,
      reducedMotion,
    })),
  )
}

/** The mapping needs exactly one entry per dimension; anything else composes to nothing. */
export function dimensionKeyMismatches(mappingKeys: string[], dimensionIds: string[]): string[] {
  const mapped = new Set(mappingKeys)
  const defined = new Set(dimensionIds)
  return [
    ...dimensionIds.filter((id) => !mapped.has(id)).map((id) => `dimension without mapping: ${id}`),
    ...mappingKeys.filter((id) => !defined.has(id)).map((id) => `mapping without dimension: ${id}`),
  ]
}

export async function validateComposerCase(
  name: string,
  presets: Selection[],
  dims: DimensionSelection[],
  settings: ComposerSettings,
  dependencies: Dependencies,
  failures: { count: number },
): Promise<void> {
  const capabilities = {
    supportedVideoNodeIds: IMPLEMENTED_VIDEO_NODES,
    supportedAudioNodeIds: IMPLEMENTED_AUDIO_NODES,
  }
  const a = await composeEffectiveProfileCore(presets, dims, settings, dependencies, capabilities)
  const b = await composeEffectiveProfileCore(presets, dims, settings, dependencies, capabilities)
  validateProfile(name, a, failures)
  validateReports(name, a, failures)
  validateDeterminism(name, a.profile, b.profile, failures)
  validateFiniteValues(name, a.profile, failures)
}

function validateProfile(
  name: string,
  result: Awaited<ReturnType<typeof composeEffectiveProfileCore>>,
  failures: { count: number },
) {
  if (!profileSchema.safeParse(result.profile).success)
    reportFailure(failures, `${name}: composed profile failed schema validation`)
}

function validateReports(
  name: string,
  result: Awaited<ReturnType<typeof composeEffectiveProfileCore>>,
  failures: { count: number },
) {
  if (result.report.missingNodes.video.length || result.report.missingNodes.audio.length)
    reportFailure(
      failures,
      `${name}: missing nodes reported (video=${result.report.missingNodes.video.join(',') || 'none'}; audio=${result.report.missingNodes.audio.join(',') || 'none'})`,
    )
  if (result.report.missingPresets.length)
    reportFailure(
      failures,
      `${name}: missing presets reported: ${result.report.missingPresets.join(', ')}`,
    )
}

function validateDeterminism(name: string, a: unknown, b: unknown, failures: { count: number }) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    reportFailure(failures, `${name}: nondeterministic output (same inputs differ)`)
}

function validateFiniteValues(name: string, profile: Profile, failures: { count: number }) {
  assertFiniteNumbers(profile.video_stack, failures, `${name}.video_stack`)
  assertFiniteNumbers(profile.audio_stack, failures, `${name}.audio_stack`)
  assertFiniteNumbers(profile.reactive, failures, `${name}.reactive`)
}

function assertFiniteNumbers(value: unknown, failures: { count: number }, path: string): void {
  if (value == null) return
  if (typeof value === 'number') {
    if (!Number.isFinite(value))
      reportFailure(failures, `non-finite number at ${path}: ${String(value)}`)
    return
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index++)
      assertFiniteNumbers(value[index], failures, `${path}[${index}]`)
    return
  }
  if (typeof value === 'object')
    for (const [key, nested] of Object.entries(value as Record<string, unknown>))
      assertFiniteNumbers(nested, failures, `${path}.${key}`)
}

function reportFailure(failures: { count: number }, message: string): void {
  console.error(`[composer-validate] ${message}`)
  failures.count++
}
