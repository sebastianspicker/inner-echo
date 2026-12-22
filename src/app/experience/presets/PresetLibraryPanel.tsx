import { useRef } from 'react'
import { useFocusFallback } from '../ui/useFocusFallback'
import type { PresetSnapshotV2 } from './format'
import type { SaveStatus } from './usePresetLibrary'

export interface PresetLibraryPanelProps {
  library: PresetSnapshotV2[]
  selectedId: string
  name: string
  warnings: string[]
  hasSelection: boolean
  canUndoDelete: boolean
  copyStatus: 'idle' | 'copied' | 'failed'
  copyAction: 'configuration' | 'share-link'
  saveStatus: SaveStatus
  onNameChange: (name: string) => void
  onSelectionChange: (id: string) => void
  onSave: () => void
  onUpdate: () => void
  onLoad: () => void
  onDelete: () => void
  onCopyConfiguration: () => void
  onCopyShareLink: () => void
  onUndoDelete: () => void
}

const SAVE_STATUS_TEXT: Record<SaveStatus, string> = {
  idle: '',
  saved: 'Setup saved.',
  updated: 'Saved setup updated.',
  restored: 'Saved setup restored.',
  deleted: 'Saved setup deleted. ',
  loaded: 'Saved setup loaded.',
}

export function PresetLibraryPanel(props: PresetLibraryPanelProps) {
  return (
    <>
      <PresetLibraryControls {...props} />
      {/* Outside the panel: it is closed by default, and a closed panel hides its alerts. */}
      {props.warnings.map((warning) => (
        <p key={warning} className="composer__hint" role="alert">
          {warning}
        </p>
      ))}
    </>
  )
}

function PresetLibraryControls(props: PresetLibraryPanelProps) {
  const selectRef = useRef<HTMLSelectElement>(null)
  // "Undo delete" disappears once pressed; the select then shows the restored setup.
  useFocusFallback(selectRef, String(props.canUndoDelete))
  return (
    <details className="composer__advanced">
      <summary>Saved setups &amp; sharing</summary>
      <div className="composer__advanced-body">
        <label className="composer__slider" htmlFor="saved-setup-name">
          <span>Name</span>
          <input
            id="saved-setup-name"
            type="text"
            value={props.name}
            maxLength={200}
            onChange={(event) => props.onNameChange(event.target.value)}
          />
        </label>

        <label className="composer__slider" htmlFor="saved-setup-select">
          <span>Saved setups</span>
          <select
            ref={selectRef}
            id="saved-setup-select"
            value={props.selectedId}
            onChange={(event) => props.onSelectionChange(event.target.value)}
          >
            <option value="">None saved</option>
            {props.library.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}: {new Date(item.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
          <span className="composer__slider-val">{props.library.length}</span>
        </label>

        <div className="composer__quick-buttons">
          <button type="button" className="ie-btn ie-btn--small" onClick={props.onSave}>
            Save new
          </button>
          <button
            type="button"
            className="ie-btn ie-btn--small"
            onClick={props.onUpdate}
            disabled={!props.hasSelection}
          >
            Update
          </button>
          <button
            type="button"
            className="ie-btn ie-btn--small"
            onClick={props.onLoad}
            disabled={!props.hasSelection}
          >
            Load
          </button>
          <button
            type="button"
            className="ie-btn ie-btn--small"
            onClick={props.onDelete}
            disabled={!props.hasSelection}
          >
            Delete
          </button>
          <button
            type="button"
            className="ie-btn ie-btn--small"
            onClick={props.onCopyConfiguration}
          >
            Copy configuration
          </button>
          <button type="button" className="ie-btn ie-btn--small" onClick={props.onCopyShareLink}>
            Copy share link
          </button>
        </div>

        {props.copyStatus !== 'idle' && (
          <p className="composer__hint" role="status">
            {props.copyStatus === 'copied' &&
              props.copyAction === 'configuration' &&
              'Configuration copied.'}
            {props.copyStatus === 'copied' &&
              props.copyAction === 'share-link' &&
              'Share link copied.'}
            {props.copyStatus === 'failed' &&
              props.copyAction === 'configuration' &&
              'Configuration could not be copied.'}
            {props.copyStatus === 'failed' &&
              props.copyAction === 'share-link' &&
              'Share link could not be copied.'}
          </p>
        )}

        {(props.saveStatus !== 'idle' || props.canUndoDelete) && (
          <p className="composer__hint" role="status">
            {SAVE_STATUS_TEXT[props.saveStatus]}
            {props.canUndoDelete && (
              <button type="button" className="ie-inlineAction" onClick={props.onUndoDelete}>
                Undo delete
              </button>
            )}
          </p>
        )}
      </div>
    </details>
  )
}
