import type { ComposeReport } from '../../../domain/experience/composition/composeCore'
import { profileHasTemporalNodes } from '../../../domain/experience/motionPolicy'
import type { CatalogEntry, Profile } from '../../../domain/experience/schema'
import { getBuiltVideoStackEntries } from '../../../domain/experience/videoStack'
import { IMPLEMENTED_VIDEO_NODES } from '../../../runtime/capabilities'
import type { CameraState, OverlayRuntimeState } from '../../../runtime/session'
import type { ExperienceSettings } from './settings'

export const DEFAULT_PICKER_OPTIONS: CatalogEntry[] = [
  { id: 'none', label: 'None (Clean)', description: 'No overlay. Baseline camera view.' },
  {
    id: 'anxiety',
    label: 'Anxiety',
    description: 'Metaphor of heightened tension; grain overlay.',
  },
]

export const DEBUG_UI_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_INNER_ECHO_DEBUG_UI === 'true'

function getActiveVideoNodeIds(profile: Profile | null, reducedMotion: boolean): string[] {
  if (!profile) return []
  return getBuiltVideoStackEntries(profile, {
    reducedMotion,
    supportedNodeIds: IMPLEMENTED_VIDEO_NODES,
  }).map((entry) => entry.def.node.toLowerCase())
}

interface WorkspacePresentationCamera {
  cameraState: CameraState
  overlayState: OverlayRuntimeState
}

/** The renderer has given up on effects; `pending` and `unavailable` say nothing about them. */
export function showsPlainCamera({ cameraState, overlayState }: WorkspacePresentationCamera) {
  const { rendererMode } = overlayState
  return cameraState === 'active' && (rendererMode === '2d' || rendererMode === 'raw')
}

function effectsLabel(camera: WorkspacePresentationCamera): string {
  const { cameraState, overlayState } = camera
  if (cameraState !== 'active') return 'Off'
  if (overlayState.effectsActive) return 'Active'
  if (overlayState.rendererMode === 'webgl') return 'Clean preview'
  if (showsPlainCamera(camera)) return 'Raw preview'
  return overlayState.rendererMode === 'pending' ? 'Preparing' : 'Unavailable'
}

export function deriveWorkspacePresentation(
  settings: ExperienceSettings,
  profile: Profile | null,
  composeReport: ComposeReport | null,
  camera: WorkspacePresentationCamera,
) {
  const warnings = profile?.safety?.warnings ?? []
  const showReducedMotionHint =
    settings.reducedMotion &&
    profile != null &&
    (profileHasTemporalNodes(profile) || Boolean(composeReport?.reducedMotionNodes.length))
  const profileDefinesReducedMotionControl = (profile?.ui?.controls ?? []).some(
    (control) => control.id === 'reduced_motion',
  )
  return {
    warnings,
    showReducedMotionHint,
    profileDefinesReducedMotionControl,
    effectsLabel: effectsLabel(camera),
    activeVideoNodeIds: getActiveVideoNodeIds(profile, settings.reducedMotion),
  }
}
