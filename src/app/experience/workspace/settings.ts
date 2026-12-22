import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ComposerMode,
  SelectedDimension,
  SelectedPreset,
} from '../../../domain/experience/composition/types'
import { hasBundledProfile } from '../../../content/experience/loader'
import type { PresetPayload } from '../presets/format'

const DEFAULT_INTENSITY = 0.5
const DEFAULT_CONDITION_ID = 'none'

/**
 * The workspace's tunable settings as one object, so a preset payload applies in a single
 * `apply()` call. Sound-enabled is not a setting: the runtime session is its sole owner
 * (snapshot.soundEnabled / session.enableSound / session.disableSound).
 */
export interface ExperienceSettings {
  composerMode: ComposerMode
  conditionId: string
  presets: SelectedPreset[]
  dimensions: SelectedDimension[]
  intensity: number
  safeMode: boolean
  reducedMotion: boolean
  stressMode: boolean
  couplingStrength: number
  maxFeedback: number
  interactionAmount: number
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function initialReducedMotion(): boolean {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false
}

function createInitialSettings(): ExperienceSettings {
  return {
    composerMode: 'symptom',
    conditionId: DEFAULT_CONDITION_ID,
    presets: [],
    dimensions: [],
    intensity: DEFAULT_INTENSITY,
    safeMode: true,
    reducedMotion: initialReducedMotion(),
    stressMode: false,
    couplingStrength: 0,
    maxFeedback: 0.35,
    interactionAmount: 0.15,
  }
}

/** A preset payload never carries stressMode (dev-only); the current value is kept. */
export function settingsFromPayload(
  payload: PresetPayload,
  previous: ExperienceSettings,
): ExperienceSettings {
  return {
    ...previous,
    composerMode: payload.mode,
    conditionId: payload.conditionId,
    presets: payload.presets,
    dimensions: payload.dimensions,
    intensity: payload.intensity,
    safeMode: payload.safeMode,
    reducedMotion: payload.reducedMotion,
    couplingStrength: payload.couplingStrength,
    maxFeedback: payload.maxFeedback,
    interactionAmount: payload.interactionAmount,
  }
}

export function settingsToPayload(
  settings: ExperienceSettings,
  audioEnabled: boolean,
): PresetPayload {
  return {
    mode: settings.composerMode,
    conditionId: settings.conditionId,
    presets: settings.presets,
    dimensions: settings.dimensions,
    intensity: settings.intensity,
    safeMode: settings.safeMode,
    reducedMotion: settings.reducedMotion,
    audioEnabled,
    couplingStrength: settings.couplingStrength,
    maxFeedback: settings.maxFeedback,
    interactionAmount: settings.interactionAmount,
  }
}

type SettingsUpdate =
  | Partial<ExperienceSettings>
  | ((previous: ExperienceSettings) => Partial<ExperienceSettings>)
type UpdateSettings = (update: SettingsUpdate) => void

function useField<K extends keyof ExperienceSettings>(
  updateSettings: UpdateSettings,
  key: K,
): (value: ExperienceSettings[K]) => void {
  return useCallback(
    (value: ExperienceSettings[K]) =>
      updateSettings({ [key]: value } as Partial<ExperienceSettings>),
    [updateSettings, key],
  )
}

/** Entering "Combine collections" with nothing chosen starts from the curated collection. */
function seedPresetStack(previous: SelectedPreset[], conditionId: string): SelectedPreset[] {
  if (previous.length > 0) return previous
  return conditionId !== 'none' && hasBundledProfile(conditionId)
    ? [{ profileId: conditionId, weight: 1 }]
    : []
}

export interface ExperienceSettingsModel {
  settings: ExperienceSettings
  setComposerMode: (mode: ComposerMode) => void
  setConditionId: (id: string) => void
  setPresets: (presets: SelectedPreset[]) => void
  setDimensions: (dimensions: SelectedDimension[]) => void
  setIntensity: (value: number) => void
  setSafeMode: (value: boolean) => void
  setReducedMotion: (value: boolean) => void
  setStressMode: (value: boolean) => void
  setCouplingStrength: (value: number) => void
  setMaxFeedback: (value: number) => void
  setInteractionAmount: (value: number) => void
  /** Applies a loaded/shared payload in one call (a saved setup or a `#preset=` link). */
  apply: (payload: PresetPayload) => void
  /** Adopts a loaded profile's default intensity, once, if the user has just picked it. */
  applyProfileIntensity: (intensityDefault: number | undefined) => void
}

/** Follows the system preference until the user, a link or a saved setup has set the value. */
function useSystemReducedMotion(updateSettings: UpdateSettings) {
  const isChosen = useRef(false)
  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION_QUERY)
    const follow = (event: { matches: boolean }) => {
      if (!isChosen.current) updateSettings({ reducedMotion: event.matches })
    }
    query?.addEventListener?.('change', follow)
    return () => query?.removeEventListener?.('change', follow)
  }, [updateSettings])
  return isChosen
}

