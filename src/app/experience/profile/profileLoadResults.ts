import {
  BASELINE_PROFILE,
  createComposeFallbackProfile,
} from '../../../domain/experience/fallbackProfile'
import type { Profile } from '../../../domain/experience/schema'
import type {
  ComposeReport,
  ComposeResult,
} from '../../../domain/experience/composition/composeCore'

export type ProfileLoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface ProfileLoadResult {
  profile: Profile
  composeReport: ComposeReport | null
  status: Exclude<ProfileLoadStatus, 'idle' | 'loading'>
  error: string | null
  intensityDefault: number | undefined
}

const CURATED_PROFILE_LOAD_ERROR =
  'The selected experience could not be loaded. A clean fallback is active.'
const COMPOSED_PROFILE_LOAD_ERROR =
  'The experience could not be composed. A clean fallback is active.'

export function createCuratedProfileLoadSuccess(profile: Profile): ProfileLoadResult {
  const intensityDefault = profile.safety?.intensity_default
  return {
    profile,
    composeReport: null,
    status: 'ready',
    error: null,
    // The clean baseline declares 0. Adopting it would leave every later choice invisible.
    intensityDefault: intensityDefault || undefined,
  }
}

export function createCuratedProfileLoadFailure(): ProfileLoadResult {
  return {
    profile: BASELINE_PROFILE,
    composeReport: null,
    status: 'error',
    error: CURATED_PROFILE_LOAD_ERROR,
    intensityDefault: undefined,
  }
}

export function createComposedProfileLoadSuccess(result: ComposeResult): ProfileLoadResult {
  return {
    profile: result.profile,
    composeReport: result.report,
    status: 'ready',
    error: null,
    intensityDefault: undefined,
  }
}

export function createComposedProfileLoadFailure(): ProfileLoadResult {
  const profile = createComposeFallbackProfile(
    'Profile composition failed; showing the clean fallback profile.',
  )
  return {
    profile,
    composeReport: null,
    status: 'error',
    error: COMPOSED_PROFILE_LOAD_ERROR,
    intensityDefault: undefined,
  }
}
