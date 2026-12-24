import { useEffect, useLayoutEffect, useRef } from 'react'

import { AudioMicControls } from '../media/AudioMicControls'
import { CameraHeader } from '../media/CameraHeader'
import { ComposerReport } from '../composer/ComposerReport'
import { DebugPanel } from '../debug/DebugPanel'
import { EffectControls } from '../media/EffectControls'
import { ExperienceComposerPanel } from '../composer/ExperienceComposerPanel'
import { ExperienceFraming } from '../composer/ExperienceFraming'
import { EvidenceLayer } from '../evidence/EvidenceLayer'
import { captionEntries } from '../media/PlateCaption'
import { SafetyControls } from '../media/SafetyControls'
import { SelectedWeights } from '../composer/SelectedWeights'
import { useFocusFallback } from '../ui/useFocusFallback'
import type { ExperienceWorkspaceModel } from './useExperienceWorkspace'
import { WorkspacePreview } from './WorkspacePreview'
import { DEBUG_UI_ENABLED, DEFAULT_PICKER_OPTIONS, showsPlainCamera } from './presentation'

type ModelProps = { model: ExperienceWorkspaceModel }

function WorkspaceHeader({ model }: ModelProps) {
  return (
    <CameraHeader
      cameraState={model.camera.cameraState}
      audioStatus={model.audio.audioStatus}
      audioEnabled={model.audio.audioEnabled}
      canStop={model.cameraController.canStop}
      onOpenEvidence={model.openEvidence}
      onStop={model.cameraController.stop}
    />
  )
}

