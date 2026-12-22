import type { AudioStackConfig } from '../../domain/experience/schema'

/** Highest wet share of the reverb and the delay. */
export const MAX_WET_MIX = 0.5

export const DEFAULT_MASTER_VOLUME = 0.22

export function getAudioStackTargetVolume(stack: AudioStackConfig | null | undefined): number {
  if (stack?.enabled !== true) return 0
  return stack.master?.volume ?? DEFAULT_MASTER_VOLUME
}
