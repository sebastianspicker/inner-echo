import { useEffect, useState } from 'react'

import { ExperienceFraming } from '../composer/ExperienceFraming'
import { CameraStage } from '../media/CameraStage'
import { captionEntries, PlateCaption } from '../media/PlateCaption'
import { SeamSlider } from '../ui/SeamSlider'
import { DEFAULT_PICKER_OPTIONS, showsPlainCamera } from './presentation'
import type { ExperienceWorkspaceModel } from './useExperienceWorkspace'

type ModelProps = { model: ExperienceWorkspaceModel }

function StartCamera({ model }: ModelProps) {
  const { isRequesting, start } = model.cameraController
  return (
    <div className="ie-previewStart">
      <button
        type="button"
        className="ie-btn ie-btn--primary ie-btn--wide"
        onClick={start}
        disabled={isRequesting}
        aria-busy={isRequesting}
      >
        {isRequesting ? 'Requesting camera…' : 'Start camera'}
      </button>
      <p className="ie-hint">Camera access does not enable sound or microphone.</p>
    </div>
  )
}

/** The seam belongs to one session: it starts at "all effects" and is forgotten on Stop. */
function useSeam(model: ExperienceWorkspaceModel) {
  const { isActive } = model.cameraController
  const [seam, setSeam] = useState(0)
  useEffect(() => {
    if (!isActive) setSeam(0)
  }, [isActive])
  const canCompare = isActive && model.camera.overlayState.effectsActive
  return { canCompare, seam: canCompare ? seam : 0, setSeam }
}

export function WorkspacePreview({ model }: ModelProps) {
  const { isActive } = model.cameraController
  const { canCompare, seam, setSeam } = useSeam(model)
  const catalog = model.catalogLoad.catalog ?? DEFAULT_PICKER_OPTIONS
  return (
    <section
      className={isActive ? 'ie-previewSection ie-surround' : 'ie-previewSection'}
      aria-labelledby="preview-title"
    >
      <h2 id="preview-title" className={isActive ? 'sr-only' : 'ie-sectionHead'}>
        {isActive ? 'Preview' : 'Preview (camera optional)'}
      </h2>
      <figure className="ie-plate">
        <CameraStage
          containerRef={model.refs.containerRef}
          videoRef={model.refs.videoRef}
          webglCanvasRef={model.refs.canvasRef}
          fallbackCanvasRef={model.refs.fallbackCanvasRef}
          isActive={isActive}
          cameraState={model.camera.cameraState}
          rendererMode={model.camera.overlayState.rendererMode}
          effectsActive={model.camera.overlayState.effectsActive}
          seam={seam}
        />
        {canCompare && (
          <SeamSlider
            id="live-seam"
            label="Compare with plain camera"
            value={seam}
            onChange={setSeam}
          />
        )}
        <PlateCaption
          selection={model.settings}
          catalog={catalog}
          seam={seam}
          profileStatus={
            showsPlainCamera(model.camera) ? 'error' : model.profileLoad.profileLoadStatus
          }
        />
      </figure>
      {!isActive && <StartCamera model={model} />}
      {!isActive && (
        <ExperienceFraming
          profile={model.profileLoad.profile}
          isLoading={model.profileLoad.isProfileLoading}
          isEmpty={captionEntries(model.settings, catalog).length === 0}
        />
      )}
    </section>
  )
}