function WorkspaceNotices({ model }: ModelProps) {
  const { errorMessage } = model.camera
  const { profileLoadStatus, profileLoadError, retryProfileLoad } = model.profileLoad
  const cameraNoticeRef = useRef<HTMLDivElement>(null)
  // Start can be pressed from anywhere in the list; its failure must not stay out of sight above.
  useEffect(() => {
    if (errorMessage) cameraNoticeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [errorMessage])
  return (
    <div className="ie-notices">
      {errorMessage && (
        <div
          ref={cameraNoticeRef}
          className="ie-callout ie-callout--error"
          role="alert"
          aria-label="Camera notice"
        >
          <div className="ie-calloutTitle">Camera problem</div>
          <div className="ie-calloutBody">{errorMessage}</div>
        </div>
      )}
      {model.catalogLoad.status === 'error' && (
        <div className="ie-callout ie-callout--error" role="alert">
          <div className="ie-calloutTitle">Setup unavailable</div>
          <div className="ie-calloutBody">
            {model.catalogLoad.error} A limited fallback list is available.{' '}
            <button type="button" className="ie-inlineAction" onClick={model.catalogLoad.retry}>
              Retry catalog
            </button>
          </div>
        </div>
      )}
      {profileLoadStatus === 'error' && (
        <div className="ie-callout ie-callout--error" role="alert">
          <div className="ie-calloutTitle">Experience fallback active</div>
          <div className="ie-calloutBody">
            {profileLoadError}{' '}
            <button type="button" className="ie-inlineAction" onClick={retryProfileLoad}>
              Retry experience
            </button>
          </div>
        </div>
      )}
      {showsPlainCamera(model.camera) && (
        <div className="ie-callout ie-callout--warn" role="status">
          <div className="ie-calloutTitle">Effects unavailable</div>
          <div className="ie-calloutBody">
            Showing the unmodified camera preview. Comfort and Stop controls remain available.
          </div>
        </div>
      )}
    </div>
  )
}

function ComposerControls({ model }: ModelProps) {
  return (
    <section className="ie-panelSection" aria-label="Condition and settings">
      {model.profileLoad.isProfileLoading && (
        <p className="ie-hint" role="status" aria-live="polite">
          Preparing your experience…
        </p>
      )}
      <ExperienceComposerPanel
        catalog={model.catalogLoad.catalog ?? DEFAULT_PICKER_OPTIONS}
        settings={model.settings}
        setComposerMode={model.setComposerMode}
        setConditionId={model.setConditionId}
        setPresets={model.setPresets}
        setDimensions={model.setDimensions}
        setCouplingStrength={model.setCouplingStrength}
        setMaxFeedback={model.setMaxFeedback}
        setInteractionAmount={model.setInteractionAmount}
        audioEnabled={model.audio.audioEnabled}
        showWeights={!model.cameraController.isActive}
        onApplyPreset={model.onApplyPreset}
        onOpenEvidence={model.openEvidence}
      />
      {!model.presentation.profileDefinesReducedMotionControl &&
        model.presentation.showReducedMotionHint && (
          <p className="ie-hint" role="status">
            Reduced Motion is on. Motion-heavy and temporal effects are disabled.
          </p>
        )}
    </section>
  )
}

function ComfortNotes({ model }: ModelProps) {
  const { warnings } = model.presentation
  if (warnings.length === 0) return null
  return (
    <details className="ie-panelSection">
      <summary className="ie-summary">Comfort notes</summary>
      <ul className="ie-noteList">
        {warnings.map((warning) => (
          <li key={warning}>{warning}</li>
        ))}
      </ul>
    </details>
  )
}

function WorkspaceComfort({ model }: ModelProps) {
  const { settings } = model
  return (
    <SafetyControls
      intensity={settings.intensity}
      safeMode={settings.safeMode}
      reducedMotion={settings.reducedMotion}
      onIntensityChange={model.setIntensity}
      onSafeModeChange={model.setSafeMode}
      onReducedMotionChange={model.setReducedMotion}
    />
  )
}

function MediaControls({ model }: ModelProps) {
  const { audio, settings } = model
  return (
    <>
      <AudioMicControls
        audioStatus={audio.audioStatus}
        audioEnabled={audio.audioEnabled}
        audioError={audio.audioError}
        masterVolume={audio.masterVolume}
        micStatus={audio.micStatus}
        micError={audio.micError}
        micSensitivity={audio.micSensitivity}
        micGate={audio.micGate}
        inputMode={audio.inputMode}
        onEnableAudio={audio.handleEnableAudio}
        onDisableAudio={audio.handleDisableAudio}
        onEnableMic={audio.handleEnableMic}
        onDisableMic={audio.handleDisableMic}
        onMasterVolumeChange={audio.handleMasterVolumeChange}
        onMicSensitivityChange={audio.handleMicSensitivityChange}
        onMicGateChange={audio.handleMicGateChange}
        onInputModeChange={audio.handleInputModeChange}
        defaultOpen={model.cameraController.isActive}
      />
      {model.cameraController.isActive && (
        <EffectControls
          profile={model.profileLoad.profile}
          stressMode={settings.stressMode}
          reducedMotion={settings.reducedMotion}
          controlValues={model.profileLoad.controlValues}
          onStressModeChange={model.setStressMode}
          onControlValueChange={model.profileLoad.setControlValue}
        />
      )}
    </>
  )
}

function WorkspaceDebugSection({ model }: ModelProps) {
  if (!DEBUG_UI_ENABLED) return null
  const { debugOverlay, setDebugOverlay } = model.ui
  return (
    <fieldset className="ie-panelSection">
      <legend className="sr-only">Debug (development only)</legend>
      <label className="ie-toggle">
        <input
          type="checkbox"
          aria-label="Debug overlay (dev)"
          checked={debugOverlay}
          onChange={(event) => setDebugOverlay(event.target.checked)}
        />
        <span>Debug overlay (dev)</span>
      </label>
      {debugOverlay && (
        <DebugPanel
          getOverlayDiagnostics={model.diagnostics.getOverlayDiagnostics}
          audioStatus={model.audio.audioStatus}
          micStatus={model.audio.micStatus}
          lastError={model.camera.errorMessage ?? model.audio.audioError ?? model.audio.micError}
          getAudioMetrics={model.diagnostics.getAudioMetrics}
          getVideoMetrics={model.diagnostics.getVideoMetrics}
          getAudioDebugState={model.diagnostics.getAudioDebugState}
          getAppliedClamps={model.diagnostics.getAppliedClamps}
          couplingStrength={model.settings.couplingStrength}
          maxFeedback={model.settings.maxFeedback}
        />
      )}
      {debugOverlay && model.presentation.activeVideoNodeIds.length > 0 && (
        <p className="ie-hint" role="status">
          Active video nodes: {model.presentation.activeVideoNodeIds.join(', ')}
        </p>
      )}
    </fieldset>
  )
}

function WorkspaceChoices({ model }: ModelProps) {
  const isLive = model.cameraController.isActive
  const catalog = model.catalogLoad.catalog ?? DEFAULT_PICKER_OPTIONS
  return (
    <div className="ie-choiceColumn" id="experience-choices" tabIndex={-1}>
      <div className="ie-workspaceIntro">
        <h1 className={isLive ? 'ie-sectionHead' : 'ie-display'}>Choose what the mirror shows.</h1>
        {!isLive && (
          <p>
            Pick experience dimensions or a curated collection and set your comfort limits. The
            camera starts only when you ask; sound is separate.
          </p>
        )}
        {!isLive && (
          <nav className="ie-workspaceNav" aria-label="Workspace sections">
            <a href="#comfort-preview">Comfort &amp; preview</a>
          </nav>
        )}
      </div>
      <ComposerControls model={model} />
      {isLive && (
        <ExperienceFraming
          profile={model.profileLoad.profile}
          isLoading={model.profileLoad.isProfileLoading}
          isEmpty={captionEntries(model.settings, catalog).length === 0}
        />
      )}
      <ComposerReport model={model} />
    </div>
  )
}

function WorkspacePanel({ model }: ModelProps) {
  const panelRef = useRef<HTMLElement>(null)
  const { isActive, canStop } = model.cameraController

  // Start camera and Stop Everything unmount once pressed.
  useFocusFallback(panelRef, `${isActive}:${canStop}`)

  return (
    <aside ref={panelRef} className="ie-panel" aria-label="Controls panel" tabIndex={-1}>
      <WorkspaceComfort model={model} />
      {isActive && (
        <SelectedWeights
          settings={model.settings}
          catalog={model.catalogLoad.catalog ?? DEFAULT_PICKER_OPTIONS}
          onDimensionsChange={model.setDimensions}
          onPresetsChange={model.setPresets}
        />
      )}
      <ComfortNotes model={model} />
      <MediaControls model={model} />
      <WorkspaceDebugSection model={model} />
    </aside>
  )
}

/** The picture and its controls. One element in both states, so the video never remounts. */
function WorkspaceRail({ model }: ModelProps) {
  const railRef = useRef<HTMLDivElement>(null)
  const { isActive } = model.cameraController

  // Start may be pressed far down the list; picture and comfort must be in view when they appear.
  // The section scrolls, not the picture: a sticky element already counts as being in view.
  useLayoutEffect(() => {
    if (!isActive || !railRef.current) return
    railRef.current.scrollTop = 0
    railRef.current.parentElement?.scrollIntoView?.({ block: 'start' })
  }, [isActive])

  return (
    <div ref={railRef} className="ie-rail" id="comfort-preview" tabIndex={-1}>
      <WorkspacePreview model={model} />
      <WorkspacePanel model={model} />
    </div>
  )
}

/**
 * Setup reads choices first; live leads with the picture. The order changes in the DOM, not just
 * visually, so focus order matches what is on screen. The children are keyed so React moves the
 * choice column and never remounts the rail that holds the video and canvases.
 */
function WorkspaceLayout({ model }: ModelProps) {
  const live = model.cameraController.isActive
  const choices = <WorkspaceChoices key="choices" model={model} />
  const rail = <WorkspaceRail key="rail" model={model} />
  return (
    <section
      className={live ? 'ie-layout--live ie-view' : 'ie-layout--setup'}
      aria-label="Experience workspace"
    >
      {live ? [rail, choices] : [choices, rail]}
    </section>
  )
}

function AcknowledgedWorkspace({ model }: ModelProps) {
  return (
    <>
      <WorkspaceNotices model={model} />
      <WorkspaceLayout model={model} />
    </>
  )
}

function WorkspaceEvidence({ model }: ModelProps) {
  if (!model.ui.evidenceOpen) return null
  return (
    <EvidenceLayer
      loading={
        <p className="ie-callout" role="status">
          Loading evidence…
        </p>
      }
      docPath={model.ui.evidenceDocPath}
      onNavigate={model.ui.setEvidenceDocPath}
      onClose={() => model.ui.setEvidenceOpen(false)}
      onStop={model.cameraController.stop}
      safeMode={model.settings.safeMode}
      reducedMotion={model.settings.reducedMotion}
      mediaActive={model.cameraController.canStop}
    />
  )
}

export function ExperienceWorkspaceView({
  model,
  takeFocus,
}: ModelProps & { takeFocus?: boolean }) {
  const mainRef = useRef<HTMLElement>(null)
  // The welcome page's Continue button is gone; a direct visit leaves the focus alone.
  useEffect(() => {
    if (takeFocus) mainRef.current?.focus()
  }, [takeFocus])
  // The Retry buttons disappear once pressed.
  useFocusFallback(mainRef, `${model.catalogLoad.status}:${model.profileLoad.profileLoadStatus}`)
  return (
    <section className="ie-shell" aria-label="Inner Echo">
      <WorkspaceHeader model={model} />
      <div className="ie-liveRegion" role="status" aria-live="polite" aria-atomic="true">
        Camera {model.camera.cameraState}. Effects {model.presentation.effectsLabel}. Sound{' '}
        {model.audio.audioStatus}.
      </div>
      <main ref={mainRef} className="ie-main" tabIndex={-1}>
        <AcknowledgedWorkspace model={model} />
      </main>
      <WorkspaceEvidence model={model} />
    </section>
  )
}
