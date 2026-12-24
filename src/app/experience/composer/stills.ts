/**
 * Real renders of the effects over one photograph (left half plain, right half altered), keyed by
 * dimension or collection id. Rendered with 100% intensity and weight and Safe Mode on.
 */
const files = import.meta.glob<string>('../../../../assets/screens/stills/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

const urlById = new Map(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url]),
)

/** Effects that build up or repeat over time: their still looks like the plain photograph. */
export const MOTION_ONLY: ReadonlySet<string> = new Set([
  'rumination_loop',
  'intrusion',
  'time_dilation',
  'compulsive_loop',
  'ocd',
])

export function stillUrl(id: string): string | null {
  return urlById.get(id) ?? null
}

export const STILLS_NOTE =
  'In each picture, the left half is a plain photograph. The right half shows the effect at 100% intensity, Safe Mode on.'
