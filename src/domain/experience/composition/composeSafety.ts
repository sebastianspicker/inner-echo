/**
 * Safety derivation and param clamping for composition.
 * Safe-Mode-Clamps, intensity_max, reduced_motion_policy, and runtime clamps for video/audio params.
 */

import type { Profile, VideoStackNodeDef, AudioStackConfig } from '../schema'
import { clamp } from '../../../shared/numbers'
import { GLOBAL_SAFETY_CLAMPS } from '../safetyLimits'
import {
  mergeSafeModeClamps,
  mergeWarnings,
  mergeDisableNodes,
  normalizeNodeType,
} from './composeBlend'

const VIDEO_CLAMP_PARAMS: Record<string, Record<string, keyof SafetyLimits>> = {
  temporal_smear: { feedback: 'maxFeedback', jitter: 'maxJitter' },
  feedback_loop: { feedback: 'maxFeedback', jitter: 'maxJitter' },
  focus_jitter: { amount: 'maxComposedJitter' },
  pulse: { depth: 'maxComposedPulseDepth' },
  chroma_aberration: { amount: 'maxComposedChroma' },
}

/**
 * Composed selections use only this share of the limits for pulsing light, jitter and colour
 * fringes. Deliberately low: people can be sensitive to them, and several sources add up.
 */
const COMPOSED_SHARE = 0.35

const GENERIC_VIDEO_PARAM_EXCLUSIONS = new Set([
  'rate',
  'cutoff',
  'burst_duration_ms',
  'burst_min_gap_ms',
  'scale',
  'decay',
  'jitter',
  'surge_interval',
])

export function clampAudioParams(
  config: AudioStackConfig,
  safeModeClamps: Record<string, unknown>,
): AudioStackConfig {
  const limits = createSafetyLimits(safeModeClamps)
  const chain = (config.chain ?? []).map((node) => clampAudioNode(node, limits))
  return { ...config, chain }
}

function clampAudioNode(
  definition: NonNullable<AudioStackConfig['chain']>[number],
  limits: SafetyLimits,
) {
  const node = normalizeNodeType(definition.node)
  const params = { ...(definition.params ?? {}) }
  clampAudioNodeValues(node, params, limits)
  return { ...definition, node, params }
}

function clampAudioNodeValues(
  node: string,
  params: Record<string, unknown>,
  limits: SafetyLimits,
): void {
  if (node === 'noise_bed' && typeof params.level === 'number')
    params.level = clamp(params.level, 0, limits.maxNoise)
  if (node === 'tremolo') clampTremoloParams(params, limits)
  if (node === 'delay' && typeof params.feedback === 'number')
    params.feedback = clamp(params.feedback, 0, limits.maxFeedback)
  if (node === 'compressor_limiter' && typeof params.ceiling === 'number')
    params.ceiling = Math.min(params.ceiling, limits.audioCeiling)
}

function clampTremoloParams(
  params: Record<string, unknown>,
  limits: { maxTremoloRate: number; maxTremoloDepth: number },
): void {
  if (typeof params.rate === 'number') params.rate = clamp(params.rate, 0, limits.maxTremoloRate)
  if (typeof params.depth === 'number')
    params.depth = clamp(params.depth, 0, limits.maxTremoloDepth)
}

export function clampVideoParams(
  stack: VideoStackNodeDef[],
  safeModeClamps: Record<string, unknown>,
): VideoStackNodeDef[] {
  const limits = createSafetyLimits(safeModeClamps)

  const clampParam = (node: string, key: string, value: number): number => {
    const limitKey = VIDEO_CLAMP_PARAMS[node]?.[key]
    if (limitKey) return clamp(value, 0, limits[limitKey])
    return GENERIC_VIDEO_PARAM_EXCLUSIONS.has(key) ? value : clamp(value, -1, 1)
  }

  return stack.map((def) => {
    const node = normalizeNodeType(def.node)
    const params: Record<string, unknown> = { ...(def.params ?? {}) }
    for (const k of Object.keys(params)) {
      const v = params[k]
      if (typeof v !== 'number') continue
      params[k] = clampParam(node, k, v)
    }
    return { ...def, node, params }
  })
}

type SafetyLimits = {
  maxNoise: number
  maxTremoloRate: number
  maxTremoloDepth: number
  maxFeedback: number
  maxJitter: number
  maxComposedJitter: number
  maxComposedPulseDepth: number
  maxComposedChroma: number
  audioCeiling: number
}