/**
 * Only a collection the user has just picked brings its own intensity; links and modes do not, and
 * a value the user sets while the collection still loads wins.
 */
function useProfileIntensity(updateSettings: UpdateSettings) {
  const awaitsProfileIntensity = useRef(false)
  const applyProfileIntensity = useCallback(
    (intensityDefault: number | undefined) => {
      if (awaitsProfileIntensity.current && intensityDefault !== undefined)
        updateSettings({ intensity: intensityDefault })
      awaitsProfileIntensity.current = false
    },
    [updateSettings],
  )
  const setIntensity = useCallback(
    (value: number) => {
      awaitsProfileIntensity.current = false
      updateSettings({ intensity: value })
    },
    [updateSettings],
  )
  return { awaitsProfileIntensity, applyProfileIntensity, setIntensity }
}

export function useExperienceSettings(): ExperienceSettingsModel {
  const [settings, setSettings] = useState<ExperienceSettings>(createInitialSettings)
  const updateSettings = useCallback<UpdateSettings>(
    (update) =>
      setSettings((prev) => ({
        ...prev,
        ...(typeof update === 'function' ? update(prev) : update),
      })),
    [],
  )
  const reducedMotionIsChosen = useSystemReducedMotion(updateSettings)
  const reducedMotion = useRef(settings.reducedMotion)
  reducedMotion.current = settings.reducedMotion
  const { awaitsProfileIntensity, applyProfileIntensity, setIntensity } =
    useProfileIntensity(updateSettings)
  const apply = useCallback(
    (payload: PresetPayload) => {
      if (payload.reducedMotion || reducedMotion.current) reducedMotionIsChosen.current = true
      awaitsProfileIntensity.current = false
      setSettings((prev) => settingsFromPayload(payload, prev))
    },
    [awaitsProfileIntensity, reducedMotionIsChosen],
  )
  const setReducedMotion = useCallback(
    (value: boolean) => {
      reducedMotionIsChosen.current = true
      updateSettings({ reducedMotion: value })
    },
    [reducedMotionIsChosen, updateSettings],
  )
  const setConditionId = useCallback(
    (id: string) => {
      awaitsProfileIntensity.current = true
      updateSettings({ conditionId: id })
    },
    [awaitsProfileIntensity, updateSettings],
  )
  const setComposerMode = useCallback(
    (mode: ComposerMode) =>
      updateSettings((previous) => ({
        composerMode: mode,
        ...(mode === 'multimorbid'
          ? { presets: seedPresetStack(previous.presets, previous.conditionId) }
          : {}),
      })),
    [updateSettings],
  )

  return {
    settings,
    setComposerMode,
    setConditionId,
    setPresets: useField(updateSettings, 'presets'),
    setDimensions: useField(updateSettings, 'dimensions'),
    setIntensity,
    setSafeMode: useField(updateSettings, 'safeMode'),
    setReducedMotion,
    setStressMode: useField(updateSettings, 'stressMode'),
    setCouplingStrength: useField(updateSettings, 'couplingStrength'),
    setMaxFeedback: useField(updateSettings, 'maxFeedback'),
    setInteractionAmount: useField(updateSettings, 'interactionAmount'),
    apply,
    applyProfileIntensity,
  }
}
