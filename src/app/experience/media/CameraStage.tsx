import type { CameraState, OverlayRendererMode } from '../../../runtime/session'
import { cssVariable } from '../ui/SeamSlider'

export interface CameraStageProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  videoRef: React.RefObject<HTMLVideoElement | null>
  webglCanvasRef: React.RefObject<HTMLCanvasElement | null>
  fallbackCanvasRef: React.RefObject<HTMLCanvasElement | null>
  isActive: boolean
  cameraState: CameraState
  rendererMode: OverlayRendererMode
  effectsActive: boolean
  /** Share of the picture, from the left, that shows the plain camera beneath the effects. */
  seam: number
}

function getStageReadout(rendererMode: OverlayRendererMode, effectsActive: boolean): string {
  if (effectsActive) return 'Effects active'
  if (rendererMode === 'webgl') return 'Clean preview'
  if (rendererMode === '2d' || rendererMode === 'raw') return 'Raw preview'
  return rendererMode === 'pending' ? 'Preparing effects' : 'Renderer unavailable'
}

export function CameraStage({
  containerRef,
  videoRef,
  webglCanvasRef,
  fallbackCanvasRef,
  isActive,
  cameraState,
  rendererMode,
  effectsActive,
  seam,
}: CameraStageProps) {
  const stageReadout = getStageReadout(rendererMode, effectsActive)

  return (
    <>
      <section
        ref={containerRef}
        className={`ie-stage ie-picture${isActive ? ' ie-stage--active' : ''}`}
        style={cssVariable('--seam', seam)}
        aria-label="Camera stage"
      >
        <video ref={videoRef} className="ie-video" playsInline muted aria-label="Camera feed" />
        <canvas ref={webglCanvasRef} className="ie-canvas ie-altered" />
        <canvas ref={fallbackCanvasRef} className="ie-canvas" hidden />
        {seam > 0 && <span className="ie-seamLine" />}
        {!isActive && (
          <div className="ie-placeholder">
            <p className="ie-gloss">
              {cameraState === 'requesting'
                ? 'Waiting for camera permission…'
                : 'Your preview stays off until you start it.'}
            </p>
            <span>Camera and sound are optional.</span>
          </div>
        )}
      </section>
      {isActive && <p className="ie-stageReadout">{stageReadout}</p>}
    </>
  )
}