function createSafetyLimits(safeModeClamps: Record<string, unknown>): SafetyLimits {
  const maxJitter = readSafetyLimit(safeModeClamps, 'max_jitter', GLOBAL_SAFETY_CLAMPS.max_jitter)
  return {
    maxNoise: readSafetyLimit(
      safeModeClamps,
      'max_noise_level',
      GLOBAL_SAFETY_CLAMPS.max_noise_level,
    ),
    maxTremoloRate: readSafetyLimit(
      safeModeClamps,
      'max_tremolo_rate_hz',
      GLOBAL_SAFETY_CLAMPS.max_tremolo_rate_hz,
    ),
    maxTremoloDepth: readSafetyLimit(
      safeModeClamps,
      'max_tremolo_depth',
      GLOBAL_SAFETY_CLAMPS.max_tremolo_depth,
    ),
    maxFeedback: readSafetyLimit(safeModeClamps, 'max_feedback', GLOBAL_SAFETY_CLAMPS.max_feedback),
    maxJitter,
    maxComposedJitter: COMPOSED_SHARE * maxJitter,
    maxComposedPulseDepth:
      COMPOSED_SHARE *
      readSafetyLimit(safeModeClamps, 'max_pulse_depth', GLOBAL_SAFETY_CLAMPS.max_pulse_depth),
    maxComposedChroma:
      COMPOSED_SHARE *
      readSafetyLimit(safeModeClamps, 'max_chroma', GLOBAL_SAFETY_CLAMPS.max_chroma),
    audioCeiling: readSafetyLimit(
      safeModeClamps,
      'audio_ceiling_dbfs',
      GLOBAL_SAFETY_CLAMPS.audio_ceiling_dbfs,
    ),
  }
}

/** A profile clamp can only tighten the global limit (`fallback`), never raise it. */
function readSafetyLimit(clamps: Record<string, unknown>, key: string, fallback: number): number {
  const value = clamps[key]
  return typeof value === 'number' ? Math.min(value, fallback) : fallback
}

type DimensionSafetyEntry = {
  safety?: {
    warnings?: string[]
    clamps?: Record<string, unknown>
    reduced_motion?: { disable_nodes?: string[] }
  }
}

type DerivedSafety = {
  mergedSafeModeClamps: Record<string, unknown>
  mergedDisableNodes: string[]
  composedSafety: Profile['safety']
}

/**
 * Derive composed safety from preset safety blocks and dimension safety entries.
 */
export function deriveComposedSafety(
  safetyBlocks: Array<Profile['safety']>,
  cleanedDims: Array<{ dimensionId: string; weight: number }>,
  getDimensionSafety: (dimensionId: string) => DimensionSafetyEntry | null,
): DerivedSafety {
  const safeModeClampsList: Array<Record<string, unknown> | undefined> = safetyBlocks.map(
    (s) => s.safe_mode_clamps,
  )
  const reducedMotionDisableLists: Array<string[] | undefined> = safetyBlocks.map(
    (s) => s.reduced_motion_policy?.disable_nodes,
  )
  const warningsLists: string[][] = safetyBlocks.map((s) => s.warnings ?? [])

  for (const d of cleanedDims) {
    const entry = getDimensionSafety(d.dimensionId)
    const dimSafety = entry?.safety
    if (dimSafety?.warnings?.length) warningsLists.push(dimSafety.warnings)
    if (dimSafety?.clamps) safeModeClampsList.push(dimSafety.clamps)
    if (dimSafety?.reduced_motion?.disable_nodes?.length) {
      reducedMotionDisableLists.push(dimSafety.reduced_motion.disable_nodes)
    }
  }

  const mergedSafeModeClamps = mergeSafeModeClamps(safeModeClampsList)
  // Dimension clamps carry no max_intensity; without one Safe Mode would not damp at all.
  // 0.75 is the strictest share a bundled profile uses.
  if (typeof mergedSafeModeClamps.max_intensity !== 'number') {
    mergedSafeModeClamps.max_intensity = 0.75
  }
  const mergedWarnings = mergeWarnings(warningsLists)
  const mergedDisableNodes = mergeDisableNodes(reducedMotionDisableLists)

  const intensityMaxByPresets =
    safetyBlocks.length > 0
      ? safetyBlocks
          .map((s) => (typeof s.intensity_max === 'number' ? s.intensity_max : 1))
          .reduce((a, b) => Math.min(a, b), 1)
      : 0.8
  const intensityDefaultByPresets =
    safetyBlocks.length > 0
      ? safetyBlocks
          .map((s) => (typeof s.intensity_default === 'number' ? s.intensity_default : 0.5))
          .reduce((a, b) => Math.min(a, b), Infinity)
      : 0.5

  const composedSafety: Profile['safety'] = {
    intensity_default: intensityDefaultByPresets,
    intensity_max: intensityMaxByPresets,
    warnings: mergedWarnings,
    safe_mode_clamps: mergedSafeModeClamps,
    reduced_motion_policy: {
      disable_nodes: mergedDisableNodes,
      note: 'Composed policy: union of selected presets and dimensions (conservative).',
    },
  }

  return {
    mergedSafeModeClamps,
    mergedDisableNodes,
    composedSafety,
  }
}
