import { getAudioStateLabel, getCameraStateLabel } from './mediaMessages'
import type { AudioContextStatus, CameraState } from '../../../runtime/session'
import type { EvidenceDocPath } from '../../../content/evidence'
import lockupUrl from '../../../../assets/brand/inner-echo-lockup.svg'

interface CameraHeaderProps {
  cameraState: CameraState
  audioStatus: AudioContextStatus
  audioEnabled: boolean
  canStop: boolean
  onOpenEvidence: (docPath: EvidenceDocPath) => void
  onStop: () => void
}

export function CameraHeader({
  cameraState,
  audioStatus,
  audioEnabled,
  canStop,
  onOpenEvidence,
  onStop,
}: CameraHeaderProps) {
  return (
    <header className="ie-header ie-masthead">
      <div className="ie-masthead__brand">
        <img className="ie-lockup" src={lockupUrl} alt="Inner Echo" />
        <p className="ie-masthead__note">Processed locally</p>
      </div>

      <div className="ie-headerRight">
        {canStop && (
          <div className="ie-headerStatus">
            Camera {getCameraStateLabel(cameraState).toLowerCase()}, sound{' '}
            {getAudioStateLabel(audioStatus, audioEnabled).toLowerCase()}
          </div>
        )}

        <div className="ie-actions">
          <button
            type="button"
            className="ie-btn"
            onClick={() => onOpenEvidence('docs/references/README.md')}
            aria-label="Open Method and Evidence"
          >
            Evidence
          </button>
          {canStop && (
            <button
              type="button"
              className="ie-btn ie-btn--danger"
              onClick={onStop}
              aria-label="Stop Everything"
            >
              <span className="ie-stopIcon" aria-hidden="true" />
              Stop Everything
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
