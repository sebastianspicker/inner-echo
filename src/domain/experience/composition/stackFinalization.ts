import { scaleAudioParams } from '../audioIntensity'
import type { AudioStackConfig, VideoStackNodeDef } from '../schema'
import {
  AUDIO_ORDER_GROUP,
  deduplicateStackIds,
  mergeNumericWeighted,
  mergeParams,
  sortStackKeys,
  VIDEO_ORDER_GROUP,
} from './composeBlend'
import {
  isPresetContribution,
  type CollectedAudioContributions,
  type CollectedStackEntry,
} from './stackContributions'
import { clamp01, type ComposerSettings } from './types'

/** The parameters that carry an effect's strength: the ones the runtime scales with intensity. */
const VIDEO_STRENGTH_PARAMS = new Set([
  'amount',
  'blur',
  'brightness',
  'chroma',
  'contrast',
  'depth',
  'edge_gain',
  'feedback',
  'jitter',
  'refraction',
  'saturation',
  'shift',
  'surge',
  'temperature',
  'tint',
  'tunnel',
  'veil',
])

type ScaleParams = typeof scaleAudioParams

const scaleVideoParams: ScaleParams = (_node, params, share) =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      typeof value === 'number' && VIDEO_STRENGTH_PARAMS.has(key) ? value * share : value,
    ]),
  )

function strongestPreset(contribs: CollectedStackEntry['contribs']): number {
  return Math.max(0, ...contribs.filter(isPresetContribution).map(({ w }) => clamp01(w)))
}

/**
 * The weighted mean alone ignores the weight of an effect that only one collection has. Its share
 * is its strongest collection relative to the strongest one selected. Only for effects that come
 * from collections alone; the app never combines collections and dimensions in one selection.
 */
function contributionShare(entry: CollectedStackEntry, strongest: number): number {
  if (strongest === 0 || !entry.contribs.every(isPresetContribution)) return 1
  return strongestPreset(entry.contribs) / strongest
}

function finalizeEntries(
  entries: Map<string, CollectedStackEntry>,
  orderGroups: Record<string, number>,
  scaleParams: ScaleParams,
): Array<{ id: string; node: string; params: Record<string, unknown> }> {
  const strongest = strongestPreset(
    Array.from(entries.values()).flatMap(({ contribs }) => contribs),
  )
  const items = Array.from(entries.entries()).map(([key, value]) => ({
    key,
    node: value.node,
    id: value.id,
    minIndex: value.minIndex,
    minOrderGroup: orderGroups[value.node] ?? 1000,
    params: scaleParams(
      value.node,
      mergeParams(value.contribs),
      contributionShare(value, strongest),
    ),
  }))
  sortStackKeys(items)
  return items.map(({ id, node, params }) => ({ id, node, params }))
}

export function finalizeVideoStack(entries: Map<string, CollectedStackEntry>): VideoStackNodeDef[] {
  return deduplicateStackIds(finalizeEntries(entries, VIDEO_ORDER_GROUP, scaleVideoParams))
}

export function finalizeAudioStack(
  collected: CollectedAudioContributions,
  settings: ComposerSettings,
): AudioStackConfig {
  const chain = deduplicateStackIds(
    finalizeEntries(collected.entries, AUDIO_ORDER_GROUP, scaleAudioParams).map(
      ({ node, params }) => ({
        id: node,
        node,
        params,
      }),
    ),
  )
  const enabled = settings.audioEnabled && collected.anyAudioDeclared
  // 0.2 only when nothing authored a volume; an authored 0 is a real choice.
  const authored = collected.masterVolumes.some((m) => clamp01(m.w) > 0 && Number.isFinite(m.v))
  const master = enabled && authored ? mergeNumericWeighted(collected.masterVolumes) : 0.2
  return {
    enabled,
    input: 'synth',
    ...(collected.synth ? { synth: collected.synth } : {}),
    master: { volume: clamp01(master) },
    chain,
  }
}
