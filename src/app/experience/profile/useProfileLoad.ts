import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { loadProfile } from '../../../content/experience/loader'
import type { Profile } from '../../../domain/experience/schema'
import type {
  ComposerMode,
  ComposerSettings,
  SelectedDimension,
  SelectedPreset,
} from '../../../domain/experience/composition/types'
import { errorName, logger } from '../../../platform/logger'
import { composeEffectiveProfile, type ComposeReport } from './composeExperience'
import { resolveControlValues } from './controls'
import { useAsyncEffect } from './useAsyncEffect'
import {
  createComposedProfileLoadFailure,
  createComposedProfileLoadSuccess,
  createCuratedProfileLoadFailure,
  createCuratedProfileLoadSuccess,
  type ProfileLoadResult,
  type ProfileLoadStatus,
} from './profileLoadResults'

interface ProfileLoadStateSetters {
  setProfile: Dispatch<SetStateAction<Profile | null>>
  setComposeReport: Dispatch<SetStateAction<ComposeReport | null>>
  setProfileLoadStatus: Dispatch<SetStateAction<ProfileLoadStatus>>
  setProfileLoadError: Dispatch<SetStateAction<string | null>>
}

async function requestCuratedProfile(
  conditionId: string,
): Promise<{ result: ProfileLoadResult; error: unknown | null }> {
  try {
    const profile = await loadProfile(conditionId)
    return {
      result: profile
        ? createCuratedProfileLoadSuccess(profile)
        : createCuratedProfileLoadFailure(),
      error: null,
    }
  } catch (error) {
    return { result: createCuratedProfileLoadFailure(), error }
  }
}

async function requestComposedProfile(request: {
  selectedPresets: SelectedPreset[]
  selectedDimensions: SelectedDimension[]
  settings: ComposerSettings
}): Promise<{ result: ProfileLoadResult; error: unknown | null }> {
  try {
    const result = await composeEffectiveProfile(
      request.selectedPresets,
      request.selectedDimensions,
      request.settings,
    )
    return { result: createComposedProfileLoadSuccess(result), error: null }
  } catch (error) {
    return { result: createComposedProfileLoadFailure(), error }
  }
}

function applyProfileLoadResult(result: ProfileLoadResult, setters: ProfileLoadStateSetters): void {
  setters.setProfile(result.profile)
  setters.setComposeReport(result.composeReport)
  setters.setProfileLoadStatus(result.status)
  setters.setProfileLoadError(result.error)
}

interface CuratedProfileLoadLifecycle {
  conditionId: string
  composerMode: ComposerMode
  retryToken: number
  applyProfileIntensity: (intensityDefault: number | undefined) => void
  setters: ProfileLoadStateSetters
}

function useCuratedProfileLoad({
  conditionId,
  composerMode,
  retryToken,
  applyProfileIntensity,
  setters,
}: CuratedProfileLoadLifecycle): void {
  useAsyncEffect(
    async (ctx) => {
      if (composerMode !== 'preset') return
      if (!conditionId) {
        setters.setProfileLoadStatus('idle')
        setters.setProfileLoadError(null)
        return
      }
      setters.setProfileLoadStatus('loading')
      setters.setProfileLoadError(null)
      const outcome = await requestCuratedProfile(conditionId)
      if (ctx.cancelled) return
      applyProfileLoadResult(outcome.result, setters)
      if (outcome.result.status === 'ready') applyProfileIntensity(outcome.result.intensityDefault)
      if (outcome.error) logger.error('loadProfile failed', errorName(outcome.error))
    },
    [conditionId, composerMode, applyProfileIntensity, retryToken],
    { onError: (error) => logger.error('loadProfile failed', errorName(error)) },
  )
}

interface ComposedProfileLoadLifecycle {
  composerMode: ComposerMode
  selectedPresets: SelectedPreset[]
  selectedDimensions: SelectedDimension[]
  reducedMotion: boolean
  audioEnabled: boolean
  maxFeedback: number
  interactionAmount: number
  retryToken: number
  setters: ProfileLoadStateSetters
}

