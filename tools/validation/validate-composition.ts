/**
 * Validate composed profiles and safety ranges.
 *
 * Node/tsx compatible (no Vite `?raw` / import.meta.glob).
 *
 * Verifies:
 * - composing selected presets/dimensions produces a Profile-shaped object
 * - deterministic output for same inputs
 * - no NaNs / infinities in numeric params
 * - no missing nodes/presets are reported for chosen test cases
 */

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { profileSchema, type Profile } from '../../src/domain/experience/schema'
import type {
  DimensionSignalMappingEntry,
  ExperienceDimensionDef,
} from '../../src/domain/experience/composition/types'
import { loadRepoJson } from '../docs/repoJson'
import { composerCases, validateComposerCase, type ComposerSettings } from './support/composition'

type Failures = { count: number }

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../..')

async function loadPresetProfile(profileId: string): Promise<Profile | null> {
  try {
    const raw = loadRepoJson<unknown>(ROOT, `src/content/experience/profiles/${profileId}.json`)
    const parsed = profileSchema.safeParse(raw)
    return parsed.success ? (parsed.data as Profile) : null
  } catch {
    return null
  }
}

const dimensionMappingFile = loadRepoJson<{
  mapping: Record<string, DimensionSignalMappingEntry>
}>(ROOT, 'src/content/experience/dimension-to-signal-mapping.json')
const experienceDimsFile = loadRepoJson<{
  dimensions: ExperienceDimensionDef[]
}>(ROOT, 'src/content/experience/experience-dimensions.json')

function getDimensionMappingEntry(dimensionId: string): DimensionSignalMappingEntry | null {
  return dimensionMappingFile.mapping?.[dimensionId] ?? null
}

function getExperienceDimensions() {
  return Array.isArray(experienceDimsFile.dimensions) ? experienceDimsFile.dimensions.slice() : []
}

async function main(): Promise<void> {
  const f: Failures = { count: 0 }

  const baseSettings: Omit<ComposerSettings, 'reducedMotion'> = {
    audioEnabled: true,
    maxFeedback: 0.35,
    interactionAmount: 0.15,
  }

  const dependencies = { loadPresetProfile, getDimensionMappingEntry, getExperienceDimensions }
  const catalog = loadRepoJson<{ conditions: Array<{ id: string }> }>(
    ROOT,
    'src/content/experience/catalog.json',
  )
  const cases = composerCases(
    getExperienceDimensions().map((dimension) => dimension.id),
    catalog.conditions.map((condition) => condition.id),
  )
  for (const { name, presets, dimensions, reducedMotion } of cases) {
    await validateComposerCase(
      name,
      presets,
      dimensions,
      { ...baseSettings, reducedMotion },
      dependencies,
      f,
    )
  }

  if (f.count > 0) {
    console.error(`[composer-validate] FAIL (${f.count} issue(s))`)
    process.exit(1)
  }
  console.log(`[composer-validate] OK (${cases.length} cases)`)
}

void main()
