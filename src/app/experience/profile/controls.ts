/**
 * App-side convenience wrapper around domain control resolution.
 *
 * Domain control resolution requires the runtime-supported node set explicitly (it must
 * not import runtime). This wrapper supplies `IMPLEMENTED_VIDEO_NODES` so app call sites
 * keep the short `{ reducedMotion }` shape instead of repeating it everywhere.
 */
import type { Profile } from '../../../domain/experience/schema'
import {
  resolveControlValues as domainResolveControlValues,
  resolveProfileControls as domainResolveProfileControls,
  type ResolvedControl,
} from '../../../domain/experience/controls'
import { IMPLEMENTED_VIDEO_NODES } from '../../../runtime/capabilities'

export type { ResolvedControl }

export function resolveProfileControls(
  profile: Profile,
  reducedMotion: boolean,
): ResolvedControl[] {
  return domainResolveProfileControls(profile, {
    reducedMotion,
    supportedNodeIds: IMPLEMENTED_VIDEO_NODES,
  })
}

export function resolveControlValues(
  profile: Profile,
  reducedMotion: boolean,
  userValues: Record<string, number | boolean>,
): Record<string, number | boolean> {
  return domainResolveControlValues(
    profile,
    { reducedMotion, supportedNodeIds: IMPLEMENTED_VIDEO_NODES },
    userValues,
  )
}