function useComposedProfileLoad({
  composerMode,
  selectedPresets,
  selectedDimensions,
  reducedMotion,
  audioEnabled,
  maxFeedback,
  interactionAmount,
  retryToken,
  setters,
}: ComposedProfileLoadLifecycle): void {
  useAsyncEffect(
    async (ctx) => {
      if (composerMode === 'preset') return
      setters.setProfileLoadStatus('loading')
      setters.setProfileLoadError(null)
      const outcome = await requestComposedProfile({
        selectedPresets,
        selectedDimensions,
        settings: { reducedMotion, audioEnabled, maxFeedback, interactionAmount },
      })
      if (ctx.cancelled) return
      applyProfileLoadResult(outcome.result, setters)
      if (outcome.error) logger.error('composeEffectiveProfile failed', errorName(outcome.error))
    },
    [
      composerMode,
      selectedPresets,
      selectedDimensions,
      reducedMotion,
      audioEnabled,
      maxFeedback,
      interactionAmount,
      retryToken,
    ],
    { onError: (error) => logger.error('composeEffectiveProfile failed', errorName(error)) },
  )
}

interface UseProfileLoadParams {
  conditionId: string
  composerMode: ComposerMode
  selectedPresets: SelectedPreset[]
  selectedDimensions: SelectedDimension[]
  reducedMotion: boolean
  audioEnabled: boolean
  maxFeedback: number
  interactionAmount: number
  applyProfileIntensity: (intensityDefault: number | undefined) => void
}

function useProfileLoadState() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [composeReport, setComposeReport] = useState<ComposeReport | null>(null)
  const [profileLoadStatus, setProfileLoadStatus] = useState<ProfileLoadStatus>('idle')
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const retryProfileLoad = useCallback(() => setRetryToken((value) => value + 1), [])
  const setters: ProfileLoadStateSetters = {
    setProfile,
    setComposeReport,
    setProfileLoadStatus,
    setProfileLoadError,
  }
  return {
    profile,
    composeReport,
    profileLoadStatus,
    profileLoadError,
    retryToken,
    retryProfileLoad,
    isProfileLoading: profileLoadStatus === 'loading',
    setters,
  }
}

type ControlValues = Record<string, number | boolean>

/** Slider values the user changed, by control id. They belong to one profile and end with it. */
function useProfileControlValues(profile: Profile | null, reducedMotion: boolean) {
  const [userValues, setUserValues] = useState<ControlValues>({})
  const [profileId, setProfileId] = useState(profile?.id)
  if (profile && profile.id !== profileId) {
    setProfileId(profile.id)
    setUserValues({})
  }
  const controlValues = useMemo(
    () => (profile ? resolveControlValues(profile, reducedMotion, userValues) : {}),
    [profile, reducedMotion, userValues],
  )
  const setControlValue = useCallback(
    (controlId: string, value: number | boolean) =>
      setUserValues((previous) => ({ ...previous, [controlId]: value })),
    [],
  )
  return { controlValues, setControlValue }
}

export function useProfileLoad(params: UseProfileLoadParams): {
  profile: Profile | null
  composeReport: ComposeReport | null
  controlValues: ControlValues
  setControlValue: (controlId: string, value: number | boolean) => void
  isProfileLoading: boolean
  profileLoadStatus: ProfileLoadStatus
  profileLoadError: string | null
  retryProfileLoad(): void
} {
  const {
    conditionId,
    composerMode,
    selectedPresets,
    selectedDimensions,
    reducedMotion,
    audioEnabled,
    maxFeedback,
    interactionAmount,
    applyProfileIntensity,
  } = params

  const load = useProfileLoadState()
  const { controlValues, setControlValue } = useProfileControlValues(load.profile, reducedMotion)

  useCuratedProfileLoad({
    conditionId,
    composerMode,
    retryToken: load.retryToken,
    applyProfileIntensity,
    setters: load.setters,
  })

  useComposedProfileLoad({
    composerMode,
    selectedPresets,
    selectedDimensions,
    reducedMotion,
    audioEnabled,
    maxFeedback,
    interactionAmount,
    retryToken: load.retryToken,
    setters: load.setters,
  })

  return {
    profile: load.profile,
    composeReport: load.composeReport,
    controlValues,
    setControlValue,
    isProfileLoading: load.isProfileLoading,
    profileLoadStatus: load.profileLoadStatus,
    profileLoadError: load.profileLoadError,
    retryProfileLoad: load.retryProfileLoad,
  }
}
