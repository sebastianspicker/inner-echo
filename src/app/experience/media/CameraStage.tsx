import type { CameraState, OverlayRendererMode } from '../../../runtime/session'

export interface CameraStageProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  videoRef: React.RefObject<HTMLVideoElement | null>
  webglCanvasRef: React.RefObject<HTMLCanvasElement | null>
  fallbackCanvasRef: React.RefObject<HTMLCanvasElement | null>
  isActive: boolean
  cameraState: CameraState
  rendererMode: OverlayRendererMode
  effectsActive: boolean
}

function getStageReadout(
  cameraState: CameraState,
  rendererMode: OverlayRendererMode,
  effectsActive: boolean,
): string {
  if (cameraState === 'requesting') return 'Requesting camera'
  if (cameraState !== 'active') return 'Preview idle'
  if (effectsActive) return 'Effects active'
  if (rendererMode === 'webgl') return 'Clean preview'
  if (rendererMode === '2d' || rendererMode === 'raw') return 'Raw preview'
  return 'Renderer unavailable'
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
}: CameraStageProps) {
  const stageReadout = getStageReadout(cameraState, rendererMode, effectsActive)

  return (
    <>
      <section
        ref={containerRef}
        className={`ie-stage ie-mirror${isActive ? ' ie-stage--active' : ''}`}
        aria-label="Camera stage"
      >
        <video ref={videoRef} className="ie-video" playsInline muted aria-label="Camera feed" />
        <canvas ref={webglCanvasRef} className="ie-canvas" />
        <canvas ref={fallbackCanvasRef} className="ie-canvas" hidden />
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
      {isActive && <p className="ie-stageTruth ie-stageReadout ie-readout">{stageReadout}</p>}
    </>
  )
}
