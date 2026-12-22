/** localStorage load/migrate/persist for the saved preset library. */
import { logger } from '../../../platform/logger'
import {
  migrateLegacyPresetPayload,
  presetSnapshotV2Schema,
  createPresetSnapshot,
  type PresetSnapshotV2,
} from './format'

export const PRESET_LIBRARY_STORAGE_KEY = 'ie_custom_presets_v2'
export const LEGACY_PRESET_STORAGE_KEY = 'ie_custom_preset'
export const UNREADABLE_PRESET_LIBRARY_STORAGE_KEY = 'ie_custom_presets_v2_unreadable'

type PresetLibraryParseReason = 'empty' | 'valid' | 'invalid-json' | 'not-array' | 'invalid-items'

interface PresetLibraryParseDiagnostics {
  ok: boolean
  reason: PresetLibraryParseReason
  totalItems: number
  invalidItems: number
}

interface PresetLibraryParseResult {
  snapshots: PresetSnapshotV2[]
  diagnostics: PresetLibraryParseDiagnostics
}

function parsePresetLibraryWithDiagnostics(serialized: string): PresetLibraryParseResult {
  try {
    const parsed = JSON.parse(serialized)
    if (!Array.isArray(parsed)) {
      return {
        snapshots: [],
        diagnostics: { ok: false, reason: 'not-array', totalItems: 0, invalidItems: 0 },
      }
    }
    const snapshots: PresetSnapshotV2[] = []
    let invalidItems = 0
    for (const item of parsed) {
      const result = presetSnapshotV2Schema.safeParse(item)
      if (result.success) {
        snapshots.push(result.data)
      } else {
        invalidItems += 1
      }
    }
    return {
      snapshots,
      diagnostics: {
        ok: invalidItems === 0,
        reason: parsed.length === 0 ? 'empty' : invalidItems === 0 ? 'valid' : 'invalid-items',
        totalItems: parsed.length,
        invalidItems,
      },
    }
  } catch {
    return {
      snapshots: [],
      diagnostics: { ok: false, reason: 'invalid-json', totalItems: 0, invalidItems: 0 },
    }
  }
}

const PRESET_LIBRARY_PARSE_WARNING =
  'Some saved setups could not be read. A copy of the stored data is kept in this browser.'
const PRESET_LIBRARY_BACKUP_WARNING =
  'Some saved setups could not be read or copied. To keep them, setups cannot be changed until browser storage has room again.'
const LEGACY_PRESET_MIGRATION_WARNING =
  'Legacy preset storage could not be migrated. Existing storage was left unchanged.'

interface LoadedPresetLibrary {
  snapshots: PresetSnapshotV2[]
  warning: string | null
}

function migrateLegacyPreset(raw: string): PresetSnapshotV2 | null {
  try {
    const payload = migrateLegacyPresetPayload(JSON.parse(raw))
    if (!payload) return null
    const snapshot = createPresetSnapshot(payload, {
      name: 'Migrated Preset',
      createdAt: new Date().toISOString(),
    })
    localStorage.setItem(PRESET_LIBRARY_STORAGE_KEY, JSON.stringify([snapshot]))
    localStorage.removeItem(LEGACY_PRESET_STORAGE_KEY)
    return snapshot
  } catch {
    return null
  }
}

/**
 * A write puts back only the readable setups, so the full text is copied first; a later version can
 * still migrate the rest. shortcut: holds the latest unreadable copy only, keep a history if two
 * format changes ever overlap.
 */
function backUpUnreadable(raw: string): boolean {
  try {
    if (localStorage.getItem(UNREADABLE_PRESET_LIBRARY_STORAGE_KEY) !== raw)
      localStorage.setItem(UNREADABLE_PRESET_LIBRARY_STORAGE_KEY, raw)
    return true
  } catch (error) {
    logger.warn('Unreadable preset library could not be backed up', error)
    return false
  }
}

function parseCurrentLibrary(): LoadedPresetLibrary {
  const raw = localStorage.getItem(PRESET_LIBRARY_STORAGE_KEY)
  if (!raw) return { snapshots: [], warning: null }
  const result = parsePresetLibraryWithDiagnostics(raw)
  if (result.diagnostics.ok) return { snapshots: result.snapshots, warning: null }
  return {
    snapshots: result.snapshots,
    warning: backUpUnreadable(raw) ? PRESET_LIBRARY_PARSE_WARNING : PRESET_LIBRARY_BACKUP_WARNING,
  }
}

/** Loads the saved library, migrating the legacy single-preset key when v2 is empty and clean. */
export function loadPresetLibrary(): LoadedPresetLibrary {
  const parsed = parseCurrentLibrary()
  if (parsed.snapshots.length > 0 || parsed.warning) return parsed
  const legacyRaw = localStorage.getItem(LEGACY_PRESET_STORAGE_KEY)
  if (!legacyRaw) return parsed
  const migrated = migrateLegacyPreset(legacyRaw)
  return migrated
    ? { snapshots: [migrated], warning: null }
    : { snapshots: [], warning: LEGACY_PRESET_MIGRATION_WARNING }
}

/**
 * Best-effort persist; returns false (with a logged warning) when storage is unavailable or full, or
 * when the write would destroy setups that could be neither read nor copied.
 */
export function persistPresetLibrary(snapshots: PresetSnapshotV2[]): boolean {
  try {
    const stored = localStorage.getItem(PRESET_LIBRARY_STORAGE_KEY)
    const isReadable = !stored || parsePresetLibraryWithDiagnostics(stored).diagnostics.ok
    if (!isReadable && !backUpUnreadable(stored)) return false
    localStorage.setItem(PRESET_LIBRARY_STORAGE_KEY, JSON.stringify(snapshots))
    return true
  } catch (error) {
    logger.warn('Failed to persist preset library (storage quota may be exceeded)', error)
    return false
  }
}
